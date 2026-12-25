/* Preview only: lets Aaron compare the colour sets on the page. Remove once one is chosen. */
{
const SETS=[['tangerine','Tangerine','#B3CC8F','#F4712A'],['tomato','Tomato','#B9CC92','#D43A24'],['marigold','Marigold','#A6C495','#F5B011']];
const root=document.documentElement,known=v=>SETS.some(s=>s[0]===v),KEY='aaronlab-colors';
let pick=new URLSearchParams(location.search).get('colors');
if(!known(pick))try{pick=localStorage.getItem(KEY)}catch{}
if(known(pick))root.dataset.colors=pick;

addEventListener('DOMContentLoaded',()=>{
  const box=document.createElement('fieldset');box.id='sw';
  box.innerHTML='<legend>Try the colours</legend>'+SETS.map(([id,name,green,warm])=>`<label><input type="radio" name="colors" value="${id}"${root.dataset.colors===id?' checked':''}><i style="background:${green}"></i><i style="background:${warm}"></i><span>${name}</span></label>`).join('');
  box.addEventListener('change',e=>{root.dataset.colors=e.target.value;try{localStorage.setItem(KEY,e.target.value)}catch{}});
  document.body.append(box);
});
}
