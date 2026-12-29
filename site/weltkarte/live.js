// Das Live-Duell: Alle suchen gleichzeitig dasselbe Land, setzen einen Punkt, und die Entfernung zum Land gibt die Punkte.
// Der Server (live.php) kennt die Runden und die Uhr. Diese Seite fragt jede Sekunde nach und zeigt es im Raum aus lernen.js.

// ---- Entfernungen ----
// karte.json enthält schon die flache Karte (Winkel-Tripel, um 11 Grad gedreht, siehe tools/world-map.mjs). Für Kilometer geht es zurück auf die Kugel
const Erde={
  flach(l,b){ // Länge und Breite im Bogenmaß
    const c=Math.cos(b),a=Math.acos(grenze(c*Math.cos(l/2),-1,1)),s=a?a/Math.sin(a):1;
    return [3600*(l*2/Math.PI+2*c*Math.sin(l/2)*s),-3600*(b+Math.sin(b)*s)];
  },
  // Schrittweise Annäherung. Neben der Weltkarte gibt es keinen Ort: null
  ort(x,y){
    let l=x/5900,b=-y/7200;
    for(let i=0;i<30;i++){
      const [u,v]=Erde.flach(l,b),e=1e-5,[ul,vl]=Erde.flach(l+e,b),[ub,vb]=Erde.flach(l,b+e);
      const a=(ul-u)/e,c=(ub-u)/e,d=(vl-v)/e,f=(vb-v)/e,n=a*f-c*d,dx=x-u,dy=y-v;
      if(Math.abs(dx)+Math.abs(dy)<.5)break;
      l=grenze(l+(dx*f-dy*c)/n,-3.14,3.14);b=grenze(b+(dy*a-dx*d)/n,-1.57,1.57);
    }
    const [u,v]=Erde.flach(l,b);
    return Math.hypot(u-x,v-y)<20?[Math.cos(b)*Math.cos(l),Math.cos(b)*Math.sin(l),Math.sin(b)]:null;
  },
  km:(a,b)=>6371*2*Math.asin(Math.min(1,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/2)),
  // Die Ecken eines Gebiets aus der Kurzform in karte.json
  ringe:pfad=>{
    let x=0,y=0;
    return pfad.split('z').filter(Boolean).map(t=>{
      const z=t.match(/-?\d+/g).map(Number),r=[[x+=z[0],y+=z[1]]];let [a,b]=r[0];
      for(let i=2;i<z.length;i+=2)r.push([a+=z[i],b+=z[i+1]]);
      return r;
    });
  },
  drin:(ringe,x,y)=>{
    let in_=false;
    for(const r of ringe)for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>y!==r[j][1]>y&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])in_=!in_;
    return in_;
  },
  // Wie weit liegt ein Punkt neben einem Land? {km, ziel: die nächste Stelle auf der Karte}. Im Land sind es 0 km.
  // Weit entfernte Teile wie Grönland zählen, wenn der Punkt darin liegt, aber nicht für die Entfernung
  weit(id,x,y){
    const da=Raum.daten.land.filter(l=>l[0]===id),hier=Erde.ort(x,y),[mx,my]=Raum.daten.dinge[id];
    if(da.some(l=>Erde.drin(Erde.ringe(l[1]),x,y)))return {km:0};
    let km=Erde.km(hier,Erde.ort(mx,my)),ziel=[mx,my];
    for(const l of da)if(l[2]===undefined)for(const r of Erde.ringe(l[1])){
      let vor=null;
      for(const p of [...r,r[0]]){
        // Lange gerade Grenzen haben wenige Ecken, darum zählen auch Stellen dazwischen
        const n=vor?Math.min(40,Math.ceil(Math.hypot(p[0]-vor[0],p[1]-vor[1])/60)):1;
        for(let i=1;i<=n;i++){
          const q=vor?[vor[0]+(p[0]-vor[0])*i/n,vor[1]+(p[1]-vor[1])*i/n]:p,o=Erde.ort(...q),w=o?Erde.km(hier,o):1e9;
          if(w<km){km=w;ziel=q}
        }
        vor=p;
      }
    }
    return {km:Math.round(km),ziel};
  },
};

