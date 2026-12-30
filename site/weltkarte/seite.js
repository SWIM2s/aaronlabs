// Die Startseite: die eigene Weltkarte, der Weg durch die Regionen, Duell und Personen
const {el,num}=lab,$=id=>document.getElementById(id);
const WELT=[-15800,-9900,18300,6800];
let karte,offeneRegion;

const knopf=(text,tun,art='button')=>{const b=el('button',art,text);b.type='button';b.onclick=tun;return b};
const klasse=(id,n)=>{const s=id&&n.teil===undefined?Stand.stufe(id):0;return (n.teil!==undefined?'fremd ':'')+(s>=SITZT?'sitzt':s?'uebt':n.mini?'mini':'')+(id&&id===gewaehlt&&n.teil===undefined?' an':'')};
let gewaehlt='';

const faellige=()=>Object.values(DINGE).filter(d=>Stand.faellig(d.id));
const offenIn=s=>s.dinge.filter(d=>!Stand.stufe(d.id));
// Was als Nächstes dran ist: erst Wiederholungen, dann der nächste Schritt
function naechstes(){
  const f=faellige();
  if(f.length){const n=f.slice(0,25);return {text:n.length===1?'Einmal wiederholen':`${num(n.length)} wiederholen`,tun:()=>wiederhole(n)}}
  return naechsterSchritt();
}
function naechsterSchritt(){
  const offen=SCHRITTE.filter(s=>offenIn(s).length),hier=offen.filter(s=>s.region.id===Stand.region),s=(hier.length?hier:offen).find(s=>offenIn(s).length<s.dinge.length)||hier[0]||offen[0];
  return s&&{text:`Lernen: ${s.name}`,tun:()=>lerne(offenIn(s)),schritt:s};
}
// Ohne Konto entsteht beim ersten Mal ein Lernstand auf dem Gerät
const mitPerson=tun=>()=>{Stand.ich||Stand.neu('');tun()};

function zeichne(){
  const n=naechstes(),s=naechsterSchritt(),f=faellige().length,knoepfe=[];
  if(!Stand.ich)knoepfe.push(knopf('Loslegen',mitPerson(()=>naechstes().tun())));
  else if(n){knoepfe.push(knopf(n.text,n.tun));if(f&&s)knoepfe.push(knopf(s.text,s.tun,'button soft'))}
  $('los').replaceChildren(...knoepfe);
  if(Stand.ich)$('satz').textContent=f?`Heute ${f===1?'ist ein Eintrag':`sind ${num(f)} Einträge`} dran. Kurz wiederholen, dann bleibt es im Kopf.`:
    s?'Für heute ist alles wiederholt. Zeit für etwas Neues.':'Du hast alles gelernt. Komm wieder, wenn die nächste Wiederholung dran ist.';

  const stufen=LAENDER.map(d=>Stand.stufe(d.id)),sitzt=stufen.filter(s=>s>=SITZT).length,uebt=stufen.filter(s=>s&&s<SITZT).length;
  $('n-sitzt').textContent=num(sitzt);$('n-uebt').textContent=num(uebt);$('n-neu').textContent=num(LAENDER.length-sitzt-uebt);
  karte?.male(klasse);
  regionen(s?.schritt);
}

function regionen(naechster){
  if(offeneRegion===undefined)offeneRegion=(naechster||SCHRITTE[0]).region.id;
  $('regionen').replaceChildren(...REGIONEN.map(r=>{
    const n=r.dinge.length,sitzt=r.dinge.filter(d=>Stand.stufe(d.id)>=SITZT).length,uebt=r.dinge.filter(d=>Stand.stufe(d.id)).length-sitzt,auf=offeneRegion===r.id;
    const kopf=knopf('',()=>{offeneRegion=auf?'':r.id;zeichne();document.querySelector(`[aria-controls="r-${r.id}"]`).focus()},'region');
    kopf.setAttribute('aria-expanded',auf);kopf.setAttribute('aria-controls','r-'+r.id);
    const bild=el('span','bild');
    if(daten){ // Der Umriss nimmt seine Farben von der großen Karte oben
      const [a,b,c,d]=r.id==='ueberblick'?WELT:rahmenVon(r.dinge,daten),rand=Math.max(c-a,d-b)*.04;
      bild.innerHTML=`<svg viewBox="${a-rand} ${b-rand} ${c-a+rand*2} ${d-b+rand*2}" stroke-width="${Math.max(c-a,d-b)/(r.id==='ueberblick'?320:130)}" aria-hidden="true">${r.id==='ueberblick'?'<use href="#land"/>':r.dinge.map(d=>`<use href="#l-${d.id}"/>`).join('')}</svg>`;
    }
    const balken=el('span','balken',el('i','sitzt'),el('i','uebt'));balken.children[0].style.flexGrow=sitzt;balken.children[1].style.flexGrow=uebt;balken.append(el('i'));balken.children[2].style.flexGrow=n-sitzt-uebt;
    kopf.append(bild,el('span','titel',el('span','fig',r.name),el('span','quiet',sitzt===n?'Alle sitzen':uebt+sitzt?`${sitzt} von ${n} sitzen, ${uebt} in Arbeit`:r.id==='ueberblick'?'7 Kontinente, 5 Ozeane':[`${r.dinge.filter(istLand).length} Länder`,mehr(r.dinge.filter(istGebiet).length,'1 Gebiet','Gebiete')].filter(t=>!t.startsWith('0')).join(', '))),balken);
    const pfeil=el('span','pfeil');pfeil.innerHTML='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>';kopf.append(pfeil);
    const innen=el('div','innen');innen.id='r-'+r.id;innen.hidden=!auf;
    if(auf){
      innen.append(el('ol','schritte',...r.schritte.map(s=>{
        const offen=offenIn(s),neu=offen.length===s.dinge.length,b=knopf(!offen.length?'Üben':neu?'Lernen':'Weiter',mitPerson(()=>offen.length?lerne(offenIn(s)):wiederhole(s.dinge)),'button line');
        b.setAttribute('aria-label',`${s.name}: ${b.textContent}`);
        return el('li',s===naechster?'dran':'',el('div','',el('h3','',s.name),el('p','quiet',s.dinge.map(d=>d.name).join(', '))),b);
      })),el('div','pruefung',el('p','quiet',`Schon alles bekannt? Der Test fragt jeden der ${n} Namen einmal.`),
        el('div','buttons',knopf('Test auf der Karte',mitPerson(()=>teste(r.dinge,'finden')),'button line'),knopf('Test mit Eintippen',mitPerson(()=>teste(r.dinge,'tippen')),'button line'))));
    }
    return el('div','reihe',kopf,innen);
  }));
}

