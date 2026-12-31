'use strict';
// SUNFALL SOUND: every sound is synthesised, no files. Reads the simulation, never writes it.
// Uses the AudioContext `sound` and the `muted` switch from play.js.
window.SOUND=(()=>{
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),rnd=Math.random,rr=(a,b)=>a+(b-a)*rnd(),MAXV=22;
let ac=null,master,comp,verb,noiseB,brownB,vol=.8,ends=[],gap=new Map(),drone=null,beat=0,nextBeat=0;
try{const v=parseFloat(localStorage.getItem('sunfall.volume'));if(v>=0&&v<=1)vol=v}catch{}
const quiet=()=>typeof muted!=='undefined'&&muted;
function ready(){
 const c=typeof sound!=='undefined'?sound:null;if(!c)return false;
 if(ac!==c){ac=c;ends=[];gap.clear();drone=null;nextBeat=0;build()}
 return true}
function build(){
 comp=ac.createDynamicsCompressor();comp.threshold.value=-20;comp.knee.value=18;comp.ratio.value=5;comp.attack.value=.004;comp.release.value=.22;
 master=ac.createGain();master.gain.value=vol*.85;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=9500;lp.Q.value=.3;
 comp.connect(lp);lp.connect(master);master.connect(ac.destination);
 const n=ac.sampleRate*2|0;noiseB=ac.createBuffer(1,n,ac.sampleRate);brownB=ac.createBuffer(1,n,ac.sampleRate);const a=noiseB.getChannelData(0),b=brownB.getChannelData(0);let q=0;for(let i=0;i<n;i++){a[i]=rnd()*2-1;q=(q+a[i]*.02)/1.02;b[i]=q*3.4}
 // A short stone-street echo for the big moments.
 const m=ac.sampleRate*1.7|0,ir=ac.createBuffer(2,m,ac.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let z=0;for(let i=0;i<m;i++){const u=i/m;z+=((rnd()*2-1)-z)*(.55-.45*u);d[i]=z*Math.pow(1-u,2.6)*(i<200?i/200:1)}}
 verb=ac.createConvolver();verb.buffer=ir;const w=ac.createGain();w.gain.value=.55;verb.connect(w);w.connect(comp)}

// ---------------------------------------------------------------- building blocks. O is the output of one voice.
function env(t,a,d,v){const g=ac.createGain(),p=g.gain;p.setValueAtTime(.0001,t);p.linearRampToValueAtTime(v,t+a);p.exponentialRampToValueAtTime(.0001,t+a+d);return g}
function tn(O,t,f0,f1,d,v,type='sine',a=.004){const o=ac.createOscillator(),e=env(t,a,d,v);o.type=type;o.frequency.setValueAtTime(f0,t);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(18,f1),t+a+d);o.connect(e);e.connect(O);o.start(t);o.stop(t+a+d+.02);return o}
function nz(O,t,d,v,kind,f0,f1=f0,q=.8,a=.004,brown=false){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),e=env(t,a,d,v);s.buffer=brown?brownB:noiseB;s.loop=true;f.type=kind;f.Q.value=q;f.frequency.setValueAtTime(f0,t);if(f1!==f0)f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+a+d);s.connect(f);f.connect(e);e.connect(O);s.start(t,rnd()*1.2);s.stop(t+a+d+.02)}
const boom=(O,t,v=1,f=96,d=.55)=>{tn(O,t,f,f*.36,d,v*.9);tn(O,t,f*2.1,f*.7,d*.35,v*.32,'triangle');nz(O,t,d*.8,v*.55,'lowpass',700,90,.6,.003,true)};
const bell=(O,t,f,d,v)=>{for(const [m,k,q] of [[1,1,1],[2.01,.45,.7],[2.76,.26,.5],[5.4,.10,.25]])tn(O,t,f*m,f*m,d*q,v*k)};
const zing=(O,t,f,d,v)=>{tn(O,t,f,f*1.005,d,v,'triangle');tn(O,t,f*1.5,f*1.51,d*.7,v*.4)};
// Warm brass and choir pads: filtered saws, slow attack.
function pad(O,t,fs,d,v,cut=900,a=.12,type='sawtooth'){const f=ac.createBiquadFilter(),e=ac.createGain(),p=e.gain;f.type='lowpass';f.Q.value=.7;f.frequency.setValueAtTime(cut*.35,t);f.frequency.linearRampToValueAtTime(cut,t+a*1.6);f.frequency.exponentialRampToValueAtTime(cut*.4,t+d);p.setValueAtTime(.0001,t);p.linearRampToValueAtTime(v,t+a);p.setValueAtTime(v,t+d*.5);p.exponentialRampToValueAtTime(.0001,t+d);f.connect(e);e.connect(O);for(const h of fs)for(const k of [-1,1]){const o=ac.createOscillator();o.type=type;o.frequency.value=h;o.detune.value=k*6;o.connect(f);o.start(t);o.stop(t+d+.02)}}
const crackle=(O,t,n,d,v)=>{for(let i=0;i<n;i++)nz(O,t+rnd()*d,.03+rnd()*.03,v*rr(.4,1),'bandpass',rr(900,3200),undefined,2.5)};
const drum=(O,t,v,f=74)=>{tn(O,t,f*1.5,f*.62,.42,v);nz(O,t,.10,v*.35,'lowpass',900,160,.7,.002);tn(O,t,f*2.9,f*1.6,.09,v*.25,'triangle')};
const sweep=(O,t,f0,f1,d,v,q=1.4)=>nz(O,t,d,v,'bandpass',f0,f1,q,d*.45);

