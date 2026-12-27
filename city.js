// SUNFALL FAMILY: the shared city. Runs inside the browser of whoever starts it; no server, no accounts.
// Everybody gets the strongest tested setup and the game takes every upgrade for them.
'use strict';
if(typeof WIRE==='undefined'&&typeof require!=='undefined')globalThis.WIRE=require('./wire.js');
const BEST=[
 {runes:['fireball','mending','blink'],relic:'relic-ring',stats:[1,2,3,0],special:0,mobility:1,promotion:'stormcaller'},
 {runes:['mending','bloodpact','intercept'],relic:'relic-ring',stats:[2,3,0,1],special:0,mobility:0,promotion:'warlord'},
 {runes:['venom','ricochet','mending'],relic:'relic-ring',stats:[1,0,2,3],special:1,mobility:1,promotion:'royal'}
];
const START_LEVEL=5,MOST_PEOPLE=10;
function FamilyCity(C,{bots=10,mode='Apprentice',now=()=>performance.now()}={}){
 const s=C.create();s.players=[];C.repair(s);s.reserves=[];s.botMode=mode;
 const names='Rook,Aster,Vale,Nyx,Ember,Onyx,Sol,Flint,Briar,Fen,Skye,Thorn,Kite,Rune'.split(',');
 const people=new Map(),inputs={},left=[];let id=100,want=bots,busy=0;
 const count=()=>s.players.filter(a=>a.bot).length;
 function setBots(k){
  want=k;s.botTarget=k;s.reserves=[];
  while(count()>k){const a=s.players.filter(a=>a.bot).sort((a,b)=>b.id-a.id)[0];C.leave(s,a.id)}
  while(count()<k){const i=names.findIndex((_,i)=>!s.players.some(a=>a.id===i));if(i<0)break;const a=C.spawn(s,i,i%3,names[i],true);C.grantRunes(a,Math.random()<.5?C.runeDefaults[a.c]:BEST[a.c].runes,0);a.hp=C.maxHP(a)}
 }
 // The three best runes awake, a relic on, level 5.
 function arm(a){
  const q=BEST[a.c];C.equip(a,0,q.runes,0);a.awake=true;a.level=START_LEVEL;a.xp=25*(START_LEVEL-1)*(START_LEVEL+2);a.choices=START_LEVEL-1;
  a.gearBag=[...(a.gearBag||[]),q.relic];a.gear={...a.gear,relic:q.relic};a.potion=2;a.hp=C.maxHP(a);a.mp=C.maxMP(a);a.tended=0
 }
 // One upgrade at a time, a few times a second, through the same commands a player would send.
 function tend(a){
  const q=BEST[a.c],t=s.time;if(a.hp<=0||a.tended>t)return null;a.tended=t+.3;
  if(a.choices>0){const i=q.stats.find(i=>!(a.ranks?.[i]>=3));if(i!=null)return ['stat',i]}
  if(a.level>=2&&a.survival==null)return ['survival',0];
  const tier=C.tier(a);if(tier===1)return ['evolve',1,q.special];if(tier===2)return ['evolve',2,q.mobility];
  if(C.promotable(a)?.includes(q.promotion))return ['promote',q.promotion];
  if(!C.gearBlock(s,a)){const g=[...C.gearChoices(s,a)].sort((u,v)=>v.rarity-u.rarity||v.bonus-u.bonus)[0];if(g)return ['gear','claim',g.id]}
  return null
 }
 const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
 function join(r){
  if(people.size>=MOST_PEOPLE)return {status:409,text:'City full'};
  const p=C.spawn(s,id++,[0,1,2].includes(r?.c)?r.c:0,String(r?.name||'').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,14)||'Guest',false,people.size%2);
  arm(p);if(/^[a-z]{3,12}$/.test(r?.outfit||''))p.outfit=r.outfit;const key=token();people.set(key,{p,last:now(),received:0,rtt:0,ack:0,cid:0,ready:false,wholeAt:-1e9,loss:0});
  return {status:200,json:{token:key,id:p.id,s:JSON.parse(snapshot())}}
 }
 // Whoever leaves in a fight stays in the city until it is over.
 function remove(key){
  const a=people.get(key);if(!a)return;people.delete(key);delete inputs[a.p.id];
  if(a.p.hp>0&&a.p.combatUntil>s.time&&s.players.includes(a.p))left.push(a.p);else C.leave(s,a.p.id)
 }
 function input(key,r){
  const a=people.get(key);if(!a)return false;a.last=now();
  if(!r||!Number.isSafeInteger(r.seq)||!Array.isArray(r.cmd)||r.cmd.length>40||!r.cmd.every(c=>Array.isArray(c)&&c.length>1&&c.length<=7&&Number.isInteger(c[0])&&c.every(v=>v==null||Number.isFinite(v)&&Math.abs(v)<1e6||typeof v==='string'&&v.length<=160)))return true;
  if(Number.isSafeInteger(r.n)&&r.n>a.ack)a.ack=r.n;if(r.loss>=0&&r.loss<=1)a.loss=r.loss;
  // Commands are repeated until we confirm them, so each one counts exactly once.
  const news=[];for(const [cid,...c] of r.cmd){const step=(cid-a.cid)&65535;if(step>0&&step<32768){a.cid=cid&65535;news.push(c)}}
  const old=inputs[a.p.id],num=v=>Math.max(-1,Math.min(1,Number(v)||0));
  if(r.seq<=a.received){if(news.length)(inputs[a.p.id]??={x:0,y:0,angle:null,fire:false,cmd:[],seq:a.p.ack||0}).cmd.push(...news.filter(c=>c[0]!=='hall'));return true}
  a.received=r.seq;
  // Duels need a second world; they stay out of the family version.
  const cmd=news.filter(c=>c[0]!=='hall');
  inputs[a.p.id]={x:num(r.x),y:num(r.y),angle:Number.isFinite(r.angle)?r.angle:null,fire:!!r.fire,cmd:[...(old?.cmd||[]),...cmd].slice(0,24),seq:r.seq,lagMs:Math.min(200,a.rtt/2+(r.late>0&&r.late<400?r.late:0))};
  return true
 }
 const snapshot=()=>JSON.stringify(s,(k,v)=>k==='hits'||k==='chat'||k==='path'||k==='goal'||k==='tended'||k==='think'||k==='engagements'||k==='repath'||k==='nextBook'?undefined:typeof v==='number'&&!Number.isInteger(v)?Math.round(v*1000)/1000:v);
 function step(dt){
  const t0=now();
  for(const a of people.values()){
   const u=inputs[a.p.id];if(u&&t0-a.last>300){u.x=u.y=0;u.fire=false}
   const c=tend(a.p);if(c)(inputs[a.p.id]??={x:0,y:0,angle:null,fire:false,cmd:[],seq:a.p.ack||0}).cmd.unshift(c)
  }
  C.recordCombat?.(s);C.step(s,dt,inputs);
  for(const [key,a] of people){
   const u=inputs[a.p.id];if(u){a.p.ack=u.seq;u.cmd=u.cmd.slice(6);if(now()-a.last>300&&!u.cmd.length)delete inputs[a.p.id]}
   if(now()-a.last>65000||a.p.hp<=0&&a.p.dead<s.time-2)remove(key)
  }
  for(let i=left.length;i--;){const a=left[i];if(s.players.includes(a)&&a.hp>0&&a.combatUntil>s.time)continue;left.splice(i,1);if(s.players.includes(a))C.leave(s,a.id)}
  if(count()!==want)setBots(want);
  busy=busy*.95+(now()-t0)*.05
 }
 // One difference for everybody. Whoever missed a packet, or is new, gets the whole city once.
 // One packet per phone, built on the last picture that phone confirmed. A phone on a bad line gets every second one.
 const post=WIRE.sender();let turn=0;
 function packets(){
  const out=[];if(!people.size)return out;post.push(s);turn++;const t=now();
  for(const [key,a] of people){if(!a.ready)continue;const whole=!post.has(a.ack);
   if(whole){if(t-a.wholeAt<600)continue;a.wholeAt=t}else if((a.loss>.12||a.rtt>280)&&turn%2)continue;
   out.push([key,post.to(a.ack,a.cid,a.sent=(a.sent||0)+1),whole])}
  return out
 }
 const ready=key=>{const a=people.get(key);if(a){a.ready=true;a.ack=0;a.wholeAt=-1e9;a.last=now()}return !!a};
 setBots(want);
 return {s,people,inputs,join,remove,input,step,packets,ready,setBots,setMode:m=>{s.botMode=m},awake:()=>{for(const a of people.values())a.last=now()},rtt:(key,ms)=>{const a=people.get(key);if(a)a.rtt=a.rtt?a.rtt*.8+ms*.2:ms},work:()=>busy,bots:()=>want}
}
// The engine: runs the city and speaks only in messages, so it can live in a worker on its own core.
function CityEngine(C,post,settings){
 const city=FamilyCity(C,settings),dt=1/30,now=()=>performance.now();let next=now()+33,faults=0,told=0,stopped=false;
 const pump=()=>{
  if(stopped)return;
  const t=now();if(t-next>400){next=t;city.awake()} // back from the lock screen: go on, and keep everybody in
  let n=0;
  // One bad moment may never stop the city for everyone.
  try{while(now()>=next&&n<6){next+=1000*dt;n++;city.step(dt)}
   if(n){const out=city.packets();if(out.length)post({k:'snap',out},out.map(q=>q[1].buffer))}
   if(t-told>500){told=t;post({k:'news',people:[...city.people].map(([key,a])=>({key,name:a.p.name,rtt:a.rtt})),work:city.work(),faults})}
  }catch(e){faults++;post({k:'fault',text:String(e?.stack||e).slice(0,400)})}
  setTimeout(pump,Math.max(1,next-now()))
 };setTimeout(pump,30);
 const told2=()=>{told=0};
 return m=>{
  if(m.k==='in'){if(!city.input(m.key,m.r))post({k:'gone',key:m.key})}
  else if(m.k==='rtt')city.rtt(m.key,m.ms);
  else if(m.k==='open')post({k:city.ready(m.key)?'opened':'gone',key:m.key})
  else if(m.k==='ask'){let r={status:404,text:''};if(m.path==='/join')r=city.join(m.data);else if(m.path==='/leave'){city.remove(m.data?.token);r={status:200,text:'ok'}}told2();post({k:'answer',id:m.id,r})}
  else if(m.k==='bots')city.setBots(m.v);else if(m.k==='mode')city.setMode(m.v);else if(m.k==='awake')city.awake();
  else if(m.k==='test')Function('city','C',m.code)(city,C);else if(m.k==='stop')stopped=true
 }
}
if(typeof module!=='undefined')module.exports={CityEngine,FamilyCity,BEST,START_LEVEL};