// Ein Land auf der großen Karte ansehen
function ansehen(treffer){
  const t=treffer[0],d=DINGE[t?.id];
  if(!d||d.id.startsWith('c-')||d.id===gewaehlt)return schliesseInfo();
  gewaehlt=d.id;karte.male(klasse);
  karte.ohneSchilder();
  const [,,a,b,c,e]=daten.dinge[d.id],weit=Math.max(c-a,e-b,1500)*1.5;
  karte.zeige([(a+c)/2-weit,(b+e)/2-weit/2,(a+c)/2+weit,(b+e)/2+weit/2]);
  karte.schild(d.id,d.name);
  const zu=knopf('Ganze Welt',schliesseInfo,'button line');
  $('info').replaceChildren(el('div','',el('h3','',d.name),el('p','quiet',d.stadt?`Hauptstadt: ${d.stadt}`:'Gebiet'),el('p','',d.hilfe)),zu);$('info').hidden=false;
}
function schliesseInfo(){gewaehlt='';$('info').hidden=true;karte.ohneSchilder();karte.male(klasse);karte.zeige(WELT)}

// ---- Konto ----
function dialog(titel,...inhalt){
  const d=$('dialog'),zu=knopf('',()=>d.close(),'zu');zu.setAttribute('aria-label','Schließen');
  zu.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const h=el('h3','',titel);h.id='dialog-h';
  d.replaceChildren(el('div','dialogkopf',h,zu),...inhalt);if(!d.open)d.showModal();
}
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))$('dialog').close()});
const meldung=()=>{const p=el('p','quiet klein');p.setAttribute('role','status');return p};
const fehlertext=e=>e.fuerDich?e.message:'Das hat gerade nicht geklappt. Prüfe deine Verbindung und versuch es noch einmal.';

// Anmelden, Konto anlegen und das Profil gibt es nur unter /signin/. Der Weg dorthin steht oben auf jeder Seite, hier nur, wenn es ohne Konto nicht weitergeht
function anmelden(satz){
  const weg=(text,ziel,art)=>{const a=el('a',art,text);a.href=ziel;return a};
  dialog('Anmelden',el('p','quiet',typeof satz==='string'?satz:'Du bist nicht mehr angemeldet.'),
    el('div','buttons',weg('Anmelden','/signin/?to=/weltkarte/','button'),weg('Konto anlegen','/signin/?up&to=/weltkarte/','button soft')));
}
// Nach dem Anmelden: Wurde auf diesem Gerät schon ohne Konto gelernt? Die Frage kommt für jedes Konto einmal
function uebernehmen(){
  const k=Stand.konto,alt=Stand.leute.filter(p=>Object.keys(p.stand).length),merk='welt-gefragt';
  let schon='';try{schon=localStorage.getItem(merk)}catch{}
  if(!k||Stand.abgelaufen||!alt.length||schon===k.id||$('dialog').open)return false;
  const fertig=()=>{try{localStorage.setItem(merk,k.id)}catch{}$('dialog').close();wartet()};
  const nimm=p=>{Stand.mische(Stand.konto,p);Stand.sichere();Stand.leute=Stand.leute.filter(x=>x!==p);Stand.gast();offeneRegion=undefined;zeichne();fertig()};
  dialog(`Hallo ${k.name}`,el('p','quiet','Auf diesem Gerät wurde schon ohne Konto gelernt. Warst du das? Dann kommt es in dein Konto.'),
    el('div','buttons',...alt.map(p=>{const n=Object.keys(p.stand).length;return knopf(alt.length>1?`${p.name||'Ohne Namen'}, ${mehr(n,'1 Eintrag','Einträge')}`:'Ja, übernehmen',()=>nimm(p),'button')}),knopf('Nein',fertig,'button soft')));
  return true;
}
// Ein Live-Duell aus einem Link, für das erst ein Konto nötig war
const RAUM='welt-raum';
function wartet(){
  let raum='';try{raum=sessionStorage.getItem(RAUM)||'';if(Stand.konto&&!Stand.abgelaufen)sessionStorage.removeItem(RAUM)}catch{}
  if(raum&&Stand.konto&&!Stand.abgelaufen)Live.versuche(()=>Live.rein(raum));
}

