// Die Karte: zeichnen, verschieben, zoomen und herausfinden, welches Land berührt wurde.
// Einheiten: karte.json rechnet in ganzen Zahlen, die Welt ist rund 37.000 davon breit. k = Bildpunkte je Einheit.
const NS='http://www.w3.org/2000/svg';
const ruhig=matchMedia('(prefers-reduced-motion: reduce)');
const grenze=(n,a,b)=>Math.min(b,Math.max(a,n));

class Karte{
  // frei: ein Finger verschiebt die Karte und das Mausrad zoomt. Sonst scrollt beides die Seite
  constructor(ort,daten,{frei=false,raum=false,tipp}={}){
    Object.assign(this,{ort,daten,frei,tipp,mitte:[0,-1500],k:.03,schilder:new Map(),art:()=>'',punkte:new Map()});
    const neu=(name,set,wo)=>{const n=document.createElementNS(NS,name);for(const a in set)n.setAttribute(a,set[a]);wo?.append(n);return n};
    this.svg=neu('svg',{'aria-hidden':'true'});
    if(raum){ // Der Ural teilt Russland, wenn nach Kontinenten gefragt wird
      const clip=neu('clipPath',{id:'ural'},neu('defs',{},this.svg));
      neu('path',{d:'M'+daten.ural.join('L')+'L19000 11000V-11000z'},clip);
    }
    this.welt=neu('g',{class:'welt'},this.svg);
    this.land=neu('g',{},this.welt);
    if(!raum)this.land.id='land';
    for(const [id,d,teil] of daten.land){
      const p=neu('path',{d},this.land);
      p.id_=id;p.teil=teil;
      if(id&&teil===undefined&&!raum)p.id='l-'+id;
    }
    if(raum){this.sibirien=neu('path',{d:daten.land.find(l=>l[0]==='RUS')[1],'clip-path':'url(#ural)'},this.land);this.sibirien.id_='sibirien';this.sibirien.style.display='none'}
    this.oben=neu('g',{},this.welt);
    for(const [id,[x,y,a,b,c,d]] of Object.entries(daten.dinge)){
      const groesse=Math.max(c-a,d-b),ozean=id.startsWith('o-');
      if(!ozean&&groesse>190&&!['CPV','KIR','FSM','MHL','SYC','MDV','TUV','TON','PLW'].includes(id))continue;
      const n=neu('circle',{cx:x,cy:y},this.oben);n.id_=id.replace(/-2$/,'');n.klein=true;
      this.punkte.set(id,{id:n.id_,n,x,y,groesse:['KIR','FSM','MHL','SYC','MDV','TUV','CPV'].includes(id)?0:groesse,ozean});
    }
    for(const p of this.land.children)p.mini=p.teil===undefined&&this.punkte.has(p.id_);
    this.nadeln=neu('g',{class:'nadeln'},this.welt);
    this.zeichen=document.createElement('div');this.zeichen.className='schilder';
    ort.append(this.svg,this.zeichen);
    this.greifen();
    let vorher='';
    new ResizeObserver(()=>{
      const r=ort.getBoundingClientRect(),jetzt=r.width+'x'+r.height;
      if(!r.width||jetzt===vorher)return;
      vorher=jetzt;this.b=r.width;this.h=r.height;
      if(this.rahmen)this.zeige(this.rahmen,false);else this.setze();
    }).observe(ort);
  }

  // Farben: art(id, Element) nennt die Klasse
  male(art=this.art){
    this.art=art;
    for(const p of this.land.children)p.setAttribute('class',art(p.id_,p)||'');
    for(const p of this.oben.children)p.setAttribute('class',art(p.id_,p)||'');
  }

