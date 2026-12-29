const {el}=lab,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const arrow='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>';
lab.projects.filter(p=>!p.menuOnly).forEach(p=>{const go=el('span','to'),a=el('a','row',el('span','name',el('span','fig',p.name)),el('span','say quiet',p.text),go);go.innerHTML=arrow;a.href=lab.link(p);document.querySelector('.rows').append(el('li','',a))});

const buttons=[...document.querySelectorAll('.pick button')],parts=[...document.querySelectorAll('[data-for]')];
let idea=0;
const show=n=>{idea=n;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i+1===n));parts.forEach(s=>s.hidden=+s.dataset.for!==n);history.replaceState(null,'','?'+n);scrollTo(0,0);start[n]?.()};

// The logo in its own units, sampled as points: outer gate and inner gate
const curve=(a,b,c,d)=>Array.from({length:25},(_,i)=>{const t=i/24,u=1-t;return [0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k])});
const outer=[[13,88],...curve([31,34],[38,9],[62,9],[69,34]),[87,88]],inner=[[37,88],...curve([46.5,53],[48,47],[52,47],[53.5,53]),[63,88]];
const far=(x,y,line)=>{let m=1e9;for(let i=1;i<line.length;i++){const [a,b]=line[i-1],[c,d]=line[i],p=c-a,q=d-b,t=Math.max(0,Math.min(1,((x-a)*p+(y-b)*q)/(p*p+q*q)));m=Math.min(m,Math.hypot(x-a-t*p,y-b-t*q))}return m};

// 2: dots
const dots=(()=>{
  const c=document.querySelector('canvas'),g=c.getContext('2d');let list=[],w,h,gap,raf,px=-999,py=-999,force=0,want=0,born;
  const build=()=>{
    const r=c.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,2);w=r.width;h=r.height;if(!w)return;
    c.width=w*dpr;c.height=h*dpr;g.setTransform(dpr,0,0,dpr,0,0);
    const phone=w<1020;gap=phone?11:15;
    const size=phone?Math.min(w*1.0,h*.6):Math.min(h*.96,w*.52),cx=phone?w/2:w*.735,cy=phone?h-size*.52:h*.5;
    list=[];
    for(let y=gap/2;y<h+gap;y+=gap)for(let x=gap/2;x<w+gap;x+=gap){
      const u=(x-cx)/size*100+50,v=(y-cy)/size*100+50,soft=100*gap/size*.55;
      const a=1-Math.min(1,Math.max(0,(far(u,v,outer)-6.5)/soft+.5)),b=1-Math.min(1,Math.max(0,(far(u,v,inner)-5)/soft+.5));
      const calm=phone?(y-h*.40)/90:Math.max((x-w*.40)/260,(Math.abs(y-h/2)-190)/140);
      list.push([x,y,a,b,Math.max(0,Math.min(1,calm)),Math.hypot(x-cx,y-cy)]);
    }
  };
  const draw=t=>{
    raf=0;if(idea!==2)return;born??=t;
    const css=getComputedStyle(document.documentElement),ink=css.getPropertyValue('--ink'),leaf=css.getPropertyValue('--leaf'),clay=css.getPropertyValue('--clay'),rest=css.getPropertyValue('--mute');
    const s=still?9:t/1000,age=still?9:(t-born)/1000;force+=(want-force)*.08;
    g.clearRect(0,0,w,h);
    for(const [x,y,a,b,free,d] of list){
      const wave=.5+.5*Math.sin(x*.0075+y*.0055-s*.9+Math.sin(y*.006+s*.35)*1.4);
      const on=Math.max(0,Math.min(1,(age*900-d)/260)),near=force*Math.exp(-((x-px)**2+(y-py)**2)/9000);
      const k=Math.max(a,b)*on,r=gap*(k*(.27+.13*wave)+(1-k)*(.03+(.02+.055*wave)*free)+near*(k?.1:.2));
      g.fillStyle=b>a&&k>.2?leaf:k>.2?ink:near>.35?clay:rest;
      g.globalAlpha=k>.2?1:(.12+.63*free);
      g.beginPath();g.arc(x,y,Math.min(r,gap*.5),0,7);g.fill();
    }
    if(!still&&scrollY<h)raf=requestAnimationFrame(draw);
  };
  const go=()=>{if(!raf)raf=requestAnimationFrame(draw)};
  const move=e=>{const r=c.getBoundingClientRect();px=e.clientX-r.left;py=e.clientY-r.top;want=1};
  parts[1].addEventListener('pointermove',move);parts[1].addEventListener('pointerdown',move);
  for(const n of ['pointerleave','pointerup','pointercancel'])parts[1].addEventListener(n,e=>{if(n==='pointerleave'||e.pointerType!=='mouse')want=0});
  addEventListener('resize',()=>{if(idea===2){build();go()}});addEventListener('scroll',()=>idea===2&&go(),{passive:true});
  new MutationObserver(()=>idea===2&&go()).observe(document.documentElement,{attributeFilter:['data-theme']});
  return ()=>{born=null;build();go()};
})();

