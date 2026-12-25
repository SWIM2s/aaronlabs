// Every number here is copied from the thesis as it is printed there, so it stays text. n() shows it the European way.
const {el,num}=lab,$=id=>document.getElementById(id);
const n=t=>t.replace('-','−').replace('.',',');
const euro=(v,digits=2)=>(v>0?'+':v<0?'−':'')+num(Math.abs(v),digits)+' €';
const node=(name,set,text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',name);for(const k in set)e.setAttribute(k,set[k]);if(text)e.textContent=text;return e};

// Table 5 of the thesis: change in R&D divided by sales for one more point on the crisis index, its standard error and p-value
const levels=[
  {name:'Low crisis level',says:'Firms cut back',cls:'less',effect:'-0.0097',se:'0.0038',p:'0.011'},
  {name:'Middle level',says:'No clear change',cls:'same',effect:'-0.0023',se:'0.0058',p:'0.694'},
  {name:'High crisis level',says:'Firms put in more',cls:'more',effect:'0.0049',se:'0.0017',p:'0.001'},
];
// Table 3: the straight line (model 1) and the curve (model 2). Table 1: the crisis index
const straight=.000393,curved=[-.000486,.000792],index={mean:.331,sd:.399,min:-.462,max:4.363};

/* The value box */
const tip=$('tip');
const show=(x,y,big,small)=>{
  tip.replaceChildren(el('b','',big),small);tip.hidden=false;
  const r=tip.getBoundingClientRect();
  tip.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x-r.width/2))+'px';
  tip.style.top=(y-r.height-16<8?y+20:y-r.height-16)+'px';
};
const hide=()=>{tip.hidden=true};
// With the keyboard, the page may scroll to the chart: the box then follows its mark. Otherwise scrolling closes it
let again=null;
addEventListener('scroll',()=>{if(again&&!tip.hidden&&document.activeElement.matches('.chart :focus-visible'))again();else hide()},{passive:true});
addEventListener('keydown',e=>{if(e.key==='Escape')hide()});

// Draws a chart again whenever its width changes, so the text keeps its size
const chart=(id,draw)=>{
  let last=0;
  new ResizeObserver(([e])=>{const w=Math.round(e.contentRect.width);if(w&&w!==last){last=w;hide();$(id).replaceChildren(draw(w))}}).observe($(id));
};

/* Figure 1 */
$('levels').append(...levels.map(l=>el('div','',el('p','quiet',l.name),el('p','fig',euro(l.effect*100)),el('p','',l.says))));
chart('slopes',W=>{
  const phone=W<560,H=phone?290:Math.min(430,W*.36),left=phone?0:58,top=22,low=-1.85,high=1.1;
  const y=v=>top+(high-v)/(high-low)*(H-top),room=(W-left)/3;
  const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,role:'group','aria-label':'At a low crisis level, one more point on the index goes with 0,97 euros less research spending per 100 euros of sales. At a middle level there is no clear change. At a high level it goes with 0,49 euros more.'});
  for(const v of[1,0,-1]){
    svg.append(node('path',{class:v?'grid':'zero',d:`M${left} ${y(v)}H${W}`}));
    svg.append(node('text',{x:0,y:phone?y(v)-7:y(v)+5},v?euro(v,0):'0 €'));
  }
  levels.forEach((l,i)=>{
    const from=left+i*room+(phone?i?6:34:0),to=left+(i+1)*room-(phone?10:Math.min(70,room*.2)),v=l.effect*100,half=1.96*l.se*100,mid=y(0);
    const g=node('g',{class:l.cls,tabindex:0,role:'img','aria-label':`${l.name}: ${euro(v)}, 95% range from ${euro(v-half)} to ${euro(v+half)}, p-value ${n(l.p)}`});
    g.append(
      node('rect',{x:left+i*room,y:top,width:room,height:H-top,fill:'transparent'}),
      node('path',{class:'range',d:`M${from} ${mid}L${to} ${y(v+half)}V${y(v-half)}z`}),
      node('path',{class:'line',d:`M${from} ${mid}L${to} ${y(v)}`}),
      node('circle',{class:'dot',cx:to,cy:y(v),r:7}));
    const open=()=>{const r=g.querySelector('circle').getBoundingClientRect();show(r.x+r.width/2,r.y,euro(v),`95% range ${euro(v-half)} to ${euro(v+half)}, p = ${n(l.p)}`);again=open};
    g.addEventListener('pointerenter',open);g.addEventListener('pointerdown',open);g.addEventListener('focus',open);
    g.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hide()});g.addEventListener('blur',hide);
    svg.append(g);
  });
  return svg;
});