  setze(){
    const [l,o,r,u]=this.daten.box,{b,h}=this;
    if(!b)return;
    this.kmin=Math.min(b/(r-l),h/(u-o));
    this.k=grenze(this.k,this.kmin,.9);
    // Der Rand der Welt bleibt am Rand des Bildes
    const x=b/2/this.k,y=h/2/this.k;
    this.mitte=[x*2>r-l?0:grenze(this.mitte[0],l+x,r-x),y*2>u-o?0:grenze(this.mitte[1],o+y,u-y)];
    const k=this.k,[mx,my]=this.mitte;
    this.welt.setAttribute('transform',`translate(${b/2-mx*k} ${h/2-my*k}) scale(${k})`);
    this.welt.setAttribute('stroke-width',.9/k);
    for(const p of this.punkte.values()){
      const zeigen=p.ozean?this.ozeane:!this.ozeane&&p.groesse*k<15;
      p.sicht=zeigen;p.n.style.display=zeigen?'':'none';
      p.radius=p.ozean?grenze(b/40,10,17):grenze(k*120,1.3,7);
      if(zeigen)p.n.setAttribute('r',p.radius/k);
    }
    for(const n of this.nadeln.children)if(n.tagName==='circle')n.setAttribute('r',8/k);
    this.nadeln.setAttribute('stroke-width',2.5/k);this.nadeln.setAttribute('stroke-dasharray',`${7/k} ${5/k}`);
    // Leise Schilder, die ein anderes verdecken würden, erscheinen erst beim Zoomen
    const da=[];for(const s of this.schilder.values())this.lege(s,da);
  }

  aufSchirm(x,y){return [(x-this.mitte[0])*this.k+this.b/2,(y-this.mitte[1])*this.k+this.h/2]}

  aufKarte(px,py){return [(px-this.b/2)/this.k+this.mitte[0],(py-this.h/2)/this.k+this.mitte[1]]}

  // Fährt zu einem Ausschnitt [links, oben, rechts, unten]
  zeige(rahmen,sanft=true){
    this.rahmen=rahmen;
    if(!this.b)return;
    const [l,o,r,u]=rahmen,rand=Math.min(this.b,this.h)*.07;
    // Unten bleibt Platz für die Tasten zum Zoomen
    const fuss=this.frei?50:0,k=grenze(Math.min((this.b-rand*2)/Math.max(r-l,300),(this.h-fuss-rand*2)/Math.max(u-o,300)),.001,.55);
    this.fahre([(l+r)/2,(o+u)/2+fuss/2/k],k,sanft);
  }
  fahre(mitte,k,sanft=true){
    cancelAnimationFrame(this.lauf);
    if(!sanft||ruhig.matches){this.mitte=mitte;this.k=k;this.setze();return}
    const [ax,ay]=this.mitte,ak=this.k,start=performance.now();
    const schritt=t=>{
      const p=grenze((t-start)/550,0,1),e=1-(1-p)**3,kk=ak*(k/ak)**e;
      // Beim Zoomen wandert die Mitte so mit, dass die Fahrt gleichmäßig wirkt
      const w=Math.abs(k-ak)<1e-6?e:(1/ak-1/kk)/(1/ak-1/k);
      this.mitte=[ax+(mitte[0]-ax)*w,ay+(mitte[1]-ay)*w];this.k=kk;this.setze();
      if(p<1)this.lauf=requestAnimationFrame(schritt);
    };
    this.lauf=requestAnimationFrame(schritt);
  }
  zoome(faktor,px=this.b/2,py=this.h/2,sanft=false){
    this.rahmen=null;
    const k=grenze(this.k*faktor,this.kmin,.9);
    const x=(px-this.b/2)/this.k+this.mitte[0],y=(py-this.h/2)/this.k+this.mitte[1];
    const mitte=[x-(px-this.b/2)/k,y-(py-this.h/2)/k];
    if(sanft)this.fahre(mitte,k);else{cancelAnimationFrame(this.lauf);this.mitte=mitte;this.k=k;this.setze()}
  }

  // Gesetzte Punkte im Live-Duell: {x, y, art, ziel}. Zum Ziel führt eine Linie
  stecke(liste){
    const neu=(name,set)=>{const n=document.createElementNS(NS,name);for(const a in set)n.setAttribute(a,set[a]);return n};
    this.nadeln.replaceChildren(...liste.filter(p=>p.ziel).map(p=>neu('line',{x1:p.x,y1:p.y,x2:p.ziel[0],y2:p.ziel[1],class:p.art})),...liste.map(p=>neu('circle',{cx:p.x,cy:p.y,class:p.art})));
    this.setze();
  }

