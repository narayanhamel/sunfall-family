// SUNFALL FAMILY: one screen to start or join, one screen to pick a hero. Nothing to configure.
'use strict';
{
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const KEY='sunfall.family.',get=k=>{try{return localStorage.getItem(KEY+k)}catch{return null}},put=(k,v)=>{try{localStorage.setItem(KEY+k,v)}catch{}};
const LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ23456789',clean=t=>String(t||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5),fresh=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),v=>LETTERS[v%LETTERS.length]).join('');
const css=el('style');css.textContent=`
#paths,#kit,#pathPreview,#district,#config,#side,#pack,#kitBar,#vaultBar,#packInfo,#history,#buildBar,#schoolBar,#againNow,#pcSetup,#runs,#mode,#saveState,#menu nav>button:not(#screenMenu):not(#touchSetup):not(#guide),#hostAdmin,#pathReady,#pathPanel,#courtTab,#bankTab,#hallBook,#courtPane,#accounts,#bankTools,.warConfig,#trialConfig{display:none!important}
#menu.gate article>*:not(#gate){display:none!important}
#gate,#city{width:min(560px,94%);margin:10px auto;text-align:center;color:#eef3ee}
#gate h1{margin:6px 0 2px}#gate p,#city p{margin:8px 0;font-size:15px;line-height:1.4;color:#d9e0dd}
#gate button,#city button{min-height:52px;padding:10px 20px;font-size:17px;text-transform:none;letter-spacing:0}
.famGo{display:block;width:100%;margin:14px 0;color:#2a1a08!important;background:linear-gradient(#f3d58f,#c98f45)!important;border-color:#ffe6ae!important;font-weight:700}
#gate form{display:flex;gap:8px;justify-content:center}#gate input{width:9.5em;min-height:52px;text-align:center;font-size:20px;text-transform:uppercase}
#city{padding:12px 14px;background:#0f1c27e6;border:1px solid #bb955f;border-radius:10px;box-sizing:border-box}
#city.small #invite{display:none}#famLine{display:flex;gap:10px;align-items:center;justify-content:space-between;text-align:left;font-size:15px}#famLine button{flex:none;min-height:44px;font-size:14px;padding:6px 14px}
#famDot{display:inline-block;width:10px;height:10px;margin-right:8px;border-radius:50%;background:#e2a33c}#famDot.ok{background:#58d68d}
#qr{width:min(230px,58vw);aspect-ratio:1;margin:12px auto 6px;padding:10px;background:#fff;border-radius:8px;box-sizing:border-box}#qr svg{display:block;width:100%;height:100%}
#famLink{font-size:14px;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all}
.famRow{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:8px}#city label{display:flex;flex-direction:column;gap:4px;font-size:14px;text-align:left}#city select{min-height:44px;font-size:16px}
#famSkins{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;width:min(720px,96%);margin:10px auto 4px}@media(max-width:600px){#famSkins{grid-template-columns:repeat(4,minmax(0,1fr))}}
#famSkins button{display:flex;flex-direction:column;align-items:center;gap:0;min-height:88px;padding:2px 2px 6px;font:600 12px/1.15 system-ui;letter-spacing:0;text-transform:none;color:#d9e0dd;background:radial-gradient(ellipse at 50% 35%,#24485a,#0d1a26 75%);border:2px solid #ffffff1c;border-radius:9px}
#famSkins button[aria-pressed=true]{border-color:#ffd98a;color:#ffe9b8;box-shadow:0 0 14px #ffc45a66}#famSkins canvas,#famGrow canvas{position:static;inset:auto;height:auto}#famSkins canvas{width:min(100%,74px);aspect-ratio:1;pointer-events:none}
#famGrow{display:flex;justify-content:center;align-items:flex-end;gap:2px;margin:2px auto 0;color:#c9d3d2;font-size:12px}#famGrow div{width:min(19%,92px);text-align:center}#famGrow canvas{width:100%;aspect-ratio:1;display:block;pointer-events:none}#famGrow div:last-child{color:#ffd98a;font-weight:700;width:min(24%,118px)}
#famSkins canvas,#famGrow canvas{-webkit-mask-image:radial-gradient(closest-side,#000 86%,#0000);mask-image:radial-gradient(closest-side,#000 86%,#0000)}#menu:not(.gate) .row:has(#enter){position:sticky;bottom:0;z-index:4;padding:8px 0 calc(8px + env(safe-area-inset-bottom));background:linear-gradient(#0a121a00,#0a121af2 30%)}
#famKit{margin:4px auto 10px;font-size:15px;color:#ffe2a5;text-align:center}
#menu .row{flex-wrap:wrap}#menu .row #name{font-size:16px;min-height:52px}#menu .row #enter{min-height:56px;font-size:19px}
#famAway{position:absolute;left:50%;top:22%;transform:translateX(-50%);z-index:12;padding:10px 18px;border-radius:9px;background:#09121ef0;border:1px solid #dcb771;color:#ffe2a5;font-size:15px;text-align:center}#famAway[hidden]{display:none}
#ping{position:absolute;z-index:9;top:calc(6px + env(safe-area-inset-top));right:calc(6px + env(safe-area-inset-right));min-width:105px;min-height:34px;padding:6px 9px;font:600 12px/1.45 system-ui;letter-spacing:0;text-transform:none;text-align:left;color:#d9f5df;background:#09121ed9;border:1px solid #dcb77166;border-radius:9px;white-space:pre}#ping.warn{color:#ffd37a}#ping.bad{color:#ff9a90}`;
document.head.append(css);

// ---------------------------------------------------------------- hero screen
const article=document.querySelector('#menu article'),row=$('name').closest('.row'),kitLine=el('div'),city=el('section'),gate=el('section');
kitLine.id='famKit';city.id='city';city.hidden=true;gate.id='gate';
$('name').value=get('name')||'';$('name').placeholder='Your name';$('name').addEventListener('change',()=>put('name',$('name').value.trim()));
row.before(kitLine);
// ---------------------------------------------------------------- pick a skin, see how it grows
const skins=el('div'),grow=el('div'),SKINS=[{id:'',name:'Original'},...OUTFITS.list],WEAPON=['daybreak-focus','dawnbringer','sunpiercer-focus'];skins.id='famSkins';grow.id='famGrow';kitLine.before(skins,grow);
let skin=get('skin');if(skin===null||!SKINS.some(q=>q.id===skin)){skin=OUTFITS.list[Math.random()*OUTFITS.list.length|0].id;put('skin',skin)}
const wear=()=>{const w=LEGACY.data.wear;for(const c of [0,1,2])w[c]=skin};
const portrait=(id,level,god)=>{const c=el('canvas');c.width=c.height=220;try{outfitPortrait(c,{id:choice,c:choice,level,training:true,outfit:id||undefined,ascended:god?{at:-9,rank:1}:null,gear:level>7?{weapon:WEAPON[choice],shield:'guard-4'}:{}})}catch{}return c};
let drawn='';
function paintSkins(){
 if(playing)return;const key=[choice,skin,OUTFITS.cost()[0],SKINS.filter(q=>OUTFITS.ready({outfit:q.id||undefined})).length,!!wardrobe.regalia,OUTFITS.ready({ascended:{}})].join();if(key===drawn)return;drawn=key;
 skins.replaceChildren(...SKINS.map(q=>{const b=el('button');b.type='button';b.setAttribute('aria-pressed',q.id===skin);b.append(portrait(q.id,8),el('span','',q.name));b.onclick=()=>{skin=q.id;put('skin',skin);wear();refreshPortraits();paintSkins()};return b}));
 grow.replaceChildren(...[[1,'Level 1'],[4,'Level 4'],[6,'Level 6'],[8,'Level 8'],[9,'25 kills',1]].map(([l,t,god])=>{const d=el('div');d.append(portrait(skin,l,god),el('span','',t));return d}))
}
wear();$('cards').before(city);article.prepend(gate);
const heroes=['Fire from a distance. Easy to start with.','Strong and close by. Hard to take down.','Bow and arrow. Fast, and stays alive long.'];
let shown=null;
function kit(){
 if(shown===choice)return;shown=choice;const q=BEST[choice],name=id=>C.runeBook[id].name;
 kitLine.textContent=heroes[choice]+' Strongest setup is ready: '+q.runes.map(name).join(', ')+' and '+C.gearFind(q.relic).name+'.'
}
refreshPortraits();
setInterval(()=>{kit();paintSkins();if(!playing&&$('enter').textContent!=='Play →')$('enter').textContent='Play →'},200);
const enter=$('enter').onclick;$('enter').onclick=()=>{put('name',$('name').value.trim());awake();return enter()};

// ---------------------------------------------------------------- keep the screen on: a sleeping host stops the city
let lock=null;async function awake(){try{if(!lock||lock.released)lock=await navigator.wakeLock.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(NET.hosting||playing))awake()});