const Live={
  raum:null,offen:[],spaeter:'',

  // ---- Hinein und hinaus ----
  neu:gebiet=>Live.betrete({do:'live-neu',gebiet}),
  rein:id=>Live.betrete({do:'live-rein',raum:id}),
  async betrete(was){
    const start=Date.now(),d=await Stand.frage({...was,id:Stand.konto.id}),r=Raum,l={art:'live',live:Live};
    // Wer inzwischen etwas anderes angefangen hat, wird nicht herausgerissen
    if(r.offen)return Live.raus(d.id);
    clearTimeout(r.gleich);
    r.auf();r.lauf=l;r.jetzt=null;r.antwort=null;r.fertig=false;r.n.dataset.art='live';
    r.karte.ozeane=r.karte.kontinente=false;r.karte.sibirien.style.display='none';
    Object.assign(Live,{raum:d,id:d.id,bild:'',punkt:null,gesendet:-1,sendet:false,aus:'',versatz:null,stumm:0});
    r.ort.setAttribute('aria-label','Karte. Mit den Pfeiltasten den Punkt bewegen, mit der Eingabetaste setzen. Dieses Spiel geht nur mit Blick auf die Karte.');
    r.zu.focus({preventScroll:true});
    Live.neues(d,start);clearInterval(Live.takt);Live.takt=setInterval(Live.uhr,200);Live.plan();
  },
  zu(){
    Raum.n.classList.remove('knapp');
    clearInterval(Live.takt);clearTimeout(Live.naechste);
    const id=Live.id;Live.raum=null;Raum.karte.stecke([]);
    Live.raus(id);
  },
  raus:id=>Stand.frage({do:'live-raus',id:Stand.konto?.id||'',raum:id},{keepalive:true}).catch(()=>{}).then(Live.schau),
  // Welche Duelle warten gerade? Steht auf der Startseite
  async schau(){
    if(!Stand.konto||Stand.abgelaufen){Live.offen=[];return Live.zeigeOffene()}
    try{Live.offen=(await Stand.frage({do:'live-offen',id:Stand.konto.id})).offen}catch{return}
    Live.zeigeOffene();
  },
  zeigeOffene(){
    const ort=$('wartet'),neu=JSON.stringify(Live.offen);
    ort.hidden=!Live.offen.length;
    if(ort.dataset.war===neu)return;
    ort.dataset.war=neu;
    ort.replaceChildren(...Live.offen.map(o=>{
      const wer=o.namen.join(' und ');
      return lab.el('div','',lab.el('p','',o.laeuft?`Dein Duell mit ${wer} läuft noch.`:`${wer} ${o.namen.length>1?'warten':'wartet'} auf ein Live-Duell.`),
        knopf(o.laeuft?'Zurück ins Duell':'Mitspielen',()=>Live.versuche(()=>Live.rein(o.id))));
    }));
  },
  async versuche(tun){
    if(Live.laedt)return;
    Live.laedt=true;
    try{await tun()}catch(e){
      if(e.status===401){Stand.abgelaufen=true;zeichne();anmelden()}else dialog('Live-Duell',el('p','quiet',fehlertext(e)));
      Live.schau();
    }finally{Live.laedt=false}
  },

  // ---- Verbindung ----
  async frage(mehr){
    const id=Live.id,start=Date.now();
    try{
      const d=await Stand.frage({do:'live',id:Stand.konto?.id||'',raum:id,...mehr},{signal:AbortSignal.timeout(6000)});
      if(!Live.raum||Live.id!==id)return;
      Live.stumm=0;Live.netz(false);Live.neues(d,start);
    }catch(e){
      if(!Live.raum||Live.id!==id)return;
      if(e.fuerDich){Live.aus=fehlertext(e);Live.ende();return}
      if(++Live.stumm>2)Live.netz(true);
      throw e;
    }
  },
  // In der Lobby und nach dem Spiel fragt eine vergessene Seite seltener und hört nach einer halben Stunde auf
  plan(in_){
    const wartet=['lobby','ende'].includes(Live.raum.phase)?Date.now()-Live.seit:0;
    if(wartet>18e5){Live.aus='Hier ist länger nichts passiert.';Live.raus(Live.id);return Live.ende()}
    in_??=document.hidden||wartet>18e4?5000:1000;
    clearTimeout(Live.naechste);Live.naechste=setTimeout(()=>Live.frage().catch(()=>{}).then(()=>{if(Live.raum&&!Live.aus)Live.plan()}),in_);
  },
  ende(){
    const r=Raum;clearInterval(Live.takt);clearTimeout(Live.naechste);
    r.frage.replaceChildren(el('h2','','Das Duell ist vorbei'),el('p','quiet',Live.aus));r.unten.replaceChildren(r.knopf('Fertig',()=>history.back()));r.stand.textContent='';
  },
  jetzt:()=>Date.now()+(Live.versatz||0),
  neues(d,start=Date.now()){
    // Die Uhr des Servers gilt. Am genauesten ist die Antwort, die am schnellsten kam
    const dauer=Date.now()-start;
    if(Live.versatz===null||dauer<=Live.dauer){Live.versatz=d.jetzt+dauer/2-Date.now();Live.dauer=dauer}else Live.dauer+=10;
    // Eine langsame Antwort darf nicht hinter eine neuere zurück
    if(d.jetzt<Live.raum?.jetzt)return;
    Live.raum=d;
    const bild=[d.phase,d.runde,d.laender.join()].join();
    if(bild!==Live.bild){
      // Klänge nur bei einem Wechsel, nicht beim Zurückkommen in ein laufendes Duell
      Live.wechsel=!!Live.bild;Live.bild=bild;Live.seit=Date.now();Live.bilder[d.phase]()}
    Live.leute();Live.uhr();
    // Ein Punkt, der unterwegs verloren ging, geht noch einmal los
    if(d.phase==='frage'&&Live.gesendet===d.runde&&!Live.tipps(d.runde)[Stand.konto.id])Live.schicke();
    // Verschwindet ein Knopf, bleiben die Tasten trotzdem im Raum
    if(!Raum.n.contains(document.activeElement))Raum.ort.focus({preventScroll:true});
  },
  ich:()=>Live.raum.wer.find(p=>p.id===Stand.konto?.id),
  tipps:i=>Live.raum.tipps[i]||{},

  // ---- Was zu sehen ist ----
  bilder:{lobby:()=>Live.lobby(),countdown:()=>Live.countdown(),frage:()=>Live.suche(),antwort:()=>Live.antwort(),ende:()=>Live.schluss()},
  uhr(){
    const d=Live.raum,r=Raum;if(!d)return;
    const rest=Math.max(0,d.bis-Live.jetzt()),s=Math.ceil(rest/1000),zaehler=String(grenze(s,1,3));
    if(d.phase==='countdown'){const z=r.frage.querySelector('.zahl');if(z&&z.textContent!==zaehler){z.textContent=zaehler;if(rest)Ton.zahl()}}
    r.stand.textContent=d.phase==='frage'?`${s} s`:d.phase==='antwort'?`${d.runde+1} von ${d.laender.length}`:'';
    // Die letzten zehn Sekunden: rot, und es tickt, solange der eigene Punkt fehlt
    r.n.classList.toggle('knapp',d.phase==='frage'&&s<=10);
    if(d.phase==='frage'&&s<=10&&Live.gesendet!==d.runde&&Live.schlag!==s+Live.bild){Live.schlag=s+Live.bild;if(s)Ton.tick(s);else if(!Live.punkt)Ton.vorbei()}
    r.strich.style.transform=`scaleX(${d.phase==='frage'?grenze(rest/60000,0,1):d.phase==='lobby'?0:1})`;
    // Beim Ende der Zeit zählt der Punkt, der gerade da ist
    if(d.phase==='frage'&&!rest&&Live.punkt)Live.setzen();
    // Der Wechsel zur nächsten Runde soll nicht auf die nächste volle Sekunde warten
    if(d.bis&&!rest&&Live.nach!==Live.bild+d.bis){Live.nach=Live.bild+d.bis;Live.plan(d.phase==='frage'?900:60)}
  },
  lobby(){
    const r=Raum;
    r.karte.stecke([]);r.karte.ohneSchilder();r.karte.male(()=>'');r.karte.zeige(WELT);
    const info=meldung();
    r.frage.replaceChildren(el('h2','','Live-Duell'),el('p','quiet',`Zehn Länder aus ${gebietName(Live.raum.gebiet)}. Setz deinen Punkt so nah wie möglich, im Land gibt es 1.000 Punkte.`));
    r.frage.lastChild.classList.add('lang');
    Live.liste=el('ul','spieler');Live.wahl=el('div','buttons');Live.info=info;
    r.unten.replaceChildren(Live.liste,Live.wahl,info);
    Live.link=knopf('Link schicken',()=>teile('Spielst du mit? Live-Duell auf der Weltkarte:',`${location.origin+location.pathname}#live=${Live.id}`,info),'button soft');
  },
  countdown(){
    const r=Raum;
    r.karte.stecke([]);r.karte.ohneSchilder();r.karte.male(()=>'');Live.rahmen();
    r.frage.replaceChildren(el('p','quiet','Gleich geht es los'),el('h2','zahl',''));
    r.unten.replaceChildren(el('p','hilfe','Tippe auf die Karte, um deinen Punkt zu setzen. Du kannst ihn verschieben, bis du fertig bist. Hat jemand gesetzt, bleiben den anderen höchstens 30 Sekunden.'));
    Live.liste=Live.wahl=null;
  },
  rahmen(){const g=Live.raum.gebiet,r=Raum;r.karte.zeige(r.ausschnitt=g==='welt'?WELT:rahmenVon(REGIONEN.find(x=>x.id===g).dinge,r.daten))},
  land:()=>DINGE[Live.raum.laender[Live.raum.runde]],
  suche(){
    const r=Raum,d=Live.raum,k=r.karte,schon=Live.tipps(d.runde)[Stand.konto.id];
    k.stecke([]);k.ohneSchilder();k.male((id,n)=>(n.mini?'mini':'')+(n.teil!==undefined?' fremd':''));Live.rahmen();
    Live.punkt=schon?[schon.x,schon.y]:null;Live.gesendet=schon?d.runde:-1;
    if(schon)k.stecke([{x:schon.x,y:schon.y,art:'ich'}]);
    if(Live.wechsel)Ton.los();
    r.frage.replaceChildren(el('p','quiet','Wo liegt'),el('h2','',Live.land().name));
    Live.liste=Live.wahl=null;Live.info=el('p','hilfe');Live.andere=el('p','quiet klein');Live.andere.setAttribute('role','status');Live.knopf=knopf('Punkt setzen',Live.setzen);
    r.unten.replaceChildren(Live.info,Live.knopf,Live.andere);Live.setzeKnopf();
    if(r.mitTasten)r.ort.focus({preventScroll:true});
  },
  setzeKnopf(){
    const r=Raum,gesetzt=Live.gesendet===Live.raum.runde;
    Live.knopf.disabled=!Live.punkt||gesetzt;Live.knopf.hidden=gesetzt;
    Live.info.textContent=gesetzt?'Dein Punkt ist gesetzt.':Live.punkt?'Du kannst den Punkt noch verschieben.':'Tippe auf die Karte. Mit zwei Fingern oder den Tasten + und − zoomst du.';
  },
  tipp([x,y]){
    const d=Live.raum;
    if(d?.phase!=='frage'||Live.gesendet===d.runde||!Erde.ort(x,y))return;
    Live.punkt=[Math.round(x),Math.round(y)];
    Raum.karte.stecke([{x,y,art:'ich'}]);Live.setzeKnopf();
  },
  setzen(){
    const d=Live.raum,runde=d.runde;
    if(d.phase!=='frage'||Live.gesendet===runde||!Live.punkt)return;
    Live.gesendet=runde;Live.setzeKnopf();if(Live.raum.bis>Live.jetzt())Ton.gesetzt();else Ton.vorbei();
    Live.schicke();
  },
  schicke(){
    if(Live.sendet||!Live.punkt)return;
    const runde=Live.raum.runde,[x,y]=Live.punkt,{km}=Erde.weit(Live.land().id,x,y);
    Live.sendet=true;
    Live.frage({do:'live-tipp',runde,x,y,km}).then(()=>{Live.sendet=false},()=>{
      Live.sendet=false;
      if(Live.raum?.phase==='frage'&&Live.raum.runde===runde)setTimeout(()=>{if(Live.raum?.phase==='frage'&&Live.raum.runde===runde)Live.schicke()},500);
    });
  },
  antwort(){
    const r=Raum,d=Live.raum,k=r.karte,land=Live.land(),tipps=Live.tipps(d.runde),ich=tipps[Stand.konto.id];
    Live.punkt=null;if(Live.wechsel&&ich)Ton[ich.km?'daneben':'treffer']();
    k.ohneSchilder();k.male((id,n)=>(id===land.id?'richtig':n.mini?'mini':'')+(n.teil!==undefined?' fremd':''));
    const nadeln=d.wer.filter(p=>tipps[p.id]).map(p=>{const t=tipps[p.id];return {...t,p,art:p.id===Stand.konto.id?'ich':'andere',ziel:t.km?Erde.weit(land.id,t.x,t.y).ziel:null}});
    k.stecke(nadeln);
    k.schild(land.id,land.name,'gut');
    nadeln.forEach(n=>k.schild([n.x,n.y],n.art==='ich'?'Du':n.p.name,'leise',n.p.id));
    const f=rahmenVon([land],r.daten),rand=1500;
    nadeln.forEach(n=>{f[0]=Math.min(f[0],n.x);f[1]=Math.min(f[1],n.y);f[2]=Math.max(f[2],n.x);f[3]=Math.max(f[3],n.y)});
    k.zeige([f[0]-rand,f[1]-rand,f[2]+rand,f[3]+rand]);
    r.frage.replaceChildren(el('h2','',land.name),el('p','quiet',!ich?'Diesmal ohne deinen Punkt.':ich.km?`${mehr(ich.km,'1 Kilometer','Kilometer')} daneben, ${mehr(ich.punkte,'1 Punkt','Punkte')}`:`Genau im Land, ${num(ich.punkte)} Punkte`));
    Live.liste=el('ul','spieler');Live.wahl=null;
    r.unten.replaceChildren(Live.liste,el('p','hilfe',land.hilfe));
  },
  schluss(){
    const r=Raum,d=Live.raum,k=r.karte,ich=Live.ich(),beste=Math.max(...d.wer.map(p=>p.punkte)),vorn=d.wer.filter(p=>p.punkte===beste);
    k.stecke([]);k.ohneSchilder();if(Live.wechsel)Ton[vorn.includes(ich)?'sieg':'schluss']();
    const gut=new Set(d.laender.filter((id,i)=>{const t=Live.tipps(i),m=t[ich.id]?.punkte||0;return m&&Object.values(t).every(x=>x.punkte<=m)}));
    k.male((id,n)=>(d.laender.includes(id)?gut.has(id)?'sitzt':'ziel':n.mini?'mini':'')+(n.teil!==undefined?' fremd':''));
    k.zeige(d.gebiet==='welt'?WELT:rahmenVon(d.laender.map(i=>DINGE[i]),r.daten));
    d.laender.forEach(id=>k.schild(id,DINGE[id].name,'leise'));
    r.frage.replaceChildren(el('h2','',vorn.length>1?'Unentschieden':vorn[0]===ich?'Gewonnen':`${vorn[0].name} gewinnt`),el('p','quiet','Grün auf der Karte: Da war niemand näher dran als du.'));
    Live.liste=el('ul','spieler');Live.wahl=el('div','buttons');Live.info=meldung();Live.link=null;
    r.unten.replaceChildren(Live.liste,Live.wahl,Live.info);
  },

  bereit(){
    const alle=Live.raum.gebiet==='welt'?LAENDER:REGIONEN.find(r=>r.id===Live.raum.gebiet).dinge.filter(istLand);
    Live.frage({do:'live-bereit',laender:misch(alle).slice(0,AUFGABEN).map(d=>d.id)}).catch(()=>{});
  },
  // Wer dabei ist, mit Punkten oder in der Lobby mit "bereit"
  leute(){
    const d=Live.raum,ich=Live.ich(),warten=d.phase==='lobby'||d.phase==='ende';
    if(d.phase==='frage'&&Live.andere){
      const f=d.wer.filter(p=>p!==ich&&p.gesetzt).map(p=>p.name),text=f.length?`${f.join(' und ')} ${f.length>1?'haben':'hat'} schon gesetzt.`:'';
      if(Live.andere.textContent!==text)Live.andere.textContent=text;
    }
    if(!Live.liste)return;
    const neu=JSON.stringify([d.phase,d.runde,d.wer]);if(Live.liste.dataset.war===neu)return;
    const erst=!Live.liste.dataset.war;Live.liste.dataset.war=neu;
    const reihe=d.phase==='lobby'?d.wer:[...d.wer].sort((a,b)=>b.punkte-a.punkte),dazu=i=>Live.tipps(d.runde)[i]?.punkte||0;
    Live.liste.replaceChildren(...reihe.filter(p=>d.phase!=='lobby'||p.da||p===ich).map(p=>el('li',p===ich?'ich':'',
      el('span','name',p===ich?'Du':p.name),
      p.da&&warten&&(p.bereit||d.phase==='lobby')?el('span','lage '+(p.bereit?'gut':'schlecht'),p.bereit?'Bereit':'Nicht bereit'):
      el('span','quiet',warten?!p.da?'nicht da':p.siege?mehr(p.siege,'1 Sieg vorher','Siege vorher'):'':`+${num(dazu(p.id))}`),
      d.phase==='lobby'?'':el('span','fig',num(p.punkte)))));
    if(!Live.wahl)return;
    const da=d.wer.filter(p=>p.da&&p!==ich),fokus=erst||Live.wahl.contains(document.activeElement);
    const start=knopf(ich.bereit?'Warte auf die anderen':d.phase==='ende'?'Revanche':'Bereit',Live.bereit);start.disabled=ich.bereit||!da.length;
    Live.wahl.replaceChildren(...d.phase==='lobby'?da.length?[start,Live.link]:[Live.link]:[...da.length?[start]:[],knopf('Fertig',()=>history.back(),'button soft')]);
    if(fokus)Live.wahl.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    Live.info.textContent=!da.length?d.phase==='ende'?'Außer dir ist niemand mehr da.':'Wer angemeldet ist, sieht dein Duell auch auf der Startseite der Weltkarte.':'';
  },
  netz(weg){
    Live.zeile||=Object.assign(meldung(),{textContent:'Die Verbindung hakt gerade. Es geht weiter, sobald sie wieder da ist.'});
    if(!weg)Live.zeile.remove();else if(!Live.zeile.isConnected)Raum.unten.append(Live.zeile);
  },

  // Mit der Tastatur: Pfeile bewegen den Punkt, die Eingabetaste setzt ihn
  taste(e){
    const r=Raum,k=r.karte,w={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(Live.raum?.phase!=='frage')return;
    if(e.key==='Enter'&&document.activeElement===r.ort){e.preventDefault();return Live.setzen()}
    if(!w)return;
    e.preventDefault();r.ort.focus({preventScroll:true});
    const [x,y]=Live.punkt||k.mitte,s=(e.shiftKey?60:15)/k.k;
    Live.tipp([x+w[0]*s*!!Live.punkt,y+w[1]*s*!!Live.punkt]);
    const [a,b]=k.aufSchirm(...Live.punkt||k.mitte);if(a<20||b<20||a>k.b-20||b>k.h-20)k.fahre(Live.punkt,k.k);
  },
};