  // Namensschilder. Statt einer Kennung geht auch ein Ort: [x, y]
  schild(id,text,art='',schluessel=id){
    this.schilder.get(schluessel)?.n.remove();
    const n=document.createElement('span');n.className='schild '+art;n.textContent=text;this.zeichen.append(n);
    const s={n,id};this.schilder.set(schluessel,s);
    if(this.b)this.lege(s);
  }
  ohneSchilder(){this.schilder.clear();this.zeichen.replaceChildren()}
  ortVon(id){
    if(Array.isArray(id))return id;
    if(id==='c-ozeanien')id='AUS';
    if(id.startsWith('c-')){const [a,b,c,d]=rahmenVon([DINGE[id]],this.daten);return [(a+c)/2,(b+d)/2,0,0,0,0]}
    return this.daten.dinge[id];
  }
  lege(s,da=[...this.schilder.values()].filter(o=>o!==s&&o.r).map(o=>o.r)){
    const [x,y]=this.ortVon(s.id),[px,py]=this.aufSchirm(x,y),[,,,a,,c]=this.ortVon(s.id),hoch=(c-a)*this.k;
    // Über kleinen Ländern, mitten in großen
    const drueber=Array.isArray(s.id)?46:this.punkte.get(s.id)?.sicht?42:hoch&&hoch<64?(y-a)*this.k+36:15;
    s.b||=s.n.offsetWidth;
    const innen=px>-20&&px<this.b+20&&py>-20&&py<this.h+20;
    const l=Math.round(grenze(px-s.b/2,4,Math.max(4,this.b-s.b-4))),o=Math.round(grenze(py-drueber,2,Math.max(2,this.h-32)));
    const frei=innen&&!(s.n.classList.contains('leise')&&da.some(r=>l<r[0]+r[2]&&r[0]<l+s.b&&Math.abs(o-r[1])<26));
    s.r=frei?[l,o,s.b]:null;if(frei)da.push(s.r);
    s.n.style.visibility=frei?'':'hidden';
    s.n.style.transform=`translate(${l}px,${o}px)`;
  }

  // Alles, was mit einer Berührung gemeint sein kann. Zuerst das, was wirklich unter dem Finger liegt, dann kleine Punkte in der Nähe
  treffer(px,py){
    const nah=[...this.punkte.values()].filter(p=>p.sicht).map(p=>{const [x,y]=this.aufSchirm(p.x,p.y);return {id:p.id,n:p.n,weit:Math.hypot(x-px,y-py),rand:p.ozean?p.radius+2:4}})
      .filter(p=>p.weit<22).sort((a,b)=>a.weit-b.weit);
    const r=this.svg.getBoundingClientRect(),unter=(dx,dy)=>{
      const n=document.elementsFromPoint(r.left+px+dx,r.top+py+dy).find(e=>e.parentNode===this.land);
      return n&&{id:n.id_,n};
    };
    const land=unter(0,0),alle=[...nah.filter(p=>p.weit<=p.rand||!land),...land?[land]:[],...nah.filter(p=>p.weit>p.rand&&land)];
    if(!alle.length)for(const w of [7,14]){
      for(let i=0;i<8&&!alle.length;i++){const t=unter(Math.cos(i*Math.PI/4)*w,Math.sin(i*Math.PI/4)*w);if(t)alle.push(t)}
    }
    return alle;
  }

