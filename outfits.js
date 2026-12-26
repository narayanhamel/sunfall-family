'use strict';
// SUNFALL OUTFITS: five earned outfits and the marks of a promotion.
// The owner's painted sprites stay the base. Each look is his own cell with the
// cloth, trim and metal re-dyed, plus a few ornaments in the same ink-and-cel style.
// Every look is painted once into one canvas. Without an outfit nothing here runs.
window.OUTFITS=(()=>{
const TAU=Math.PI*2,INK='#0b111c',PAD=48,CELL=256+PAD*2,FOOT=[251,503,757,1013,1271,1522],SCALE=[.174,.169,.171];
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,k)=>a+(b-a)*k;
const list=[
 {id:'dawn',name:'First Dawn',text:'Warm sunrise trim for the first heroes of the city.'},
 {id:'eternal',name:'The Eternal',text:'White and gold, with a light for each class.'},
 {id:'deathless',name:'The Deathless',text:'Bone and ember. One hundred kills in one life.'},
 {id:'godslayer',name:'Godslayer',text:'Black steel that carries a broken sun.'},
 {id:'prince',name:'Merchant Prince',text:'Purple velvet, white fur and a great deal of gold.'}];
const ids=new Set(list.map(o=>o.id));

// ---------------------------------------------------------------- dyes
// A ramp runs from ink (dark) to light. cloth has a second ramp that comes up from the hem.
const EYE=['#a6fff6','#ffd98a','#a8ffd8'];
const DYE={
 dawn:c=>({cloth:[['#171a4a','#3a3f9e','#6f74d8','#c4b8ff'],['#4a1020','#c03a3a','#f0705a','#ffc0a0'],['#0b3a3c','#17806a','#4cc49a','#c8f5c4']][c],
  hem:['#6a1f3a','#ee6a4a','#ffae5a','#fff0b0'],from:158,to:226,trim:['#7a2c14','#ee8a2a','#ffc94a','#fff6c4'],steel:['#5a4358','#b98f96','#ecc8b4','#fff4e0'],gem:['#b8401c','#ff8a3a','#ffc85a','#fff8d0'],plume:['#8a1f3a','#f0603a','#ffa43a','#ffe88a']}),
 eternal:c=>({cloth:['#8089a6','#d6dcea','#fbfbff','#ffffff'],hem:[['#4a86b8','#9cd4f0','#d8f4ff','#ffffff'],['#b8604a','#f2b090','#ffe2cc','#ffffff'],['#3f9a78','#9ce0bc','#dcfbe6','#ffffff']][c],from:196,to:232,
  trim:['#8a5a1c','#dda53a','#ffdc7a','#fffbe0'],steel:['#7480a0','#c4cde2','#f2f5fc','#ffffff'],gem:['#a88a4a','#f0d48a','#fff2c8','#ffffff'],plume:['#8f9cc0','#d8e0f0','#ffffff','#ffffff']}),
 deathless:()=>({cloth:['#0e0c12','#26212a','#453a42','#7a6a68'],hem:['#2a0c0a','#a8300f','#ff7a1c','#ffe08a'],from:192,to:232,
  trim:['#3a2f28','#8f7f68','#cdbf9f','#f4ecd2'],steel:['#1a171d','#3d373f','#6d6266','#b3a59a'],gem:['#5a1408','#d8440f','#ff9a2c','#ffe9a0'],plume:['#2a0c0a','#b0320f','#ff7a1c','#ffd878']}),
 godslayer:c=>({cloth:['#0a0e18','#171f30','#2c3950','#5a6f92'],hem:['#1a0810','#5a1220','#8f2030','#d0605a'],from:205,to:236,
  trim:['#2a3344','#5f7088','#9fb2c6','#e8f4ff'],steel:['#0d131e','#26324a','#4a5d7c','#a4bcd8'],gem:['#1c2536','#3d4f6c','#7f98b8','#e0f0ff'],plume:['#0a0e18','#1a2336','#33435e','#7088ac']}),
 prince:()=>({cloth:['#260a45','#5a1f96','#8a3fd0','#d39bff'],hem:['#3a0a45','#8a2292','#c44ac0','#ffb0ea'],from:190,to:236,
  trim:['#7a4210','#e09a20','#ffd23f','#fff8b8'],steel:['#6a4a1c','#c8963a','#f4d27a','#fffbe0'],gem:['#8a3f10','#f0a428','#ffdf70','#fffbe0'],plume:['#4a1480','#8f3ad8','#c884ff','#f4dcff']})
};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),ink=rgb(INK);
const table=r=>{const s=[ink,...r.map(rgb)],o=new Uint8ClampedArray(768);for(let i=0;i<256;i++){const q=Math.pow(i/255,.92)*(s.length-1),j=Math.min(s.length-2,q|0);for(let k=0;k<3;k++)o[i*3+k]=lerp(s[j][k],s[j+1][k],q-j)}return o};
// Which material is this pixel? His palette separates cleanly by hue.
function dye(px,cls,tier,back,d){
 const T={},done=new Uint8Array(65536);for(const k of ['cloth','hem','trim','steel','gem','plume'])T[k]=table(d[k]);
 for(let i=0,n=px.length;i<n;i+=4){
  if(!px[i+3])continue;const r=px[i],gg=px[i+1],b=px[i+2],M=Math.max(r,gg,b),m=Math.min(r,gg,b),C=M-m;if(M<34)continue;
  const y=(i>>2)/256|0,x=(i>>2)%256,L=.3*r+.59*gg+.11*b,sat=C/M;let h=0;if(C)h=M===r?((gg-b)/C+6)%6*60:M===gg?((b-r)/C+2)*60:((r-gg)/C+4)*60;
  // his glowing eyes keep the class colour, so you always know who is looking at you
  if(!back&&cls!==1&&y>84&&y<128&&x>92&&x<166&&h>140&&h<(cls?200:225))continue;
  let t=null,v=0;
  const own=sat>.2&&(cls===0?h>175&&h<275:cls===1?(h>325||h<18)&&(y<216||sat>.5):h>66&&h<186);
  if(cls===1&&y<(tier===3?60:62)&&sat>.45&&(h<(tier===3?(y<36?56:36):18)||h>325)&&!(tier>1&&!back&&y>40&&x>118&&x<140)){t=T.plume;v=(L-20)/(tier===3?185:125)}
  else if(own&&(L<(cls===1?999:cls===0?104:108)||M<(cls===0?186:150)||C<90&&M<235&&y<130)){t=T.cloth;v=(L-22)/(cls===0?92:cls===1?92:98);const k=cl((y-d.from)/(d.to-d.from));if(k>0){const e=cl(v*255,0,255)|0,f=k*k*(3-2*k);px[i]=lerp(T.cloth[e*3],T.hem[e*3],f);px[i+1]=lerp(T.cloth[e*3+1],T.hem[e*3+1],f);px[i+2]=lerp(T.cloth[e*3+2],T.hem[e*3+2],f);done[i>>2]=1;continue}}
  else if(own){t=T.gem;v=(L-50)/200}
  else if(h>=18&&h<=66&&sat>.26&&M>140){t=T.trim;v=(L-45)/200}
  else if(cls===1&&sat<.3&&L>44){t=T.steel;v=(L-26)/215}
  else if(cls!==1&&sat<.3&&L>126){t=T.steel;v=(L-26)/225}
  if(t){const e=(cl(v)*255|0)*3;px[i]=t[e];px[i+1]=t[e+1];px[i+2]=t[e+2];done[i>>2]=1}
 }
 // Blended pixels between two materials kept the old colour: take it from both sides.
 for(let k=258;k<65278;k++){if(done[k]||!px[k*4+3]||Math.max(px[k*4],px[k*4+1],px[k*4+2])<56)continue;
  for(const [u,v] of [[1,1],[256,256],[1,2],[2,1],[256,512],[512,256]])if(done[k-u]===1&&done[k+v]===1){for(let c=0;c<3;c++)px[k*4+c]=(px[(k-u)*4+c]+px[(k+v)*4+c])/2;done[k]=2;break}}
}

