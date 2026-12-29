// Die Startseite: die eigene Weltkarte, der Weg durch die Regionen, Duell und Personen
const {el,num}=lab,$=id=>document.getElementById(id);
const WELT=[-15800,-9900,18300,6800];
let karte,offeneRegion;

const knopf=(text,tun,art='button')=>{const b=el('button',art,text);b.type='button';b.onclick=tun;return b};
const klasse=(id,n)=>{const s=id&&n.teil===undefined?Stand.stufe(id):0;return (n.teil!==undefined?'fremd ':'')+(s>=SITZT?'sitzt':s?'uebt':n.mini?'mini':'')+(id&&id===gewaehlt&&n.teil===undefined?' an':'')};
let gewaehlt='';

const faellige=()=>order.map(id=>DINGE[id]).filter(d=>Stand.faellig(d.id));
const offenIn=s=>s.dinge.filter(d=>!Stand.stufe(d.id));
// Was als Nächstes dran ist: erst Wiederholungen, dann der nächste Schritt
function naechstes(){
  const f=faellige();
  if(f.length){const n=f.slice(0,25);return {text:n.length===1?'Ein Land wiederholen':`${num(n.length)} wiederholen`,tun:()=>wiederhole(n)}}
  return naechsterSchritt();
}
function naechsterSchritt(){
  const offen=SCHRITTE.filter(s=>offenIn(s).length),hier=offen.filter(s=>s.region.id===Stand.region),s=(hier.length?hier:offen).find(s=>offenIn(s).length<s.dinge.length)||hier[0]||offen[0];
  return s&&{text:`Lernen: ${s.name}`,tun:()=>lerne(offenIn(s)),schritt:s};
}
// Vor dem ersten Mal fragt die Seite nach dem Namen
const mitPerson=tun=>()=>Stand.ich?tun():neuePerson(tun,true);

function zeichne(){
  const n=naechstes(),s=naechsterSchritt(),f=faellige().length,knoepfe=[];
  if(!Stand.ich)knoepfe.push(knopf('Loslegen',mitPerson(()=>naechstes().tun())),knopf('Duell starten',()=>$('duell').click(),'button soft'));
  else if(n){knoepfe.push(knopf(n.text,n.tun));if(f&&s)knoepfe.push(knopf(s.text,s.tun,'button soft'))}
  $('los').replaceChildren(...knoepfe);
  if(Stand.ich)$('satz').textContent=f?`Heute ${f===1?'ist ein Eintrag':`sind ${num(f)} Einträge`} dran. Kurz wiederholen, dann bleibt es im Kopf.`:
    s?'Für heute ist alles wiederholt. Zeit für etwas Neues.':'Du hast alles gelernt. Komm wieder, wenn die nächste Wiederholung dran ist.';
  const p=Stand.ich;$('wer').hidden=!p;
  if(p)$('wer').replaceChildren(p.name?`Du lernst als ${p.name}. `:'',knopf(p.name?'Wechseln':'Person wechseln',()=>personen(),'text'));

  const stufen=LAENDER.map(d=>Stand.stufe(d.id)),sitzt=stufen.filter(s=>s>=SITZT).length,uebt=stufen.filter(s=>s&&s<SITZT).length;
  $('n-sitzt').textContent=num(sitzt);$('n-uebt').textContent=num(uebt);$('n-neu').textContent=num(197-sitzt-uebt);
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
    kopf.append(bild,el('span','titel',el('span','fig',r.name),el('span','quiet',sitzt===n?'Alle sitzen':uebt+sitzt?`${sitzt} von ${n} sitzen, ${uebt} in Arbeit`:r.id==='ueberblick'?'7 Kontinente, 5 Ozeane':`${n} Länder`)),balken);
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
  $('info').replaceChildren(el('div','',el('h3','',d.name),el('p','quiet',`Hauptstadt: ${d.stadt}`),el('p','',d.hilfe)),zu);$('info').hidden=false;
}
function schliesseInfo(){gewaehlt='';$('info').hidden=true;karte.ohneSchilder();karte.male(klasse);karte.zeige(WELT)}

// ---- Personen und Lernstand ----
function dialog(titel,...inhalt){
  const d=$('dialog'),zu=knopf('',()=>d.close(),'zu');zu.setAttribute('aria-label','Schließen');
  zu.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const h=el('h3','',titel);h.id='dialog-h';
  d.replaceChildren(el('div','dialogkopf',h,zu),...inhalt);if(!d.open)d.showModal();
}
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))$('dialog').close()});