// ---------------------------------------------------------------- the sounds: [length, priority, reverb, paint(O,t,k)]
const D=[146.8,220,293.7,349.2,440],HERO=[146.8,220,293.7,370,440];
const S={
 spark:[.2,0,0,(O,t)=>{tn(O,t,980,420,.13,.16,'triangle');nz(O,t,.07,.10,'bandpass',3000,1400,1.2)}],
 bolt:[.2,0,0,(O,t)=>{tn(O,t,240,120,.07,.22,'triangle');nz(O,t,.13,.18,'bandpass',2100,700,1)}],
 cleave:[.25,0,0,(O,t)=>{nz(O,t,.16,.34,'bandpass',700,2300,.9,.03);tn(O,t+.02,1900,1500,.10,.03,'triangle')}],
 whirl:[.5,1,0,(O,t)=>{for(let i=0;i<3;i++)nz(O,t+i*.09,.18,.32,'bandpass',500,1900,.9,.04);tn(O,t,130,70,.3,.3)}],
 thud:[.2,0,0,(O,t,k)=>{tn(O,t,150-50*k,56,.10+.10*k,.30+.34*k);nz(O,t,.05+.05*k,.20+.16*k,'lowpass',2400,500,.6)}],
 crit:[.35,1,0,(O,t)=>{tn(O,t,120,42,.24,.7);nz(O,t,.10,.38,'lowpass',3200,500,.6);nz(O,t+.01,.09,.12,'bandpass',2600,1500,1.5)}],
 hurt:[.3,1,0,(O,t,k)=>{tn(O,t,104,44,.20,.55+.3*k);nz(O,t,.12,.26,'lowpass',900,200,.7)}],
 chime:[.4,0,.2,(O,t)=>{zing(O,t,784,.22,.07);zing(O,t+.06,1175,.26,.05)}],
 heal:[.8,1,.4,(O,t)=>{[523,659,784,1047].forEach((f,i)=>zing(O,t+i*.055,f,.4,.075));sweep(O,t,900,2600,.5,.05)}],
 fire:[.35,0,0,(O,t)=>{nz(O,t,.28,.30,'bandpass',420,1300,.7,.05);tn(O,t,180,80,.2,.16)}],
 blast:[1,1,.25,(O,t)=>{boom(O,t,.85,92,.5);nz(O,t,.5,.30,'lowpass',2600,220,.5);crackle(O,t+.12,6,.45,.13)}],
 meteor:[1.6,2,.4,(O,t)=>{boom(O,t,1.15,74,.95);nz(O,t,.9,.42,'lowpass',3000,150,.5);crackle(O,t+.15,10,.8,.15)}],
 embers:[.5,0,0,(O,t)=>{nz(O,t,.35,.18,'bandpass',500,900,.8,.08);crackle(O,t,5,.35,.12)}],
 ice:[.5,0,.2,(O,t)=>{for(let i=0;i<4;i++)tn(O,t+i*.028,rr(1500,2900),rr(1200,2000),.16,.055,'triangle');nz(O,t,.22,.13,'highpass',3200,5200,.7)}],
 nova:[1,1,.35,(O,t)=>{boom(O,t,.5,110,.35);nz(O,t,.5,.20,'bandpass',4200,1200,.8);for(let i=0;i<8;i++)tn(O,t+.03+rnd()*.3,rr(1300,3000),rr(1000,2200),.2,.04,'triangle')}],
 shatter:[.8,2,.3,(O,t)=>{nz(O,t,.035,.55,'highpass',1900,1200,.6,.001);for(let i=0;i<9;i++)tn(O,t+rnd()*.2,rr(1700,3800),rr(1300,2600),.09,.05,'triangle');nz(O,t,.22,.24,'highpass',2400,4000,.6);tn(O,t,160,60,.16,.32)}],
 zap:[.6,1,.3,(O,t)=>{nz(O,t,.06,.5,'highpass',1700,900,.5,.001);for(let i=0;i<5;i++)nz(O,t+.03+i*.035,.04,.20,'bandpass',rr(1500,4200),undefined,1.4);tn(O,t,90,38,.4,.5)}],
 beam:[.7,1,.25,(O,t)=>{pad(O,t,[293.7,440,587],.5,.06,2600,.02);nz(O,t,.4,.16,'bandpass',1500,3200,1.2,.02);tn(O,t,110,60,.35,.42)}],
 blink:[.35,1,.2,(O,t)=>{sweep(O,t,500,3400,.18,.18);tn(O,t+.07,320,1050,.13,.10)}],
 rush:[.4,1,0,(O,t)=>{nz(O,t,.3,.32,'bandpass',260,1300,.8,.05);tn(O,t+.12,95,48,.2,.45)}],
 bash:[.5,1,.15,(O,t)=>{tn(O,t,140,50,.22,.7);bell(O,t,310,.32,.10);nz(O,t,.10,.3,'lowpass',2600,500,.6)}],
 crack:[.8,1,.2,(O,t)=>{boom(O,t,.7,82,.45);for(let i=0;i<6;i++)nz(O,t+rnd()*.25,.05,.22,'bandpass',rr(400,1500),undefined,1.6)}],
 ward:[.8,1,.35,(O,t)=>{bell(O,t,523,.6,.10);bell(O,t+.05,784,.5,.06);sweep(O,t,700,2200,.35,.07)}],
 cry:[.8,1,.3,(O,t)=>{pad(O,t,[146.8,220,293.7],.6,.13,1300,.05);drum(O,t,.6)}],
 veil:[.6,0,.3,(O,t)=>{nz(O,t,.45,.17,'bandpass',1500,500,.8,.12);tn(O,t,620,390,.3,.04)}],
 snare:[.4,0,0,(O,t)=>{nz(O,t,.07,.3,'bandpass',900,400,1.4);tn(O,t,420,170,.14,.16,'triangle')}],
 pull:[.6,1,.1,(O,t)=>{nz(O,t,.4,.28,'bandpass',1700,300,1.1,.16);tn(O,t+.2,120,55,.22,.4)}],
 whistle:[1,1,.2,(O,t)=>{tn(O,t,1250,330,.78,.05,'sine',.12);nz(O,t,.8,.12,'bandpass',2400,500,1.8,.4)}],
 death:[.9,1,.35,(O,t)=>{tn(O,t,330,82,.5,.18,'triangle');boom(O,t,.45,80,.4);zing(O,t+.1,440,.5,.04)}],
 kill:[.9,2,.35,(O,t)=>{drum(O,t,.6);[440,587,880].forEach((f,i)=>bell(O,t+.05+i*.075,f,.5,.085))}],
 // a piece of light: every one a step higher, so you hear how much you carry
 light:[.5,2,.3,(O,t,k=0)=>{const f=523*2**(Math.min(14,Math.round(k*14))*2/12*.86);bell(O,t,f,.42,.1);bell(O,t+.05,f*1.5,.35,.05)}],
 level:[1.4,2,.45,(O,t)=>{[293.7,370,440,587,740].forEach((f,i)=>bell(O,t+i*.075,f,.75,.085));pad(O,t+.1,[146.8,220,293.7],1.1,.06,1400,.12)}],
 // legendary powers
 'Second Dawn':[1,1,.35,(O,t)=>{boom(O,t,.55,120,.35);[587,740,880].forEach((f,i)=>bell(O,t+i*.03,f,.5,.07))}],
 'Cataclysm':[1.6,2,.45,(O,t)=>{boom(O,t,1.05,62,1);nz(O,t,.7,.3,'lowpass',1500,120,.7);pad(O,t,[73.4,77.8,110],1,.12,700,.03)}],
 'Worldbreaker':[1.2,1,.3,(O,t)=>{for(let i=0;i<4;i++){tn(O,t+i*.07,110-i*9,40,.25,.5);nz(O,t+i*.07,.13,.24,'bandpass',800-i*100,300,1)}}],
 'Helios Ring':[.5,0,0,(O,t)=>{nz(O,t,.34,.2,'bandpass',600,1300,.7,.08);crackle(O,t,3,.25,.08)}],
 'Dawnpiercer':[.4,0,.2,(O,t)=>{tn(O,t,1500,700,.16,.07,'triangle');bell(O,t+.02,1175,.22,.05)}],
 'Thornheart':[.8,1,.3,(O,t)=>{for(let i=0;i<4;i++)nz(O,t+i*.03,.07,.2,'bandpass',rr(500,1200),undefined,2);[440,554,659].forEach((f,i)=>zing(O,t+.05+i*.05,f,.35,.07))}],
 'First Sun':[1.2,2,.4,(O,t)=>{boom(O,t,.85,100,.5);bell(O,t,392,.9,.15);bell(O,t+.02,587,.8,.09)}],
 // promotions
 'Promotion':[2.4,3,.6,(O,t)=>{sweep(O,t,260,2400,.3,.16);const u=t+.28;boom(O,u,.7,82,.7);[293.7,370,440,587,880].forEach((f,i)=>bell(O,u+i*.07,f,1,.09));pad(O,u,[146.8,220,293.7,370],1.8,.075,1700,.08)}],
 'Archmage':[.6,1,.3,(O,t)=>{zing(O,t,880,.3,.07);zing(O,t+.05,1319,.35,.06);nz(O,t,.2,.16,'bandpass',900,3200,1);tn(O,t,160,70,.18,.3)}],
 'Stormcaller':[.6,1,.3,(O,t)=>{nz(O,t,.05,.45,'highpass',2100,1100,.5,.001);for(let i=0;i<4;i++)nz(O,t+.03+i*.04,.03,.18,'bandpass',rr(1800,4600),undefined,1.6);tn(O,t,120,44,.3,.4);tn(O,t,1700,500,.09,.05,'square')}],
 'Crusader':[1.4,2,.5,(O,t)=>{bell(O,t,440,1.1,.15);bell(O,t+.03,659,.9,.10);pad(O,t,[220,277.2,329.6],1,.07,1500,.06);boom(O,t,.4,100,.35)}],
 'Warlord':[.3,0,.1,(O,t)=>{drum(O,t,.42,92);nz(O,t,.12,.12,'bandpass',500,1300,.9,.03)}],
 'Royal Light':[1.1,1,.45,(O,t)=>{[587,740,1109].forEach((f,i)=>bell(O,t+i*.04,f,.7,.08));sweep(O,t,700,2600,.4,.09);tn(O,t,146.8,110,.3,.25)}],
 'Pathfinder':[.45,1,.15,(O,t)=>{sweep(O,t,700,2800,.24,.16);zing(O,t+.04,988,.2,.05)}],
 // the Paladin: air and bells instead of wood
 lightbolt:[.4,0,.12,(O,t)=>{nz(O,t,.12,.18,'bandpass',2600,1100,.9);tn(O,t,1320,990,.10,.12,'triangle');bell(O,t+.012,1760,.16,.05)}],
 mark1:[.5,1,.3,(O,t)=>{bell(O,t,880,.36,.16)}],
 mark2:[.7,1,.35,(O,t)=>{bell(O,t,1175,.5,.18);zing(O,t+.05,1760,.3,.07)}],
 'Judged':[1.3,2,.45,(O,t)=>{tn(O,t,124,50,.24,.85);nz(O,t,.10,.3,'highpass',2600,1500,.5,.002);[587,740,880,1175].forEach((f,i)=>bell(O,t+.01+i*.018,f,.8,.13));sweep(O,t+.12,900,3000,.3,.09);zing(O,t+.42,1480,.3,.05)}],
 remedy:[1.2,1,.5,(O,t)=>{pad(O,t,[293.7,440,587],.9,.055,2100,.08,'triangle');[740,880,1175].forEach((f,i)=>bell(O,t+.05+i*.08,f,.6,.06))}],
 chilled:[.9,2,.35,(O,t)=>{tn(O,t,2350,2310,.7,.045,'sine',.05);tn(O,t+.02,3130,3080,.5,.022,'sine',.05);nz(O,t,.25,.09,'highpass',4200,6000,.6,.06)}],
 // a shot rings off the Knight's plates
 clang:[.5,1,.15,(O,t)=>{nz(O,t,.03,.42,'highpass',2600,1600,.6,.001);bell(O,t,415,.26,.16);bell(O,t,623,.16,.08);tn(O,t,150,70,.09,.4)}],
 // pressing an ultimate: struck at once, then one second of rising breath
 wrathCall:[1.5,4,.5,(O,t)=>{drum(O,t,1.05,62);nz(O,t,.07,.4,'highpass',2100,1200,.5,.001);bell(O,t,293.7,1.1,.24);bell(O,t+.004,587,.8,.12);nz(O,t+.02,.86,.34,'bandpass',260,2900,1.2,.72);tn(O,t+.02,110,330,.86,.13,'triangle',.6);for(const [i,v] of [[.3,.45],[.55,.6],[.76,.75]])drum(O,t+i,v,70)}],
 // a wall charge is back
 walltick:[.2,1,.1,(O,t)=>{zing(O,t,1245,.10,.10);tn(O,t,310,250,.05,.14,'triangle')}],
 // runes and relics of a build
 'Chains':[.8,1,.15,(O,t)=>{for(let i=0;i<6;i++){const u=t+i*.035+rnd()*.01;tn(O,u,rr(1700,2700),rr(1300,1900),.07,.05,'square');nz(O,u,.045,.17,'bandpass',rr(2400,4200),undefined,2.4)}tn(O,t+.2,150,58,.2,.6);bell(O,t+.21,370,.45,.09);nz(O,t+.2,.08,.3,'lowpass',2600,500,.7)}],
 'Decoy':[.7,1,.3,(O,t)=>{sweep(O,t,600,2600,.22,.30);zing(O,t+.05,740,.28,.12);zing(O,t+.13,747,.32,.11);zing(O,t+.21,733,.3,.09)}],
 'Decoy Burst':[.8,1,.25,(O,t)=>{boom(O,t,.5,120,.3);for(let i=0;i<7;i++)tn(O,t+rnd()*.12,rr(1500,3000),rr(1000,2000),.12,.045,'triangle');sweep(O,t,2600,500,.3,.12)}],
 'Radiance':[1,1,.3,(O,t)=>{pad(O,t,[523.3,659.3,784],.9,.07,2400,.05);pad(O,t+.12,[1046.5,1318.5],.7,.03,4000,.05)}],
 'Lifelink':[1,1,.3,(O,t)=>{pad(O,t,[392,493.9,587.3],1,.07,1800,.08);tn(O,t+.1,587,784,.3,.12)}],
 'Shrine Taken':[1.2,1,.3,(O,t)=>{pad(O,t,[392,587.3,784],1.3,.09,2600,.03);tn(O,t+.16,784,1175,.45,.18)}],
 'Blood Pact':[1.2,1,.35,(O,t)=>{for(const u of [0,.26]){tn(O,t+u,82,46,.17,.62);nz(O,t+u,.06,.12,'lowpass',500,160,.7)}pad(O,t+.05,[110,130.8,164.8],1,.085,900,.12);sweep(O,t,1500,300,.4,.10)}],
 'Kill Burst':[.7,2,.2,(O,t)=>{sweep(O,t,320,2400,.2,.3);tn(O,t,130,62,.18,.75);zing(O,t+.05,880,.22,.09);zing(O,t+.11,1319,.3,.09)}],
 'Rune Up':[1.8,3,.5,(O,t)=>{sweep(O,t,300,2200,.22,.13);[440,554,659,880].forEach((f,i)=>bell(O,t+.06+i*.085,f,.85,.1));pad(O,t+.2,[220,277.2,329.6],1.2,.07,1700,.1);drum(O,t+.05,.45)}],
 'Phoenix':[2.6,4,.6,(O,t)=>{nz(O,t,.9,.36,'bandpass',300,1900,.7,.25);boom(O,t+.2,1,70,.9);tn(O,t+.16,1100,2100,.22,.07,'triangle',.05);tn(O,t+.4,2100,1250,.45,.06,'triangle',.03);[293.7,440,587,880].forEach((f,i)=>bell(O,t+.3+i*.07,f,1.3,.09));pad(O,t+.3,HERO,1.8,.07,1900,.12)}],
 'Relic':[1.8,3,.6,(O,t)=>{[587,880,1175,1760].forEach((f,i)=>bell(O,t+i*.11,f,1,.075));pad(O,t+.1,[146.8,220,293.7],1.5,.06,1400,.2);sweep(O,t,900,3000,.5,.05)}],
 'Sprint':[.5,1,0,(O,t)=>{nz(O,t,.32,.26,'bandpass',400,2100,.9,.06);for(let i=0;i<3;i++)tn(O,t+i*.07,170,80,.06,.2)}],
 // heard under a grown rune: a deeper body at 15 kills, a golden ring for the Ascended
 grown:[.5,0,.15,(O,t)=>{tn(O,t,96,44,.3,.42);nz(O,t,.14,.12,'lowpass',900,200,.7)}],
 grownGod:[.9,1,.35,(O,t)=>{tn(O,t,86,38,.4,.5);bell(O,t+.01,587,.6,.055);bell(O,t+.02,880,.45,.035)}],
 // ultimates: one breath in, one great strike
 warnSun:[1.1,2,.4,(O,t)=>{tn(O,t,820,220,.85,.07,'sine',.15);nz(O,t,.85,.17,'bandpass',2600,380,1.5,.5);pad(O,t,[146.8,155.6],.95,.07,800,.5)}],
 warnBlade:[1.1,2,.5,(O,t)=>{pad(O,t,[146.8,220,293.7,440],1,.11,1700,.7);sweep(O,t,300,2400,.85,.12);drum(O,t,.5);drum(O,t+.4,.6)}],
 warnDawn:[1.1,2,.5,(O,t)=>{[440,554,659,880,1109].forEach((f,i)=>zing(O,t+i*.14,f,.6,.055));sweep(O,t,900,3000,.9,.08)}],
 'Sunfall':[1.7,2,.5,(O,t)=>{boom(O,t,1.05,70,.85);nz(O,t,.7,.34,'lowpass',2800,160,.5);bell(O,t,220,.7,.07)}],
 'Judgement':[2.2,3,.6,(O,t)=>{boom(O,t,1.2,62,1.15);bell(O,t,146.8,1.7,.24);bell(O,t+.01,293.7,1.2,.10);nz(O,t,.12,.3,'highpass',2000,1200,.5,.002)}],
 'Judgement Leap':[.6,2,.2,(O,t)=>{nz(O,t,.45,.35,'bandpass',300,1500,.8,.1);tn(O,t,100,50,.25,.5)}],
 'Thousand Dawns':[1.2,2,.5,(O,t)=>{for(let i=0;i<7;i++)nz(O,t+i*.022,.09,.12,'bandpass',rr(1500,2600),900,1.2);boom(O,t,.45,120,.35);[587,880,1175].forEach((f,i)=>bell(O,t+i*.03,f,.8,.06))}],
 'Ascension':[4,4,.7,(O,t)=>{sweep(O,t,180,2600,.5,.3);pad(O,t,[73.4,110],.7,.2,900,.45);const u=t+.5;boom(O,u,1.4,58,1.5);bell(O,u,146.8,2.6,.26);pad(O,u,HERO,2.8,.095,2000,.10);pad(O,u+.7,[196,293.7,392,493.9],2.3,.07,2200,.3);drum(O,u+.7,.6);drum(O,u+1.05,.7);nz(O,u,1.2,.22,'highpass',5200,2600,.4,.01)}],
 'Godfall':[4.5,4,.75,(O,t)=>{pad(O,t,[73.4,77.8],.6,.2,700,.4);sweep(O,t,2400,200,.48,.28);const u=t+.48;boom(O,u,1.5,52,1.8);nz(O,u,1.4,.4,'lowpass',2600,110,.5);bell(O,u,110,3,.28);pad(O,u+.25,[220,277.2,329.6,440],2.6,.09,1700,.35);for(let i=0;i<10;i++)zing(O,u+.4+i*.12,[880,1109,1319,1760][i%4],.5,.028)}],
 // news from the city, heard as far-off horns
 champion:[1.4,3,.6,(O,t)=>{pad(O,t,[220,293.7],.45,.08,1000,.08);pad(O,t+.32,[293.7,440],.9,.08,1200,.08)}],
 legend:[2,3,.6,(O,t)=>{drum(O,t,.5);pad(O,t,[146.8,220],.5,.1,1000,.07);pad(O,t+.36,[220,293.7],.5,.1,1200,.07);pad(O,t+.72,[293.7,440],1.2,.1,1500,.08)}],
 ascend:[3.4,3,.7,(O,t)=>{for(let i=0;i<3;i++)drum(O,t+[0,.22,.44][i],.55+.1*i,66);pad(O,t+.5,[73.4,146.8,220],1.1,.13,900,.1);pad(O,t+1.3,[77.8,155.6,233.1],.7,.12,1000,.08);pad(O,t+1.9,[73.4,146.8,220,293.7],1.5,.13,1400,.1)}],
 fall:[3,3,.7,(O,t)=>{bell(O,t,220,2,.18);bell(O,t+.5,277.2,1.8,.13);bell(O,t+1,440,2,.14);pad(O,t+.4,[146.8,220,277.2,370],2.2,.07,1500,.4)}],
 vanish:[1.8,2,.6,(O,t)=>{pad(O,t,[220,293.7],.7,.07,900,.15);pad(O,t+.5,[146.8,196],1.2,.07,600,.2)}],
 deed:[1.8,3,.5,(O,t)=>{[440,554,659,880].forEach((f,i)=>bell(O,t+i*.09,f,.9,.09));pad(O,t+.2,[220,277.2,329.6],1.3,.05,1500,.15)}],
 coin:[.3,1,0,(O,t)=>{zing(O,t,1319,.12,.07);zing(O,t+.06,1760,.18,.06)}],
 click:[.08,1,0,(O,t)=>{tn(O,t,520,380,.05,.07,'triangle')}],
 claim:[.9,2,.4,(O,t)=>{[587,740,1175].forEach((f,i)=>bell(O,t+i*.07,f,.6,.08))}],
 deny:[.25,1,0,(O,t)=>{tn(O,t,180,140,.12,.14,'triangle')}]
};
// Play one sound. v 0-1 loudness, pan -1..1, k strength; at = absolute context time.
function play(name,v=1,pan=0,k=.5,at){
 const q=S[name];if(!q||v<.03||!ready()||quiet())return false;const now=ac.currentTime,t=(at??now)+.005;if(at===undefined&&ac.state==='suspended')return false;
 const last=gap.get(name)??-9;if(t-last<(q[1]>1?.09:.05)&&t>=last)return false;ends=ends.filter(e=>e>now);if(ends.length>=MAXV-6+q[1]*2+(q[1]>2?8:0))return false;gap.set(name,t);ends.push(t+q[0]);
 const O=ac.createGain();O.gain.value=v*[1.9,1.35,1,1,.9][q[1]];let out=O;if(ac.createStereoPanner){out=ac.createStereoPanner();out.pan.value=cl(pan,-.8,.8);O.connect(out)}out.connect(comp);if(q[2]){const w=ac.createGain();w.gain.value=q[2]*.6;out.connect(w);w.connect(verb)}q[3](O,t,k);
 if(at===undefined)setTimeout(()=>{try{out.disconnect()}catch{}},(q[0]+2.2)*1000);return true}

