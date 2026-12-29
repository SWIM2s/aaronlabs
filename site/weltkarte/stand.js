// Der Lernstand: wer hier lernt und wie gut jedes Land sitzt.
// Jedes Land steht auf einer Stufe von 0 (neu) bis 6. Nach jeder richtigen Wiederholung wird die Pause länger.
const PAUSE=[0,1,3,7,16,35,90],SITZT=3,ERSTER_TAG=20800;
const heute=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5)-ERSTER_TAG;

const Stand={
  leute:[],jetzt:'',region:'',
  // Die Region, in der zuletzt gelernt wurde. Dort geht es weiter
  hier(id){Stand.region=id;try{localStorage.setItem('welt-region',id)}catch{}},
  get ich(){return Stand.leute.find(p=>p.id===Stand.jetzt)||Stand.leute[0]},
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
  // Zwei Stände derselben Person: Für jedes Land zählt, was zuletzt geübt wurde
  vereine(neu){
    const alt=Stand.leute.find(p=>p.id===neu.id);
    if(!alt){Stand.leute.push(neu)}
    else for(const id in neu.stand){
      const a=alt.stand[id],b=neu.stand[id],wann=s=>s[1]-(s[2]?1:PAUSE[s[0]]);
      if(!a||wann(b)>wann(a)||wann(b)===wann(a)&&b[0]>a[0])alt.stand[id]=b;
    }
    Stand.jetzt=neu.id;Stand.sichere();
  },

  alles:()=>Stand.leute.map(Stand.packe).join('!'),
  sichere(){
    try{localStorage.setItem('welt',Stand.alles());localStorage.setItem('welt-ich',Stand.jetzt)}catch{}
    clearTimeout(Stand.warte);Stand.offen=true;Stand.warte=setTimeout(Stand.cookie,1500);
  },
  // Der Server gibt den Stand als Cookie zurück, warum steht in keep.php. Ohne ihn geht es auch
  cookie(){
    if(!Stand.offen)return;
    Stand.offen=false;
    if(Stand.leute.length)fetch('keep.php',{method:'POST',body:Stand.alles(),keepalive:true}).catch(()=>{});
  },
  vergiss(){try{localStorage.removeItem('welt')}catch{}document.cookie='welt=; path=/weltkarte/; max-age=0'},
  lade(){
    let text='';
    try{text=localStorage.getItem('welt')||'';Stand.jetzt=localStorage.getItem('welt-ich')||'';Stand.region=localStorage.getItem('welt-region')||''}catch{}
    const war=text;
    text||=document.cookie.match(/(?:^|; )welt=([^;]*)/)?.[1]||'';
    Stand.leute=text.split('!').map(Stand.entpacke).filter(Boolean);
    if(Stand.leute.length&&!Stand.leute.some(p=>p.id===Stand.jetzt))Stand.jetzt=Stand.leute[0].id;
    if(!war&&Stand.leute.length)Stand.sichere();
  },
};
// Höchstens 20 Zeichen, ohne halbe Emojis
const kurz=t=>[...t.toWellFormed?.()??t].slice(0,20).join('');
const grenzeTag=n=>Math.min(46655,Math.max(0,n));
addEventListener('pagehide',Stand.cookie);
document.addEventListener('visibilitychange',()=>{if(document.hidden)Stand.cookie()});