// ---------------------------------------------------------------- brushes, in his 256 pixel cell
const path=(p,close=true)=>{g.beginPath();if(typeof p==='function')p();else{for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])}if(close)g.closePath()};
// One cel-shaded part: ink line, light from the upper left, shade at the lower right.
function cel(p,[dark,mid,lit],w=9,k=1){
 path(p);g.strokeStyle=INK;g.lineWidth=w;g.stroke();g.save();g.clip();g.fillStyle=lit;g.fillRect(-90,-90,440,440);
 g.translate(2.6*k,3.2*k);path(p);g.fillStyle=mid;g.fill();g.translate(-6*k,-7*k);g.beginPath();g.rect(-200,-200,700,700);
 if(typeof p==='function')p();else{g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])}g.closePath();g.fillStyle=dark;g.fill('evenodd');g.restore();
}
const mir=(d,f)=>{g.save();g.translate(128,0);g.scale(d,1);f(d);g.restore()},both=f=>{mir(-1,f);mir(1,f)};
const stroke=(p,col,w)=>{path(p,false);g.strokeStyle=col;g.lineWidth=w;g.stroke()};
const inked=(p,col,w,o=5)=>{stroke(p,INK,w+o);stroke(p,col,w)};
const orb=(x,y,r,c,w=7)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.strokeStyle=INK;g.lineWidth=w;g.stroke();g.fillStyle=c[1];g.fill();g.save();g.clip();g.beginPath();g.arc(x+r*.35,y+r*.45,r,0,TAU);g.rect(x-r*2,y-r*2,r*4,r*4);g.fillStyle=c[2];g.fill('evenodd');g.beginPath();g.arc(x-r*.3,y-r*.4,r*1.05,0,TAU);g.rect(x-r*2,y-r*2,r*4,r*4);g.fillStyle=c[0];g.fill('evenodd');g.restore();g.fillStyle='#ffffffe0';g.beginPath();g.arc(x-r*.35,y-r*.4,Math.max(1,r*.2),0,TAU);g.fill()};
const gem=(x,y,r,c,w=7)=>cel([x,y-r*1.25,x+r,y,x,y+r*1.25,x-r,y],c,w,r/12);
const GOLD=['#c8701c','#ffc23c','#fff3b0'],BONE=['#9a8768','#d9cba8','#fbf4dc'],STEEL=['#121a2a','#33435e','#8fa8c8'],FUR=['#b9b2cc','#f4f0fa','#ffffff'],PURP=['#4a1488','#8a38d0','#cf96ff'];
const CLS=[['#1c6fd0','#5ad0ff','#e0fbff'],['#b8301c','#ff7a3a','#ffe0a0'],['#168a5a','#58e0a0','#e6ffe8']];
// Points of a sun: rays from a to b (radians), k marks which are long.
const rays=(x,y,r0,r1,r2,n,a,b)=>{const p=[];for(let i=0;i<=n*2;i++){const q=lerp(a,b,i/(n*2)),r=i%2?(i%4===1?r1:r2):r0;p.push(x+Math.cos(q)*r,y+Math.sin(q)*r)}return p};
const halfSun=(x,y,r,c=GOLD,w=8)=>{cel(rays(x,y,r*1.12,r*1.95,r*1.6,7,Math.PI,TAU),['#c8401c','#ff8a2c','#ffd07a'],w,r/16);cel(()=>{g.moveTo(x-r,y);g.arc(x,y,r,Math.PI,TAU);g.lineTo(x-r,y)},c,w*.7,r/16)};
// A sun torn in two. The right half slipped away and its edge still glows.
function brokenSun(x,y,r,w=8){
 const crack=[[0,-1.0],[-.22,-.45],[.16,-.12],[-.18,.3],[.1,.62],[-.06,1.0]].map(([a,b])=>[a*r*.9,b*r]);
 const part=(side,dx,dy,rot)=>{g.save();g.translate(x+dx,y+dy);g.rotate(rot);const a=[];const p=rays(0,0,r*.98,r*1.62,r*1.36,5,side<0?Math.PI/2:-Math.PI/2,side<0?Math.PI*1.5:Math.PI/2);for(let i=0;i<p.length;i+=2)a.push(p[i],p[i+1]);
  const c=side<0?crack:crack.slice().reverse();for(const [u,v] of c)a.push(u,v);cel(a,side<0?GOLD:['#8a3a14','#d8842a','#ffd880'],w,r/16);g.restore()};
 part(-1,-r*.10,0,-.05);part(1,r*.30,r*.16,.20);
 g.save();g.translate(x+r*.1,y+r*.05);stroke(crack.flat(),'#ff5a1c',r*.16);stroke(crack.flat(),'#fff0b0',r*.06);g.restore();
}
const feather=(x,y,len,w,rot,c,ow=8,k=1)=>{g.save();g.translate(x,y);g.rotate(rot);cel(()=>{g.moveTo(0,0);g.quadraticCurveTo(-w*1.1,-len*.42,-w*.25,-len);g.quadraticCurveTo(w*1.25,-len*.72,w*.75,-len*.28);g.quadraticCurveTo(w*.5,-len*.08,0,0)},c,ow,.9*k);stroke([0,-2,w*.12,-len*.45,-w*.12,-len*.9],c[0],2*k);g.restore()};
const bone=(x,y,u,v,w)=>{inked([x,y,u,v],BONE[1],w,8);stroke([x-1,y-1.5,u-1,v-1.5],BONE[2],w*.35);orb(x,y,w*.72,BONE,6);inked([lerp(x,u,.2),lerp(y,v,.2),u,v],BONE[1],w,0)};
const spike=(x,y,u,v,w,c,ow=8,bend=.25)=>{const dx=u-x,dy=v-y,l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l,mx=x+dx*.5+nx*l*bend,my=y+dy*.5+ny*l*bend;cel(()=>{g.moveTo(x-nx*w,y-ny*w);g.quadraticCurveTo(mx-nx*w*.6,my-ny*w*.6,u,v);g.quadraticCurveTo(mx+nx*w*.6,my+ny*w*.6,x+nx*w,y+ny*w)},c,ow,.8)};