// ---------------------------------------------------------------- reading the world
const keys=new WeakMap(),seen=new Map(),shots=new Map(),warned=new Map();let clock=-1,own=null,world=null,judge={key:'',n:0},chill=-9,walls={key:'',n:9};
const FX={'Lightning':'zap','Hook':'snare','Vault':'rush','Ricochet':'bolt','Meteor':'meteor','Embers':'embers','Frost Nova':'nova','Frost':'ice','Sunder':'crack','Snare':'snare','Rupture':'shatter','Disintegrate':'shatter','Shield Bash':'bash','Aegis':'ward','War Cry':'cry','Veil':'veil','Cleanse':'heal','Mending':'heal'};
function nameOf(f){if(f.effect&&S[f.effect])return f.effect;if(FX[f.effect])return FX[f.effect];const c=String(f.color||'').toLowerCase();
 if(f.type==='progress')return null;if(f.type==='arc')return f.full?'whirl':'cleave';if(f.type==='wave')return 'pull';
 if(f.type==='beam')return {'#ff9966':'fire','#94e6ff':'ice','#53cfff':'blink','#ff8559':'rush'}[c]||'beam';
 if(c==='#ff9966')return f.r<.8?'fire':'blast';if(c==='#ff965c')return 'blast';if(c==='#7fffc1')return 'heal';if(c==='#79ffc5')return 'heal';if(c==='#ffdf84')return null;if(c==='#ffdc87'||c==='#ffe099')return 'claim';if(c==='#80fff1')return 'pull';return null}