/* Figure 2 */
chart('curve',W=>{
  const H=Math.max(300,Math.min(420,W*.58)),left=62,right=W-10,top=26,floor=H-54,low=-.15,high=1.4;
  const x=v=>left+(v-index.min)/(index.max-index.min)*(right-left),y=v=>top+(high-v)/(high-low)*(floor-top);
  const line=v=>straight*v*100,curve=v=>(curved[0]*v+curved[1]*v*v)*100,phone=W<560;
  const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,role:'slider',tabindex:0,'aria-label':'Crisis index. The curve is almost flat up to 1 and then climbs, to 1,30 euros more per 100 euros of sales at the highest value. The straight line stays close to 0.','aria-valuemin':index.min,'aria-valuemax':index.max});
  const a=x(index.mean-index.sd),b=x(index.mean+index.sd);
  svg.append(node('rect',{class:'usual',x:a,y:top,width:b-a,height:floor-top}));
  svg.append(node('text',{x:a+8,y:top+20},phone?'Usual':'Usual range'));
  for(const v of[0,.5,1])svg.append(node('path',{class:v?'grid':'zero',d:`M${left} ${y(v)}H${right}`}),node('text',{x:0,y:y(v)+5},v?euro(v,v%1?1:0):'0 €'));
  for(const v of[0,1,2,3,4])svg.append(node('text',{x:x(v),y:floor+22,'text-anchor':'middle'},String(v)));
  svg.append(node('text',{x:right,y:H-6,'text-anchor':'end'},'Crisis index'));
  const steps=[...Array(81)].map((_,i)=>index.min+(index.max-index.min)*i/80),path=f=>'M'+steps.map(v=>`${x(v).toFixed(1)} ${y(f(v)).toFixed(1)}`).join('L');
  const same=node('g',{class:'same'}),more=node('g',{class:'more'});
  same.append(node('path',{class:'line',d:path(line)}));more.append(node('path',{class:'line',d:path(curve)}));
  svg.append(same,more,
    node('text',{class:'strong',x:x(3.35),y:y(curve(3.35))-16,'text-anchor':'end'},'Curve'),
    node('text',{x:right,y:y(line(index.max))-14,'text-anchor':'end'},'Straight line'));
  const cross=node('g',{class:'more'}),rule=node('path',{class:'cross'}),dot=node('circle',{class:'dot',r:6});
  cross.append(rule,dot);cross.style.display='none';svg.append(cross);
  let at=index.mean;
  const go=v=>{
    at=Math.max(index.min,Math.min(index.max,v));cross.style.display='';
    rule.setAttribute('d',`M${x(at)} ${top}V${floor}`);dot.setAttribute('cx',x(at));dot.setAttribute('cy',y(curve(at)));
    const says=`at a crisis index of ${num(at,2).replace('-','−')}`;
    svg.setAttribute('aria-valuenow',at.toFixed(2));svg.setAttribute('aria-valuetext',`${euro(curve(at))} ${says}`);
    const place=()=>{const r=dot.getBoundingClientRect();show(r.x+6,r.y,euro(curve(at)),says)};place();again=place;
  };
  svg.setAttribute('aria-valuenow',at);svg.setAttribute('aria-valuetext',`${euro(curve(at))} at the average crisis index of 0,33`);
  const leave=()=>{cross.style.display='none';hide()},move=e=>{const r=svg.getBoundingClientRect();go(index.min+((e.clientX-r.x)*W/r.width-left)/(right-left)*(index.max-index.min))};
  svg.addEventListener('pointermove',move);svg.addEventListener('pointerdown',move);svg.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')leave()});
  svg.addEventListener('focus',()=>{if(svg.matches(':focus-visible'))go(at)});svg.addEventListener('blur',leave);
  svg.addEventListener('keydown',e=>{
    const by={ArrowRight:.1,ArrowUp:.1,ArrowLeft:-.1,ArrowDown:-.1,PageUp:.5,PageDown:-.5,Home:-9,End:9}[e.key];
    if(by){e.preventDefault();go(at+by)}
  });
  svg.style.touchAction='pan-y';
  return svg;
});