// Where things sit on his figures: top of the head, brow, neck and chest.
const TOP=[[34,28,24,20],[60,60,60,60],[26,20,18,14]],brow=(c,t,back)=>c===1?(back?74:72):TOP[c][t]+(back?16:24),NECK=[148,150,146],WIDE=[46,46,46];
// ---------------------------------------------------------------- ornaments: under is behind the body, over in front
const ORN={
 dawn:{
  under(c,t,back){both(d=>{if(back||d<0)return;}); // long ends of the scarf wave out on one side
   const s=back?1:-1;mir(s,()=>{cel([26,146,70+t*3,150,104+t*2,168,92,176,110+t*2,190,72,182,34,166],['#c8482c','#ff8a4a','#ffd08a'],9)})},
  over(c,t,back){const y=NECK[c],w=WIDE[c];
   cel(()=>{g.moveTo(128-w,y-8);g.quadraticCurveTo(128,y+10,128+w,y-8);g.lineTo(128+w+3,y+4);g.quadraticCurveTo(128,y+30,128-w-3,y+4)},['#c8482c','#ff8a4a','#ffd08a'],9);
   stroke(()=>{g.moveTo(128-w+4,y+3);g.quadraticCurveTo(128,y+21,128+w-4,y+3)},'#fff0b0',2.6);
   if(back){halfSun(128,220,17+t);inked([90,221,166,221],GOLD[1],4,5)}
   else{halfSun(128,y+24,11);cel([112,y+23,144,y+23,140,y+30,116,y+30],GOLD,6,.6)}
   if(!back&&t<(c===1?2:3))halfSun(128,brow(c,t,back)+(c===1?6:4),12);
   if(t>=2)both(()=>{for(const [x,yy,a] of [[62,150,.95],[54,136,.6]])feather(x-8,yy+8,34+t*3,9,a,['#e0642c','#ffb14a','#fff0b0'],7)});
  }},
 eternal:{
  under(c,t,back){both(()=>cel([28,150,58+t*4,196,64+t*6,240,42,228,20,236],['#a9b4d0','#eef1f8','#ffffff'],9))},
  over(c,t,back){const y=NECK[c],w=WIDE[c],by=brow(c,t,back);
   cel(()=>{g.moveTo(128-w-6,y-6);g.quadraticCurveTo(128,y+8,128+w+6,y-6);g.lineTo(128+w+10,y+8);g.quadraticCurveTo(128+18,y+20,128,y+30);g.quadraticCurveTo(128-18,y+20,128-w-10,y+8)},['#a9b4d0','#ffffff','#ffffff'],9);
   stroke(()=>{g.moveTo(128-w-4,y+5);g.quadraticCurveTo(128-14,y+16,128,y+24);g.quadraticCurveTo(128+14,y+16,128+w+4,y+5)},'#e2a83a',3.4);
   // a gold wreath, open at the brow
   if(c!==1||back||t<2)both(()=>{for(let i=0;i<4;i++){const q=i/3,X=[12,28,41,48][i]*(c===1?.86:1),Y=by-6+[2,7,18,33][i];g.save();g.translate(X,Y);g.rotate(.62+q*.95);cel([0,-10,6,0,0,10,-6,0],GOLD,5.5,.5);g.restore()}});
   if(back){const Y=202;for(let i=0;i<3;i++){const a=-Math.PI/2+i*TAU/3;inked([128,Y,128+Math.cos(a)*22,Y+Math.sin(a)*22],'#e2a83a',4,5)}orb(128,Y,6,GOLD,6);for(let i=0;i<3;i++){const a=-Math.PI/2+i*TAU/3;gem(128+Math.cos(a)*24,Y+Math.sin(a)*24,8,CLS[i],6)}}
   else{gem(128,y+18,8,CLS[c],6);gem(128-19,y+11,6.4,CLS[(c+1)%3],5.5);gem(128+19,y+11,6.4,CLS[(c+2)%3],5.5);cel([120,y+36,136,y+36,140,222,128,231,116,222],['#c9d2e6','#ffffff','#ffffff'],7,.7);stroke([122,y+38,119,220,128,227,137,220,134,y+38],'#e2a83a',2.6)}
  }},
 deathless:{
  under(c,t,back){both(()=>{// a crown of bone behind the head, a torn cloak below
    const by=brow(c,t,back);for(const [x,u,v,w] of [[16,20,-42-t*2,6.5],[34,46+t,-30-t*2,6],[46,66+t*2,-8-t,5.5]])spike(x,by+8,u,by+v+14,w,BONE,8,.12);
    cel([30,150,66+t*4,186,74+t*5,227,60,219,56,240,44,224,34,238,26,220],['#120c10','#2c2228','#5a4646'],9);stroke([70+t*4,221,60,214,56,234,45,219,35,232],'#ff7a1c',3)})},
  over(c,t,back){const y=NECK[c];
   if(back){inked([128,y+8,128,218],BONE[1],8,8);for(let i=0;i<4;i++){const Y=y+18+i*15,w=30-i*4;both(()=>{inked(()=>{g.moveTo(2,Y);g.quadraticCurveTo(w*.75,Y-7,w,Y+10)},BONE[1],5.5,6);stroke(()=>{g.moveTo(3,Y-1.5);g.quadraticCurveTo(w*.7,Y-8,w-3,Y+3)},BONE[2],1.8)});orb(128,Y,5.4,BONE,5)}}
   else{for(let i=0;i<3;i++){const Y=y+20+i*13,w=25-i*4;both(()=>{inked(()=>{g.moveTo(5,Y+4);g.quadraticCurveTo(w*.9,Y+6,w,Y-8)},BONE[1],5.5,6);stroke(()=>{g.moveTo(6,Y+2.5);g.quadraticCurveTo(w*.8,Y+4,w-2,Y-6)},BONE[2],1.8)})}gem(128,y+34,7,['#b8300c','#ff8a24','#fff0a0'],7)}
   both(()=>{for(let i=0;i<3;i++){const X=40+i*11,Y=y-12+i*10;inked(()=>{g.moveTo(X-14,Y+12);g.quadraticCurveTo(X-4,Y-12,X+12,Y+6)},BONE[1],7,7);stroke(()=>{g.moveTo(X-13,Y+9);g.quadraticCurveTo(X-4,Y-13,X+9,Y+2)},BONE[2],2.2)}if(t>=2)spike(52,y-10,84+t*3,y-40-t*3,7,BONE,8,-.2)});
   // embers in the cracks of the cloth
   for(const p of [[96,206,102,216,98,226],[158,200,152,212,160,224],[118,214,124,224,120,232]]){stroke(p,'#ff5a14',4);stroke(p,'#ffe08a',1.6)}
   if(!back&&c!==1)both(()=>{const by=brow(c,t,back);for(const i of [0,1])spike(9+i*15,by+4+i*6,10+i*19,by+17+i*8,4,BONE,5.5,0)});
  }},
 godslayer:{
  under(c,t,back){const by=brow(c,t,back)+(c===1?10:22),R=c===1?44:58;
   // one horn stands, the other was struck off
   mir(back?-1:1,()=>{cel(()=>{g.moveTo(R-14,by-8);g.quadraticCurveTo(R+34,by-2,R+26+t*2,by-58-t*3);g.quadraticCurveTo(R+58+t*3,by-4,R-8,by+22)},STEEL,9);stroke(()=>{g.moveTo(R+4,by+3);g.quadraticCurveTo(R+36,by-4,R+31+t*2,by-38)},'#b8d0ea',2.6)});
   mir(back?1:-1,()=>{cel([R-14,by-8,R+12,by-8,R+15,by-15,R+20,by-7,R+26,by-10,R+22,by+8,R-8,by+22],STEEL,9);stroke([R+12,by-7,R+15,by-13,R+20,by-5,R+25,by-8],'#ff7a1c',5);stroke([R+13,by-8,R+15,by-12,R+20,by-6,R+24,by-8],'#fff0b0',2)});
   both(()=>{cel([28,150,70+t*4,186,78+t*5,236,58,222,30,240],['#3a0a14','#7a1a28','#c04a44'],9)})},
  over(c,t,back){const y=NECK[c];
   if(back)brokenSun(126,196,24+t);else{brokenSun(126,y+36,17+t*.6,7)}
   both(()=>{// stacked black plates
    for(const [X,Y,s] of [[58,y+8,.84],[50,y-6,1]]){cel([X-24*s,Y-10*s,X+4*s,Y-20*s,X+(34+t*2)*s,Y-(20+t*2)*s,X+22*s,Y+2*s,X+16*s,Y+16*s,X-18*s,Y+12*s],STEEL,8);stroke([X-16*s,Y-7*s,X+4*s,Y-14*s,X+22*s,Y-14*s],'#c8def4',2.4)}
    if(t>=2)stroke([44,y+1,64,y-3,74,y-12],'#ffc23c',3)});
   if(!back&&c!==1){const by=brow(c,t,back);both(()=>{cel([0,by-16,30,by-4,50,by+34,40,by+36,24,by+8,0,by+2],STEEL,7,.8)});inked([128,by-14,128,by+2],'#ffc23c',3,4)}
  }},
 prince:{
  under(c,t,back){both(()=>cel(()=>{g.moveTo(26,150);g.quadraticCurveTo(66+t*3,176,70+t*6,236);g.lineTo(28,238)},PURP,9));both(()=>stroke(()=>{g.moveTo(66+t*6,233);g.lineTo(30,235)},'#ffd23f',5));
   const by=brow(c,t,back);if(c!==1)mir(back?1:-1,()=>{feather(44,by+20,66+t*5,17,.42,FUR,9);feather(40,by+24,46+t*4,14,.98,PURP,9)})},
  over(c,t,back){const y=NECK[c],by=brow(c,t,back);
   // ermine collar
   const puff=[];for(let i=0;i<=8;i++){const q=i/8*2-1;puff.push([128+q*58,y-2+11*(1-q*q)+(back?-2:0),13-2*Math.abs(q)])}
   g.fillStyle=INK;for(const [X,Y,r] of puff){g.beginPath();g.arc(X,Y,r+4.4,0,TAU);g.fill()}
   for(const [X,Y,r] of puff){g.beginPath();g.arc(X,Y,r,0,TAU);g.fillStyle=FUR[0];g.fill();g.beginPath();g.arc(X-1.5,Y-2.5,r*.86,0,TAU);g.fillStyle=FUR[1];g.fill()}
   for(const [i,k] of [[0,1],[2,3],[4,-1],[6,3],[8,1]].filter(q=>back||q[0]!==4)){const [X,Y]=puff[i];g.fillStyle='#2a2036';g.beginPath();g.ellipse(X,Y+k,1.9,4.2,.2,0,TAU);g.fill()}
   if(back){orb(128,200,20+t,GOLD,8);g.strokeStyle='#a85a14';g.lineWidth=2.6;g.beginPath();g.arc(128,200,14+t,0,TAU);g.stroke();cel(rays(128,200,5,12,9,8,0,TAU),['#c8701c','#fff3b0','#fffdf0'],3,.4)}
   else{both(()=>inked(()=>{g.moveTo(34,y+10);g.quadraticCurveTo(28,y+38,4,y+44)},'#ffc23c',4.6,6));orb(128,y+46,13+t*.5,GOLD,8);cel(rays(128,y+46,3.4,8.6,6.6,8,0,TAU),['#c8701c','#fff3b0','#fffdf0'],2.6,.3)}
   if(c===1){if(t<2){cel([88,by-2,86,by-20,102,by-9,115,by-24,128,by-10,141,by-24,154,by-9,170,by-20,168,by-2],GOLD,8,.9);gem(128,by-6,5,['#8a1450','#ff4a90','#ffd0e0'],4)}}
   else if(!back){const s=t<2;if(s){cel([92,by+7,128,by-14,164,by+7,161,by+16,128,by-3,95,by+16],GOLD,7,.8);gem(128,by-6,8,['#8a1450','#ff4a90','#ffd0e0'],6)}else gem(128,by+(c===2?8:4),8,['#8a1450','#ff4a90','#ffd0e0'],5)}
   if(c!==1)mir(back?1:-1,()=>{orb(46,by+22,8,GOLD,7);orb(46,by+22,3.4,['#8a1450','#ff4a90','#ffd0e0'],2)});
   if(!back)mir(1,()=>{cel(()=>{g.moveTo(24,y+38);g.lineTo(38,y+38);g.quadraticCurveTo(50,y+58,31,y+61);g.quadraticCurveTo(13,y+58,24,y+38)},['#5a2f14','#9a5a26','#dca050'],7,.7);inked([23,y+40,39,y+40],'#ffc23c',3,3)});
  }}
};