const OWNVOICE=new Set(['Radiance','Lifelink','Shrine Taken','Chains','Decoy','Decoy Burst','Blood Pact','Kill Burst','Rune Up','Phoenix','Relic','Sprint','Judged']);
const loud=(o,p,reach=7)=>{if((o.z<0)!==(p.z<0))return .0;const d=Math.hypot(o.x-p.x,o.y-p.y);if(d>reach*3.4)return 0;return 1/(1+(d/reach)**2)*(o.z===p.z?1:.6)},side=(o,p)=>(o.x-p.x)/9;
const WARN={'Sunfall':'warnSun','Judgement':'warnBlade','Thousand Dawns':'warnDawn','Meteor':'whistle','Cataclysm':'pull'},FAR=new Set(['Sunfall','Judgement','Thousand Dawns','Ascension','Godfall','Meteor']);
function frame(s,p){
 if(!ready())return;master.gain.setTargetAtTime(quiet()?0:vol*.85,ac.currentTime,.05);
 if(!s||!p||quiet()||ac.state==='suspended'){own=null;drums(0,0);return}
 const t=s.time;if(world!==s.seed&&s.seed!==undefined||t<clock-.5){seen.clear();shots.clear();warned.clear();own=null}world=s.seed;clock=t;
 for(const f of s.fx){let k=keys.get(f);if(!k)keys.set(f,k=[f.type,f.effect,f.text,f.color,f.x.toFixed(2),f.y.toFixed(2),f.end.toFixed(3),f.r].join('|'));if(seen.has(k))continue;seen.set(k,t);if(t-(f.end-f.life)>.35)continue;
  if(f.type==='hit'){const m=/^[−-](\d+)/.exec(String(f.text));const v=loud(f,p,5);if(m&&f.plated)play('clang',v*.9,side(f,p));else if(m){const n=+m[1],me=Math.hypot(f.x-p.x,f.y-p.y)<.3;if(me)play('hurt',.8,0,cl(n/60));else play(n>=40?'crit':'thud',v*.75,side(f,p),cl(n/50))}else if(f.text==='SHATTER')play('shatter',v,side(f,p));else if(f.text==='FREEZE')play('ice',v,side(f,p));continue}
  let n=nameOf(f);if(n==='heal'&&f.color==='#79ffc5'&&s.players.some(a=>a.c===2&&a.hp>0&&a.z===f.z&&Math.hypot(a.x-f.x,a.y-f.y)<.7))n='remedy';if(n){const v=loud(f,p,FAR.has(f.effect)?12:6)*(FAR.has(n)?1:.85);play(n,v,side(f,p));if(f.tier>1&&!OWNVOICE.has(f.effect))play(f.tier>2?'grownGod':'grown',v*.8,side(f,p))}}
 for(const f of s.fields||[]){const w=WARN[f.type];if(!w||t>=f.start)continue;const k=f.type+f.start.toFixed(2)+f.x.toFixed(1);if(!warned.has(k)){warned.set(k,t);play(w,loud(f,p,11),side(f,p))}}
 for(const a of s.shots){const k=a.id+'|'+(a.end??0).toFixed?.(2);if(shots.has(k)){shots.set(k,t);continue}shots.set(k,t);if(a.spell==='Thousand Dawns')continue;const v=loud(a,p,5);play(a.color===C.classes[2].color||['Pierce','Power Shot','Ricochet','Vault'].includes(a.spell)||a.pierced&&!a.spell?'lightbolt':a.spell?'bolt':'spark',v*.6,side(a,p))}
 for(const [m,L] of [[seen,2.5],[warned,4],[shots,.6]])for(const [k,v] of m)if(t-v>L)m.delete(k);
 // the player: kills, levels, death
 if(own&&own.life===p.life){if(p.lit){if((p.light|0)>own.light)play('light',.8,0,cl(p.light/25));if((p.tally?.kills||0)>own.felled)play('kill',.9)}else if(p.kills>own.kills)play('kill',.9);if(p.level>own.level)play('level',.9);if(p.gold>own.gold&&p.kills===own.kills)play('coin',.6)}if(own&&own.hp>0&&p.hp<=0)play('death',1);own={life:p.life,kills:p.kills,light:p.light|0,felled:p.tally?.kills||0,level:p.level,hp:p.hp,gold:p.gold};
 // marks of the Paladin rise in tone, so you hear when Volley will judge; on shared prey everybody hears it
 if(p.hp>0&&(p.c===2||(q=>q&&C.prey(q))(s.players.find(a=>a.id===p.focus)))){const b=s.players.find(a=>a.id===p.focus)||null,m=b&&typeof ASCEND!=='undefined'&&ASCEND.shared?.(b,s,t)||b?.marks?.[p.id],n=m?.end>t?m.n|0:0,key=b?b.id+'|'+b.life:'';if(judge.key===key&&n>judge.n)play(n>1?'mark2':'mark1',.75);judge={key,n}}
 for(const w of s.wraths||[]){const k='call'+w.id+w.start.toFixed(2);if(t<w.start&&!warned.has(k)){warned.set(k,t);play('wrathCall',w.id===p.id?1:loud(w,p,12)*.8,w.id===p.id?0:side(w,p))}}
 if(p.runes&&C.wallCharges){const n=C.wallCharges(p,t)?.n,key=p.id+'|'+p.life;if(walls.key===key&&n>walls.n&&p.hp>0)play('walltick',.9);walls={key,n}}
 if(p.chill>t&&!(chill>t-.05))play('chilled',.7);chill=p.chill>t?t:-9;
 // war drums: louder when an Ascended is close
 let k=0;if(!s.duel&&!s.party)for(const a of s.players)if(a.ascended&&a.hp>0){const d=a.id===p.id?6:Math.hypot(a.x-p.x,a.y-p.y);k=Math.max(k,cl(1-(d-5)/17)*((a.z<0)===(p.z<0)?1:.3))}drums(k,Math.max(s.age|0,k?1:0))}
