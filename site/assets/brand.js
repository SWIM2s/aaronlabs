// The aaronlab header, projects menu and light/dark switch, the same on every page.
// In <head>:   <script src="/assets/brand.js"></script>   (not deferred: it sets the look before anything is drawn)
// In <body>:   <header class="bar"></header><script>lab.header()</script>

// The projects. A new one needs one entry here: it then shows up in the menu and on the home page.
// photo: a picture variable from brand.css, for the menu. number: a function that returns the live figure for the menu.
// photo, number and label can be left out. url: the full address, for a project on a subdomain.
// menuOnly: no row on the home page.
const lab={
  projects:[
    // Strava only allows the data to be shown to Aaron. "locked" means: no figure on devices that are not signed in there
    {name:'Running',path:'running',locked:true,short:'My distance and best times',text:'My runs, month by month, and how my best times are coming down. Only I can open them.',button:'See my running',photo:'--track',label:'Best 5K',
      number:async()=>lab.clock(Math.min(...(await lab.data('/running/data.php')).runs.map(r=>r[3]||Infinity)))},
    // On Aaron's own devices it leads straight to the desk, on all others to the form
    {name:'Coaching',get path(){return lab.isIn('coaching/desk')?'coaching/desk':'coaching'},short:'Questions, files and answers',text:'Send me a question or a file, and I send it back with my notes.',button:'Ask me something'},
    // Only the link is here. The vault has its own password, and its documents are encrypted
    {name:'Vault',path:'vault',url:'https://vault.aaronlab.de/',short:'My private documents',menuOnly:true},
    {name:'Chess',path:'chess',short:'My games and what to practise',text:'My games from chess.com, turned into a page that shows how I play and what I should practise next.',button:'See my chess',photo:'--chess',label:'Rapid rating',
      number:async()=>lab.num((await lab.data('/chess/data.json')).ratings.rapid.now)},
    {name:'Travels',path:'travels',short:'Places I’ve been',text:'My trips, the latest one first, with a few words and a picture or two each.',button:'See my travels',photo:'--travel'},
    // In German. draw is the small drawing for the new menu
    {name:'World map',path:'weltkarte',short:'Learn every country',text:'A page in German for learning all 197 countries by heart, region by region, with a map, a quiz and a duel for two.',button:'Learn the map',
      draw:'<path class="tint" d="M26 27c8-7 19-6 22 1s-5 9-3 15-3 13-9 11-13-15-10-27z"/><circle cx="48" cy="43" r="33"/><ellipse cx="48" cy="43" rx="14" ry="33"/><path d="M15 43h66M48 76v11M32 87h32"/>'},
    {name:'Research',path:'research',short:'My master’s thesis',text:'My master’s thesis on one page: what firms do with their research when several crises hit at once.',button:'See my research',photo:'--research',label:'Thesis grade',number:async()=>'9/10'},
  ],

  // Aaron's own pages, behind a password or a private link. They come first in the menu, but only on devices that are signed in there
  mine:[
    {name:'Write',path:'write',short:'My writing space'},
  ],
  signedIn(path,on){try{on?localStorage.setItem('lab-in-'+path,1):localStorage.removeItem('lab-in-'+path)}catch{}},
  isIn:path=>{try{return !!localStorage.getItem('lab-in-'+path)}catch{return false}},
  // The way to the one sign-in for all private pages. The vault loads this file too, but has its own password
  signIn(){
    if(location.hostname.startsWith('vault.'))return '';
    const text=lab.isIn('coaching/desk')?'Account':'Sign in';
    return `<a class="open me" href="/signin/" aria-label="${text}"${location.pathname==='/signin/'?' aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.200" r="4"/><path d="M4.500 20c.7-4.300 3.700-6.300 7.500-6.300s6.800 2 7.500 6.300"/></svg><span>${text}</span></a>`;
  },
  figure:p=>p.locked&&!lab.isIn(p.path)?undefined:p.number,
  menu:()=>[...lab.mine.filter(p=>lab.isIn(p.path)),...lab.projects],
  link:p=>p.url||`/${p.path}/`,

  // Numbers: 1.234,5 and times: 25:30 or 1:05:00
  num:(n,digits=0)=>Number(n).toLocaleString('de-DE',{minimumFractionDigits:digits,maximumFractionDigits:digits}),
  clock(s){s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),p=n=>String(n).padStart(2,'0');return(h?h+':'+p(m):m)+':'+p(s%60)},
  // Loads a data file once, however many parts of the page ask for it
  files:{},
  data:url=>lab.files[url]??=fetch(url,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r.json()}),
  el(tag,cls,...inside){const n=document.createElement(tag);if(cls)n.className=cls;n.append(...inside);return n},

  look(name){
    document.documentElement.dataset.theme=name;
    document.querySelectorAll('[data-set]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.set===name));
    let meta=document.querySelector('[name=theme-color]');
    if(!meta){meta=document.createElement('meta');meta.name='theme-color';document.head.append(meta)}
    meta.content=name==='light'?'#faf7f0':'#141412';
    // Pages that draw with colours in JavaScript can redraw on this
    dispatchEvent(new CustomEvent('lab:look',{detail:name}));
  },

  header(){
    const {el}=lab,bar=document.querySelector('.bar');
    bar.innerHTML=`<div class="wrap">
  <a class="brand" href="/" aria-label="aaronlab, home"><svg class="mark" viewBox="4 6 92 90" aria-hidden="true"><path d="M13 88L31 34C38 9 62 9 69 34L87 88"/><path class="lane" d="M37 88L46.5 53C48 47 52 47 53.5 53L63 88"/></svg>aaronlab</a>
  <button class="open" type="button" id="menu-button" aria-expanded="false" aria-controls="menu">Projects<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg></button>
  ${lab.signIn()}<div class="switch" role="group" aria-label="Look of the page"><button type="button" data-set="light" aria-label="Light"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2M12 19.200v2M2.800 12h2M19.200 12h2M5.500 5.500l1.400 1.400M17.100 17.100l1.400 1.400M18.500 5.500l-1.400 1.400M6.900 17.100l-1.400 1.400"/></svg><span>Light</span></button><button type="button" data-set="dark" aria-label="Dark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.200A8.300 8.300 0 0 1 9.800 4 8.300 8.300 0 1 0 20 14.200z"/></svg><span>Dark</span></button></div>
</div>
<nav class="menu" id="menu" aria-label="Projects" inert><div><ul class="wrap"></ul></div></nav>`;
    bar.after(el('div','veil'));
    const menu=bar.querySelector('.menu'),opener=bar.querySelector('#menu-button'),entries=lab.menu();
    entries.forEach((p,i)=>{
      const entry=el('a','entry');entry.href=lab.link(p);
      if(location.pathname.startsWith(`/${p.path.split('/')[0]}/`))entry.setAttribute('aria-current','page');
      if(p.photo){const pic=el('span','thumb');pic.dataset.photo=p.photo;entry.append(pic)}
      entry.append(el('span','about',el('span','fig',p.name),el('span','quiet',p.short),el('span','path',p.url?new URL(p.url).host:'aaronlab.de/'+p.path)));
      if(lab.figure(p))entry.append(el('span','now',el('span','fig','\u00a0'),el('span','quiet',p.label)));
      const row=el('li','',entry);row.style.setProperty('--i',i);menu.querySelector('ul').append(row);
    });

    // Opens and closes with the button; closes with Escape, a click outside, or when the focus leaves
    const isOpen=()=>opener.getAttribute('aria-expanded')==='true';
    let filled=false;
    // The pictures load when someone reaches for the menu, not with every page
    const pictures=()=>menu.querySelectorAll('.thumb').forEach(t=>t.style.setProperty('--photo',`var(${t.dataset.photo})`));
    opener.addEventListener('pointerenter',pictures,{once:true});
    const set=on=>{
      opener.setAttribute('aria-expanded',on);menu.inert=!on;document.body.classList.toggle('menu-open',on);
      if(on&&!filled){filled=true;pictures();entries.forEach((p,i)=>lab.figure(p)?.().then(n=>{menu.querySelectorAll('.entry')[i].querySelector('.now .fig').textContent=n}).catch(()=>menu.querySelectorAll('.entry')[i].querySelector('.now').remove()))}
    };
    opener.addEventListener('click',()=>set(!isOpen()));
    document.querySelector('.veil').addEventListener('click',()=>set(false));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){set(false);opener.focus()}});
    bar.addEventListener('focusout',e=>{if(e.relatedTarget&&!bar.contains(e.relatedTarget))set(false)});
    addEventListener('pageshow',e=>{if(e.persisted)set(false)});

    bar.querySelectorAll('[data-set]').forEach(b=>b.addEventListener('click',()=>{lab.look(b.dataset.set);try{localStorage.setItem('aaronlab-theme',b.dataset.set)}catch{}}));
    lab.look(document.documentElement.dataset.theme);
  },
};

// Use the look chosen last time; dark if there is none
document.documentElement.dataset.theme=(()=>{try{return localStorage.getItem('aaronlab-theme')==='light'}catch{}})()?'light':'dark';
