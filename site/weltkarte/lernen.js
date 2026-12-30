// Der Raum, in dem gelernt wird: lernen, wiederholen, testen und Duell. Er liegt über der ganzen Seite.
const misch=(liste,zufall=Math.random)=>{const a=[...liste];for(let i=a.length-1;i>0;i--){const j=Math.floor(zufall()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const uhr=s=>lab.clock(s);
const zahl=n=>lab.num(n);
const mehr=(n,eins,viele)=>n===1?eins:`${zahl(n)} ${viele}`;

// Getippte Namen: Groß und klein, Akzente, Bindestriche und kleine Tippfehler sind egal
const glatt=t=>t.toLowerCase().replaceAll('ä','ae').replaceAll('ö','oe').replaceAll('ü','ue').replaceAll('ß','ss').replace(/\bsaint\b|\bsankt\b/g,'st')
  .normalize('NFD').replace(/[^a-z0-9]/g,'');
function abstand(a,b){
  let v=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(v[j]+1,n[j-1]+1,v[j-1]+(a[i-1]!==b[j-1]));v=n}
  return v[b.length];
}
const namen=d=>[d.name,...d.auch].map(glatt);
const naehe=(text,d)=>Math.min(...namen(d).map(n=>abstand(text,n)));
function passt(eingabe,d){
  const t=glatt(eingabe);if(!t)return false;
  const weit=naehe(t,d);if(!weit)return true;
  if(weit>(t.length>8?2:t.length>4?1:0))return false;
  // Niger und Nigeria, Irak und Iran: näher an einem anderen Land ist falsch
  return Object.values(DINGE).every(x=>x===d||naehe(t,x)>weit);
}

// Kurze Klänge für das Live-Duell, im Browser erzeugt. Safari erlaubt Ton erst nach einem Fingertipp
const Ton={
  an:(()=>{try{return localStorage.getItem('welt-ton')!=='aus'}catch{return true}})(),
  wecke(){
    if(!Ton.an)return;
    try{Ton.c||=new (window.AudioContext||webkitAudioContext)();if(Ton.c.state!=='running')Ton.c.resume().catch(()=>{})}catch{}
  },
  // noten: [Tonhöhe in Hertz, Beginn und Länge in Sekunden]
  spiele(noten,laut=.12,form='sine'){
    const c=Ton.c;if(!Ton.an||c?.state!=='running')return;
    for(const [hz,ab,lang] of noten){
      const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+ab;
      o.type=form;o.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(laut,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+lang);
      o.connect(g).connect(c.destination);o.start(t);o.stop(t+lang+.02);
    }
  },
  tick:s=>Ton.spiele([[s<=3?1320:880,0,.07]],s<=3?.13:.08,'triangle'),
  zahl:()=>Ton.spiele([[523,0,.16]]),
  los:()=>Ton.spiele([[1047,0,.4]]),
  gesetzt:()=>Ton.spiele([[660,0,.09],[880,.07,.14]],.09),
  vorbei:()=>Ton.spiele([[330,0,.22],[247,.17,.4]],.14,'triangle'),
  treffer:()=>Ton.spiele([[659,0,.16],[784,.1,.16],[1047,.2,.4]]),
  daneben:()=>Ton.spiele([[440,0,.3]],.08),
  sieg:()=>Ton.spiele([[523,0,.2],[659,.13,.2],[784,.26,.2],[1047,.39,.7]],.13),
  schluss:()=>Ton.spiele([[587,0,.25],[440,.2,.5]],.1),
  // Drei Trompeten: ta-ta-ta-taa, ta-taaa. Ein Sägezahn, der mit dem Anblasen heller wird, klingt nach Blech
  fanfare(){
    const c=Ton.c;if(!Ton.an||c?.state!=='running')return;
    const aus=c.createGain();aus.gain.value=.075;aus.connect(c.destination);
    for(const [ab,lang,...hz] of [[0,.1,392,330,262],[.13,.1,392,330,262],[.26,.1,392,330,262],[.39,.32,523,392,330],[.76,.13,392,330,262],[.92,1,659,523,392]])hz.forEach((f,i)=>{
      const t=c.currentTime+.05+ab,o=c.createOscillator(),hell=c.createBiquadFilter(),g=c.createGain(),laut=i?.65:1;
      o.type='sawtooth';o.detune.value=[0,6,-5][i];
      o.frequency.setValueAtTime(f*.985,t);o.frequency.linearRampToValueAtTime(f,t+.04);
      hell.type='lowpass';hell.Q.value=1.2;
      hell.frequency.setValueAtTime(f*1.5,t);hell.frequency.linearRampToValueAtTime(f*7,t+.05);hell.frequency.linearRampToValueAtTime(f*4,t+lang);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(laut,t+.02);g.gain.linearRampToValueAtTime(laut*.75,t+lang*.7);g.gain.linearRampToValueAtTime(0,t+lang);
      o.connect(hell).connect(g).connect(aus);o.start(t);o.stop(t+lang+.02);
    });
  },
  klopf:()=>Ton.spiele([[784,0,.18],[988,.16,.4]],.12),
  knopf(){
    const b=lab.el('button','zu ton');b.type='button';
    const zeig=()=>{
      b.setAttribute('aria-label',Ton.an?'Ton ausschalten':'Ton einschalten');
      b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="${Ton.an?'M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11':'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`;
    };
    b.onclick=()=>{Ton.an=!Ton.an;try{localStorage.setItem('welt-ton',Ton.an?'an':'aus')}catch{}zeig();Ton.wecke();if(Ton.an)setTimeout(Ton.gesetzt,60)};
    zeig();return b;
  },
};

const Raum={
  offen:false,
  bau(daten){
    const {el}=lab,r=Raum;r.daten=daten;
    r.n=document.getElementById('raum');r.n.tabIndex=-1;   // so kommen die Tasten auch nach einem Klick neben die Knöpfe an
    r.zu=el('button','zu');r.zu.type='button';r.zu.setAttribute('aria-label','Schließen');
    r.zu.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    r.strich=el('span');r.stand=el('span','quiet');r.ton=Ton.knopf();
    r.frage=el('div','frage');r.frage.setAttribute('aria-live','polite');
    r.unten=el('div','unten');
    r.ort=el('div','feld');r.ort.tabIndex=0;r.ort.setAttribute('role','application');
    const plus=el('button','','+'),minus=el('button','','−'),ganz=el('button');
    plus.setAttribute('aria-label','Näher heran');minus.setAttribute('aria-label','Weiter weg');ganz.setAttribute('aria-label','Ausschnitt zurücksetzen');
    ganz.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
    [plus,minus,ganz].forEach(b=>b.type='button');
    r.ort.append(el('div','zoom',plus,minus,ganz));
    r.klopf=el('div','klopf');r.klopf.setAttribute('role','status');
    r.n.append(el('div','kopf',r.zu,el('div','strich',r.strich),r.stand,r.ton),el('div','seite',r.frage,r.unten),r.ort,r.klopf);
    // Das Feld bleibt von Frage zu Frage dasselbe, sonst schließt sich auf dem iPhone jedes Mal die Tastatur
    r.feld=el('input');Object.assign(r.feld,{type:'text',autocomplete:'off',spellcheck:false,enterKeyHint:'done'});
    r.feld.setAttribute('autocapitalize','words');r.feld.setAttribute('autocorrect','off');r.feld.setAttribute('aria-label','Name');
    r.pruefen=el('button','button','Prüfen');r.nichts=el('button','text','Weiß ich nicht');r.nichts.type='button';r.rat=el('p','hilfe');
    r.form=el('form','tippen',r.feld,r.pruefen);
    r.nichts.onclick=()=>{r.feld.focus({preventScroll:true});r.werte(false)};
    r.form.onsubmit=e=>{
      e.preventDefault();
      if(r.antwort==='schlecht')r.weiter();
      else if(!r.antwort&&r.feld.value.trim())r.werte(passt(r.feld.value,r.jetzt.d),null,r.feld.value.trim());
    };
    r.karte=new Karte(r.ort,daten,{frei:true,raum:true,tipp:(t,ort)=>r.lauf?.live?r.lauf.live.tipp(ort):r.tipp(t)});
    plus.onclick=()=>r.karte.zoome(1.8,undefined,undefined,true);minus.onclick=()=>r.karte.zoome(1/1.8,undefined,undefined,true);
    ganz.onclick=()=>r.karte.zeige(r.ausschnitt);
    r.zu.onclick=()=>{
      // Ein Test zeigt beim Schließen noch, wie es bis dahin lief
      if(r.lauf?.zaehlt&&r.lauf.beantwortet&&!r.fertig&&r.lauf.art!=='duell')r.ende();else history.back();
    };
    addEventListener('popstate',()=>{if(r.offen)r.schliesse()});
    r.n.addEventListener('keydown',e=>r.taste(e));
    r.n.addEventListener('pointerdown',()=>{r.mitTab=false},true);
    // Auf dem iPhone verdeckt die Tastatur sonst den unteren Teil
    const vv=visualViewport;
    // Ist die Seite vergrößert, bleibt der Raum trotzdem so hoch wie der Bildschirm. Sonst bliebe für die Karte kein Platz
    const hoehe=()=>{if(r.offen&&vv){r.n.style.height=vv.height*vv.scale+'px';r.n.style.top=vv.scale<1.01?vv.offsetTop+'px':''}};
    vv?.addEventListener('resize',hoehe);vv?.addEventListener('scroll',hoehe);
  },

  // lauf: {art:'lernen'|'wiederholen'|'test'|'duell', dinge, fragen, titel, …}
  oeffne(lauf){
    const r=Raum;r.auf();
    r.ort.setAttribute('aria-label','Karte. Mit den Pfeiltasten ein Land wählen, mit der Eingabetaste antworten. Diese Übung geht nur mit Blick auf die Karte.');
    Object.assign(lauf,{alle:lauf.fragen.length,erledigt:0,beantwortet:0,punkte:0,fehler:new Set(),gezeigt:new Set(),start:performance.now()});
    r.lauf=lauf;r.fertig=false;r.ausschnitt=null;r.n.dataset.art=lauf.art;
    r.zu.focus({preventScroll:true});
    r.weiter();
  },
  // Zwei Leute haben ein eigenes Siegerbild (picture in konto.php): 1 ist der Boxer, 2 das Mädchen. Es kommt von unten ins Bild, jubelt und geht wieder. Es liegt über der Karte und hält keinen Tipp auf
  sieger:bild=>Object.assign(new Image(),bild===2?{src:'sieg-2.webp',alt:'',width:740,height:840}:{src:'sieg.webp',alt:'',width:469,height:1040}),
  jubel(bild){
    Raum.ohneJubel();const n=lab.el('div','jubel',Raum.sieger(bild));
    n.firstChild.onanimationend=n.firstChild.onerror=()=>n.remove();Raum.n.append(n);Ton.fanfare();
  },
  ohneJubel:()=>Raum.n.querySelector('.jubel')?.remove(),
  auf(){
    const r=Raum;r.ohneJubel();
    if(!r.offen){
      r.vorher=document.activeElement;history.pushState({raum:1},'');
      r.offen=true;r.n.hidden=false;document.body.classList.add('im-raum');
      document.querySelectorAll('header,main,footer').forEach(n=>{n.inert=true});
    }
    r.karte.stecke([]);
  },
  schliesse(){
    const r=Raum;clearTimeout(r.gleich);r.lauf?.live?.zu();
    r.ohneJubel();r.offen=false;r.lauf=null;r.n.hidden=true;r.n.style.height=r.n.style.top='';document.body.classList.remove('im-raum');
    document.querySelectorAll('header,main,footer').forEach(n=>{n.inert=false});
    document.querySelector('.menu').inert=true;
    zeichne();(r.vorher?.isConnected&&r.vorher!==document.body?r.vorher:document.querySelector('#los button,#wer button'))?.focus({preventScroll:true});
  },

  weiter(){
    const r=Raum,l=r.lauf;clearTimeout(r.gleich);
    if(!l)return;
    r.jetzt=l.fragen.shift();r.antwort=null;r.zeiger=null;
    r.fortschritt();
    if(!r.jetzt)return r.ende();
    r.stelle(r.jetzt);
  },
  fortschritt(){
    const r=Raum,l=r.lauf,sicher=l.erledigt/(l.erledigt+l.fragen.length+(r.jetzt?1:0)||1);
    r.strich.style.transform=`scaleX(${sicher})`;
    r.stand.textContent=l.zaehlt?`${zahl(Math.min(l.alle,l.beantwortet+1))} von ${zahl(l.alle)}`:'';
  },

  // Der Ausschnitt verrät nicht mehr als nötig: die ganze Region, bei winzigen Ländern und am Anfang nur ihr Teil davon
  rahmen({d}){
    const l=Raum.lauf;
    if(l.rahmen)return l.rahmen;
    const [,,a,b,c,e]=Raum.daten.dinge[d.id]||[0,0,0,0,999,999],klein=Math.max(c-a,e-b)<190;
    const eng=klein||(l.art==='wiederholen'&&Stand.stufe(d.id)<SITZT);
    return rahmenVon(eng?d.schritt.dinge:d.region.dinge,Raum.daten);
  },

  stelle(f){
    const r=Raum,{el}=lab,{d,art}=f,l=r.lauf,k=r.karte;
    const neu=r.rahmen(f);
    if(!r.ausschnitt||neu.join()!==r.ausschnitt.join())k.zeige(neu,!!r.ausschnitt);
    else if(k.rahmen!==neu)k.zeige(neu);
    r.ausschnitt=neu;
    k.ozeane=d.id.startsWith('o-');
    k.kontinente=d.id.startsWith('c-');
    k.sibirien.style.display=k.kontinente?'':'none';k.setze();
    k.ohneSchilder();
    r.male(art==='finden'?null:d.id);
    if(art!=='tippen'||!r.form.isConnected)r.unten.replaceChildren();
    const was=d.id.startsWith('c-')?'Kontinent':d.id.startsWith('o-')?'Ozean':istGebiet(d)?'Gebiet':'Land',neutrum=was==='Land'||was==='Gebiet';
    if(art==='zeigen'){
      // Was in dieser Runde schon gezeigt wurde, bleibt mit Namen stehen
      l.gezeigt.forEach(x=>{if(f.runde.includes(DINGE[x]))k.schild(x,DINGE[x].name,'leise')});
      k.schild(d.id,d.name);l.gezeigt.add(d.id);
      r.frage.replaceChildren(el('h2','',d.name),...d.stadt||istGebiet(d)?[el('p','quiet',d.stadt?'Hauptstadt: '+d.stadt:'Gebiet')]:[]);
      r.unten.append(el('p','hilfe',d.hilfe),r.knopf('Weiter',()=>{l.erledigt++;r.weiter()}));
    }else if(art==='finden'){
      r.frage.replaceChildren(el('p','quiet',neutrum?'Wo liegt':was==='Ozean'?'Welcher Punkt ist':'Wo ist'),el('h2','',d.name));
      r.unten.append(el('p','quiet hinweis',was==='Ozean'?'Tippe auf den Punkt im Meer.':'Tippe auf die Karte. Mit zwei Fingern oder den Tasten + und − zoomst du.'));
      if(r.mitTasten)r.ort.focus({preventScroll:true});
    }else if(art==='waehlen'){
      r.frage.replaceChildren(el('p','quiet','Orange auf der Karte'),el('h2','',was==='Land'?'Welches Land ist das?':neutrum?'Was ist das?':`Welcher ${was} ist das?`));
      const [x,y]=k.ortVon(d.id),weit=o=>{const [a,b]=k.ortVon(o.id);return Math.hypot(a-x,b-y)};
      const andere=d.region.dinge.filter(o=>o!==d&&(neutrum||o.id.startsWith(d.id.slice(0,2)))).sort((a,b)=>weit(a)-weit(b)).slice(0,5);
      const liste=el('div','wahl');
      misch([d,...misch(andere).slice(0,3)]).forEach(o=>{const b=el('button','',o.name);b.type='button';b.d=o;b.onclick=()=>r.werte(o===d,o);liste.append(b)});
      r.unten.append(liste);if(r.mitTasten)liste.firstChild.focus();
    }else{
      r.frage.replaceChildren(el('p','quiet','Orange auf der Karte'),el('h2','',neutrum?`Wie heißt dieses ${was}?`:`Wie heißt dieser ${was}?`));
      r.feld.value='';r.pruefen.textContent='Prüfen';r.nichts.hidden=false;r.rat.textContent='';
      if(!r.form.isConnected)r.unten.append(r.rat,r.form,r.nichts);
      r.feld.focus({preventScroll:true});
    }
  },
  knopf(text,tun,art=''){const b=lab.el('button','button '+art,text);b.type='button';b.onclick=tun;requestAnimationFrame(()=>{if(b.isConnected&&!art)b.focus({preventScroll:true})});return b},

  // Farben im Raum. Kontinente färben alles, was zu ihnen gehört
  gehoert(id,n){
    if(!Raum.karte.kontinente)return id;
    if(id==='sibirien')return 'c-asien';
    if(n.teil)return 'c-'+n.teil;
    if(id.startsWith('c-')||!id)return id;
    return 'c-'+DINGE[id].region.id;
  },
  male(ziel,falsch,art='ziel'){
    const k=Raum.karte;
    k.male((id,n)=>{
      const wer=Raum.gehoert(id,n),fremd=n.teil!==undefined&&!k.kontinente?' fremd':'';
      if(wer&&wer===ziel)return art+fremd;
      if(wer&&wer===falsch)return 'falsch'+fremd;
      if(Raum.zeiger&&wer===Raum.zeiger)return 'zeiger'+fremd;
      return (k.ozeane&&!n.klein?'neben':n.mini?'mini':'')+fremd;
    });
  },

  tipp(treffer){
    const r=Raum,f=r.jetzt;
    if(!f||f.art!=='finden'||r.antwort)return;
    const ids=treffer.map(t=>r.gehoert(t.id,t.n)).filter(id=>id&&DINGE[id]&&(!r.karte.ozeane||id.startsWith('o-')));
    if(!ids.length)return;
    r.werte(ids.includes(f.d.id),DINGE[ids[0]]);
  },

  werte(gut,gewaehlt,text){
    const r=Raum,l=r.lauf,f=r.jetzt,{d}=f,{el}=lab;
    if(r.antwort)return;
    r.antwort=gut?'gut':'schlecht';r.zeiger=null;l.beantwortet+=f.nochmal?0:1;
    if(gut){
      l.erledigt++;
      if(!f.nochmal&&!l.fehler.has(d.id)||l.zaehlt)l.punkte++;
      if(l.art==='lernen'){if(f.art==='finden'&&!Stand.stufe(d.id))Stand.setze(d.id,1)}
      else if(l.art!=='duell'&&!l.fehler.has(d.id)){
        // Wer im Test ein neues Land schon kennt, muss es nicht erst lernen
        if(l.art==='test'&&!Stand.stufe(d.id))Stand.setze(d.id,2);else Stand.richtig(d.id);
      }
    }else{
      if(l.art==='wiederholen'||l.art==='test')l.fehler.has(d.id)||Stand.falsch(d.id);
      l.fehler.add(d.id);
      if(l.zaehlt)l.erledigt++;
      else l.fragen.splice(Math.min(3,l.fragen.length),0,{...f,nochmal:true});
    }
    const k=r.karte;k.ohneSchilder();
    const falsch=!gut&&gewaehlt&&f.art==='finden'?gewaehlt.id:null;
    r.male(d.id,falsch,'richtig');
    k.schild(d.id,d.name,'gut');
    if(falsch)k.schild(falsch,gewaehlt.name,'schlecht');
    r.fortschritt();
    r.unten.querySelectorAll('.wahl button').forEach(b=>{b.disabled=true;if(b.d===d)b.className='gut';else if(b.d===gewaehlt)b.className='schlecht'});
    if(gut){
      const genau=text&&!namen(d).includes(glatt(text));
      if(f.art==='tippen')r.frage.replaceChildren(el('p','urteil','Richtig'),el('h2','',d.name));
      else if(f.art!=='waehlen')r.unten.replaceChildren(el('p','urteil','Richtig'));
      r.gleich=setTimeout(r.weiter,genau?1900:l.art==='duell'?600:950);
    }else{
      // Das Richtige muss zu sehen sein, auch wenn die Karte verschoben wurde
      const [x,y]=k.ortVon(d.id),[px,py]=k.aufSchirm(x,y);
      if(px<30||py<30||px>k.b-30||py>k.h-30)k.zeige(r.ausschnitt);
      const satz=falsch?`Das war ${gewaehlt.name}.`:text?`„${text}“ stimmt nicht.`:gewaehlt?`Nicht ${gewaehlt.name}, sondern`:'Das ist';
      r.frage.replaceChildren(el('p','quiet',satz),el('h2','',d.name));
      if(f.art==='tippen'){r.rat.textContent=d.hilfe;r.feld.value='';r.pruefen.textContent='Weiter';r.nichts.hidden=true}
      else r.unten.replaceChildren(el('p','hilfe',d.hilfe),r.knopf('Weiter',r.weiter));
    }
  },

  ende(){
    const r=Raum,l=r.lauf,{el}=lab,k=r.karte;
    clearTimeout(r.gleich);r.fertig=true;r.jetzt=null;r.stand.textContent='';r.strich.style.transform='scaleX(1)';
    k.ohneSchilder();
    const sekunden=(performance.now()-l.start)/1000,fehler=l.dinge.filter(d=>l.fehler.has(d.id));
    const gefragt=l.art==='test'?new Set(l.reihe.slice(0,l.beantwortet).map(d=>d.id)):new Set(l.dinge.map(d=>d.id));
    k.male((id,n)=>{const wer=r.gehoert(id,n);return (l.fehler.has(wer)&&l.zaehlt?'ziel':gefragt.has(wer)?'sitzt':'')+(n.teil!==undefined&&!k.kontinente?' fremd':'')});
    k.zeige(l.rahmen||rahmenVon(l.dinge,r.daten));r.ausschnitt=k.rahmen;
    if(l.art!=='test'&&l.dinge.length<=12)l.dinge.forEach(d=>k.schild(d.id,d.name,'leise'));
    r.unten.replaceChildren();
    const zurueck=()=>history.back(),knoepfe=el('div','buttons');
    if(l.art==='duell'){r.frage.replaceChildren();return l.fertig(l.punkte,Math.round(sekunden))}
    if(l.art==='test'){
      r.frage.replaceChildren(el('h2','',fehler.length?`${zahl(l.punkte)} von ${zahl(l.beantwortet)} richtig`:l.beantwortet<l.alle?`${zahl(l.punkte)} von ${zahl(l.punkte)} richtig`:`Alle ${zahl(l.alle)} richtig`),
        el('p','quiet',fehler.length?'Orange auf der Karte: '+fehler.slice(0,12).map(d=>d.name).join(', ')+(fehler.length>12?` und ${mehr(fehler.length-12,'ein weiteres','weitere')}`:'')+'.':l.beantwortet<l.alle?'Bis hierher ohne Fehler.':'Du kannst es auswendig.'));
      if(fehler.length)knoepfe.append(r.knopf(fehler.length===1?'Diesen Fehler üben':`${fehler.length>8?'Die ersten 8':`Die ${fehler.length}`} Fehler üben`,()=>lerne(fehler.slice(0,8))),r.knopf('Fertig',zurueck,'soft'));
      else knoepfe.append(r.knopf('Fertig',zurueck));
    }else{
      const n=naechstes();
      r.frage.replaceChildren(el('h2','',l.art==='wiederholen'?'Alles wiederholt':l.dinge.length===1?'Das hast du gelernt':`${zahl(l.dinge.length)} gelernt`),
        el('p','quiet',l.art==='wiederholen'?(fehler.length?`${fehler.length===1?'Ein Eintrag kommt':`${zahl(fehler.length)} kommen`} morgen noch einmal.`:'Ohne Fehler. Die nächste Pause wird länger.'):'Morgen fragt dich die Karte danach. So bleibt es im Kopf.'));
      if(n)knoepfe.append(r.knopf(n.text,n.tun),r.knopf('Fertig',zurueck,'soft'));else knoepfe.append(r.knopf('Fertig',zurueck));
    }
    r.unten.append(knoepfe);
  },

  // Tastatur: Pfeile wählen ein Land auf der Karte, Eingabe antwortet, 1 bis 4 wählt einen Namen
  taste(e){
    const r=Raum;
    r.mitTasten=true;
    if(e.key==='Escape'){e.preventDefault();r.zu.click();return}
    if(e.key==='Tab'){
      r.mitTab=true;
      const alle=[...r.n.querySelectorAll('button:not(:disabled),input,[tabindex="0"]')].filter(n=>n.offsetParent),i=alle.indexOf(document.activeElement);
      if(e.shiftKey&&i<=0){e.preventDefault();alle.at(-1).focus()}else if(!e.shiftKey&&i===alle.length-1){e.preventDefault();alle[0].focus()}
      return;
    }
    if(e.target.tagName==='INPUT'||r.klopf.contains(e.target))return;
    if(r.lauf?.live)return r.lauf.live.taste(e);
    const wahl=r.unten.querySelectorAll('.wahl button');
    if(wahl.length&&/^[1-4]$/.test(e.key)){wahl[e.key-1]?.click();return}
    const f=r.jetzt,richtung={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!f||f.art!=='finden'||r.antwort)return;
    if(e.key==='Enter'&&document.activeElement===r.ort&&r.zeiger){e.preventDefault();r.werte(r.zeiger===f.d.id,DINGE[r.zeiger]);return}
    if(!richtung)return;
    e.preventDefault();r.ort.focus({preventScroll:true});
    const k=r.karte,art=/^[co]-/.exec(f.d.id)?.[0]||'',kreis=(art?f.d.region.dinge.filter(d=>d.id.startsWith(art)):r.lauf.dinge.filter(d=>d.region===f.d.region));
    const ort=d=>k.aufSchirm(...k.ortVon(d.id)),[x,y]=r.zeiger?ort(DINGE[r.zeiger]):[k.b/2,k.h/2];
    let bestes=null,wert=1e9;
    for(const d of kreis){
      if(d.id===r.zeiger)continue;
      const [a,b]=ort(d),vor=(a-x)*richtung[0]+(b-y)*richtung[1],quer=Math.abs((a-x)*richtung[1])+Math.abs((b-y)*richtung[0]);
      if(vor>0&&vor+quer*2<wert){wert=vor+quer*2;bestes=d.id}
    }
    if(!bestes)return;
    r.zeiger=bestes;r.male(null);
    const [a,b]=ort(DINGE[bestes]);if(a<20||b<20||a>k.b-20||b>k.h-20)k.fahre(k.ortVon(bestes).slice(0,2),k.k);
  },
};
addEventListener('pointerdown',()=>{Raum.mitTasten=false},true);
for(const art of ['click','keydown'])addEventListener(art,()=>{if(Raum.lauf?.live||art==='click')Ton.wecke()},true);

// ---- Die vier Arten zu üben ----

// Neues lernen: ansehen und gleich suchen, in Gruppen von höchstens vier. Danach alles gemischt, erst mit Auswahl, dann auf der Karte
function lerne(dinge){
  const gruppen=Math.ceil(dinge.length/4),je=Math.ceil(dinge.length/gruppen),fragen=[];
  for(let i=0;i<dinge.length;i+=je){
    const runde=dinge.slice(i,i+je);
    fragen.push(...runde.map(d=>({d,art:'zeigen',runde})),...anders(runde).map(d=>({d,art:'finden'})));
  }
  if(dinge.length>1)fragen.push(...misch(dinge).map(d=>({d,art:'waehlen'})));
  if(gruppen>1)fragen.push(...misch(dinge).map(d=>({d,art:'finden'})));
  if(dinge.every(d=>d.region===dinge[0].region))Stand.hier(offeneRegion=dinge[0].region.id);
  Raum.oeffne({art:'lernen',dinge,fragen,rahmen:rahmenVon(dinge.every(d=>d.schritt===dinge[0].schritt)?dinge[0].schritt.dinge:dinge,Raum.daten)});
}
// Das zuletzt Gezeigte kommt nicht sofort dran
const anders=runde=>{const a=misch(runde);if(a.length>1&&a[0]===runde.at(-1))a.push(a.shift());return a};

// Wiederholen: Je besser ein Land sitzt, desto schwerer die Frage
function wiederhole(dinge){
  const art=d=>{const s=Stand.stufe(d.id);return s<=1?'finden':s===2?'waehlen':s%2?'finden':'tippen'};
  const regionen=misch([...new Set(dinge.map(d=>d.region))]);
  Raum.oeffne({art:'wiederholen',dinge,fragen:regionen.flatMap(r=>misch(dinge.filter(d=>d.region===r))).map(d=>({d,art:art(d)}))});
}

// Test: jedes einmal, ohne zweiten Versuch. Bei der ganzen Welt Region für Region, damit die Karte nicht ständig springt
function teste(dinge,art){
  const regionen=misch([...new Set(dinge.map(d=>d.region))]),reihe=regionen.flatMap(r=>misch(dinge.filter(d=>d.region===r)));
  Raum.oeffne({art:'test',zaehlt:true,dinge,reihe,fragen:reihe.map(d=>({d,art}))});
}

const alleAus=gebiet=>gebiet==='welt'?LAENDER:REGIONEN.find(r=>r.id===gebiet).dinge.filter(istLand);

// Duell: Aus derselben Zahl entstehen bei beiden dieselben zwölf Fragen. Ältere Links haben zehn
const AUFGABEN=12;
function ausSaat(gebiet,saat,n=AUFGABEN){
  let a=saat;
  const zufall=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
  return misch(alleAus(gebiet),zufall).slice(0,n);
}
function duelliere(gebiet,saat,gegner){
  const dinge=ausSaat(gebiet,saat,gegner?.von);
  if(gegner&&Stand.bild)Raum.sieger(Stand.bild);
  Raum.oeffne({art:'duell',zaehlt:true,dinge,fragen:dinge.map(d=>({d,art:'finden'})),fertig:(punkte,zeit)=>duellEnde({gebiet,saat,gegner,punkte,zeit})});
}
const gebietName=id=>id==='welt'?'der ganzen Welt':REGIONEN.find(r=>r.id===id).name;
function duellEnde({gebiet,saat,gegner,punkte,zeit}){
  const r=Raum,{el}=lab,knoepfe=el('div','buttons'),info=el('p','quiet klein');info.setAttribute('role','status');
  const name=(Stand.ich?.name||'').replaceAll('.','');
  const seite=location.origin+location.pathname;
  if(gegner){
    const g=gegner,sieg=punkte-g.punkte||g.zeit-zeit,wer=g.name||'Dein Gegenüber';
    r.frage.replaceChildren(el('h2','',sieg>0?'Gewonnen':sieg<0?`${wer} gewinnt`:'Unentschieden'),
      el('p','quiet',`Du: ${punkte} von ${g.von} in ${uhr(zeit)}. ${wer}: ${g.punkte} von ${g.von} in ${uhr(g.zeit)}.`));
    const text=`${name?name+': ':''}${punkte} von ${g.von} in ${uhr(zeit)}. ${g.name?g.name+': ':'Du: '}${g.punkte} von ${g.von} in ${uhr(g.zeit)}. ${sieg>0?'Das Duell geht an mich.':sieg<0?'Du hast gewonnen.':'Unentschieden.'}`;
    knoepfe.append(r.knopf('Ergebnis schicken',()=>teile(text,seite,info)),r.knopf('Revanche',()=>duelliere(gebiet,neueSaat()),'soft'));
    if(sieg>0&&Stand.bild)r.jubel(Stand.bild);
  }else{
    const link=`${seite}#duell12=${gebiet}.${saat}.${punkte}.${zeit}.${encodeURIComponent(name)}`;
    r.frage.replaceChildren(el('h2','',`${punkte} von ${AUFGABEN} in ${uhr(zeit)}`),el('p','quiet','Schick das Duell weiter. Wer den Link öffnet, bekommt dieselben zwölf Länder.'));
    knoepfe.append(r.knopf('Duell schicken',()=>teile(`${punkte} von ${AUFGABEN} Ländern in ${uhr(zeit)}. Schaffst du mehr?`,link,info)),r.knopf('Fertig',()=>history.back(),'soft'));
  }
  r.unten.append(knoepfe,info);
}
const neueSaat=()=>crypto.getRandomValues(new Uint32Array(1))[0]%1e6;
async function teile(text,url,info){
  if(navigator.share&&matchMedia('(pointer: coarse)').matches){try{await navigator.share({text,url});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(`${text} ${url}`);info.textContent='Kopiert. Du kannst es jetzt in eine Nachricht einfügen.'}
  catch{info.textContent=url}
}
