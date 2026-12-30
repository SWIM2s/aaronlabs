// Mitteilungen auf diesem Gerät: Jemand lädt zum Live-Duell ein, auch wenn die Seite zu ist.
// Der Browser holt sich dafür eine Adresse beim Dienst seines Herstellers, der Server (../admin/push.php) schickt dorthin, /sw.js zeigt es an.
const Push={
  geht:'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window,
  // iPhone und iPad können das nur, wenn die Seite auf dem Home-Bildschirm liegt. iPads geben sich als Mac aus
  apfel:(/iPhone|iPod|iPad/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)&&!navigator.standalone,
  an:false,info:null,

  // Für wen auf diesem Gerät eingeschaltet ist. Wer sich hier danach anmeldet, wird erst gefragt
  wem(id){try{if(id===undefined)return localStorage.getItem('welt-push')||'';id?localStorage.setItem('welt-push',id):localStorage.removeItem('welt-push')}catch{}return ''},
  abo:async()=>(await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription(),
  sende(abo,mehr={}){
    const {endpoint,keys}=abo.toJSON();
    return Stand.frage({do:'push-an',id:Stand.konto.id,to:endpoint,p256dh:keys.p256dh,auth:keys.auth,...mehr});
  },
  schluessel:()=>Uint8Array.from(atob(Stand.push.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),

  // Beim Öffnen: Ist es hier noch an? Der Server erfährt es noch einmal, denn nach dem Abmelden schickt er nichts mehr
  async pruefe(){
    if(Push.geht&&Stand.push&&Stand.konto&&!Stand.abgelaufen)try{
      const id=Stand.konto.id,abo=Notification.permission==='granted'&&Push.wem()===id&&await Push.abo();
      Push.an=!!abo;
      if(abo)await Push.sende(abo);
    }catch(e){if(e.fuerDich)Push.an=false}   // ohne Netz bleibt es an
    Push.zeige();
  },
  async schalteAn(){
    // Safari verlangt, dass die Frage direkt auf das Tippen folgt
    if(await Notification.requestPermission()!=='granted')return;
    await navigator.serviceWorker.register('/sw.js');
    const da=await navigator.serviceWorker.ready;
    await(await da.pushManager.getSubscription())?.unsubscribe();   // eine alte Adresse kann zu einem anderen Schlüssel gehören
    const abo=await da.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Push.schluessel()});
    try{await Push.sende(abo,{neu:1})}catch(e){abo.unsubscribe().catch(()=>{});throw e}
    Push.wem(Stand.konto.id);Push.an=true;
  },
  async schalteAus(){
    const abo=await Push.abo();
    if(abo){await Stand.frage({do:'push-aus',id:Stand.konto.id,to:abo.endpoint});await abo.unsubscribe()}
    Push.wem('');Push.an=false;
  },

  zeige(){
    const ort=$('push'),zu=Push.geht&&Notification.permission==='denied',wie=!Stand.konto||Stand.abgelaufen||!Stand.push?'':Push.geht?Push.an&&!zu?'an':zu?'zu':'aus':Push.apfel?'apfel':'';
    ort.hidden=!wie;
    if(ort.dataset.war===wie)return;
    const fokus=ort.contains(document.activeElement);
    ort.dataset.war=wie;ort.replaceChildren();Push.info=meldung();
    if(!wie)return;
    const satz={
      an:'Mitteilungen sind auf diesem Gerät an. Du erfährst, wenn dich jemand zum Live-Duell einlädt.',
      aus:'Auf Wunsch bekommst du eine Mitteilung, wenn dich jemand zum Live-Duell einlädt, auch wenn diese Seite zu ist. Sie kommt verschlüsselt über den Hersteller deines Browsers, und die anderen Eingeladenen sehen, dass du so erreichbar bist.',
      zu:'Mitteilungen sind für diese Seite gesperrt. Erlaube sie in den Einstellungen deines Geräts, dann kannst du sie hier einschalten.',
      apfel:'Einladungen als Mitteilung gibt es auf iPhone und iPad nur in der App: Tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Öffne die Weltkarte von dort und schalte die Mitteilungen an dieser Stelle ein.',
    }[wie];
    ort.append(el('p','quiet klein',satz));
    if(wie==='an'||wie==='aus'){
      const b=knopf(wie==='an'?'Ausschalten':'Mitteilungen einschalten',async()=>{
        b.disabled=true;Push.info.textContent='';
        try{await(wie==='an'?Push.schalteAus():Push.schalteAn())}catch(e){console.error(e);Push.info.textContent=fehlertext(e)}
        b.disabled=false;Push.zeige();
      },wie==='an'?'text':'button line');
      ort.append(b);if(fokus)b.focus({preventScroll:true});
    }
    ort.append(Push.info);
  },
};

// Jemand hat auf eine Mitteilung getippt, während die Seite offen war
if(Push.geht)navigator.serviceWorker.addEventListener('message',e=>{
  const raum=/^\/weltkarte\/#live=([0-9a-f]{8}r)$/.exec(e.data?.open||'')?.[1];
  if(raum)Promise.all([erste,lab.data('karte.json?v=2')]).then(()=>mitKonto(()=>Live.betrete({do:'live-rein',raum},Raum.lauf),raum));
});