/* Tables 3, 4 and 6: the coefficient with its stars, then the t-statistic. Model 2 is also column 3 of table 6 */
const models=['Straight line','Curve','Crisis levels','Crisis index only','Policy uncertainty only'];
const rows=[
  ['Crisis index',['0.000393','0.29'],['-0.000486','-0.31'],['-0.00971*','-2.55'],['-0.000374','-0.25'],0],
  ['Crisis index, squared',0,['0.000792**','2.60'],0,['0.000763*','2.56'],0],
  ['Middle level',0,0,['0.00605*','2.50'],0,0],
  ['High level',0,0,['0.00494','1.57'],0,0],
  ['Middle level × crisis index',0,0,['0.00742','1.12'],0,0],
  ['High level × crisis index',0,0,['0.0146**','3.11'],0,0],
  ['Policy uncertainty',['-0.00000521','-0.58'],['-0.00000708','-0.77'],['-0.00000652','-0.66'],0,['-0.00000551','-0.63']],
  ['Firm size (log of total assets)',['-0.0482***','-7.65'],['-0.0486***','-7.65'],['-0.0487***','-7.65'],['-0.0485***','-7.65'],['-0.0483***','-7.67']],
  ['Profitability (EBITDA margin)',['-0.00998*','-2.47'],['-0.00997*','-2.46'],['-0.00999*','-2.47'],['-0.00997*','-2.46'],['-0.00998*','-2.47']],
  ['Performance against own target',['-0.00201*','-2.09'],['-0.00200*','-2.08'],['-0.00198*','-2.06'],['-0.00200*','-2.08'],['-0.00200*','-2.09']],
  ['Efficiency (log of sales / assets)',['-0.0771***','-11.27'],['-0.0773***','-11.27'],['-0.0777***','-11.24'],['-0.0774***','-11.28'],['-0.0771***','-11.27']],
  ['R&D intensity the year before',['-0.0404','-1.27'],['-0.0403','-1.27'],['-0.0396','-1.25'],['-0.0404','-1.27'],['-0.0404','-1.27']],
];
const cell=(tag,cls,...inside)=>{const c=el(tag,cls,...inside);if(tag==='th')c.scope='col';return c};
const head=(...cells)=>el('thead','',el('tr','',...cells));
const row=(name,...cells)=>{const h=el('th','',name);h.scope='row';return el('tr','',h,...cells)};
const caption=(title,text)=>el('caption','',el('b','',title+' '),text);

$('regression').append(
  caption('Table 2.','What goes with a firm’s R&D intensity, which is R&D spending divided by sales. Bold coefficients are statistically clear. 32.826 observations in every model.'),
  head(cell('th','',''),...models.map((m,i)=>{const c=cell('th','',`(${i+1})`,el('br'),el('b','',m));c.dataset.m=i;return c})),
  el('tbody','',...rows.map(([name,...values])=>{
    const line=row(name,...values.map((v,i)=>{const c=v?cell('td',v[0].includes('*')?'clear':'',n(v[0]),el('small','',`(${n(v[1])})`)):cell('td','');c.dataset.m=i;return c}));
    return line;
  })));