const PAT=[1,0,0,.45,.8,0,.45,0,1,0,.4,.4,.85,0,.6,.7];
function drums(k,age){
 if(k>.04&&!drone){const o=[36.7,55,55.4].map((f,i)=>{const o=ac.createOscillator();o.type=i?'sawtooth':'sine';o.frequency.value=f*2;return o}),f=ac.createBiquadFilter(),e=ac.createGain();f.type='lowpass';f.frequency.value=170;e.gain.value=0;o.forEach(o=>{o.connect(f);o.start()});f.connect(e);e.connect(comp);drone={o,e,f}}
 if(!drone)return;const now=ac.currentTime;drone.e.gain.setTargetAtTime(k*.10,now,.6);if(k<=.04){if(!drone.off)drone.off=now;if(now-drone.off>4){drone.o.forEach(o=>o.stop());drone.e.disconnect();drone=null}return}drone.off=0;
 const step=60/(88+7*age)/2;if(nextBeat<now-.3)nextBeat=now+.05;while(nextBeat<now+.14){const v=PAT[beat%16]*(age>2&&beat%2?1.15:1);if(v){const O=ac.createGain();O.gain.value=k*.42;O.connect(comp);const w=ac.createGain();w.gain.value=.25;O.connect(w);w.connect(verb);drum(O,nextBeat,v,beat%8===4?84:66);setTimeout(()=>{O.disconnect();w.disconnect()},2600)}beat++;nextBeat+=step}}
function omen(o){if(!o)return;const n={champion:'champion',legend:'legend',ascend:'ascend',rank:'ascend',fall:'fall',vanish:'vanish',return:'champion'}[o.type];if(n)play(n,o.type==='champion'?.6:.8)}
const ui=n=>play(S[n]?n:'click',.7);
const set=v=>{vol=cl(+v||0);try{localStorage.setItem('sunfall.volume',vol)}catch{}if(ac)master.gain.setTargetAtTime(quiet()?0:vol*.85,ac.currentTime,.05)};
return {frame,omen,ui,set,play,names:Object.keys(S),get volume(){return vol},voices:()=>ends.length}})();