// ---------------------------------------------------------------- one baked look per outfit, class, tier and side
const looks=new Map();
function sheet(id,c,t,back){
 const key=id+c+t+(back?1:0);let o=looks.get(key);if(o&&o.src===wardrobe.regalia){return o}
 const row=c*2+(back?1:0),sy=row*256,h=FOOT[row]-sy+1,cell=document.createElement('canvas');cell.width=cell.height=256;const q=cell.getContext('2d',{willReadFrequently:true});q.drawImage(wardrobe.regalia,t*256,sy,256,h,0,0,256,h);
 // A page opened straight from disk may not read pixels: then the ornaments alone tell the outfit.
 try{const d=q.getImageData(0,0,256,256);if(d?.data?.length){dye(d.data,c,t,back,DYE[id](c));q.putImageData(d,0,0)}}catch{}
 const im=document.createElement('canvas');im.width=CELL;im.height=PAD+h;const old=g;
 try{g=im.getContext('2d');g.lineJoin='round';g.lineCap='round';g.save();g.translate(PAD,PAD);ORN[id].under(c,t,back);g.restore();g.drawImage(cell,PAD,PAD);g.save();g.translate(PAD,PAD);ORN[id].over(c,t,back);g.restore()}finally{g=old}
 o={im,h,src:wardrobe.regalia};if(looks.size>=28)looks.delete(looks.keys().next().value);looks.set(key,o);return o;
}
const look=(a,c,t,back)=>ids.has(a.outfit)?sheet(a.outfit,c,t,back):null;
// Same walk as the original: only the two boot strips move.
function body(o,scale,pace,step){
 const {im}=o,H=im.height,left=-(128+PAD)*scale,put=(x,y,w,h,dx,dy)=>g.drawImage(im,x,y,w,h,dx,dy,w*scale,h*scale);
 if(pace<=.04)return put(0,0,CELL,H,left,(1-H)*scale);
 const cut=H-18,mid=128+PAD;put(0,0,CELL,cut+1,left,(1-H)*scale);
 for(const d of [-1,1]){put(d<0?mid-49:mid,cut,49,18,d<0?-49*scale:0,-17*scale+d*step*1.44);put(d<0?0:mid+49,cut,mid-49,18,d<0?left:49*scale,-17*scale)}
}
const TONE={dawn:['#ffb14a','#ffe08a'],eternal:['#fff0c0','#ffffff'],deathless:['#ff7a1c','#ffd070'],godslayer:['#ff9a2c','#ffe6a0'],prince:['#c884ff','#ffe07a']};