// Live spielen geht nur mit Konto, damit alle einen Namen haben. raum: das Duell aus einem Link, für nach dem Anmelden
function mitKonto(tun,raum=''){
  if(Stand.konto&&!Stand.abgelaufen)return Live.versuche(tun);
  try{raum?sessionStorage.setItem(RAUM,raum):sessionStorage.removeItem(RAUM)}catch{}
  anmelden(raum?'Du bist zu einem Live-Duell eingeladen. Melde dich an, dann geht es los.':'Für ein Live-Duell brauchen alle ein Konto.');
}

// ---- Links: ein Duell, ein Live-Duell oder eine Einladung ----
function link(){
  const [,was,wert]=location.hash.match(/^#(duell|duell12|einladung|live)=(.+)$/)||[];
  const weg=()=>history.replaceState(null,'',location.pathname);
  if(was==='duell'||was==='duell12'){
    const von=was==='duell'?10:AUFGABEN;   // Links von früher haben zehn Länder
    const [gebiet,saat,punkte,zeit,...name]=wert.split('.');let wer='';
    try{wer=kurz(decodeURIComponent(name.join('.')))}catch{}
    if(!(gebiet==='welt'||REGIONEN.some(r=>r.id===gebiet&&r.id!=='ueberblick'))||![saat,punkte,zeit].every(n=>/^\d{1,6}$/.test(n))||+punkte>von)return weg();
    $('auf').hidden=true;$('ruf').hidden=false;
    $('ruf-wer').textContent=wer?`${wer} fordert dich heraus`:'Du wirst herausgefordert';
    $('ruf-was').textContent=`${von===10?'Zehn':'Zwölf'} Länder aus ${gebietName(gebiet)}. Vorgelegt sind ${punkte} von ${von} in ${uhr(+zeit)}. Finde sie auf der Karte, die Uhr läuft ab dem Start.`;
    const zurueck=()=>{weg();$('auf').hidden=false;$('ruf').hidden=true};
    $('ruf-ab').onclick=zurueck;
    $('ruf-an').onclick=mitPerson(()=>{zurueck();duelliere(gebiet,+saat,{name:wer,punkte:+punkte,zeit:+zeit,von})});
  }else if(was==='live'){
    weg();if(/^[0-9a-f]{8}r$/.test(wert))erste.then(()=>mitKonto(()=>Live.rein(wert),wert));   // erst dann ist sicher, wer angemeldet ist
  }else if(was==='einladung'&&/^[0-9a-f]{48}$/.test(wert))location.replace('/signin/?de#invite='+wert);   // Links von früher
}

// ---- Start ----
let daten,gebiet='welt';
Stand.lade();
$('gebiete').append(...[['welt','Ganze Welt'],...REGIONEN.slice(1).map(r=>[r.id,r.name])].map(([id,name])=>{
  const r=el('input'),l=el('label','',r,el('span','',name));Object.assign(r,{type:'radio',name:'gebiet',value:id,checked:id==='welt'});r.onchange=()=>{gebiet=id};return l;
}));
zeichne();
const auffrischen=()=>Stand.hole().then(()=>{Push.pruefe();if(!Raum.offen){zeichne();Live.schau()}});
const erste=auffrischen();
// Wer am Handy weitergelernt hat, sieht das am Laptop, sobald die Seite wieder nach vorne kommt
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;Live.wach=Date.now();if(!Raum.offen)return auffrischen();
  // Im Duell sofort nachfragen, was inzwischen lief
  Raum.lauf?.live&&Live.raum&&!Live.aus?Live.plan(0):Live.puls()});
setInterval(Live.puls,5000);
for(const art of ['pointerdown','keydown','scroll'])addEventListener(art,()=>{const lang=Date.now()-Live.wach>9e5;Live.wach=Date.now();if(lang)Live.puls()},{passive:true,capture:true});
lab.data('karte.json?v=2').then(d=>{
  daten=d;karte=new Karte($('karte'),d,{tipp:ansehen});karte.zeige(WELT,false);
  Raum.bau(d);zeichne();link();erste.then(()=>uebernehmen()||wartet());addEventListener('hashchange',link);
  $('live').onclick=()=>mitKonto(()=>Live.neu(gebiet));
  $('duell').onclick=mitPerson(()=>duelliere(gebiet,neueSaat()));
  document.querySelectorAll('[data-test]').forEach(b=>{b.onclick=mitPerson(()=>teste(LAENDER,b.dataset.test))});
}).catch(e=>{console.error(e);$('problem').hidden=false});