// 3: gates in gates. Each one is a sheet with an opening in the shape of the logo; walking in makes them larger
const gates=(()=>{
  const box=document.querySelector('.open-3 svg'),tone=['#d6ccb7','#ddd4c2','#e4dccc','#a9c48a','#ebe4d6','#f0eadf','#f5f1e7'],night=['#45433d','#3b3934','#32302c','#a9c48a','#2a2925','#22211e','#1b1a18'];
  let w,h,sheets=[],raf,x=0,tx=0,born;
  const build=()=>{
    w=box.clientWidth;h=box.clientHeight;if(!w)return;
    box.replaceChildren();sheets=tone.map((f,i)=>{
      const p=document.createElementNS('http://www.w3.org/2000/svg','path');
      p.setAttribute('d','M-4000-4000H4000V4000H-4000ZM-164 440L-20-40C-12-72 12-72 20-40L164 440V4000H-164Z');p.setAttribute('fill-rule','evenodd');
      p.style.setProperty('--f',f);p.style.setProperty('--n',night[i]);box.prepend(p);return p});
    // the innermost sheet is drawn first, the nearest one last
  };
  const draw=t=>{
    raf=0;if(idea!==3)return;born??=t;x+=(tx-x)*.06;
    const s=still?0:t/1000,age=still?9:(t-born)/1000,walk=Math.min(1,scrollY/h),phone=w<700;
    const base=phone?Math.max(w/78,h/150):Math.min(w/100,h/98);
    sheets.forEach((p,i)=>{
      const depth=sheets.length-1-i,on=1-(1-Math.min(1,Math.max(0,(age-depth*.09)/1.3)))**4;   // 0 is the innermost
      const breathe=1+.012*Math.sin(s*.7-depth*.7),k=base*(1+depth*(phone?.12:.17))*breathe*(.55+.45*on)*(1+walk*(.5+depth*.55));
      p.setAttribute('transform',`translate(${w/2+x*(depth+1)*-5} ${h*(phone?.62:.7)+depth*(phone?-2:4)}) scale(${k})`);
    });
    if(!still&&scrollY<h)raf=requestAnimationFrame(draw);
  };
  const go=()=>{if(!raf)raf=requestAnimationFrame(draw)};
  parts[2].addEventListener('pointermove',e=>{if(e.pointerType==='mouse')tx=e.clientX/w*2-1});
  addEventListener('resize',()=>{if(idea===3){build();go()}});addEventListener('scroll',()=>idea===3&&go(),{passive:true});
  return ()=>{born=null;build();go()};
})();
const start={2:dots,3:gates};
buttons.forEach((b,i)=>b.addEventListener('click',()=>show(i+1)));
show(+location.search.slice(1)||1);
