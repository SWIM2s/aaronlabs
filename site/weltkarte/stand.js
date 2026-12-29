// Der Lernstand: wer hier lernt und wie gut jedes Land sitzt.
// Mit Konto liegt er auf dem Server (konto.php), dazu eine Kopie auf dem Gerät für den schnellen Start und ohne Netz.
// Ohne Konto bleibt er nur auf dem Gerät: "leute" hat dann höchstens einen Eintrag, außer auf Geräten aus der Zeit vor den Konten.
// Jedes Land steht auf einer Stufe von 0 (neu) bis 6. Nach jeder richtigen Wiederholung wird die Pause länger.
const PAUSE=[0,1,3,7,16,35,90],SITZT=3,ERSTER_TAG=20800;
const heute=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5)-ERSTER_TAG;

const Stand={
  leute:[],jetzt:'',region:'',konto:null,chef:false,
  // Die Region, in der zuletzt gelernt wurde. Dort geht es weiter
  hier(id){Stand.region=id;try{localStorage.setItem('welt-region',id)}catch{}},
  get ich(){return Stand.konto||Stand.leute.find(p=>p.id===Stand.jetzt)||Stand.leute[0]},
  stufe:id=>Stand.ich?.stand[id]?.[0]||0,
  faellig:id=>{const s=Stand.ich?.stand[id];return !!s&&s[0]>0&&s[1]<=heute()},
  // Der dritte Wert sagt, dass die Antwort zuletzt falsch war: Dann ist die Pause nur einen Tag lang
  setze(id,stufe,falsch=false){Stand.ich.stand[id]=[stufe,heute()+(falsch?1:PAUSE[stufe]),falsch];Stand.sichere()},

  neu(name){
    const id=[...crypto.getRandomValues(new Uint8Array(5))].map(n=>(n%36).toString(36)).join('');
    const p={id,name:kurz(name.trim()),stand:{}};
    Stand.leute.push(p);Stand.jetzt=id;Stand.sichere();return p;
  },

  // Richtig oder falsch bei der Wiederholung und im Test
  richtig(id){
    const s=Stand.stufe(id);
    if(Stand.faellig(id))Stand.setze(id,Math.min(6,s+1));
  },
  falsch(id){const s=Stand.stufe(id);if(s)Stand.setze(id,Math.max(1,s-2),true)},

  // Kurzform für Cookie und Link: Kennung~Name~je Eintrag "-" oder Stufe (nach einem Fehler a bis f statt 1 bis 6) und Tag, in der Reihenfolge von "order"
  packe(p){
    const name=encodeURIComponent(p.name).replace(/[!'()*~.]/g,z=>'%'+z.charCodeAt(0).toString(16).toUpperCase());
    const stand=order.map(id=>{const s=p.stand[id];return s?(s[2]?'0abcdef'[s[0]]:s[0])+grenzeTag(s[1]).toString(36).padStart(3,'0'):'-'}).join('').replace(/-+$/,'');
    return `${p.id}~${name}~${stand}`;
  },
  entpacke(text){
    try{
      const [id,name,stand='',...rest]=text.split('~');
      if(name===undefined||rest.length||!/^[0-9a-z]{1,8}$/.test(id)||!/^(-|[1-6a-f][0-9a-z]{3})*$/.test(stand))return null;
      const p={id,name:kurz(decodeURIComponent(name)),stand:{}};
      (stand.match(/-|[1-6a-f][0-9a-z]{3}/g)||[]).forEach((s,i)=>{if(s!=='-'&&order[i])p.stand[order[i]]=[parseInt(s[0],16)>6?parseInt(s[0],16)-9:+s[0],parseInt(s.slice(1),36),s[0]>'9']});
      return p;
    }catch{return null}
  },
  // Zwei Stände derselben Person: Für jedes Land zählt, was zuletzt geübt wurde. Der Server rechnet genauso (merge in konto.php)
  mische(alt,neu){
    for(const id in neu.stand){
      const a=alt.stand[id],b=neu.stand[id],wann=s=>s[1]-(s[2]?1:PAUSE[s[0]]);
      if(!a||wann(b)>wann(a)||wann(b)===wann(a)&&b[0]>a[0])alt.stand[id]=b;
    }
  },

  alles:()=>Stand.leute.map(Stand.packe).join('!'),
  sichere(){
    if(Stand.konto){Stand.offen=true;Stand.kopie(true);clearTimeout(Stand.warte);Stand.warte=setTimeout(Stand.sende,1500);return}
    try{localStorage.setItem('welt',Stand.alles());localStorage.setItem('welt-ich',Stand.jetzt)}catch{}
    clearTimeout(Stand.warte);Stand.offen=true;Stand.warte=setTimeout(Stand.cookie,1500);
  },
  // Der Server gibt den Stand als Cookie zurück, warum steht in keep.php. Ohne ihn geht es auch
  cookie(){
    if(Stand.konto)return Stand.sende();
    if(!Stand.offen)return;
    Stand.offen=false;
    if(Stand.leute.length)fetch('keep.php',{method:'POST',body:Stand.alles(),keepalive:true}).catch(()=>{});
  },
  // ---- Konto ----
  async frage(was={},mehr={}){
    const r=await fetch('konto.php',Object.keys(was).length?{method:'POST',body:new URLSearchParams(was),...mehr}:{cache:'no-store'}),d=await r.json();
    if(d.problem)throw Object.assign(new Error(d.problem),{fuerDich:true,status:r.status});
    return d;
  },
  form:p=>Stand.packe(p).split('~')[2],
  aus:({id,name,stand})=>Stand.entpacke(`${id}~${encodeURIComponent(name)}~${stand}`),
  // Die Kopie auf dem Gerät. "offen" heißt: Der Server hat noch nicht alles
  kopie(offen){try{localStorage.setItem('welt-konto',(offen?'1':'0')+Stand.packe(Stand.konto))}catch{}},
  // Holt den Stand vom Server. Was hier noch nicht gesichert ist, geht zuerst hin
  async hole(){
    const vorher=Stand.konto;
    let d;
    try{d=await Stand.frage()}catch{return}   // ohne Netz oder ohne PHP geht es mit der Kopie weiter
    Stand.chef=!!d.chef;
    if(Stand.konto!==vorher)return;
    if(!d.ich){Stand.abgelaufen=!!vorher;return}
    Stand.abgelaufen=false;
    Stand.nimm(d.ich,Stand.offen&&vorher?.id===d.ich.id);
  },
  nimm(ich,behalte=false){
    const neu=Stand.aus(ich);
    if(!neu)return;
    if(behalte)Stand.mische(neu,Stand.konto);else Stand.offen=false;
    Stand.konto=neu;Stand.kopie(Stand.offen);
    if(Stand.offen)Stand.sende();
  },
  async sende(){
    const k=Stand.konto;
    if(!k||!Stand.offen||Stand.unterwegs)return;
    clearTimeout(Stand.warte);Stand.unterwegs=true;
    const text=Stand.form(k);
    try{
      const d=await Stand.frage({do:'sichern',id:k.id,stand:text},{keepalive:true});
      if(Stand.konto!==k)return;
      if(Stand.form(k)===text)Stand.offen=false;
      Stand.mische(k,Stand.aus({...k,stand:d.stand}));Stand.kopie(Stand.offen);
    }catch(e){if(e.status===401&&Stand.konto===k){Stand.abgelaufen=true;if(!Raum.offen)zeichne()}}
    finally{Stand.unterwegs=false}
    if(Stand.offen&&!Stand.abgelaufen){clearTimeout(Stand.warte);Stand.warte=setTimeout(Stand.sende,5000)}
  },
  // Speichert, was auf diesem Gerät ohne Konto übrig ist
  gast(){
    if(!Stand.leute.length)return Stand.vergiss();
    try{localStorage.setItem('welt',Stand.alles())}catch{}
    fetch('keep.php',{method:'POST',body:Stand.alles(),keepalive:true}).catch(()=>{});
  },
  ohneKonto(){Stand.konto=null;Stand.offen=Stand.abgelaufen=false;clearTimeout(Stand.warte);try{localStorage.removeItem('welt-konto')}catch{}},
  vergiss(){try{localStorage.removeItem('welt')}catch{}document.cookie='welt=; path=/weltkarte/; max-age=0'},
  lade(){
    let text='';
    try{text=localStorage.getItem('welt')||'';Stand.jetzt=localStorage.getItem('welt-ich')||'';Stand.region=localStorage.getItem('welt-region')||''}catch{}
    const war=text;
    text||=document.cookie.match(/(?:^|; )welt=([^;]*)/)?.[1]||'';
    Stand.leute=text.split('!').map(Stand.entpacke).filter(Boolean);
    if(Stand.leute.length&&!Stand.leute.some(p=>p.id===Stand.jetzt))Stand.jetzt=Stand.leute[0].id;
    if(!war&&Stand.leute.length)Stand.sichere();
    try{const k=localStorage.getItem('welt-konto');if(k){Stand.konto=Stand.entpacke(k.slice(1));Stand.offen=!!Stand.konto&&k[0]==='1'}}catch{}
  },
};
// Höchstens 20 Zeichen, ohne halbe Emojis
const kurz=t=>[...t.toWellFormed?.()??t].slice(0,20).join('');
const grenzeTag=n=>Math.min(46655,Math.max(0,n));
addEventListener('pagehide',Stand.cookie);
document.addEventListener('visibilitychange',()=>{if(document.hidden)Stand.cookie()});
