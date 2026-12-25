/* Shared by the four concept pages: the bar for switching, and the running numbers. Preview only. */
const IDEAS=[['studio','Studio'],['landscape','Landscape'],['editorial','Editorial'],['blocks','Blocks']];
{
  const nav=document.createElement('nav');nav.id='ideas';nav.setAttribute('aria-label','Concepts');
  for(const[id,name]of IDEAS){const a=document.createElement('a');a.href='/ideas/'+id+'/';a.textContent=name;if(document.body.dataset.idea===id)a.setAttribute('aria-current','page');nav.append(a)}
  document.body.append(nav);
}
const clock=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),p=n=>String(n).padStart(2,'0');return h?h+':'+p(m)+':'+p(s%60):m+':'+p(s%60)};
// Calls draw(run) with the latest numbers, or with a saved copy if they can't be loaded
async function running(draw){
  let d={best10k:3642,runs:[["2025-05",4.77,0,null],["2025-05",4.12,0,null],["2025-05",4.1,0,null],["2025-06",5.18,0,1845],["2025-07",8.54,0,1927],["2025-07",6.3,0,1731],["2025-07",12,0,null],["2025-07",10.52,0,1791],["2025-07",6.49,0,1848],["2025-07",7.56,0,1997],["2025-08",10.17,0,1880],["2025-09",5.13,0,1667],["2025-09",8.15,0,1861],["2025-10",5.04,0,1792],["2025-10",5.14,0,1623],["2025-12",6.82,0,2039],["2026-03",6.22,0,1653],["2026-04",9.16,0,2059],["2026-04",8.4,0,1901],["2026-04",8.09,0,1859],["2026-04",14.27,0,1789],["2026-05",5.79,0,1668],["2026-08",5.72,0,1812],["2026-08",6.47,0,1898],["2026-09",6.03,0,1731],["2026-10",6.62,0,1606],["2026-11",5.36,0,1633],["2026-11",5.85,0,1611]]};
  try{const r=await fetch('/running/data.json');if(r.ok)d=await r.json()}catch{}
  const runs=d.runs.map(r=>({month:String(r[0]),km:+r[1],five:r[3]?+r[3]:null})),five=runs.filter(r=>r.five).map(r=>r.five);
  let low=Infinity;const best=five.map(s=>low=Math.min(low,s)),months=[];
  let[y,m]=runs[0].month.split('-').map(Number);const end=runs.at(-1).month;
  for(;;){const id=y+'-'+String(m).padStart(2,'0');months.push({id,km:runs.filter(r=>r.month===id).reduce((n,r)=>n+r.km,0)});if(id>=end)break;m===12?(y++,m=1):m++}
  const facts={five:clock(low),ten:d.best10k?clock(+d.best10k):'',km:Math.round(runs.reduce((n,r)=>n+r.km,0))+' km',longest:Math.max(...runs.map(r=>r.km)).toFixed(1)+' km'};
  document.querySelectorAll('[data-fact]').forEach(n=>n.textContent=facts[n.dataset.fact]);
  // The best 5 km time after each run, as steps in a 100 by 100 box
  const y0=best[0],at=s=>y0===low?50:(y0-s)/(y0-low)*100;
  const steps=best.map((s,i)=>i?`H${(i/(best.length-1)*100).toFixed(2)}V${at(s).toFixed(2)}`:`M0 ${at(s)}`).join('');
  document.querySelectorAll('[data-steps]').forEach(p=>p.setAttribute('d',steps));
  draw?.({months,steps});
}