// ---------------------------------------------------------------- small live parts, all blitted from cached sprites
const parts=new Map();
function part(key,w,h,ax,ay,build,q=6){let o=parts.get(key);if(!o){const im=document.createElement('canvas');im.width=Math.ceil(w*q);im.height=Math.ceil(h*q);const old=g;try{g=im.getContext('2d');g.lineJoin='round';g.lineCap='round';g.scale(q,q);g.translate(ax,ay);build()}finally{g=old}o={im,w,h,ax,ay};parts.set(key,o)}return o}
const put=(o,x,y,rot=0,k=1,al=1,sx=1)=>{g.save();if(al<1)g.globalAlpha*=al;g.translate(x,y);if(rot)g.rotate(rot);if(k!==1||sx!==1)g.scale(k*sx,k);g.drawImage(o.im,-o.ax,-o.ay,o.w,o.h);g.restore()};
const glow=c=>part('glow'+c,20,20,10,10,()=>{const q=g.createRadialGradient(0,0,0,0,0,10);q.addColorStop(0,c);q.addColorStop(.35,c+'88');q.addColorStop(1,c+'00');g.fillStyle=q;g.fillRect(-10,-10,20,20)},3);
const mote=i=>part('mote'+i,10,10,5,5,()=>orb(0,0,2.5,CLS[i],1.6));
const ember=()=>part('ember',4,6,2,4,()=>{cel([0,-3.4,1.4,0,0,1.6,-1.4,0],['#d8440f','#ff8a24','#ffe9a0'],1,.14)});
function live(a,t,c,back){
 const id=a.outfit;if(!ids.has(id))return;
 if(id==='eternal')for(let i=0;i<3;i++){const q=t*.8+a.id+i*TAU/3,x=Math.cos(q)*19,y=-19+Math.sin(q)*4+Math.sin(t*2+i)*.8;put(glow(CLS[i][1]),x,y,0,.42,.8);put(mote(i),x,y,0,.62)}
 else if(id==='deathless')for(let i=0;i<4;i++){const q=(t*.5+i*.27+a.id*.13)%1;put(ember(),Math.sin(i*2.7+t*1.3)*(9+i*2),-4-q*30,0,.35+.4*Math.sin(Math.PI*q),Math.sin(Math.PI*q))}
 else if(id==='dawn'||id==='prince'){const q=(t*.45+a.id*.31)%1;if(q<.3)vxSpark(id==='dawn'?0:back?-8:8,id==='dawn'?-32:-32,2.8*Math.sin(Math.PI*q/.3),'#fffbe2')}
}

