// The map at the top of the travel page: Europe, with a dot for every place in trips.json that has an "at".
// europe.json holds the land. tools/europe-map.mjs draws it, with the same projection as place() below.
const SVG='http://www.w3.org/2000/svg';

// From degrees to the map: Lambert's equal-area projection around 46° north, 4° east
function place([lat,lon]){
  const rad=Math.PI/180,p=lat*rad,l=(lon-4)*rad,c=46*rad;
  const k=2000*Math.sqrt(2/(1+Math.sin(c)*Math.sin(p)+Math.cos(c)*Math.cos(p)*Math.cos(l)));
  return [k*Math.cos(p)*Math.sin(l),-k*(Math.cos(c)*Math.sin(p)-Math.sin(c)*Math.cos(p)*Math.cos(l))];
}

// Scrolls so that the trip stands in the middle of the window, or starts below the header if it is taller than that
function goTo(row,smooth=true){
  const box=row.getBoundingClientRect(),words=row.querySelector('.words'),photos=row.querySelector('.photos');
  const header=document.querySelector('.bar').offsetHeight,room=innerHeight-header;
  const height=Math.max(words.getBoundingClientRect().bottom,photos?.getBoundingClientRect().bottom||0)-box.top;
  const above=Math.max(24,(room-height)/2);
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  scrollTo({top:scrollY+box.top-header-above,behavior:smooth&&!calm?'smooth':'instant'});
  const title=row.querySelector('h2');
  title.tabIndex=-1;title.focus({preventScroll:true});
}

// Opens the page at a trip when the address ends in one, for example #groningen-2026-08
function openAddress(){
  const row=document.getElementById(location.hash.slice(1));
  if(row?.matches('.trip'))goTo(row,false);
}

