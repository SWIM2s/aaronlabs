/* Preview only: lets Aaron try colours and fonts on the page. Remove once a style is chosen.
   The choice is remembered in this browser only. */
{
const LOOKS=[['calm','Calm','Light, quiet, lots of space',{scheme:'leaf',type:'wide',mode:'light'}],['bold','Bold','Dark, loud, one big number',{scheme:'lime',type:'heavy',mode:'dark'}]];
const SCHEMES=[['leaf','Leaf + Cobalt','#F8F6EF','#B4DC8C','#2B3FF2'],['lime','Lime + Apricot','#F7F6F1','#B4F084','#FFB067'],['fern','Fern + Apricot','#FAF6EE','#2F7A52','#F2A35E'],['pistachio','Pistachio + Plum','#F9F6EF','#C4DFAC','#7A2E62'],['mint','Mint + Lilac','#F8F6F1','#8EDDB4','#A78BF5'],['pine','Pine + Coral','#F9F5EC','#1E5B49','#FF7F66']];
const TYPES=[['wide','Wide','500 1.1rem "Mona Sans"','118%'],['heavy','Heavy','800 1.1rem "Mona Sans"','104%'],['funnel','Soft','500 1.15rem "Funnel Display"','100%'],['geist','Precise','500 1.12rem "Geist"','100%'],['serif','Editorial','400 1.4rem "Instrument Serif"','100%'],['bold','Chunky','740 1.05rem "Anybody"','118%']];
const MODES=[['light','Light'],['dark','Dark']];
const root=document.documentElement,KEY='aaronlab-style-2',LISTS={look:LOOKS,scheme:SCHEMES,type:TYPES,mode:MODES};
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
// A link such as ?look=bold opens that direction
const asked=LOOKS.find(o=>o[0]===new URLSearchParams(location.search).get('look'));if(asked)saved={look:asked[0],...asked[3]};
for(const k in LISTS)if(LISTS[k].some(o=>o[0]===saved[k]))root.dataset[k]=saved[k];

addEventListener('DOMContentLoaded',()=>{
  const el=(t,p={},...c)=>{const n=Object.assign(document.createElement(t),p);n.append(...c);return n};
  const pick=el('p',{className:'pick'});
  const say=()=>{const n=k=>LISTS[k].find(o=>o[0]===root.dataset[k])[1];pick.replaceChildren('Showing ',el('b',{textContent:LOOKS.some(o=>o[0]===root.dataset.look&&Object.entries(o[3]).every(([k,v])=>root.dataset[k]===v))?n('look'):`${n('look')} with ${n('scheme')}, ${n('type')}, ${n('mode')}`}))};
  const set=(k,v)=>{root.dataset[k]=v;
    if(k==='look')for(const[a,b]of Object.entries(LOOKS.find(o=>o[0]===v)[3])){root.dataset[a]=b;box.querySelector(`[name=sw-${a}][value=${b}]`).checked=true}
    say();try{localStorage.setItem(KEY,JSON.stringify({...root.dataset}))}catch{}};
  const group=(k,title,face)=>{const row=el('div',{className:'row'});
    for(const o of LISTS[k]){const i=el('input',{type:'radio',name:'sw-'+k,value:o[0],checked:root.dataset[k]===o[0]});i.addEventListener('change',()=>set(k,o[0]));row.append(el('label',{},i,...face(o)))}
    const f=el('fieldset',{},el('legend',{textContent:title}),row);if(k==='mode'||k==='look')row.classList.add('modes');return f};
  const close=el('button',{type:'button',textContent:'Close'});
  const open=el('button',{type:'button',id:'sw-open'},el('i'),el('i'),'Try styles');
  const box=el('section',{id:'sw',hidden:true},el('div',{className:'top'},el('b',{textContent:'Try styles'}),close),
    group('look','Direction',o=>[el('span',{},el('b',{textContent:o[1]}),el('small',{textContent:o[2]}))]),pick,
    el('details',{},el('summary',{textContent:'Mix your own colours and fonts'}),group('scheme','Colours',o=>{const d=el('span',{className:'dots'});o.slice(2).forEach(c=>{const i=el('i');i.style.background=c;d.append(i)});return[d,o[1]]}),
    group('type','Fonts',o=>{const s=el('span',{textContent:o[1]});s.style.font=o[2];s.style.fontStretch=o[3];return[s]}),
    group('mode','Light or dark',o=>[o[1]])));
  box.setAttribute('aria-label','Try styles');open.setAttribute('aria-expanded','false');
  const show=v=>{box.hidden=!v;root.classList.toggle('sw-on',v);open.hidden=v;open.setAttribute('aria-expanded',v);(v?box.querySelector('input:checked'):open).focus({preventScroll:true})};
  open.addEventListener('click',()=>show(true));close.addEventListener('click',()=>show(false));
  box.addEventListener('keydown',e=>{if(e.key==='Escape')show(false)});
  document.body.append(open,box);say();
});
}