const pick=i=>{
  document.querySelectorAll('#regression [data-m]').forEach(c=>c.classList.toggle('on',+c.dataset.m===i));
  // With one model on screen, rows it does not use disappear
  document.querySelectorAll('#regression tbody tr').forEach((r,k)=>r.classList.toggle('unused',!rows[k][i+1]));
  [...$('models').children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
};
$('models').append(...models.map((m,i)=>{const b=el('button','',String(i+1));b.type='button';b.setAttribute('aria-label',`Model ${i+1}: ${m}`);b.addEventListener('click',()=>pick(i));return b}));
pick(1);

/* Figure 3: from columns 1 to 3 of table 6 */
const race=[['Crisis index','alone','2.56',1],['Crisis index','together with policy uncertainty','2.60',1],['Policy uncertainty','alone','0.63'],['Policy uncertainty','together with the crisis index','0.77']];
const full=2.8;
$('race').append(...race.map(([name,how,t,clear])=>{
  const bar=el('div','bar-line'+(clear?' more':''));bar.style.width=t/full*100+'%';
  return el('div','',el('p','',el('span','',el('b','',name),el('span','quiet',', '+how)),el('b','',n(t))),bar);
}));
const limit=el('span','limit'),text=el('span','limit-text','Clear evidence from 1,96');
limit.style.left=text.style.left=1.96/full*100+'%';limit.setAttribute('aria-hidden','true');$('race').prepend(limit,text);

/* Table 1 of this page: the four hypotheses */
$('expected').append(...[
  ['More crises go with more research','No clear link when all levels are taken together','0.000393 (0.29)',0],
  ['The link gets stronger as crises deepen','The curve bends upwards','0.000792** (2.60)',1],
  ['Crises explain something that policy uncertainty does not','The curve stays when both are tested together','0.000792** (2.60)',1],
  ['The link is stronger at high crisis levels','It turns from negative to positive','0.0146** (3.11)',1],
].map(([want,got,value,yes])=>row(want,cell('td','quiet',got),cell('td','nums',value.replaceAll('.',',')),cell('td','result'+(yes?'':' no'),yes?'Supported':'Not supported'))));

/* Tables 1 and 2 of the thesis */
$('describe').append(caption('Table 3.','32.826 observations, 2020 to 2024.'),head(...['','Average','Std. dev.','Lowest','Highest'].map(t=>cell('th','',t))),el('tbody','',...[
  ['R&D intensity','0.058','0.129','0.000','1.991'],
  ['Crisis index','0.331','0.399','-0.462','4.363'],
  ['Policy uncertainty','216.749','112.337','58.532','739.672'],
  ['Firm size (log of total assets)','18.562','2.983','7.340','29.269'],
  ['Profitability (EBITDA margin)','0.027','1.036','-113.256','0.976'],
  ['Performance against own target','-0.002','1.380','-110.859','129.514'],
  ['Efficiency (log of sales / assets)','-0.435','0.660','-8.488','4.768'],
  ['R&D intensity the year before','0.057','0.130','0.000','2.011'],
].map(([name,...v])=>row(name,...v.map(t=>cell('td','',n(t)))))));
const names=['R&D intensity','Crisis index','Policy uncertainty','Firm size','Profitability','Performance against own target','Efficiency'];
$('corr').append(caption('Table 4.','Correlations: 1 means two things always move together, 0 means they are unrelated, −1 means they move in opposite directions.'),head(cell('th','',''),...names.slice(0,6).map((t,i)=>cell('th','',`(${i+1})`))),el('tbody','',row('(1) '+names[0],...Array(6).fill().map(()=>cell('td',''))),...[
  ['-0.011*'],['0.065*','0.207*'],['-0.245*','-0.015*','-0.071*'],['-0.322*','-0.001*','-0.003','0.011*'],['0.083*','-0.003*','-0.002','0.001*','0.908*'],['-0.387*','-0.024*','-0.079*','0.108*','0.105*','0.049*'],
].map((v,i)=>row(`(${i+2}) ${names[i+1]}`,...Array(6).fill().map((_,k)=>cell('td','',v[k]?n(v[k]):''))))));