function neuePerson(danach,erste){
  const feld=el('input'),form=el('form','tippen',feld,el('button','button',danach?'Loslegen':'Anlegen'));
  feld.maxLength=20;feld.autocomplete='off';feld.setAttribute('aria-label','Name');feld.placeholder='Dein Name';
  form.onsubmit=e=>{e.preventDefault();Stand.neu(feld.value);offeneRegion=undefined;$('dialog').close();zeichne();danach?.()};
  dialog(erste?'Wer lernt hier?':'Neue Person',el('p','quiet','Der Name steht nur bei deinem Lernstand und im Duell. Du kannst das Feld auch leer lassen.'),form);
  feld.focus();
}
function personen(){
  if(!Stand.ich)return neuePerson(null,true);
  const info=el('p','quiet klein');info.setAttribute('role','status');
  const liste=el('ul','leute',...Stand.leute.map(p=>{
    const sitzt=LAENDER.filter(d=>p.stand[d.id]?.[0]>=SITZT).length,hier=p===Stand.ich;
    const b=knopf('',()=>{Stand.jetzt=p.id;Stand.sichere();offeneRegion=undefined;$('dialog').close();zeichne()},'person');
    b.append(el('span','fig',p.name||'Ohne Namen'),el('span','quiet',hier?`lernt gerade, ${sitzt} sitzen`:`${sitzt} sitzen`));if(hier)b.setAttribute('aria-current','true');
    return el('li','',b);
  }));
  const loeschen=knopf('Diesen Lernstand löschen',()=>{
    if(loeschen.dataset.sicher){Stand.leute=Stand.leute.filter(p=>p!==Stand.ich);Stand.jetzt=Stand.leute[0]?.id||'';Stand.sichere();if(!Stand.leute.length){Stand.offen=true;Stand.vergiss()}location.reload();return}
    loeschen.dataset.sicher=1;loeschen.textContent=`Wirklich alles von ${Stand.ich.name||'dieser Person'} löschen?`;
  },'text');
  const teilen=knopf('Auf ein anderes Gerät bringen',()=>teile('Mein Lernstand für die Weltkarte:',`${location.origin+location.pathname}#stand=${Stand.packe(Stand.ich)}`,info),'button soft');
  dialog('Wer lernt?',liste,
    ...Stand.leute.length<4?[knopf('Neue Person',()=>neuePerson(),'button line')]:[],
    el('div','geraet',el('p','quiet','Dein Lernstand bleibt auf diesem Gerät. Mit einem Link nimmst du den Stand von heute auf ein anderes mit.'),teilen,info,loeschen));
}

// ---- Links: ein Duell oder ein Lernstand ----
function link(){
  const [,was,wert]=location.hash.match(/^#(duell|stand)=(.+)$/)||[];
  const weg=()=>history.replaceState(null,'',location.pathname);
  if(was==='duell'){
    const [gebiet,saat,punkte,zeit,...name]=wert.split('.');let wer='';
    try{wer=kurz(decodeURIComponent(name.join('.')))}catch{}
    if(!(gebiet==='welt'||REGIONEN.some(r=>r.id===gebiet&&r.id!=='ueberblick'))||![saat,punkte,zeit].every(n=>/^\d{1,6}$/.test(n))||+punkte>AUFGABEN)return weg();
    $('auf').hidden=true;$('ruf').hidden=false;
    $('ruf-wer').textContent=wer?`${wer} fordert dich heraus`:'Du wirst herausgefordert';
    $('ruf-was').textContent=`Zehn Länder aus ${gebietName(gebiet)}. Vorgelegt sind ${punkte} von ${AUFGABEN} in ${uhr(+zeit)}. Finde sie auf der Karte, die Uhr läuft ab dem Start.`;
    const zurueck=()=>{weg();$('auf').hidden=false;$('ruf').hidden=true};
    $('ruf-ab').onclick=zurueck;
    $('ruf-an').onclick=mitPerson(()=>{zurueck();duelliere(gebiet,+saat,{name:wer,punkte:+punkte,zeit:+zeit})});
  }else if(was==='stand'){
    const p=Stand.entpacke(wert);weg();if(!p)return;
    const n=Object.keys(p.stand).length,da=Stand.leute.some(x=>x.id===p.id);
    if(!da&&Stand.leute.length>=4)return dialog('Kein Platz mehr',el('p','quiet','Auf diesem Gerät lernen schon vier Personen. Lösche zuerst einen Lernstand und öffne den Link dann noch einmal.'));
    dialog(p.name?`Lernstand von ${p.name}`:'Lernstand übernehmen',el('p','quiet',`${n===1?'Ein Eintrag ist':`${n} Einträge sind`} gelernt oder in Arbeit. ${da?'Das wird mit dem Stand auf diesem Gerät zusammengeführt.':'Du kannst hier damit weiterlernen.'}`),
      el('div','buttons',knopf('Übernehmen',()=>{Stand.vereine(p);offeneRegion=undefined;$('dialog').close();zeichne()}),knopf('Nicht übernehmen',()=>$('dialog').close(),'button soft')));
  }
}

// ---- Start ----
let daten,gebiet='welt';
Stand.lade();
$('gebiete').append(...[['welt','Ganze Welt'],...REGIONEN.slice(1).map(r=>[r.id,r.name])].map(([id,name])=>{
  const r=el('input'),l=el('label','',r,el('span','',name));Object.assign(r,{type:'radio',name:'gebiet',value:id,checked:id==='welt'});r.onchange=()=>{gebiet=id};return l;
}));
$('stand').onclick=()=>personen();
zeichne();
lab.data('karte.json?v=1').then(d=>{
  daten=d;karte=new Karte($('karte'),d,{tipp:ansehen});karte.zeige(WELT,false);
  Raum.bau(d);zeichne();link();addEventListener('hashchange',link);
  $('duell').onclick=mitPerson(()=>duelliere(gebiet,neueSaat()));
  document.querySelectorAll('[data-test]').forEach(b=>{b.onclick=mitPerson(()=>teste(LAENDER,b.dataset.test))});
}).catch(e=>{console.error(e);$('problem').hidden=false});
