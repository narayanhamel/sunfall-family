// SUNFALL FAMILY: phone to phone. The host's browser is the server; a public meeting point (PeerJS) only
// introduces the phones to each other, the game itself goes directly between them.
'use strict';
const NET=(()=>{
 const PREFIX='sunfall-family-',CHUNK=16000,OPTIONS=window.FAMILY_PEER||{};
 const stats={ping:null,jitter:0,packets:0,bytes:0,whole:0,skipped:0,faults:0,loss:0,fast:false,path:'',delay:.1};
 let code='',hosting=false,peer=null,line=null,rpc=0,waiting=new Map(),sock=null,status='',watch=()=>{},timer=0,hostAway=false;
 const say=(t,ok=false)=>{status=t;watch(t,ok)};
 const parts=text=>{const out=[];for(let i=0;i<text.length;i+=CHUNK)out.push((i+CHUNK<text.length?'+':'.')+text.slice(i,i+CHUNK));return out.length?out:['.']};
 // One ordered line between two phones. Long texts travel in pieces.
 function wire(conn,hear,gone){
  let buffer='',over=false;const w={conn,heard:performance.now(),open:()=>!over&&conn.open,
   room:()=>(conn.dataChannel?.bufferedAmount||0)<60000,
   say(text){if(!w.open())return false;try{for(const q of parts(text))conn.send(q);return true}catch{return false}},
   end(){if(over)return;over=true;try{conn.close()}catch{}gone?.(w)}};
  // The second line: no order, no repeats. What gets lost is already old news.
  const quick=()=>{if(w.fast||over)return;try{const f=conn.peerConnection.createDataChannel('fast',{negotiated:true,id:200,ordered:false,maxRetransmits:0});f.binaryType='arraybuffer';f.onmessage=e=>{if(over)return;w.heard=performance.now();hear(e.data,w)};w.fast=f}catch(e){}};
  if(conn.open)quick();else conn.on('open',quick);
  const swift=()=>w.fast?.readyState==='open';
  w.dash=text=>{if(!w.open())return false;try{if(swift()){if(w.fast.bufferedAmount>30000)return false;w.fast.send(text)}else return w.say(text);return true}catch{return false}};
  w.picture=(u,whole)=>{if(!w.open())return false;try{if(!whole&&swift()){if(w.fast.bufferedAmount>30000)return false;w.fast.send(u)}else{if((conn.dataChannel?.bufferedAmount||0)>40000)return false;conn.send(u)}return true}catch{return false}};
  conn.on('data',d=>{if(over)return;if(typeof d!=='string'){w.heard=performance.now();if(d?.byteLength)hear(d,w);return}w.heard=performance.now();buffer+=d.slice(1);if(buffer.length>4e6)return w.end();if(d[0]==='.'){const text=buffer;buffer='';hear(text,w)}});
  conn.on('close',()=>w.end());conn.on('error',()=>w.end());return w
 }
 const options=()=>({debug:0,...OPTIONS});
 const opts={reliable:true,serialization:'raw'};

 // ---------------------------------------------------------------- the phone that runs the city
 const lines=new Map(),asked=new Map();let engine=null,news={people:[],work:0,faults:0},question=0;
 const inquire=(path,data)=>path==='/mode'?Promise.resolve({status:200,json:{party:null}}):new Promise(yes=>{const id=++question;asked.set(id,yes);engine({k:'ask',id,path,data})});
 function serve(text,w){
  if(typeof text!=='string')return;
  const k=text[0],body=text.slice(1);
  if(k==='i'){if(!w.key)w.say('x');else engine({k:'in',key:w.key,r:JSON.parse(body)})}
  else if(k==='p')w.dash('q'+body);
  else if(k==='t'){const v=Number(body);if(v>=0&&v<5000)engine({k:'rtt',key:w.key,ms:v})}
  else if(k==='o'){if(typeof body!=='string'||body.length>64)return;lines.get(body)?.end();w.key=body;lines.set(body,w);engine({k:'open',key:body})}
  else if(k==='j'){const q=JSON.parse(body);if(q.path==='/leave'&&w.key&&q.data?.token!==w.key)return;inquire(q.path,q.data).then(r=>w.say('a'+JSON.stringify({id:q.id,...r})))}
 }
 // What the city says. A guest who is new, or missed something, gets the whole city once; everybody else only the changes.
 function told(m){
  if(m.k==='snap'){
   for(const [key,u,whole] of m.out){if(sock?.key===key){sock.hear(u);continue}const w=lines.get(key);if(w?.ready&&!w.picture(u,whole))stats.skipped++}
  }
  else if(m.k==='answer'){asked.get(m.id)?.(m.r);asked.delete(m.id)}
  else if(m.k==='opened'){if(sock?.key===m.key)sock.begin();else{const w=lines.get(m.key);if(w){w.ready=true;w.say('y')}}}
  else if(m.k==='gone'){if(sock?.key===m.key)sock.lost();else{const w=lines.get(m.key);if(w){w.ready=false;w.say('x')}}}
  else if(m.k==='news')news=m;
  else if(m.k==='fault')console.error('City',m.text)
 }
 function startEngine(settings){
  const here=()=>{const run=CityEngine(C,m=>setTimeout(told,0,m),settings);engine=run;api.own=false};
  try{
   const w=new Worker('worker.js'+(window.FAMILY_VERSION?'?v='+window.FAMILY_VERSION:''));let alive=false;const queue=[];
   engine=m=>alive?w.postMessage(m):queue.push(m);api.own=true;
   const fall=()=>{if(alive)return;alive=true;clearTimeout(late);try{w.terminate()}catch{}here();for(const m of queue)engine(m)};
   const late=setTimeout(fall,6000);
   w.onmessage=e=>{if(e.data.k==='ready'){if(alive)return;alive=true;clearTimeout(late);for(const m of queue)w.postMessage(m)}else told(e.data)};
   w.onerror=e=>{console.error('City worker',e.message);fall()};w.postMessage({k:'start',settings})
  }catch(e){here()}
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
  code=c;hosting=true;startEngine(settings);open();
  document.addEventListener('visibilitychange',()=>{engine({k:'awake'});for(const w of lines.values())w.say('h'+(document.hidden?1:0))});
  return api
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
  if(typeof text!=='string'){sock?.hear(text);return}
  const k=text[0],body=text.slice(1);
  if(k==='s')return;
  else if(k==='a'){const r=JSON.parse(body);waiting.get(r.id)?.(r);waiting.delete(r.id)}
  else if(k==='q'){const ms=performance.now()-Number(body);stats.ping=stats.ping==null?ms:stats.ping*.7+ms*.3;line?.dash('t'+Math.round(ms))}
  else if(k==='y')sock?.begin();
  else if(k==='x')sock?.lost();
  else if(k==='h'){hostAway=body==='1';say(hostAway?'The host’s phone is away. The city waits…':'Connected',!hostAway)}
 }
 setInterval(()=>line?.dash('p'+performance.now().toFixed(1)),1000);
 // Straight from phone to phone, or by way of a relay on the internet?
 setInterval(async()=>{try{const pc=line?.conn.peerConnection;if(!pc)return;const all=await pc.getStats(),by=new Map();let pair;all.forEach(v=>{by.set(v.id,v);if(v.type==='candidate-pair'&&v.nominated&&v.state==='succeeded')pair=v});if(pair)stats.path=[pair.localCandidateId,pair.remoteCandidateId].some(i=>by.get(i)?.candidateType==='relay')?'relay':'direct'}catch{}},4000);

 // The game asks the same questions as with a real server.
 const reply=r=>({status:r.status,ok:r.status===200,json:async()=>r.json,text:async()=>r.text??''});
 async function fetch(path,init){
  const data=init?.body?JSON.parse(init.body):undefined;
  if(hosting)return reply(await inquire(path,data));
  if(path==='/mode')return reply({status:200,json:{party:null}});
  const w=await call(),id=++rpc;
  if(path==='/leave'){w.say('j'+JSON.stringify({id,path,data}));return reply({status:200,text:'ok'})}
  return reply(await new Promise((yes,no)=>{const limit=setTimeout(()=>{waiting.delete(id);no(Error('timeout'))},8000);waiting.set(id,r=>{clearTimeout(limit);yes(r)});w.say('j'+JSON.stringify({id,path,data}))}))
 }
 const pipes=new Map(); // per life: the commands the host has not confirmed yet
 function socket(){
  const key=window.token,rx=WIRE.receiver();if(pipes.size>8)pipes.clear();let pipe=pipes.get(key);if(!pipe)pipes.set(key,pipe={cid:0,box:[]});let tallied=performance.now();
  const k={key,readyState:0,onmessage:null,onclose:null,onerror:null,get bufferedAmount(){return hosting?0:line?.fast?.bufferedAmount||0},
   hear(u){if(k.readyState!==1)return;let r;try{r=rx.take(u)}catch(e){return}if(!r)return;stats.packets++;stats.bytes+=u.byteLength;
    pipe.box=pipe.box.filter(c=>{const d=(c[0]-r.cid)&65535;return d>0&&d<32768});if(performance.now()-tallied>3000){tallied=performance.now();stats.loss=stats.loss*.4+rx.tally()*.6}k.onmessage?.({data:r.world})},
   begin(){k.readyState=1;stats.fast=!!line?.fast&&line.fast.readyState==='open'},
   lost(){k.end();if(playing&&network===k){finish();$('title').textContent='That life is over · Play again'}},
   drop(){if(k.readyState<2){k.readyState=3;k.onclose?.()}},end(){k.readyState=3},
   send(u){if(k.readyState!==1)return;for(const c of u.cmd){pipe.cid=pipe.cid+1&65535;pipe.box.push([pipe.cid,...c])}if(pipe.box.length>36)pipe.box.splice(0,pipe.box.length-36);
    const r={n:rx.latest,seq:u.seq,x:+u.x.toFixed(3),y:+u.y.toFixed(3),fire:u.fire,angle:u.angle==null?null:+u.angle.toFixed(3),late:Math.round(stats.delay*1000),loss:+stats.loss.toFixed(2),cmd:pipe.box};
    if(hosting)engine({k:'in',key,r});else line?.dash('i'+JSON.stringify(r))},
   close(){if(k.readyState<3){k.readyState=3;setTimeout(()=>k.onclose?.(),0)}}};
  sock=k;
  if(hosting)setTimeout(()=>engine({k:'open',key}),0);else call().then(w=>{if(k.readyState===0&&sock===k)w.say('o'+key)},()=>k.drop());
  return k
 }
 const api={stats,host,fetch,socket,join:c=>{code=c;say('Looking for the city…');return call()},watch:f=>{watch=f;f(status)},status:()=>status,people:()=>news.people,news:()=>news,setBots:v=>engine({k:'bots',v}),setMode:v=>engine({k:'mode',v}),test:code=>engine({k:'test',code}),own:false,get hosting(){return hosting},get code(){return code},lines,line:()=>line,away:()=>hostAway};return api
})();
