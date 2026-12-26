// SUNFALL FAMILY: phone to phone. The host's browser is the server; a public meeting point (PeerJS) only
// introduces the phones to each other, the game itself goes directly between them.
'use strict';
const NET=(()=>{
 const PREFIX='sunfall-family-',CHUNK=16000,OPTIONS=window.FAMILY_PEER||{};
 const stats={ping:null,jitter:0,packets:0,bytes:0,whole:0,skipped:0,faults:0,path:'',delay:.1};
 let code='',hosting=false,peer=null,city=null,line=null,rpc=0,waiting=new Map(),sock=null,status='',watch=()=>{},timer=0,hostAway=false;
 const say=(t,ok=false)=>{status=t;watch(t,ok)};
 const parts=text=>{const out=[];for(let i=0;i<text.length;i+=CHUNK)out.push((i+CHUNK<text.length?'+':'.')+text.slice(i,i+CHUNK));return out.length?out:['.']};
 // One ordered line between two phones. Long texts travel in pieces.
 function wire(conn,hear,gone){
  let buffer='',over=false;const w={conn,heard:performance.now(),open:()=>!over&&conn.open,
   room:()=>(conn.dataChannel?.bufferedAmount||0)<60000,
   say(text){if(!w.open())return false;try{for(const q of parts(text))conn.send(q);return true}catch{return false}},
   end(){if(over)return;over=true;try{conn.close()}catch{}gone?.(w)}};
  conn.on('data',d=>{if(over||typeof d!=='string')return;w.heard=performance.now();buffer+=d.slice(1);if(buffer.length>4e6)return w.end();if(d[0]==='.'){const text=buffer;buffer='';hear(text,w)}});
  conn.on('close',()=>w.end());conn.on('error',()=>w.end());return w
 }
 const options=()=>({debug:0,...OPTIONS});
 const opts={reliable:true,serialization:'raw'};

 // ---------------------------------------------------------------- the phone that runs the city
 const lines=new Map();
 function serve(text,w){
  const k=text[0],body=text.slice(1);
  if(k==='i'){if(!w.key||!city.input(w.key,JSON.parse(body)))w.say('x')}
  else if(k==='r')city.resync(w.key);
  else if(k==='p')w.say('q'+body);
  else if(k==='t'){const v=Number(body);if(v>=0&&v<5000)city.rtt(w.key,v)}
  else if(k==='o'){if(!city.people.has(body))return w.say('x');lines.get(body)?.end();w.key=body;lines.set(body,w);city.people.get(body).last=performance.now();city.resync(body);w.say('y')}
  else if(k==='j'){const q=JSON.parse(body),r=ask(q.path,q.data);w.say('a'+JSON.stringify({id:q.id,...r}))}
 }
 function ask(path,data){
  if(path==='/join')return city.join(data);
  if(path==='/leave'){city.remove(data?.token);return {status:200,text:'ok'}}
  if(path==='/mode')return {status:200,json:{party:null}};
  return {status:404,text:''}
 }
 function open(){
  let tries=0;const claim=()=>{
   peer=new Peer(PREFIX+code.toLowerCase(),options());
   peer.on('open',()=>{tries=0;say('City open',true)});
   peer.on('connection',conn=>{const w=wire(conn,(t,w)=>{try{serve(t,w)}catch{w.end()}},w=>{if(w.key&&lines.get(w.key)===w)lines.delete(w.key)});if(lines.size>16)w.end()});
   peer.on('disconnected',()=>{say('Looking for the meeting point again…');setTimeout(()=>{try{if(peer&&!peer.destroyed)peer.reconnect()}catch{}},1500)});
   peer.on('error',e=>{
    if(!['unavailable-id','network','server-error','socket-error','socket-closed'].includes(e.type))return;
    say(e.type==='unavailable-id'?'Reopening your city…':'No internet for new players. Trying again…');
    // Phones that are already in keep playing: their lines do not need the meeting point.
    if(lines.size&&e.type!=='unavailable-id'){setTimeout(()=>{try{peer.reconnect()}catch{}},4000);return}
    tries++;try{peer.destroy()}catch{}clearTimeout(timer);timer=setTimeout(claim,Math.min(8000,1500+tries*500))
   })
  };claim()
 }
 function host(c,settings){
  code=c;hosting=true;city=FamilyCity(C,settings);open();
  const dt=1/30;let next=performance.now()+1000*dt;
  const pump=()=>{
   const t=performance.now();if(t-next>400){next=t;city.awake()} // back from the lock screen: go on, do not fast-forward, and keep everybody in
   let n=0;
   // One bad moment may never stop the city for everyone.
   try{while(performance.now()>=next&&n<6){next+=1000*dt;n++;city.step(dt)}
   if(n)city.publish((key,data,whole)=>{
    if(sock?.key===key){if(sock.readyState!==1)return false;sock.hear(data());return true}
    const w=lines.get(key);if(!w?.open())return false;if((w.conn.dataChannel?.bufferedAmount||0)>(whole?8000:48000)){stats.skipped++;return false}return w.say('s'+data())
   })}catch(e){stats.faults++;console.error('City',e)}
   setTimeout(pump,Math.max(1,next-performance.now()))
  };setTimeout(pump,30);
  document.addEventListener('visibilitychange',()=>{city.awake();for(const w of lines.values())w.say('h'+(document.hidden?1:0))});
  return city
 }

 // ---------------------------------------------------------------- everybody else
 function call(){
  if(line?.open()&&performance.now()-line.heard<9000)return Promise.resolve(line);
  if(call.busy)return call.busy;
  line?.end();line=null;
  return call.busy=new Promise((yes,no)=>{
   let over=false;const stop=e=>{if(over)return;over=true;clearTimeout(limit);call.busy=null;no(e)};
   const limit=setTimeout(()=>{say('Cannot reach the city. Same wifi as the host?');stop(Error('timeout'))},14000);
   const dial=()=>{
    const conn=peer.connect(PREFIX+code.toLowerCase(),opts),w=wire(conn,listen,()=>{if(line===w){line=null;hostAway=false;sock?.drop()}});
    conn.on('open',()=>{if(over)return w.end();over=true;clearTimeout(limit);call.busy=null;line=w;say('Connected',true);yes(w)})
   };
   const failed=e=>{if(e.type==='peer-unavailable'){say('That city is not open right now');stop(e)}else if(!line)say('Looking for the city…')};
   if(peer&&!peer.destroyed&&peer.open){peer.off('error');peer.on('error',failed);dial()}
   else{try{peer?.destroy()}catch{}peer=new Peer(options());peer.on('open',dial);peer.on('error',e=>{failed(e);if(!['peer-unavailable','webrtc'].includes(e.type)&&!line)stop(e)})}
  })
 }
 function listen(text){
  const k=text[0],body=text.slice(1);
  if(k==='s'){stats.packets++;stats.bytes+=body.length;if(body.includes('"full":',0)&&body.indexOf('"full"')<30)stats.whole++;sock?.hear(body)}
  else if(k==='a'){const r=JSON.parse(body);waiting.get(r.id)?.(r);waiting.delete(r.id)}
  else if(k==='q'){const ms=performance.now()-Number(body);stats.ping=stats.ping==null?ms:stats.ping*.7+ms*.3;line?.say('t'+Math.round(ms))}
  else if(k==='y')sock?.begin();
  else if(k==='x')sock?.lost();
  else if(k==='h'){hostAway=body==='1';say(hostAway?'The host’s phone is away. The city waits…':'Connected',!hostAway)}
 }
 setInterval(()=>line?.say('p'+performance.now().toFixed(1)),1000);
 // Straight from phone to phone, or by way of a relay on the internet?
 setInterval(async()=>{try{const pc=line?.conn.peerConnection;if(!pc)return;const all=await pc.getStats(),by=new Map();let pair;all.forEach(v=>{by.set(v.id,v);if(v.type==='candidate-pair'&&v.nominated&&v.state==='succeeded')pair=v});if(pair)stats.path=[pair.localCandidateId,pair.remoteCandidateId].some(i=>by.get(i)?.candidateType==='relay')?'relay':'direct'}catch{}},4000);

 // The game asks the same questions as with a real server.
 const reply=r=>({status:r.status,ok:r.status===200,json:async()=>r.json,text:async()=>r.text??''});
 async function fetch(path,init){
  const data=init?.body?JSON.parse(init.body):undefined;
  if(hosting)return reply(ask(path,data));
  if(path==='/mode')return reply({status:200,json:{party:null}});
  const w=await call(),id=++rpc;
  if(path==='/leave'){w.say('j'+JSON.stringify({id,path,data}));return reply({status:200,text:'ok'})}
  return reply(await new Promise((yes,no)=>{const limit=setTimeout(()=>{waiting.delete(id);no(Error('timeout'))},8000);waiting.set(id,r=>{clearTimeout(limit);yes(r)});w.say('j'+JSON.stringify({id,path,data}))}))
 }
 function socket(){
  const key=window.token,k={key,readyState:0,onmessage:null,onclose:null,onerror:null,get bufferedAmount(){return hosting?0:line?.conn.dataChannel?.bufferedAmount||0},
   hear(data){if(k.readyState===1)k.onmessage?.({data})},begin(){k.readyState=1},
   lost(){k.end();if(playing&&network===k){finish();$('title').textContent='That life is over · Play again'}},
   drop(){if(k.readyState<2){k.readyState=3;k.onclose?.()}},end(){k.readyState=3},
   send(text){if(k.readyState!==1)return;if(text.startsWith('{"sfResync')){const now=performance.now();if(now-(k.asked||-9e9)<1000)return;k.asked=now}if(hosting){const r=JSON.parse(text);if(r.sfResync)city.resync(key);else if(!city.input(key,r))setTimeout(k.lost,0)}else line?.say(text.startsWith('{"sfResync')?'r':'i'+text)},
   close(){if(k.readyState<3){k.readyState=3;setTimeout(()=>k.onclose?.(),0)}}};
  sock=k;
  if(hosting){setTimeout(()=>{k.begin();city.resync(key)},0)}else call().then(w=>{if(k.readyState===0&&sock===k)w.say('o'+key)},()=>k.drop());
  return k
 }
 return {stats,host,fetch,socket,join:c=>{code=c;say('Looking for the city…');return call()},watch:f=>{watch=f;f(status)},status:()=>status,get hosting(){return hosting},get city(){return city},get code(){return code},lines,line:()=>line,away:()=>hostAway}
})();