// ---------------------------------------------------------------- who is here, how to get in
const line=el('div'),state=el('span'),dot=el('i'),word=el('span'),more=el('button','','Invite'),invite=el('div'),away=el('div');
line.id='famLine';dot.id='famDot';invite.id='invite';away.id='famAway';away.hidden=true;$('hud').append(away);
state.append(dot,word);line.append(state,more);city.append(line,invite);more.onclick=()=>{city.classList.toggle('small');more.textContent=city.classList.contains('small')?'Invite':'Hide'};
let good=false,note='';NET.watch((t,ok)=>{note=t;good=!!ok});
function people(){const list=NET.hosting?NET.people().map(a=>a.name):playing?s.players.filter(a=>!a.bot).map(a=>a.name):[];return list}
setInterval(()=>{
 dot.className=good?'ok':'';const list=people();word.textContent=note+(NET.hosting?list.length?' · '+list.join(', '):' · nobody is playing yet':'');
 const lost=playing&&(reconnecting||performance.now()-lastPacket>1800);away.hidden=!lost;if(lost)away.textContent=NET.away()?'The host’s phone is away. The city waits…':'Connection lost. Coming back…'
},500);

// ---------------------------------------------------------------- how good is the connection? Tap for more.
const ping=el('button');ping.id='ping';let wide=false,was={packets:0,bytes:0,at:performance.now()};ping.onclick=()=>{wide=!wide;tell()};$('hud').append(ping);
// Average fps hides short freezes, so count them: the longest wait, and how many pictures came late.
const waits=[];let seenAt=0;{const look=t=>{if(playing&&drawnAt!==seenAt){if(seenAt&&t-seenAt<1000)waits.push([t,drawnAt-seenAt]);seenAt=drawnAt;while(waits.length&&t-waits[0][0]>10000)waits.shift()}requestAnimationFrame(look)};requestAnimationFrame(look)}
const slowest=()=>'Longest wait '+Math.round(Math.max(0,...waits.map(w=>w[1])))+' ms · late '+waits.filter(w=>w[1]>30).length+' in 10 s';
function tell(){
 const n=NET.stats,t=performance.now(),dt=(t-was.at)/1000,rate=(n.packets-was.packets)/dt,kb=(n.bytes-was.bytes)/dt/1024;if(dt>.9)was={packets:n.packets,bytes:n.bytes,at:t,rate,kb};
 const ms=v=>v==null?'…':Math.round(v)+' ms';let lines,worst;
 if(NET.hosting){
  const all=NET.people().filter(a=>NET.lines.has(a.key)),top=Math.max(0,...all.map(a=>a.rtt));worst=top;
  lines=['Host · '+(all.length?ms(top):'no guests')+' · '+fps+' fps'];if(wide)lines.push(...all.map(a=>a.name+'  '+ms(a.rtt||null)),'City '+NET.news().work.toFixed(1)+' ms per step','Skipped '+n.skipped+(NET.news().faults?' · faults '+NET.news().faults:''),NET.own?'City on its own core':'City on the drawing core',slowest())
 }else{
  worst=n.ping;lines=[ms(n.ping)+' · '+fps+' fps'];
  if(wide)lines.push('Uneven '+ms(n.jitter*1000),'Smoothing '+ms(n.delay*1000),'Updates '+Math.round(was.rate??rate)+' per s','Data '+(was.kb??kb).toFixed(0)+' KB per s','Lost '+(100*n.loss).toFixed(0)+'%','Line '+(n.path||'…'),slowest())
 }
 ping.textContent=lines.join('\n');ping.className=worst>180?'bad':worst>90?'warn':''
}
setInterval(()=>{if(playing)tell()},1000);

