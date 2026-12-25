// Reads Aaron's public games and ratings from chess.com. First version: saves them without opponents' names.
import {writeFileSync} from 'node:fs';
const B='https://api.chess.com/pub/player/ichbindereismann';
const get=async u=>{const r=await fetch(u,{headers:{'User-Agent':'aaronlab-chess/1.0'}});if(!r.ok)throw new Error(r.status+' '+u.slice(B.length));return r.json()};
const p=await get(B),s=await get(B+'/stats'),{archives}=await get(B+'/games/archives');
console.log('months',archives.length);
const out=[];
for(const a of archives)for(const g of (await get(a)).games){
  if(g.rules!=='chess'){out.push({x:g.rules});continue}
  const w=g.white.username.toLowerCase()==='ichbindereismann',me=w?g.white:g.black,op=w?g.black:g.white;
  const h=n=>g.pgn?.match(new RegExp(`\\[${n} "(.*?)"\\]`))?.[1];
  const [mc,oc]=w?['white','black']:['black','white'];
  out.push({end:g.end_time,start:h('UTCDate')+' '+h('UTCTime'),tc:g.time_control,cl:g.time_class,rated:g.rated,w,me:me.result,op:op.result,r:me.rating,or:op.rating,acc:g.accuracies?[g.accuracies[mc],g.accuracies[oc]]:null,eco:h('ECO'),open:h('ECOUrl')?.split('/openings/')[1],pgn:g.pgn?.split('\n\n')[1]?.trim()});
}
writeFileSync(new URL('./chess-raw.json',import.meta.url),JSON.stringify({joined:p.joined,league:p.league,stats:s,games:out}));
console.log('games',out.length);