async function drawMap(box,trips,when){
  const {el}=lab;
  // One dot for each place, however many trips went there. The first dot is the latest trip
  const stops=[];
  for(const trip of trips.filter(t=>t.at)){
    const same=stops.find(s=>String(s.at)===String(trip.at));
    if(same)same.trips.push(trip);else stops.push({at:trip.at,point:place(trip.at),trips:[trip]});
  }
  const land=stops.length&&await lab.data('europe.json').catch(()=>null);
  if(!land){box.hidden=true;return}

  const svg=document.createElementNS(SVG,'svg'),been=new Set(trips.map(t=>t.country));
  svg.setAttribute('aria-hidden','true');
  for(const country of land.countries){
    const shape=document.createElementNS(SVG,'path');
    shape.setAttribute('d',country.path);
    if(been.has(country.name))shape.setAttribute('class','been');
    svg.append(shape);
  }
  const visit=trip=>{close();history.pushState(null,'','#'+trip.id);goTo(document.getElementById(trip.id))};
  const dots=stops.map((stop,i)=>{
    const dot=el('a','stop');
    dot.href='#'+stop.trips[0].id;
    dot.setAttribute('aria-label',stop.trips.map(t=>`${t.title}, ${when(t)}`).join(' and '));
    dot.style.setProperty('--i',stops.length-1-i);
    return dot;
  });
  box.append(svg,...dots);

  // Shows all stops with some space around them, and as much more of Europe as fits
  function fit(){
    const width=box.clientWidth,height=box.clientHeight,edge=Math.min(56,width*.09);
    if(!width)return;
    const points=[...stops.map(s=>s.point),place([58,4])],xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const [left,right,top,bottom]=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)],{area}=land;
    const scale=Math.max(width/(area.right-area.left),height/(area.bottom-area.top),
      Math.min((width-2*edge)/(right-left||1),(height-2*edge)/(bottom-top||1)));
    const inside=(value,low,high)=>Math.max(low,Math.min(high,value));
    const x=inside((left+right)/2-width/scale/2,area.left,area.right-width/scale);
    const y=inside((top+bottom)/2-height/scale/2,area.top,area.bottom-height/scale);
    svg.setAttribute('viewBox',`${x} ${y} ${width/scale} ${height/scale}`);
    stops.forEach((s,i)=>{
      s.x=(s.point[0]-x)*scale;s.y=(s.point[1]-y)*scale;
      dots[i].style.left=s.x+'px';dots[i].style.top=s.y+'px';
    });
    close();
  }

  // With a mouse, a dot shows its picture, place and month
  const tip=el('div','tip look');tip.hidden=true;document.body.append(tip);
  function peek(stop){
    const {title,photos}=stop.trips[0],picture=el('img');
    picture.alt='';
    if(photos?.length){picture.src='photos/'+photos[0].file;picture.style.objectPosition=photos[0].focus||''}
    const text=stop.trips.length>1?stop.trips.flatMap(t=>[el('b','',t.title),when(t)]):[el('b','',title),when(stop.trips[0])];
    tip.replaceChildren(...photos?.length?[picture]:[],el('div','',...text));
    tip.hidden=false;
    const at=box.getBoundingClientRect(),header=document.querySelector('.bar').offsetHeight;
    const x=at.left+stop.x,y=at.top+stop.y,above=y-tip.offsetHeight-18;
    tip.style.left=Math.max(12,Math.min(innerWidth-tip.offsetWidth-12,x-tip.offsetWidth/2))+'px';
    tip.style.top=(above>header+8?above:y+18)+'px';
  }
  const hide=()=>{if(!tip.hidden)tip.hidden=true};
  dots.forEach((dot,i)=>{
    dot.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&choice.hidden)peek(stops[i])});
    dot.addEventListener('pointerleave',hide);
    dot.addEventListener('focus',()=>{if(dot.matches(':focus-visible'))peek(stops[i])});
    dot.addEventListener('blur',hide);
  });
  addEventListener('scroll',hide,{passive:true});

  // Several trips to one place, or dots too close together for a finger: a short list to choose from
  const choice=el('div','choice');choice.hidden=true;box.append(choice);
  let opener=null;
  function close(){choice.hidden=true;opener=null;hide()}
  function choose(options,x,y,from){
    hide();opener=from;
    choice.replaceChildren(...options.map(trip=>{
      const link=el('a','',el('b','',trip.title),el('span','',when(trip)));
      link.href='#'+trip.id;
      link.addEventListener('click',e=>{if(plain(e)){e.preventDefault();e.stopPropagation();visit(trip)}});
      return link;
    }));
    choice.hidden=false;
    const inside=(value,size,room)=>Math.max(10,Math.min(room-size-10,value));
    const below=y+20+choice.offsetHeight<box.clientHeight;
    choice.style.left=inside(x-choice.offsetWidth/2,choice.offsetWidth,box.clientWidth)+'px';
    choice.style.top=inside(below?y+20:y-20-choice.offsetHeight,choice.offsetHeight,box.clientHeight)+'px';
    choice.firstChild.focus({preventScroll:true});
  }
  choice.addEventListener('focusout',e=>{if(e.relatedTarget&&!choice.contains(e.relatedTarget))close()});
  // Leaves "open in a new tab" to the browser
  const plain=e=>!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey);

  let finger=false;
  box.addEventListener('pointerdown',e=>{finger=e.pointerType!=='mouse'});
  box.addEventListener('click',e=>{
    if(!plain(e))return;
    e.preventDefault();
    if(choice.contains(e.target))return;
    const at=box.getBoundingClientRect(),hit=dots.indexOf(e.target.closest('.stop'));
    // Enter on the keyboard has no position, so it means exactly the dot that has the focus
    const typed=e.detail===0&&hit>=0,x=typed?stops[hit].x:e.clientX-at.left,y=typed?stops[hit].y:e.clientY-at.top;
    const far=s=>Math.hypot(s.x-x,s.y-y);
    const near=typed||!finger?(hit>=0?[stops[hit]]:[]):stops.filter(s=>far(s)<=24).sort((a,b)=>far(a)-far(b));
    const options=near.flatMap(s=>s.trips);
    if(!options.length)close();
    else if(options.length===1)visit(options[0]);
    else choose(options,near[0].x,near[0].y,dots[stops.indexOf(near[0])]);
  });
  document.addEventListener('click',e=>{if(!box.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const back=opener;close();back?.focus({preventScroll:true})}});

  fit();
  new ResizeObserver(fit).observe(box);
  box.classList.add('ready');
}