// ---------------------------------------------------------------- promotions: one clear mark on the hero
const FIRE=['#c8301c','#ff7a2c','#ffe39a'],ICE=['#1c6fd0','#5ad0ff','#eaffff'],VOLT=['#f0a020','#ffe04a','#ffffe0'];
const HEAD=[-38.5,-31.5,-38.5],TIP=[2.4,0,2.4];
const M={
 crystal:c=>part('cry'+c[0],12,18,6,10,()=>{cel([0,-8,3.6,-1,0,6,-3.6,-1],c,2.4,.35);stroke([0,-7,-.4,-1,0,5],'#ffffffcc',.6)}),
 bolt:()=>part('bolt',16,22,3,19,()=>{cel([0,1,3.2,-6.4,.6,-7.6,6.4,-17,11,-17,7,-10.4,10,-9.2],VOLT,2.4,.22)}),
 crown:()=>part('crown',22,16,11,12,()=>{cel([-7.4,0,-8.6,-7.4,-4,-4,0,-10,4,-4,8.6,-7.4,7.4,0],GOLD,2.6,.34);cel([-7.4,0,7.4,0,7,2.4,-7,2.4],['#8a1428','#d83048','#ff9aa0'],2,.2);orb(0,-3,1.5,['#8a1428','#ff4a5a','#ffd0d0'],1)}),
 banner:(cross)=>part('ban'+cross,20,42,4,40,()=>{inked([0,0,0,-36],'#b8803a',1.5,1.8);orb(0,-37,1.5,GOLD,1.6);
  if(cross){cel([.8,-34,13,-34,13,-17,7,-13,.8,-17],['#b9c4dc','#ffffff','#ffffff'],2.2,.4);inked([7,-31.6,7,-17],'#ffc23c',2.2,.9);inked([3,-26.6,11,-26.6],'#ffc23c',2.2,.9);stroke([7,-31.6,7,-17],'#ffc23c',2.2)}
  else{cel([.8,-34,14,-33,10.6,-27,14,-20,.8,-19],['#7a1020','#d82a30','#ff8a6a'],2.2,.4);cel(rays(5.6,-26.6,1.6,4.2,3.2,6,0,TAU),GOLD,1,.12)}}),
 plume:()=>part('pfeather',12,26,6,24,()=>feather(0,0,21,4.4,.0,['#2f9a72','#8cecc0','#f6fff0'],2.2,.28)),
 heel:()=>part('heel',13,10,1,8,()=>{for(const [r,l] of [[.2,9],[-.25,8],[-.7,6]]){g.save();g.rotate(r);cel([0,-1.2,l,-2,l*.6,1.2,0,1],['#4fc894','#d8ffe4','#ffffff'],1.6,.15);g.restore()}})
};
// charge 0-1 is how ready the promotion is. State comes from a.promo (world.js); missing data is fine.
function charge(a,t){const q=a.promo;switch(a.promotion){case 'warlord':return q?.until>t?cl((q.n||0)/5):0;case 'stormcaller':return cl((q?.n||0)/3);case 'crusader':return (q?.ready??0)<=t?1:0}return 0}
// The Archmage's fire and ice hang over his hood. The one that lights up is the empowered one.
function crystals(a,t,y,bob){for(const [d,p,q,el] of [[-1,FIRE,'#ff7a2c','fire'],[1,ICE,'#5ad0ff','ice']]){const on=a.promo?.until>t&&a.promo.next===el,x=d*(d<0?14:9),Y=y-(d<0?1:7)+bob*d;put(glow(q),x,Y,0,on?1.5:.9,on?.95:.55);put(M.crystal(p),x,Y,d*.2,on?1.05:.74)}}
function mark(a,t,c,back,front,pace){
 const id=a.promotion;if(!id)return;const y=HEAD[c],bob=Math.sin(t*2.6+a.id)*.7,k=charge(a,t);
 // behind the body: banners, feathers, antlers
 if(!front){
  if(id==='crusader'){put(M.banner(1),back?6:-6,-13,back?.24:-.24,.82,1,back?1:-1)}
  else if(id==='warlord')for(const d of [-1,1]){if(k>0)put(glow('#ff5a24'),d*20,-34,0,.8+k*.9,.4+.5*k);put(M.banner(0),d*5,-12,d*.42+Math.sin(t*3+d)*.02*(1+3*k),.76,1,d)}
  else if(id==='pathfinder')for(const [r,s] of [[-.95,1],[-.55,.86]])put(M.plume(),back?6:-6,y+12,(back?-1:1)*(r+Math.sin(t*2.4)*.03-pace*.12),s,1,back?-1:1);
  else if(id==='stormcaller')for(const d of [-1,1]){put(glow('#a070ff'),d*13,y+2,0,.9+.5*k,.4+.4*k);put(M.bolt(),d*8,y+11,.12*d,.95+.12*k,1,d)}
  else if(id==='archmage'&&back)crystals(a,t,y,bob);
  return}
 if(id==='royal'){put(glow('#ffd76a'),0,y-1,0,1.1,.5+.1*Math.sin(t*2));put(M.crown(),TIP[c]*(back?0:.2),y+4.6,0,.86)}
 else if(id==='archmage'&&!back)crystals(a,t,y,bob);
 else if(id==='pathfinder'){for(const d of [-1,1])put(M.heel(),d*6.5,-2.5,-.3+Math.sin(t*9+d)*.12*(1+pace),.8,1,d)}
 else if(id==='stormcaller'&&((t*2.1+a.id)%1<.14+.5*k)){const s=Math.floor(t*17)%3-1;for(const [w,q] of [[2.6,'#6a3ad8'],[1.1,'#fff6b0']]){g.beginPath();g.moveTo(-15,y+2);g.lineTo(-6,y-3+s*2);g.lineTo(-1,y+1-s*2);g.lineTo(6,y-4+s);g.lineTo(15,y+2);g.strokeStyle=q;g.lineWidth=w;g.stroke()}}
 else if(id==='crusader'&&k)vxSpark(back?14:-14,-43,2.6+Math.sin(t*3)*.9,'#fffbe2');
}
return {forget(){looks.clear();parts.clear()},list,has:id=>ids.has(id),look,body,live,mark,tone:id=>TONE[id],prepare:(id,c,level=8)=>{if(typeof wardrobe!=='undefined'&&wardrobe.regalia&&ids.has(id))for(const b of [false,true])sheet(id,c,regaliaTier({level}),b)},cost:()=>[looks.size,parts.size]};
})();