  greifen(){
    const finger=new Map(),{ort}=this;
    let bewegt=0,abstand=0;
    ort.classList.toggle('frei',this.frei);
    const stelle=e=>{const r=ort.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
    // So weit darf ein Finger beim Tippen verrutschen
    const ruck=e=>e.pointerType==='mouse'?8:12;
    ort.addEventListener('pointerdown',e=>{
      if(e.target.closest('button')||e.button)return;
      // Der erste Finger beginnt immer neu. Ging vorher das Ende einer Berührung verloren, wäre sonst jeder weitere Tipp der zweite Finger
      if(e.isPrimary)finger.clear();
      const jetzt=performance.now(),p=stelle(e);
      if(!finger.size)bewegt=0;
      // Liegt schon länger ein Finger still auf der Karte, etwa der Daumen am Rand, zählt ein kurzer Tipp daneben trotzdem
      const daneben=finger.size>0&&[...finger.values()].every(f=>f.weg<12&&jetzt-f.zeit>300);
      finger.set(e.pointerId,{ort:p,start:p,zeit:jetzt,weg:0,daneben});abstand=0;
      if(finger.size>1)bewegt=99;
      // So kommt das Ende auch an, wenn das Berührte inzwischen verschwunden ist
      try{ort.setPointerCapture(e.pointerId)}catch{}
    });
    // Am Fenster, damit eine Bewegung auch außerhalb der Karte weitergeht
    addEventListener('pointermove',e=>{
      const f=finger.get(e.pointerId);if(!f)return;
      const alt=f.ort,neu=f.ort=stelle(e);f.weg=Math.max(f.weg,Math.hypot(neu[0]-f.start[0],neu[1]-f.start[1]));
      // Bewegt sich ein Finger, ist es ein Zoomen und kein Tipp neben einem ruhenden Daumen
      if(f.weg>=12)for(const g of finger.values())if(g!==f)g.daneben=false;
      const alle=[...finger.values()].map(f=>f.ort);
      if(alle.length===1){
        bewegt=Math.max(bewegt,f.weg);
        if(bewegt<ruck(e))return;
        cancelAnimationFrame(this.lauf);this.rahmen=null;
        this.mitte=[this.mitte[0]-(neu[0]-alt[0])/this.k,this.mitte[1]-(neu[1]-alt[1])/this.k];this.setze();
      }else if(alle.length===2){
        const [a,b]=alle,weit=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        if(abstand){
          this.mitte=[this.mitte[0]-(m[0]-this.alteMitte[0])/this.k,this.mitte[1]-(m[1]-this.alteMitte[1])/this.k];
          this.zoome(weit/abstand,...m);
        }
        abstand=weit;this.alteMitte=m;
      }
    });
    const los=e=>{
      const f=finger.get(e.pointerId);if(!f)return;
      finger.delete(e.pointerId);abstand=0;
      if(e.type!=='pointerup')return;
      const getippt=f.daneben?f.weg<ruck(e)&&performance.now()-f.zeit<500:!finger.size&&bewegt<ruck(e);
      if(getippt){const s=stelle(e);this.tipp?.(this.treffer(...s),this.aufKarte(...s))}
    };
    addEventListener('pointerup',los);addEventListener('pointercancel',los);
    // Ruht ein Finger neben der Karte, ist keiner auf ihr der erste. Dann zählt, wie viele wirklich auf ihr liegen
    ort.addEventListener('touchstart',e=>{
      if(finger.size<2||e.target.closest('button')||[...e.touches].filter(t=>ort.contains(t.target)).length>1)return;
      const [id,f]=[...finger].pop();finger.clear();finger.set(id,f);f.daneben=false;bewegt=f.weg;
    },{passive:true});
    ort.addEventListener('wheel',e=>{
      if(!this.frei&&!e.ctrlKey)return;
      e.preventDefault();const zeilen=e.deltaMode?18:1;
      this.zoome(Math.exp(-grenze(e.deltaY*zeilen,-120,120)*(e.ctrlKey?.01:.0025)),...stelle(e));
    },{passive:false});
    ort.addEventListener('gesturestart',e=>e.preventDefault());
  }
}

// Der Ausschnitt, in dem alle genannten Dinge liegen
function rahmenVon(dinge,daten){
  const r=[1e9,1e9,-1e9,-1e9];
  const dazu=([,,a,b,c,d])=>{r[0]=Math.min(r[0],a);r[1]=Math.min(r[1],b);r[2]=Math.max(r[2],c);r[3]=Math.max(r[3],d)};
  for(const d of dinge){
    if(d.id==='c-antarktis')dazu([0,0,-7000,8600,7000,10200]);
    else if(d.id==='c-asien')dazu([0,0,2200,-9000,13500,1300]);
    else if(d.id.startsWith('c-'))REGIONEN.find(x=>'c-'+x.id===d.id).dinge.forEach(l=>dazu(daten.dinge[l.id]));
    else if(d.id==='o-pazifik')dazu([0,0,-18000,-9000,18000,9800]);
    else dazu(daten.dinge[d.id]);
  }
  return r;
}
