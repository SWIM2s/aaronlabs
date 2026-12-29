// The aaronlab header, projects menu and light/dark switch, the same on every page.
// In <head>:   <script src="/assets/brand.js"></script>   (not deferred: it sets the look before anything is drawn)
// In <body>:   <header class="bar"></header><script>lab.header()</script>

// The projects. A new one needs one entry here: it then shows up in the menu and on the home page.
// draw: the small drawing on its menu card, on a field of 96 by 96. One shape with class "tint" first, then lines (BRAND.md, section 7).
// url: the full address, for a project on a subdomain.
// menuOnly: no row on the home page.
const lab={
  projects:[
    // Only for people with an account. "locked" means: no numbers on the home page on devices that have not opened the page signed in
    {name:'Running',path:'running',locked:true,short:'My distance and best times',text:'My runs, month by month, and how my best times are coming down. Open to everyone with an account.',button:'See my running',
      draw:'<rect class="tint" x="27" y="37" width="42" height="24" rx="12"/><rect x="3" y="13" width="90" height="72" rx="36"/><rect x="15" y="25" width="66" height="48" rx="24"/><path d="M48 13v12"/>'},
    // On Aaron's own devices it leads straight to the desk, on all others to the form
    {name:'Coaching',get path(){return lab.isIn('coaching/desk')?'coaching/desk':'coaching'},short:'Questions, files and answers',text:'Send me a question or a file, and I send it back with my notes.',button:'Ask me something',
      draw:'<circle class="tint" cx="67" cy="67" r="17"/><path d="M46 82H24a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6h28l18 18v14M52 12v18h18M30 44h22M30 57h13M59 67l6 6 11-12"/>'},
    // Only the link is here. The vault has its own password, and its documents are encrypted
    {name:'Vault',path:'vault',url:'https://vault.aaronlab.de/',short:'My private documents',menuOnly:true,
      draw:'<circle class="tint" cx="52" cy="45" r="13"/><rect x="8" y="11" width="80" height="68" rx="9"/><rect x="20" y="23" width="56" height="44" rx="4"/><path d="M22 79v7M74 79v7M52 45l6-6M20 34h-5M20 56h-5"/>'},
    {name:'Chess',path:'chess',short:'My games and what to practise',text:'My games from chess.com, turned into a page that shows how I play and what I should practise next.',button:'See my chess',
      draw:'<path class="tint" d="M48 58l36 15-36 15-36-15z"/><circle cx="48" cy="13" r="5"/><path d="M48 18c9 7 14 14 13 22-1 6-5 9-9 11h-8c-4-2-8-5-9-11-1-8 4-15 13-22zM51 27l-6 10M36 51h24M43 51c0 11-3 17-9 23M53 51c0 11 3 17 9 23M30 74h36v7H30z"/>'},
    {name:'Travels',path:'travels',short:'Places I’ve been',text:'My trips, the latest one first, with a few words and a picture or two each.',button:'See my travels',
      draw:'<path class="tint" d="M4 85c5-19 18-28 32-23 9 3 15 2 23-2 15-7 29 3 33 25z"/><path d="M54 68C39 52 33 43 33 32a21 21 0 0 1 42 0c0 11-6 20-21 36z"/><circle cx="54" cy="32" r="7"/>'},
    // In German. No row on the home page until Aaron says so
    {name:'World map',path:'weltkarte',short:'Learn every country',text:'A page in German for learning all 196 countries by heart, region by region, with a map, a quiz and a duel for two.',button:'Learn the map',menuOnly:true,
      draw:'<path class="tint" d="M26 27c8-7 19-6 22 1s-5 9-3 15-3 13-9 11-13-15-10-27z"/><circle cx="48" cy="43" r="33"/><ellipse cx="48" cy="43" rx="14" ry="33"/><path d="M15 43h66M48 76v11M32 87h32"/>'},
    {name:'Research',path:'research',short:'My master’s thesis',text:'My master’s thesis on one page: what firms do with their research when several crises hit at once.',button:'See my research',
      draw:'<path class="tint" d="M48 27c10-8 24-10 37-8v53c-13-2-27 0-37 8z"/><path d="M48 27c-10-8-24-10-37-8v53c13-2 27 0 37 8 10-8 24-10 37-8V19c-13-2-27 0-37 8zM48 27v53M21 33c6 0 12 1 17 4M21 46c6 0 12 1 17 4"/>'},
  ],

  // Aaron's own pages, behind a password or a private link. They come first in the menu, but only on devices that are signed in there
  mine:[
    {name:'Write',path:'write',short:'My writing space',
      draw:'<path class="tint" d="M14 74c10-10 16 8 26 0s14 6 24-1 12 1 18-1v12H14z"/><path d="M73 10l13 13-41 41-18 5 5-18zM63 20l13 13M12 84h72"/>'},
    {name:'Subscriptions',path:'subscriptions',short:'What I pay every month',
      draw:'<rect class="tint" x="64" y="20" width="20" height="64" rx="4"/><path d="M6 84h84"/><rect x="12" y="52" width="20" height="32" rx="4"/><path d="M12 68h20"/><rect x="38" y="36" width="20" height="48" rx="4"/><path d="M38 52h20M38 68h20M64 36h20M64 52h20M64 68h20"/>'},
  ],
  signedIn(path,on){try{on?localStorage.setItem('lab-in-'+path,1):localStorage.removeItem('lab-in-'+path)}catch{}},
  isIn:path=>{try{return !!localStorage.getItem('lab-in-'+path)}catch{return false}},
  // The account is in one place: the person in the header leads to /signin/, for signing in, signing up and the profile.
  // Who is signed in stands next to it. The vault loads this file too, but has its own password
  signIn(){
    if(location.hostname.startsWith('vault.'))return '';
    const de=document.documentElement.lang==='de',name=lab.name();
    return `<a class="me${name?' on':''}" href="/signin/${de?'?de':''}" aria-label="${de?(name?'Dein Konto':'Anmelden oder Konto anlegen'):name?'Your account':'Sign in or create an account'}"${location.pathname==='/signin/'?' aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M12 12.600a3.900 3.900 0 1 0 0-7.800 3.900 3.900 0 0 0 0 7.800zM4.600 20.100c1-3.600 3.800-5.200 7.400-5.200s6.400 1.600 7.400 5.200A11 11 0 0 1 12 23a11 11 0 0 1-7.400-2.900z"/></svg><span></span></a>`;
  },
  name:()=>{try{return localStorage.getItem('lab-name')||(lab.isIn('coaching/desk')?'Aaron':'')}catch{return ''}},
  // Pages that ask the server who is signed in pass it on. An empty name: nobody
  person(name){
    try{name?localStorage.setItem('lab-name',name):localStorage.removeItem('lab-name')}catch{}
    const old=document.querySelector('.bar .me');if(old){old.outerHTML=lab.signIn();lab.greet()}
  },
  greet(){const n=document.querySelector('.me span'),name=lab.name();if(n){n.textContent=name;if(name)n.parentNode.setAttribute('aria-label',n.parentNode.getAttribute('aria-label')+': '+name)}},
  menu:()=>[...lab.mine.filter(p=>lab.isIn(p.path)),...lab.projects],
  link:p=>p.url||`/${p.path}/`,

  // Numbers: 1.234,5 and times: 25:30 or 1:05:00
  num:(n,digits=0)=>Number(n).toLocaleString('de-DE',{minimumFractionDigits:digits,maximumFractionDigits:digits}),
  clock(s){s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),p=n=>String(n).padStart(2,'0');return(h?h+':'+p(m):m)+':'+p(s%60)},
  // Loads a data file once, however many parts of the page ask for it
  files:{},
  data:url=>lab.files[url]??=fetch(url,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r.json()}),
  el(tag,cls,...inside){const n=document.createElement(tag);if(cls)n.className=cls;n.append(...inside);return n},

  // Which look: light from 9:00 to 18:00, dark otherwise. What someone picks with the switch holds until the next of these two times
  byHour:(h=new Date().getHours())=>h>=9&&h<18?'light':'dark',
  wished(){
    let pick=lab.pick;try{pick=localStorage.getItem('lab-look')||pick}catch{}
    const [name,until]=(pick||'').split(' ');
    return +until>Date.now()?name:lab.byHour();
  },
  choose(name){
    const next=new Date(),h=next.getHours();
    next.setHours(h>=9&&h<18?18:9,0,0,0);if(h>=18)next.setDate(next.getDate()+1);
    lab.pick=name===lab.byHour()?'':`${name} ${+next}`;
    try{lab.pick?localStorage.setItem('lab-look',lab.pick):localStorage.removeItem('lab-look')}catch{}
  },

  look(name){
    document.documentElement.dataset.theme=name;
    document.querySelectorAll('.switch').forEach(b=>b.setAttribute('aria-checked',name==='dark'));
    let meta=document.querySelector('[name=theme-color]');
    if(!meta){meta=document.createElement('meta');meta.name='theme-color';document.head.append(meta)}
    meta.content=name==='light'?'#faf7f0':'#141412';
    // Pages that draw with colours in JavaScript can redraw on this
    dispatchEvent(new CustomEvent('lab:look',{detail:name}));
  },

  // The light/dark switch, put in place of an element. The sun turns into the moon, and the new look spreads from the switch
  addSwitch(place){
    const b=lab.el('button','switch');
    b.type='button';b.setAttribute('role','switch');b.setAttribute('aria-label',document.documentElement.lang==='de'?'Dunkle Ansicht':'Dark look');
    b.innerHTML=`<svg viewBox="0 0 72 40" aria-hidden="true">
  <defs><mask id="moon"><rect width="40" height="40" x="-20" y="-20" fill="#fff"/><circle class="bite" r="9.500" fill="#000"/></mask></defs>
  <g class="stars"><path d="M19 9.500c.5 3 1.500 4 4.500 4.500-3 .5-4 1.500-4.500 4.500-.5-3-1.500-4-4.500-4.500 3-.5 4-1.500 4.500-4.500z"/><circle cx="31" cy="21" r="1.300"/><circle cx="18" cy="27.500" r="1.500"/></g>
  <path class="cloud" d="M43.500 26.500h13.500a4 4 0 0 0 .6-7.900 6 6 0 0 0-11.500-1.200 4.600 4.600 0 0 0-2.600 9.100z"/>
  <g class="orb"><path class="rays" d="M0-10.500v-3M0 10.500v3M-10.500 0h-3M10.500 0h3M-7.400-7.400l-2.100-2.100M7.400 7.400l2.100 2.100M-7.400 7.400l-2.100 2.100M7.400-7.400l2.100-2.100"/><g mask="url(#moon)"><circle class="disc" r="11"/></g></g>
</svg>`;
    b.addEventListener('click',()=>{const name=document.documentElement.dataset.theme==='light'?'dark':'light';lab.choose(name);lab.flip(b,name)});
    place.replaceWith(b);
    lab.look(document.documentElement.dataset.theme);
  },
  flip(b,name){
    const page=document.documentElement;
    lab.turn?.skipTransition();
    if(!document.startViewTransition||matchMedia('(prefers-reduced-motion:reduce)').matches)return lab.look(name);
    const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,far=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
    page.classList.add('turning');
    // "rising" holds back the sun and moon of arch.css until the circle has passed. If they moved meanwhile, Safari would play it twice, the second time from the start
    const turn=lab.turn=document.startViewTransition(()=>{page.classList.add('rising');lab.look(name)});
    turn.ready.then(()=>page.animate({clipPath:[`circle(0 at ${x}px ${y}px)`,`circle(${far}px at ${x}px ${y}px)`]},{duration:750,easing:'cubic-bezier(.5,0,.2,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});
    turn.finished.finally(()=>{if(lab.turn===turn){lab.turn=null;page.classList.remove('turning','rising')}});
  },

  // The small clock next to the logo. Digital: a digit that changes rolls up. Analog: the green hand sweeps along
  addTime(place){
    let kind;try{kind=new URLSearchParams(location.search).get('clock')||sessionStorage.getItem('lab-clock');if(kind)sessionStorage.setItem('lab-clock',kind)}catch{}
    const n=lab.el('time','time');
    if(kind==='analog')n.innerHTML='<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12.500"/><path class="hour" d="M14 14V8.500"/><path class="minute" d="M14 14V5"/><path class="second" d="M14 16.500V4.500"/></svg>';
    else n.innerHTML='<i></i><i></i><b>:</b><i></i><i></i>';
    place.replaceWith(n);
    const turn=(name,deg)=>n.querySelector(name).style.rotate=deg+'deg';
    let later;
    const tick=()=>{
      const d=new Date(),h=d.getHours(),m=d.getMinutes(),text=[h,m].map(x=>String(x).padStart(2,'0')).join(':');
      clearTimeout(later);later=setTimeout(tick,60050-d%60000);
      n.dateTime=text;n.setAttribute('aria-label',text);
      if(kind==='analog'){
        turn('.hour',h%12*30+m/2);turn('.minute',m*6);
        const hand=n.querySelector('.second');hand.getAnimations().forEach(a=>a.cancel());
        if(!matchMedia('(prefers-reduced-motion:reduce)').matches)hand.animate({rotate:['0deg','360deg']},{duration:60000,iterations:Infinity}).currentTime=d%60000;else turn('.second',0);
      }else [...text.replace(':','')].forEach((digit,i)=>{
        const cell=n.querySelectorAll('i')[i],old=cell.lastElementChild;
        if(old?.textContent===digit)return;
        cell.append(lab.el('span','',digit));
        if(!old)return;
        if(document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches)return old.remove();
        const how={duration:700,delay:(3-i)*70,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'};
        cell.lastElementChild.animate({translate:['0 100%','0 0'],opacity:[0,1]},how);
        old.animate({translate:['0 0','0 -100%'],opacity:[1,0]},how).onfinish=()=>old.remove();
      });
      // 9:00 and 18:00 also change the look of a page that is open, and so does a switch in another tab
      const name=lab.wished();if(name!==document.documentElement.dataset.theme)lab.flip(document.querySelector('.switch'),name);
    };
    tick();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
    addEventListener('pageshow',e=>{if(e.persisted)tick()});
  },

  header(){
    const {el}=lab,bar=document.querySelector('.bar');
    bar.innerHTML=`<div class="wrap">
  <a class="brand" href="/" aria-label="aaronlab, home"><svg class="mark" viewBox="4 6 92 90" aria-hidden="true"><path d="M13 88L31 34C38 9 62 9 69 34L87 88"/><path class="lane" d="M37 88L46.5 53C48 47 52 47 53.5 53L63 88"/></svg>aaronlab</a><i id="time"></i>
  <button class="open" type="button" id="menu-button" aria-expanded="false" aria-controls="menu">Projects<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg></button>
  ${lab.signIn()}<i id="look"></i>
</div>
<nav class="menu" id="menu" aria-label="Projects" inert><div><ul class="wrap"></ul></div></nav>`;
    lab.greet();
    bar.after(el('div','veil'));
    const menu=bar.querySelector('.menu'),opener=bar.querySelector('#menu-button'),entries=lab.menu();
    entries.forEach((p,i)=>{
      const entry=el('a','entry');entry.href=lab.link(p);
      if(location.pathname.startsWith(`/${p.path.split('/')[0]}/`))entry.setAttribute('aria-current','page');
      entry.append(el('span','fig',p.name),el('span','quiet',p.short),el('span','path quiet',p.url?new URL(p.url).host:'aaronlab.de/'+p.path));
      if(p.draw)entry.insertAdjacentHTML('beforeend',`<svg class="draw" viewBox="0 0 96 96" aria-hidden="true">${p.draw}</svg>`);
      const row=el('li','',entry);row.style.setProperty('--i',i);menu.querySelector('ul').append(row);
    });

    // Opens and closes with the button; closes with Escape, a click outside, or when the focus leaves
    const isOpen=()=>opener.getAttribute('aria-expanded')==='true';
    const set=on=>{opener.setAttribute('aria-expanded',on);menu.inert=!on;document.body.classList.toggle('menu-open',on)};
    opener.addEventListener('click',()=>set(!isOpen()));
    document.querySelector('.veil').addEventListener('click',()=>set(false));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){set(false);opener.focus()}});
    bar.addEventListener('focusout',e=>{if(e.relatedTarget&&!bar.contains(e.relatedTarget))set(false)});
    addEventListener('pageshow',e=>{if(e.persisted)set(false)});

    lab.addSwitch(bar.querySelector('#look'));lab.addTime(bar.querySelector('#time'));
    if(!location.hostname.startsWith('vault.')){lab.app();addEventListener('load',lab.legal)}
  },

  // "Add to Home Screen" on a phone makes an app that opens the website full screen
  app(){
    const add=(tag,values)=>document.head.append(Object.assign(document.createElement(tag),values));
    add('link',{rel:'manifest',href:'/app.json'});
    add('meta',{name:'apple-mobile-web-app-title',content:'aaronlab'});
  },

  // Impressum and Datenschutz in the footer, once Aaron has filled them in (site/impressum/)
  async legal(){
    const foot=document.querySelector('footer .wrap');if(!foot)return;
    let pages;try{pages=sessionStorage.getItem('lab-legal')}catch{}
    if(!pages||location.pathname==='/admin/')try{pages=await(await fetch('/impressum/?ready')).text();sessionStorage.setItem('lab-legal',pages)}catch{pages??=''}
    const all={impressum:'Impressum',datenschutz:'Datenschutz'},links=lab.el('span','legal');
    for(const page in all)if(pages.split(' ').includes(page)){const a=lab.el('a','',all[page]);a.href=`/${page}/`;links.append(a)}
    if(links.childElementCount)foot.append(links);
  },
};

document.documentElement.dataset.theme=lab.wished();