const link=c=>location.origin+location.pathname+'#'+c;
function openCity(c){
 put('mine',c);if(location.hash.slice(1)!==c)history.replaceState(null,'','#'+c);
 const mode=get('mode')||'Apprentice',bots=get('bots')===null?10:Number(get('bots'));
 NET.host(c,{mode,bots});awake();gate.hidden=true;$('menu').classList.remove('gate');city.hidden=false;more.textContent='Hide';
 const url=link(c),qr=el('div'),q=qrcode(0,'M');q.addData(url);q.make();qr.id='qr';qr.innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});
 const text=el('div','',url);text.id='famLink';
 const copy=el('button','','Copy link'),share=el('button','','Share link'),buttons=el('div','famRow');
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);copy.textContent='Copied ✓'}catch{getSelection().selectAllChildren(text);copy.textContent='Select and copy'}setTimeout(()=>copy.textContent='Copy link',2000)};
 share.onclick=()=>navigator.share({title:'SUNFALL',text:'Play SUNFALL with me',url}).catch(()=>{});
 buttons.append(copy);if(navigator.share)buttons.append(share);
 const pick=(label,key,now,options,use)=>{const l=el('label','',label),n=el('select');for(const [v,t] of options){const o=el('option','',t);o.value=v;n.append(o)}n.value=String(now);n.onchange=()=>{put(key,n.value);use(n.value)};l.append(n);return l};
 const settings=el('div','famRow');
 settings.append(pick('Bots','bots',bots,[[0,'None'],[4,'A few (4)'],[10,'Normal (10)'],[14,'Full city (14)']],v=>NET.setBots(Number(v))),
  pick('Bots are','mode',mode,[['Apprentice','Easy'],['Experienced','Normal'],['Elite','Hard']],v=>NET.setMode(v)));
 invite.append(el('p','','Let everyone scan this with their camera, or send the link.'),qr,text,buttons,settings,el('p','','Your phone runs the city. Keep this page open and the screen on: if you leave, everyone waits.'))
}
function visit(c){
 gate.hidden=true;$('menu').classList.remove('gate');city.hidden=false;city.classList.add('small');more.hidden=true;
 if(location.hash.slice(1)!==c)history.replaceState(null,'','#'+c);NET.join(c).catch(()=>{})
}
function start(){
 const c=clean(location.hash.slice(1)),mine=get('mine');
 if(c&&c!==mine)return visit(c);
 $('menu').classList.add('gate');
 const go=el('button','famGo',mine?'Open my city again':'Start a city'),form=el('form'),box=el('input'),join=el('button','','Join');
 go.onclick=()=>openCity(mine||fresh());
 box.placeholder='Code';box.maxLength=5;box.setAttribute('aria-label','City code');box.autocomplete='off';form.append(box,join);
 form.onsubmit=e=>{e.preventDefault();const v=clean(box.value);if(v.length===5)visit(v)};
 gate.append(el('h1','','SUNFALL'),el('p','','One person starts the city. Everyone else joins on their own phone.'),go,el('p','','Got a code instead?'),form,el('p','','Version 1.8.1'))
}
addEventListener('hashchange',()=>{const c=clean(location.hash.slice(1));if(c&&c!==NET.code)location.reload()});
start();
window.FAMILY={openCity,visit}
}
