'use strict'
const City=(()=>{
const W=46,H=42,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),len=Math.hypot,D=(a,b)=>len(a.x-b.x,a.y-b.y),tile=(x,y,z=0)=>({x:Math.floor(x)+.5,y:Math.floor(y)+.5,z}),same=(a,b)=>a.z===b.z,
homes=[[4,4,7,6,1],[14,4,5,6,1],[7,19,9,6,3],[27,4,7,6,2],[36,9,7,5,1],[28,19,5,6,1],[36,19,7,6,1],[3,31,7,7,1],[13,31,5,6,1],[26,30,6,6,1],[36,31,7,7,2]].map(([x,y,w,h,n])=>({x,y,w,h,n})),
walks=[[10,33],[11,6],[33,21]],temples=[{x:2.5,y:14.5},{x:43.5,y:15.5}],trees=[[2,2],[12,2],[2,22],[4,26],[18,26],[18,18],[27,12],[26,27],[36,26],[44,23],[40,5],[36,2],[12,17],[34,16],[11,11],[17,12],[31,14],[2,30],[11,38],[17,39],[27,38],[34,38],[44,29]].map(a=>tile(...a)),
inH=(a,h,r=0)=>a.x>=h.x-r&&a.x<h.x+h.w+r&&a.y>=h.y-r&&a.y<h.y+h.h+r,
// Houses and trees sit on whole tiles, so one lookup per tile replaces a search.
plots=(()=>{const out=Array(W*H);for(const h of homes)for(let y=h.y;y<h.y+h.h;y++)for(let x=h.x;x<h.x+h.w;x++)out[y*W+x]??=h;return out})(),
treeAt=(()=>{const out=Array(W*H);for(const t of trees)out[Math.floor(t.y)*W+Math.floor(t.x)]=t;return out})(),
home=a=>a.z<0||!(a.x>=0&&a.y>=0&&a.x<W&&a.y<H)?undefined:plots[Math.floor(a.y)*W+Math.floor(a.x)],bridge=y=>[4,14,24,35].some(i=>y>=i&&y<i+2),span=a=>walks.some(([x,y])=>a.x>=x&&a.x<x+3&&a.y>=y&&a.y<y+2),
hall=homes[1],inHall=a=>!a.z&&inH(a,hall),safe=a=>{if(a.z)return false;if(inH(a,hall))return true;for(let i=0;i<temples.length;i++)if(D(temples[i],a)<1.9)return true;return false},
// One flight joins two floors: the even ones stand in the north-west corner, the odd ones in the south-east.
// So every flight on a floor goes one way only, and you can simply walk onto it.
stairs=(h,k=0)=>k%2?{x:h.x+h.w-1.5,y:h.y+h.h-1.5}:{x:h.x+1.5,y:h.y+1.5},
treads=(h,z)=>z<0?[]:[...(z<h.n?[{...stairs(h,z),up:1}]:[]),...(z>0?[{...stairs(h,z-1),up:-1}]:[])],mid=h=>h.x+h.w/2,
classes=[
{name:'Mage',color:'#53cfff',hp:400,mp:160,speed:4.15,skills:[['Spark',.4,0],['Sunbeam',3.3,25],['Mend',6,28],['Haste',4,15]]},
{name:'Knight',color:'#ff8559',hp:600,mp:80,speed:4.1,skills:[['Cleave',.52,0],['Whirl',3,16],['Guard',5,15],['Charge',5,12]]},
{name:'Paladin',color:'#62efaf',hp:480,mp:110,speed:4.45,skills:[['Bolt',.48,0],['Volley',3,20],['Remedy',6,26],['Stride',4,12]]}]
for(let c of classes)c.skills.push(['Wall',1,0])
// Floor -1 is its own walkable graph. Rectangles are half-open in world tiles.
const passages=[
 [5,15,16,3],[18,10,3,14],[19,15,14,3],[29,15,3,22],[29,17,12,3],
 [38,17,3,20],[5,15,3,21],[5,33,16,3],[18,29,3,10],[18,35,14,3],
 [29,33,12,3],[16,21,7,4],[26,21,7,4],[22,22,5,1],
 [7,26,12,1],[18,24,3,6],[4,32,6,5],[36,31,7,6],[16,33,7,6],
 [28,32,5,6],[12,16,2,7],[6,21,8,2],[34,19,2,8],[31,26,8,1]
];
const stone=new Uint8Array(W*H);
for(const [x,y,w,h] of passages)for(let j=y;j<y+h;j++)stone.fill(1,j*W+x,j*W+x+w);
const tunnel=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&stone[Math.floor(y)*W+Math.floor(x)]===1;
const hatches=[[6,16,'Dawn Steps'],[19,11,'Mint Drain',1],[30,16,'East Market'],[39,18,'Dusk Steps'],[6,34,'Salt Cellar',1],[19,36,'Sluice'],[30,34,'Kilns'],[39,34,'Bell Crypt',1]].map(([x,y,name,secret])=>({...tile(x,y),name,secret}));
const hatch=a=>a.z<=0&&hatches.find(q=>D(a,q)<1.17);
const district=a=>a.z<0?(a.y<21?'The Drains':a.y<30?'Blackwater':'The Vaults'):a.y>=29?(a.x<21?'Salt Quay':a.x>=25?'Bell Ward':'Chain Bridge'):a.x<21?(a.y<13?'Highcourt':'Westbank'):a.x>=25?(a.y<14?'Crown Hill':'Eastbank'):'River crossing';
const reward=(a,b)=>b.ascended?bounty(b):6+Math.min(10,b.kills)+(b.kills>=4?Math.min(24,b.kills*2):0)+(a.kills>=3&&b.kills>=4?8:0);
// Ascension v14: a long streak turns a fighter into a world boss for the rest of the city.
const freeze=list=>Object.freeze(list.map(q=>Object.freeze(q)));
const ascendRanks=freeze([
 {name:'',kills:0,hp:1,mp:1,damage:1,wrath:14,age:0},
 {name:'Ascended',kills:25,hp:2.4,mp:1.6,damage:1.1,wrath:14,age:1},
 {name:'Demigod',kills:40,hp:2.8,mp:1.8,damage:1.15,wrath:14,age:1},
 {name:'God of Sunfall',kills:50,hp:3.6,mp:2,damage:1.25,wrath:12,age:2},
 {name:'Dawn Eternal',kills:75,hp:5.8,mp:2.4,damage:1.5,wrath:11,age:3},
 {name:'Worldender',kills:100,hp:8.4,mp:3,damage:1.8,wrath:10,age:4}
]);
// Knights fight inside the blast and need a thicker body.
const ascendBody=Object.freeze([1.15,1.1,1.1]);
// Hunter floors are fractions of a fresh fighter's health, mana and damage.
const ages=freeze([
 {name:'',kills:0,hp:1,mp:1,damage:1,posse:0},
 {name:'Age of the Hunt',kills:25,hp:1.4,mp:1.3,damage:1.15,posse:3},
 {name:'Age of Chaos',kills:50,hp:1.65,mp:1.5,damage:1.3,posse:5},
 {name:'Age of Gods',kills:75,hp:2,mp:1.75,damage:1.5,posse:6},
 {name:'Apocalypse',kills:100,hp:2.5,mp:2,damage:1.75,posse:8}
]);
const wrathNames=freeze([
 ['Sunfall','Seven meteors fall around the point you aim at.'],
 ['Judgement','Leap up to 5 tiles and land with three growing shockwaves.'],
 ['Thousand Dawns','Three rings of light arrows burst from you. Restores health.']
]);
const pots=[[100,1000],[75,650],[50,400],[40,260],[30,180],[0,120]];
function bounty(a){return a.ascended?pots.find(([n])=>a.kills>=n)[1]:0}
const ascendRank=kills=>ascendRanks.findLastIndex(q=>kills>=q.kills);
// Last Light has no limit on light, but above 40 it is only a score: a god never gets stronger than a Demigod.
const godRank=a=>Math.min(a.lit?2:9,ascendRank(a.kills));
const city=s=>!s.duel&&!s.party;
// Promotions v15: one per life from level 10, city only. All tuning numbers live in `rite`.
const promotionLevel=10;
const rite=Object.freeze({
 archmage:{bonus:.35,chill:1,end:5},
 stormcaller:{every:4,n:30,hops:3},
 crusader:{below:.35,ward:.14,last:6,rest:25,regen:1.25},
 warlord:{damage:.03,speed:.02,most:5,end:4},
 royal:{regen:1.35,combat:.008,n:24,r:3},
 pathfinder:{bonus:.18,range:1.3,end:3,run:1.8}
});
const promotions=Object.freeze(Object.fromEntries([
 ['archmage',0,'Archmage','A fire hit makes your next ice spell 35% stronger. An ice hit does the same for fire.'],
 ['stormcaller',0,'Stormcaller','Every 4th basic hit calls lightning that jumps to 2 more enemies.'],
 ['crusader',1,'Crusader','Below 35% health a holy ward protects you. 25s recharge. Recover 25% faster.'],
 ['warlord',1,'Warlord','Each hit adds 3% damage and 2% speed for 4s, up to 5 times.'],
 ['royal',2,'Royal Paladin','Recover faster, even in combat. Remedy burns enemies near you with holy light.'],
 ['pathfinder',2,'Pathfinder','For 3s after Stride or Vault, arrows hit 18% harder and fly further. A kill gives speed.']
].map(([id,c,name,text])=>[id,Object.freeze({c,name,text})])));
const vows=(s,a,id)=>a.promotion===id&&city(s);
// Builds v16, v18: three runes per life (the third wakes at 5 kills), relics, and a streak you can feel. Only fighters with a.runes use any of it.
// Text and tiers are what the player reads. Damage, reach and times of the growth steps live in `craft`.
const runeSteps=Object.freeze([5,15]);
const runeBook=Object.freeze(Object.fromEntries([
 // id, class, name, client action, colour, cooldown, mana, text, [5 kills, 15 kills, Ascended]
 ['mending',null,'Mending',2,'#7fffc1',8,0,'Heal 20% of your health (90 or more), or an ally for 90.',['Also cleans slows, poison and fire.','Also gives a 45 damage ward for 4s.','Heals a second time after 1s.']],
 ['disintegrate',null,'Disintegrate',1,'#7ce7ff',4,0,'Break a wall and take its charge, or strip an enemy for 25.',['Success gives you 1.5s of speed.','Breaks every magic wall within 3 tiles.','Enemies there take 40 damage and are slowed.']],
 ['cleanse',null,'Cleanse',9,'#6fffd1',7,0,'Shake off all that holds you and slow the closest enemy.',['Nothing can slow or hold you for 1.5s.','Also heals 50 health.','Bursts: 30 damage and a push around you.']],
 ['sprint',null,'Sprint',19,'#5af5d9',10,0,'Run 30% faster for 1.8s.',['Lasts 3s.','Nothing can slow or hold you while you run.','You scorch and slow enemies you run past.']],
 ['chains',null,'Chains',23,'#b9aeff',10,14,'Leash an enemy for 2s: 12 damage, and it hits 40% weaker.',['Holds for 3s and slows at the start.','Also binds a second enemy close by.','Binds three and drags them within 2.5 tiles.']],
 ['decoy',null,'Decoy',24,'#7ff5e8',14,12,'A copy of you runs on for 3s. You are unseen for 1s.',['It bursts at the end: 30 damage and a slow.','Unseen for 2s, and faster.','Three copies run in different directions.']],
 ['radiance',0,'Radiance',26,'#ffeeb0',9,18,'Light heals you and allies within 3.5 tiles for 70.',['Reaches allies within 5 tiles.','Also cleans slows, poison and fire.','Shines three times, a second apart.']],
 ['lifelink',0,'Lifelink',27,'#9dffc4',11,12,'For 6s, half your damage heals your most hurt ally.',['Lasts 9s.','A part of it always heals you too.','Reaches every ally within 7 tiles.']],
 ['bloodpact',null,'Blood Pact',25,'#ff5d6c',16,14,'For 5s, 30% of your damage heals you.',['Lasts 7s, and each kill adds 3s.','Healing above full health becomes a ward.','Enemies close to you bleed. A god heals 20% instead of 30%.']],
 ['fireball',0,'Fireball',0,'#ff9966',1,0,'Throw a blast of fire. Best on chilled enemies.',['Bigger blast.','Also pops a target with two marks.','Throws three at once.']],
 ['embers',0,'Embers',10,'#ff975d',6,0,'Burn the ground for 3s. Enemies in it cannot heal.',['Much bigger fire.','The fire slows.','Three fires instead of one.']],
 ['lightning',0,'Lightning',12,'#83deff',4,21,'Chain through three nearby enemies.',['Jumps to one more enemy.','Slows everyone it hits.','Strikes twice.']],
 ['frostnova',0,'Frost Nova',13,'#8be2ff',5,22,'Chill within 3 tiles. Within 2 tiles, freeze for 0.8s.',['Reaches 4 tiles.','Freezes everyone it hits.','A second nova follows after 0.8s.']],
 ['meteor',0,'Meteor',14,'#ff9966',7,32,'A heavy blast lands after 0.9s.',['Bigger blast.','Leaves the ground burning.','Three meteors.']],
 ['aegis',0,'Aegis',15,'#76e4ff',8,24,'A ward absorbs 45 damage for 4s.',['The ward absorbs 75.','A broken ward bursts for 30 damage.','Nothing can slow or hold you behind it.']],
 ['blink',0,'Blink',16,'#53cfff',6,24,'Jump 3 clear tiles.',['Jump 4 tiles.','Leaves a frost burst behind.','Blink again within 2s for free.']],
 ['rupture',0,'Rupture',11,'#ce9aff',5,0,'Blow up a magic wall for 28 damage.',['Bigger blast.','Slows and pushes enemies away.','Needs no wall, and refills your Walls.']],
 ['hook',1,'Hook',13,'#ffc075',6,16,'Pull the first enemy on the line to you and slow it.',['Reaches 9 tiles.','Pulls two enemies.','Pulls every enemy within 5 tiles.']],
 ['shieldbash',1,'Shield Bash',12,'#ffb560',4,12,'Knock back, walls root 0.8s. Shots bounce off you for 1s.',['Knocks them much further.','Each enemy hit takes 1.5s off Charge.','Hits all around you, 3 tiles wide.']],
 ['sunder',1,'Sunder',14,'#ffc05b',6,20,'After a warning, crush and slow a small area.',['Bigger area.','Breaks wards and magic walls.','Three crushes in a line.']],
 ['warcry',1,'War Cry',15,'#ffbc65',8,15,'Run fast for 2s, slows gone. Next Cleave hits 40% harder.',['Lasts 3.5s.','Slows enemies within 4 tiles.','You and allies deal 20% more damage.']],
 ['intercept',1,'Intercept',16,'#ff8559',7,18,'Dash up to 4 tiles and strike the first enemy.',['Dash up to 5.5 tiles.','Roots the enemy you reach for 0.8s.','Lands with a shockwave: 30 damage.']],
 ['spear',1,'Spear Throw',20,'#ffc075',5,14,'Throw a spear at an enemy with two marks.',['Roots the target for 0.8s.','A kill readies the spear at once.','Needs no marks and pierces everyone.']],
 ['venom',2,'Venom',22,'#b4ff59',3,0,'A poisoned arrow: 12 damage, then 24 over 3s.',['The poison lasts twice as long.','Spreads when a poisoned enemy dies.','Leaves a poison cloud where it hits.']],
 ['pierce',2,'Pierce',12,'#ffc95a',4,14,'An arrow that goes through every enemy.',['The arrow slows.','Each enemy pierced adds 30% damage.','Three arrows at once.']],
 ['powershot',2,'Power Shot',13,'#ffc95a',6,22,'One heavy arrow for 55 damage.',['Knocks the target back.','40% more against targets below 40% health.','Explodes for 30 damage around the target.']],
 ['ricochet',2,'Ricochet',14,'#ffc95a',5,18,'An arrow that bounces to a second enemy.',['Two bounces.','Every bounce slows.','Five bounces, and it can come back.']],
 ['veil',2,'Veil',15,'#72e9b5',9,22,'Enemies cannot target you for 2s.',['Lasts 3s.','You also run faster.','Your first hit after it deals 60% more.']],
 ['snare',2,'Snare',16,'#68ffbc',6,16,'A trap that slows and marks twice: ready to pop.',['The trap roots for 0.8s.','Bigger, and it catches everyone inside.','Lays three traps.']],
 ['vault',2,'Vault',20,'#7effca',8,18,'Leap up to 3.5 tiles.',['Leap up to 4.5 tiles.','Leaves a trap where you stood.','Three arrows fly at the nearest enemy.']]
].map(([id,c,name,action,color,cool,mana,text,tiers])=>[id,Object.freeze({id,c,name,action,color,cool,mana,text,tiers:Object.freeze(tiers)})])));
const runeDefaults=freeze([['fireball','lightning','frostnova'],['hook','mending','intercept'],['venom','ricochet','vault']]);
const runeChoices=c=>Object.keys(runeBook).filter(id=>runeBook[id].c==null||runeBook[id].c===c);
const craft=Object.freeze({
 // v17. Judged: heal for him and for allies near him. Bolt speed [level 1, Longbow]. Charge: seconds free of slows, seconds of plates, share of far damage kept.
 volley:[[.9,1],[.75,1.2],[.6,1.3]],judged:{heal:30,ally:15,r:5},bolt:[17,20],charge:{free:1.5,last:2.5,far:.7,gap:3},whirl:.5,catch:{last:3,slow:1.5},pack:{others:2,r:8,bonus:6,memory:4,most:3},cry:{last:3,n:1.4},
 // From this streak on the marks of all attackers count together.
 prey:10,hunted:{within:3,share:.5},haste:4,chain:12,strip:25,aegis:[45,75],bash:1.5,gift:10,
 // Hunters with two runes carry less than the full kit of v15: more blessing keeps five of them a match for a god.
 hunter:[1.45,1.35],
 wall:8,walls:{max:3,gap:.35},
 // v24. A Knight's grips (hook, charge, spear, caught) hold somebody once: a short window for the combo, then he slips away. Shared by all Knights.
 grab:{open:1.5,free:6},anger:{from:100,each:.005,most:2},
 // Seconds of immunity after the ice is gone. Frost Mage: longer and wider ice, shorter immunity, less damage.
 thaw:3.2,frost:{damage:.85,hold:1.5,thaw:1.8,near:3,slow:.45},nova:{near:2,freeze:.8},mirror:1,shed:{r:5,slow:2},coal:1.2,glass:.85,heart:1.3,ring:1.18,tooth:.25,feather:[1.08,1.14],phoenix:.3,mercy:.8,
 burst:{run:2.5,heal:.12},
 // v26. One heal that counts. Self: share of your own health and seconds until the next (Mage, -, Paladin). On an ally Mend stays the small, quick heal.
 mend:{self:[.25,0,.14],cool:[12,0,9]},mending:{n:90,self:.2,ward:45},radiance:{n:70,r:[3.5,5,5,5]},lifelink:{last:[6,9,9,9],share:.5,r:7},godheal:1,chalice:{more:1.25,self:.33},cleanse:{free:1.5,n:50,burst:30,r:2.4},chains:{weak:.6,hold:[2,3,3,3],r:[4,4,4,2.5],count:[1,1,2,3],reach:6.5,pull:9},
 decoy:{last:3,veil:[1,1,2,2],n:30,r:2.2,reach:9},pact:{last:[5,7,7,7],share:[.3,.3,.3,.3],god:.2,bleed:8,r:2.6,most:.15}
});
// Growth from kills in this life, on top of levels. Between two rows it rises evenly.
// The last row only counts together with Ascension (24 kills is the most a mortal can hold).
const streakTable=freeze([
 {kills:0,hp:1,damage:1},{kills:3,hp:1.04,damage:1.03},{kills:6,hp:1.12,damage:1.06},{kills:10,hp:1.25,damage:1.12},
 {kills:15,hp:1.34,damage:1.16},{kills:18,hp:1.4,damage:1.18},{kills:24,hp:1.5,damage:1.22},{kills:25,hp:1.5,damage:1.3}
]);
const streakSteps=freeze(Array.from({length:26},(_,k)=>{
 const i=Math.max(0,streakTable.findLastIndex(q=>q.kills<=k)),a=streakTable[i],b=streakTable[Math.min(i+1,streakTable.length-1)],m=b.kills>a.kills?(k-a.kills)/(b.kills-a.kills):0;
 return {hp:+(a.hp+(b.hp-a.hp)*m).toFixed(3),damage:+(a.damage+(b.damage-a.damage)*m).toFixed(3)}
}));
// Total strength from the streak and from Ascension together, as shown in the HUD. Team modes keep kills across lives, so not there.
function streakPower(a){
 if(a.lit&&!a.ascended)return streakSteps[0];
 const rank=a.ascended&&ascendRanks[a.ascended.rank],q=a.runes&&(a.team==null||a.godsLeft!=null)?streakSteps[rank?25:clamp(Math.floor(a.kills)||0,0,24)]:streakSteps[0];
 return rank?{hp:rank.hp*ascendBody[a.c],damage:rank.damage*q.damage}:q
}
// Three different runes. A pair from v16 or v17 keeps its two and gets a third that helps against being caught.
function runeSet(c,list){
 const fits=id=>typeof id==='string'&&Object.hasOwn(runeBook,id)&&(runeBook[id].c==null||runeBook[id].c===c);
 if(!Array.isArray(list)||![2,3].includes(list.length)||new Set(list).size!==list.length||!list.every(fits))return [...runeDefaults[c]];
 return list.length===3?[...list]:[...list,[...runeDefaults[c]].reverse().find(id=>!list.includes(id))]
}
// The third rune sleeps until 5 kills in this life. Lab and duels have no kills to wait for.
const wakeAt=5;
const runeAwake=(a,id)=>holds(a,id)&&(a.runes[2]!==id||!!a.ascended||a.training===true||a.awake===true||a.kills>=wakeAt);
// Magic Wall charges of a built fighter. a.walls={n,at}: n left at the last use, at = when the next one returns.
// Last Light: the whole city is after a god. He holds twice the walls, and they come back twice as fast.
const sunGod=a=>!!(a.lit&&a.ascended),wallCool=a=>craft.wall*pace(a)*(sunGod(a)?.5:1)*(1-.02*perk(a,'mason')-.04*perk(a,'warden'));
// v44. The hero trees of Last Light: many small steps, and each barely does anything. That is the point (owner, 29 Dec):
// people feel they got something, and a new player can still beat a full tree. All together 5% at most (v45: a full tree wins 52 to 53 of 100 equal fights).
// Never damage, never health, never a new power. Rows open with points in the rows above (rowGate); a step needs one of those above it (from).
const heroTree=Object.freeze((()=>{const o={},of=tree=>(key,row,lane,most,name,text,from)=>{o[key]=Object.freeze({tree,row,lane,most,name,text,...(from?{from}:{})})},M=of('Mobility'),D=of('Defense'),K=of('Craft'),each=f=>['Haste','Charge','Stride'].map(f);
 M('fleet',0,0,3,'Fleet',each(n=>n+' returns 2% sooner'));
 M('roam',0,1,3,'Open Road','Walk 0.5% faster out of combat');
 M('glint',0,2,2,'Glint Step','0.5% faster for 3 s after picking up light');
 M('footing',0,3,3,'Sure Footing','Slows on you last 4% shorter');
 M('stride',1,0,3,'Long Stride',['Haste lasts 3% longer','You run on 0.07 s longer after Charge','Stride lasts 3% longer'],['fleet']);
 M('sill',1,1,2,'Threshold','Leave stairs 0.03 s sooner',['roam','fleet']);
 M('chaser',1,2,2,'Light Chaser','0.5% faster towards light on the ground',['glint','roam']);
 M('slip',1,3,2,'Slip Away','Your combat ends 0.1 s sooner',['footing','glint']);
 M('unbound',2,0,2,'Unbound',['Haste protects you 0.06 s longer','Charge shrugs off slows 0.1 s longer','Stride costs 4% less mana'],['stride']);
 M('eaves',2,1,2,'Roof Runner','0.5% faster on roofs',['sill','stride']);
 M('startle',2,2,2,'Head Start','1% faster in the first 10 s of a life',['chaser','slip']);
 M('pounce',2,3,2,'Tunnel Rat','0.5% faster in the sewers',['slip','chaser']);
 M('spoils',3,0,2,'Shared Spoils',each(n=>'An assist takes 4% off the wait for '+n),['unbound']);
 M('latch',3,1,2,'Quick Latch','Leave a sewer hatch 0.05 s sooner',['eaves','unbound']);
 M('hare',3,2,2,'Cornered Hare','0.5% faster below 30% health',['startle','eaves']);
 M('cover',3,3,2,'Light Load','0.5% faster while you carry less than 5 light',['pounce','startle']);
 M('twice',4,0,1,'Easy Going',each(n=>n+' costs 10% less mana'),['spoils']);
 M('night',4,1,1,'Night Legs','1% faster on roofs and in the sewers',['latch']);
 M('longroad',4,2,1,'Long Road','1% faster out of combat',['hare']);
 M('stream',4,3,1,'Homecoming','Back 0.2 s sooner after a death',['cover']);
 D('mason',0,0,3,'Mason','Walls return 2% sooner');
 D('breath',0,1,3,'Deep Breath','Second Wind is ready 1 s sooner');
 D('warm',0,2,2,'Warm Light','Picking up light heals 0.5%');
 D('anchor',0,3,2,'Anchored','You are pushed and pulled 4% less');
 D('mortar',1,0,2,'Mortar','Walls stand 0.2 s longer',['mason']);
 D('grit',1,1,2,'Grit','Healing does 3% more below a quarter health',['breath','mason']);
 D('dawn',1,2,3,'Early Dawn','Back 0.05 s sooner after a death',['warm','breath']);
 D('thaw',1,3,3,'Warm Blood','Roots and freezes hold you 3% shorter',['anchor','warm']);
 D('quick',2,0,2,'Quick Hands','The next wall follows 6% sooner',['mortar']);
 D('early',2,1,2,'Good Rest','Health returns 3% faster out of combat',['grit','dawn']);
 D('gasp',2,2,2,'Gasp','Second Wind starts 0.1 s sooner',['dawn','grit']);
 D('clear',2,3,2,'Clear Head',['Mend returns 2% sooner','Guard returns 2% sooner','Remedy returns 2% sooner'],['thaw']);
 D('trophy',3,0,2,'Trophy','A kill brings your next wall 0.4 s sooner',['quick']);
 D('brace',3,1,2,'Braced',['Mend on yourself heals 3% more','Guard lasts 0.05 s longer','Remedy on yourself heals 3% more'],['early','quick']);
 D('shade',3,2,1,'Shaded Lantern','Below 10 light, others count 1 less on you',['gasp','early']);
 D('wary',3,3,2,'Wary','The hit that opens a fight does 3% less to you',['clear','gasp']);
 D('warden',4,0,1,'Old Walls','Walls return 4% sooner',['trophy']);
 D('third',4,1,1,'Long Breath','Second Wind heals 5% more',['brace']);
 D('ember',4,2,1,'Kept Ember','Fall with 10 light or more and come back with 1',['shade']);
 D('stone',4,3,1,'Thick Skin','Hits do 4% less while you are rooted or frozen',['wary']);
 K('brand',0,0,3,'Lasting Brand','Your combo marks last 0.1 s longer');
 K('well',0,1,3,'Deep Well','2% more mana');
 K('grasp',0,2,3,'Light Hands','Pick up light from a tiny bit further');
 K('sledge',0,3,2,'Thrift',['Sunbeam costs 3% less mana','Whirl costs 3% less mana','Volley costs 3% less mana']);
 K('sip',1,0,2,'Clean Break','A combo gives 2 mana back',['brand']);
 K('rhythm',1,1,2,'Rhythm',['A combo brings Sunbeam back 0.06 s sooner','A combo brings Whirl back 0.06 s sooner','A combo brings Volley back 0.06 s sooner'],['well','brand']);
 K('glean',1,2,2,'Gleaner','Light that somebody else dropped gives 2 mana',['grasp','well']);
 K('bane',1,3,2,'Hunter’s Breath','A kill gives 2 mana',['sledge','grasp']);
 K('bitter',2,0,2,'Afterglow','A combo heals you 0.6%',['sip']);
 K('sweet',2,1,2,'Flow',each(n=>'A combo takes 0.1 s off '+n),['rhythm','sip']);
 K('follow',2,2,2,'Clear Mind','Mana returns 1% faster out of combat',['glean','rhythm']);
 K('opening',2,3,2,'Spark Eater','Light from the streets gives 1 mana',['bane','glean']);
 K('cut',3,0,2,'Night Reader','Mana returns 1% faster on roofs and in the sewers',['bitter']);
 K('focus',3,1,3,'Inner Fire','Runes return 2% sooner',['sweet','bitter']);
 K('spare',3,2,2,'Second Helping','Every 40th light you pick up is worth two, then every 30th',['follow','opening']);
 K('grudge',3,3,1,'Old Score','Killing whoever killed you last gives 5 mana',['opening']);
 K('chainbrand',4,0,1,'Long Memory','Your combo marks last 0.2 s longer',['cut']);
 K('unbroken',4,1,1,'Fresh Start','Runes return 5% sooner in the first 10 s of a life',['focus']);
 K('lode',4,2,1,'Lodestone','Pick up light from a small step further',['spare']);
 K('sprung',4,3,1,'God’s Shadow','Mana returns 2% faster while somebody is a god',['grudge']);
 return o})()),treeNames=Object.freeze(['Mobility','Defense','Craft']),treePoints=29,rowGate=Object.freeze([0,3,6,9,12]);
const treeRows=Object.freeze(treeNames.map(n=>rowGate.map((_,r)=>Object.keys(heroTree).filter(k=>heroTree[k].tree===n&&heroTree[k].row===r))));
// What is not allowed is left out: too many points, a closed row, nothing above it.
function growTree(q){
 let left=treePoints;const o={};
 for(const rows of treeRows){let above=0;
  rows.forEach((keys,r)=>{let here=0;if(above>=rowGate[r])for(const k of keys){const d=heroTree[k],n=Math.min(left,d.most,Math.max(0,Math.floor(+q?.[k]||0)));
   if(!n||d.from&&!d.from.some(f=>o[f]))continue;o[k]=n;left-=n;here+=n}above+=here})}
 return o
}
const perk=(a,k)=>a.lit&&a.tree?.[k]||0,young=(s,a)=>s.time-a.born<10;
// The small speeds of the Mobility tree added up.
function lightFeet(s,a,x,y){
 if(!a.lit||!a.tree)return 1;const t=s.time,p=k=>perk(a,k);let n=0;
 if(!(a.combatUntil>t))n+=p('roam')+2*p('longroad');
 if(a.glintAt>t-3)n+=p('glint');if(a.z>0)n+=p('eaves')+2*p('night');if(a.z<0)n+=p('pounce')+2*p('night');
 if(young(s,a))n+=2*p('startle');if(a.hp<.3*maxHP(a))n+=p('hare');if(a.light<5)n+=p('cover');
 if(p('chaser')&&(x||y)&&s.sun?.drops?.some(q=>same(q,a)&&D(q,a)<6&&D(q,a)>.2&&((q.x-a.x)*x+(q.y-a.y)*y)/(D(q,a)*len(x,y))>.7))n+=p('chaser');
 return 1+.005*n
}
// And of the mana that comes back.
const clearMind=(s,a)=>a.lit&&a.tree?1+.01*((a.combatUntil>s.time?0:perk(a,'follow'))+(a.z?perk(a,'cut'):0)+(perk(a,'sprung')&&s.players.some(o=>o.ascended&&o.hp>0)?2:0)):1;
const giveMana=(a,n)=>{if(n)a.mp=Math.min(maxMP(a),a.mp+n)};
function wallCharges(a,t){
 const max=craft.walls.max*(sunGod(a)?2:1),cool=wallCool(a);
 if(!a.walls)return {n:max,max,next:null};
 let {n,at}=a.walls;
 while(n<max&&at<=t){n++;at+=cool}
 return {n,max,next:n<max?at:null}
}
function gainWall(a,t){
 const q=wallCharges(a,t);
 if(q.n+1<q.max)a.walls={n:q.n+1,at:+q.next.toFixed(3)};else delete a.walls;
 a.cd[4]=Math.min(a.cd[4],t)
}
function spendWall(a,t){
 const q=wallCharges(a,t),at=q.next??t+wallCool(a);
 a.walls={n:q.n-1,at:+at.toFixed(3)};return q.n>1?t+craft.walls.gap*(1-.06*perk(a,'quick')):at
}
// Last Light: every rune grows on its own (a.steps, chosen at 5 and 15 light). Without an id: the rune in use.
function runeTier(a,id=a?.using){
 if(!a?.runes)return 0;
 if(a.lit)return a.ascended?3:Math.min(3,(a.steps?.[id]||0)+(relic(a)==='relic-sun'?litRelics.sun:0));
 const n=a.ascended?3:Math.max(a.training&&a.runeTry||0,runeSteps.findLastIndex(k=>a.kills>=k)+1);
 return Math.min(3,n+(relic(a)==='relic-sun'?1:0))
}
// The relic that works right now: worn, owned and awake.
function relic(a){
 if(a.lit){const q=a.runes&&charmBook[a.charm];return q&&q.relic&&!a.ascended?q.relic:null}
 const id=a.runes&&!a.inMatch&&a.gear?.relic;
 return id&&(a.training||a.gearBag?.includes(id)&&!asleep(a,gearById.get(id)))?id:null
}
const pace=a=>relic(a)==='relic-glass'?relicNumber(a,'glass'):1;
// v58: Last Light has its own relic numbers, smaller than those of War City: another way to play, not a better one.
const litRelics={feather:[1.09,1.12],heart:1.13,tooth:.1,ring:1.08,glass:.92,rally:.35,coal:1.35,phoenix:1,sun:2,shine:.65};
const relicNumber=(a,k)=>a.lit?litRelics[k]:craft[k];
// Extra field for effects of built fighters: which growth step made them.
const lit=(a,extra={})=>a.runes?{...extra,tier:runeTier(a)}:extra;
const holds=(a,id)=>!!a.runes&&a.runes.includes(id);
// Changes to an old life keep its gold, stock and share of health.
function grantRunes(a,list,school){if(a.c===0&&school!=null)a.school=school===1?1:0;resize(a,()=>{a.runes=runeSet(a.c,list)});a.runeStep=runeTier(a,null);a.woke=runeAwake(a,a.runes[2]);return a}
// Bots pick a pair that works together, and sometimes something odd.
const botBuilds=[
 [['fireball','lightning'],['fireball','frostnova'],['fireball','blink'],['fireball','meteor'],['meteor','chains'],['fireball','mending'],['lightning','aegis'],['embers','frostnova'],['fireball','rupture'],['fireball','decoy']],
 [['hook','mending'],['hook','spear'],['intercept','bloodpact'],['warcry','spear'],['chains','sunder'],['hook','shieldbash'],['sprint','bloodpact'],['intercept','mending'],['hook','sunder'],['warcry','cleanse']],
 [['venom','ricochet'],['venom','vault'],['powershot','snare'],['powershot','veil'],['pierce','mending'],['venom','chains'],['ricochet','bloodpact'],['powershot','vault'],['venom','decoy'],['pierce','sprint']]
];
const botThirds=[
 ['frostnova','frostnova','blink','aegis','lightning','mending','meteor','decoy','embers','chains'],
 ['intercept','mending','warcry','sunder','shieldbash','sprint','bloodpact','chains','spear'],
 ['vault','mending','veil','snare','powershot','pierce','chains','decoy']
];
// v50, Last Light: builds with a name. n = how many of a hundred bots of that hero carry it, the rest mixes its own.
// line = what it does, in one line. school 1 = Frost Mage.
const namedBuilds=freeze([
 [{name:'Hearthfire',runes:['fireball','mending','blink'],n:25,line:'Burn, heal, blink away. Good at everything.'},
  {name:'Skyfall',runes:['meteor','fireball','chains'],n:20,line:'Chain them down and drop the sky on them.'},
  {name:'Stormcall',runes:['lightning','fireball','aegis'],n:20,line:'Lightning for a crowd, a ward for yourself.'},
  {name:'Shatterglass',runes:['frostnova','fireball','blink'],school:1,n:15,line:'Freeze them, then shatter the ice.'},
  {name:'Lifebinder',runes:['radiance','fireball','lifelink'],n:10,line:'Your light keeps you and your friends alive.'}],
 [{name:'Ironhook',runes:['hook','mending','intercept'],n:25,line:'Nobody walks away from you.'},
  {name:'Bloodhound',runes:['spear','intercept','mending'],n:20,line:'Smell the wounded, run them down.'},
  {name:'Red Charge',runes:['warcry','intercept','shieldbash'],n:20,line:'All speed, all steel, no way back.'},
  {name:'Jailer',runes:['chains','shieldbash','intercept'],n:15,line:'Chain one enemy and keep him.'},
  {name:'Bulwark',runes:['shieldbash','mending','cleanse'],n:10,line:'Stand on the light and do not move.'}],
 [{name:'Evergreen',runes:['venom','mending','vault'],n:25,line:'Poison, patience and a way out.'},
  {name:'Ghost Arrow',runes:['veil','decoy','powershot'],n:25,line:'Unseen, then one heavy arrow.'},
  {name:'Warden',runes:['chains','snare','mending'],n:20,line:'They come to you, into the trap.'},
  {name:'Trapline',runes:['snare','powershot','vault'],n:10,line:'Trap, heavy arrow, gone.'},
  {name:'Venom Rain',runes:['venom','ricochet','vault'],n:10,line:'Poison that spreads through a crowd.'}]
]);
// The name of what somebody carries, or null for a mix of his own.
function buildOf(c,runes,school=0){
 return runes?.length===3&&namedBuilds[c]?.find(q=>(q.school==null||q.school===(school||0))&&q.runes.every(id=>runes.includes(id)))||null
}
function sunArm(a){
 if(star(a))return grantRunes(a,['venom','mending','vault'],0);
 let x=Math.random()*100;const q=namedBuilds[a.c].find(q=>(x-=q.n)<0);
 if(q)grantRunes(a,q.runes,q.school||0);else armBot(a)
}
// v50: how a bot likes to live. He keeps it for the whole visit, so you get to know him. of a hundred: [Lurker, Holder].
// v51 (owner): one Lurker is enough: Vale, an elite Paladin with the best build, so that hero has a star like Skye.
const ways=[[0,0],[0,40],[0,0]],star=a=>a.id===2&&a.c===2;
function sunWay(a){
 if(!a.way){const [lurk,hold]=ways[a.c],x=Math.random()*100;a.way=star(a)||x<lurk?'Lurker':x<lurk+hold?'Holder':a.role}
 a.role=a.way
}
function armBot(a){
 const any=list=>list[Math.floor(Math.random()*list.length)],all=runeChoices(a.c),odd=Math.random()<.2,pair=odd?[any(all)]:any(botBuilds[a.c]);
 const out=[...pair];while(out.length<3)out.push(any((odd?all:botThirds[a.c]).filter(id=>!out.includes(id))));
 // Bots with Frost Nova are now and then Frost Mages.
 return grantRunes(a,out,a.c===0&&out.slice(0,2).includes('frostnova')?1:0)
}
function districtState(s){
 if(s.duel||s.gates)return;
 s.gates=[[24,22],[12,26],[35,26]].map(([x,y])=>({...tile(x,y,-1),hp:2}));
 for(const [x,y,z] of [[9,33,0],[12,36,0],[33,31,0],[42,37,0],[10,17,-1],[17,24,-1],[32,33,-1]])s.boxes.push({...tile(x,y,z),count:1,id:++s.uid})
}
function breach(s,a,o){
 if(!o.hp)return;
 fx(s,o,'ring','#ffbc65',.8);
 if(!--o.hp){o.back=s.time+32;fx(s,o,'hit','#ffda86',1,.65,{text:'BREACH'});a.stats.breaches=(a.stats.breaches||0)+1}
}
const boards=(s,a)=>a.z===-1&&s.gates?.find(o=>o.hp&&D(a,o)<1.55&&line(s,a,o,o));
function windowExit(a){
 if(a.z!==0)return;
 const h=homes.find(h=>h.y>=30&&Math.abs(a.x-h.x)<1.1&&Math.abs(a.y-h.y-3)<.66);
 if(h)return {x:h.x+(a.x<h.x ? .65:-.65),y:h.y+3,z:0}
}
function vault(s,a){
 if(rooted(a,s.time))return;
 const b=windowExit(a);
 if(!b||a.lock>s.time||a.vaultUntil>s.time||s.duel)return;
 if(a.bound?.until>s.time)return notice(s,a,'Chained');
 if(!open(s,b)||!sight(s,a,b))return fizzle(s,a,'Window blocked');
 fx(s,a,'ring','#76fce3',.66);
 Object.assign(a,b);a.vaultUntil=s.time+1.6;a.lock=s.time+.18;
 delete a.beam;delete a.echo;a.buff=0;a.sprint=0;
 a.stats.vaults=(a.stats.vaults||0)+1;
 fx(s,a,'ring','#76fce3',.8)
}
function transit(s,a,dir){
 const h=hatch(a);
 if(!h||s.duel||a.z!== (dir===1?-1:0)||!line(s,a,{...h,z:a.z}))return false;
 const q={x:h.x,y:h.y,z:a.z+dir};
 if(!open(s,q))return false;
 for(const o of s.players)if(o.bot&&o.hp>0&&same(o,a)&&D(o,a)<6&&sight(s,o,a)&&(o.prey===a.id||o.role==='Hunter'||o.role==='Predator')){
  o.trail={x:h.x,y:h.y,z:a.z,dir,end:s.time+4};o.path=null
 }
 Object.assign(a,q);a.focus=null;a.lock=s.time+.65-.05*perk(a,'latch');a.buff=0;a.sprint=0;
 delete a.beam;delete a.echo;delete a.buffer;delete a.trail;
 a.path=a.goal=null;a.dx=a.dy=0;
 a.stats.passages=(a.stats.passages||0)+1;
 notice(s,a,(dir===1?'↑ ':'↓ ')+h.name+' · '+district(a));return true
}

const perks=['Power','Blast','Siphon'];
function top(a,h){
 if(!a.z&&a.y<=h.y&&a.y>h.y-1&&[mid(h),h.x+1.5,h.x+h.w-1.5].some(x=>Math.abs(x-a.x)<.55))return 0;
 if(inH(a,h))return a.z;
 if(!a.z&&((a.y>=h.y+h.h&&a.y<h.y+h.h+1&&[mid(h),h.x+1.5,h.x+h.w-1.5].some(x=>Math.abs(x-a.x)<.55))||(a.x<h.x&&a.x>h.x-1&&Math.abs(a.y-h.y-3)<.66)))return 0;
 for(let i=a.z+1;i<=h.n;i++)if(inH({x:a.x+i-a.z,y:a.y+i-a.z},h,.46))return i-1;
 return h.n
}
// The coordinates identify the centre of the north edge of each counter.
const markets=[
 {name:'West Hall',x:9,y:6,z:0},
 {name:'East Hall',x:41,y:11,z:0},
 {name:'North Tower',x:32,y:6,z:1},
 {name:'South Tower',x:14,y:21,z:2},
 {name:'West Gate',x:2,y:25,z:0},
 {name:'East Gate',x:44,y:3,z:0}
];
const counterAt=(x,y,z)=>markets.some(m=>m.z===z&&Math.abs(x-m.x)<1&&y>m.y&&y<m.y+.8);

// One set of ground-floor wall strips for footprints and projectile segments.
// Leave one tile open at the centre of each north and south wall.
const strips=homes.flatMap(h=>{
 const l=h.x,r=l+h.w,t=h.y,b=t+h.h,d=mid(h),w=.14;
 return [[l,t,l+w,b],[r-w,t,r,b],[l,t,d-.5,t+w],[d+.5,t,r,t+w],
         [l,b-w,d-.5,b],[d+.5,b-w,r,b]]
});
function wallOverlap(x,y,r){
 for(let i=0;i<strips.length;i++){
  const w=strips[i];
  if(x+r>w[0]&&x-r<w[2]&&y+r>w[1]&&y-r<w[3])return true
 }
 return false
}
function crosses(x,y,u,v,segments=strips){
 const dx=u-x,dy=v-y;
 for(let i=0;i<segments.length;i++){
  const w=segments[i];
  if(Math.max(x,u)<w[0]||Math.min(x,u)>w[2]||Math.max(y,v)<w[1]||Math.min(y,v)>w[3])continue;
  const x1=dx?(w[0]-x)/dx:-Infinity,x2=dx?(w[2]-x)/dx:Infinity;
  const y1=dy?(w[1]-y)/dy:-Infinity,y2=dy?(w[3]-y)/dy:Infinity;
  if(Math.max(0,Math.min(x1,x2),Math.min(y1,y2))<=Math.min(1,Math.max(x1,x2),Math.max(y1,y2)))return true
 }
 return false
}
// Old checkpoints can contain a fighter straddling a thin wall. Keep the
// same floor, stats and life and favour the side the fighter already occupies.
function repair(s){
 // Preserve the health fraction of living fighters in pre-balance checkpoints.
 if(s.balanceVersion!==2){
  const oldBase=s.balanceVersion===1?[200,300,240]:[135,200,160];
  for(const a of s.players)if(a.hp>0){
   const oldMax=Math.round(oldBase[a.c]*(1+.65*growth(a)))+12*(a.ranks?.[2]||0);
   a.hp=Math.min(maxHP(a),a.hp*maxHP(a)/oldMax)
  }
  s.balanceVersion=2
 }
 districtState(s);
 if(!Array.isArray(s.omens))s.omens=[];
 if(!Array.isArray(s.tally)||s.tally.length!==3||s.tally.some(q=>!q||!['kills','deaths','secs','best','ascended'].every(k=>Number.isFinite(q[k]))))s.tally=emptyTally();
 if(s.ended&&!Array.isArray(s.ended))delete s.ended;
 s.omenN=Math.max(s.omenN||0,...s.omens.map(o=>o.n||0));
 s.boxes=s.boxes.filter(o=>o.z||o.x!==16.5||o.y!==11.5);
 for(const a of s.players){
  if(Array.isArray(a.stock)&&a.stock.length<deals.length){while(a.stock.length<10)a.stock.push(0);a.stock.push(a.c===2&&a.bot?4:0)}
  if(a.bot&&inHall(a))Object.assign(a,{x:16.5,y:3.5,z:0});
  if(a.runes)a.runes=runeSet(a.c,a.runes);else if(a.bot&&city(s)&&a.hp>0)armBot(a);
  if(a.gear?.relic&&gearById.get(a.gear.relic)?.slot!=='relic')delete a.gear.relic;
  if(a.hp<=0||open(s,a))continue;
  let best=null,score=Infinity;
  for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
   let cost=i*i+j*j;if(cost>=score)continue;
   const q={x:a.x+i/16,y:a.y+j/16,z:a.z};
   if(!open(s,q)||safe(q)&&!safe(a))continue;
   if(home(q)!==home(a)&&open(s,a,0))cost+=64;
   if(cost<score){best=q;score=cost}
  }
  if(best){Object.assign(a,best);a.path=null;a.think=0}
 }
 return s
}
function terrain(x,y,z,magic=false){
 if(x<0||x>=W||y<0||y>=H||counterAt(x,y,z))return false;
 if(z<0)return z===-1&&tunnel(x,y);
 let o={x,y,z},h=home(o);
 if(z)return h?z<=h.n:z===1&&span(o);
 if(x>=21&&x<25&&!bridge(y))return false;
 if(!magic){const t=treeAt[Math.floor(y)*W+Math.floor(x)];if(t&&Math.abs(t.x-x)<.45&&D(t,o)<.45)return false}
 if(!h)return true;
 let a=x-h.x,b=y-h.y;
 if(a<.14||a>h.w-.14)return false;
 if((b<.14||b>h.h-.14)&&Math.abs(x-mid(h))>.5)return false;
 return true
}
function open(s,o,r=.23,ignore=null,magic=false){
 let {x,y,z}=o;
 if(z===-1&&s.gates?.some(a=>a!==ignore&&a.hp&&Math.abs(a.x-x)<.5+r&&Math.abs(a.y-y)<.5+r))return false;
 if(!z&&r>0&&wallOverlap(x,y,r))return false;
 if(r===0){if(!terrain(x,y,z,magic))return false}
 else if(!terrain(x-r,y-r,z)||!terrain(x-r,y+r,z)||!terrain(x+r,y-r,z)||!terrain(x+r,y+r,z))return false;
 return !blocks(s.walls,x,y,z,r,ignore)&&!blocks(s.boxes,x,y,z,r,ignore)
}
function blocks(list,x,y,z,r,ignore){
 for(let i=0;i<list.length;i++){const a=list[i];if(a!==ignore&&a.z===z&&Math.abs(a.x-x)<.5+r&&Math.abs(a.y-y)<.5+r)return true}
 return false
}
function line(s,a,b,ignore=null,magic=false){
 if(!same(a,b)||!a.z&&crosses(a.x,a.y,b.x,b.y))return false;
 let n=Math.ceil(D(a,b)*12);
 for(let i=1;i<=n;i++)if(!open(s,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n,z:a.z},0,ignore,magic))return false;
 return true
}
// Shots use gaps at the painted windows. Movement still uses the continuous wall strips.
const cover=homes.flatMap(h=>{
 const l=h.x,r=l+h.w,t=h.y,b=t+h.h,d=mid(h),w=.14;
 const pieces=[[l,t,l+w,t+2.5],[l,t+3.5,l+w,b],[r-w,t,r,b]];
 for(const y of [t,b-w])for(const [x,u] of [[l,l+1],[l+2,d-.5],[d+.5,r-2],[r-1,r]])
  if(u>x)pieces.push([x,y,u,y+w]);
 return pieces
});
function clearShot(s,q,ignore=null){
 const {x,y,z}=q;
 if(x<0||x>=W||y<0||y>=H||safe(q)||counterAt(x,y,z))return false;
 if(z===-1&&s.gates?.some(a=>a!==ignore&&a.hp&&Math.abs(a.x-x)<.5&&Math.abs(a.y-y)<.5))return false;
 if(z&&!terrain(x,y,z,true))return false;
 if(blocks(s.walls,x,y,z,0,ignore))return false;
 for(let i=0;i<s.boxes.length;i++){const o=s.boxes[i];if(o!==ignore&&o.z===z&&o.count!==1&&Math.abs(x-o.x)<.5&&Math.abs(y-o.y)<.5)return false}
 return true
}
function shotStep(s,a,b){
 return (b.z||!crosses(a.x,a.y,b.x,b.y,cover))&&clearShot(s,b)
}
const lookAt={x:0,y:0,z:0}; // one point, reused: this runs thousands of times per second
function sight(s,a,b,ignore=null){
 if(!same(a,b)||safe(a)||!a.z&&crosses(a.x,a.y,b.x,b.y,cover))return false;
 const n=Math.max(1,Math.ceil(D(a,b)*12));
 const q=lookAt,dx=(b.x-a.x)/n,dy=(b.y-a.y)/n;q.z=a.z;
 for(let i=1;i<=n;i++){q.x=a.x+dx*i;q.y=a.y+dy*i;if(!clearShot(s,q,ignore))return false}
 return true
}
function allied(a,b){return a.team!=null||b.team!=null?a.team!=null&&a.team===b.team:a.partner===b.id&&b.partner===a.id&&a.id!=null}
// Temples and City Hall stay closed to bots, fighters in combat and the Ascended.
function barred(s,a){return a.bot||s.duel||a.combatUntil>s.time||!!a.ascended}
function move(s,a,x,y){
 let n=Math.ceil(len(x,y)*10);
 for(let i=0;i<n;i++){
 let b={x:a.x+x/n,y:a.y,z:a.z};
 if(open(s,b)&&(!barred(s,a)||!safe(b)))a.x=b.x;
 b.x=a.x;b.y+=y/n;if(open(s,b)&&(!barred(s,a)||!safe(b)))a.y=b.y
 }}
const growth=a=>1-Math.exp(-(a.level-1)/14),baseHP=a=>Math.round(classes[a.c].hp*(1+.65*growth(a)))+12*(a.ranks?.[2]||0),baseMP=a=>Math.round(classes[a.c].mp*(1+.8*growth(a))*(1+.02*(a.lit&&a.tree?.well||0))),
bodyHP=a=>a.ascended?Math.round(baseHP(a)*ascendRanks[a.ascended.rank].hp*ascendBody[a.c]):a.floor?Math.max(streakHP(a),Math.round(classes[a.c].hp*ages[a.floor].hp*(a.runes?craft.hunter[0]:1))):streakHP(a),
streakHP=a=>a.runes?Math.round(baseHP(a)*streakPower(a).hp):baseHP(a),
maxHP=a=>relic(a)==='relic-ring'?Math.round(bodyHP(a)*relicNumber(a,'ring')):bodyHP(a),
maxMP=a=>a.ascended?Math.round(baseMP(a)*ascendRanks[a.ascended.rank].mp):a.floor?Math.max(baseMP(a),Math.round(classes[a.c].mp*ages[a.floor].mp)):baseMP(a),
might=a=>{const n=(1+.35*growth(a))*streakPower(a).damage;return !a.ascended&&a.floor?Math.max(n,ages[a.floor].damage*(a.runes?craft.hunter[1]:1)):n};
// Every change of size keeps the same fraction of health and mana: no free heals, no sudden deaths.
function resize(a,change){
 const hp=a.hp/maxHP(a),mp=a.mp/maxMP(a);change();
 if(a.hp>0)a.hp=Math.min(maxHP(a),+(hp*maxHP(a)).toFixed(3));
 a.mp=Math.min(maxMP(a),+(mp*maxMP(a)).toFixed(3))
}
// City-only economy. All changes to stock, coins and pickups run in the simulation.

const packs=[
 {name:'Balanced',stock:[6,3,8,5,0,0,0,0,0,2]},
 {name:'Pursuit',stock:[10,5,4,3,0,0,0,0,0,2]},
 {name:'Escape',stock:[3,2,10,7,0,0,0,0,0,2]}
];
const deals=[[3,6],[3,4],[4,8],[3,6],[3,6],[3,3],[2,6],[2,4],[2,6],[3,6],[3,6]];
// Elemental damage belongs to the Mage; shared tactical runes keep their existing IDs.
const runeAllowed=(c,i)=>i===10?c===2:c===0||![0,4,6].includes(i);
const runeClass=i=>i===10?"Paladin":"Mage";
function packStock(c,index=0){return [...(packs[index]||packs[0]).stock.map((n,i)=>runeAllowed(c,i)?n:0),c===2?4:0]}
// Without a third argument a fighter carries stock as before v16. With one, the spells never run out.
function equip(a,index=0,list,school){
 if(list!==undefined){delete a.walls;a.pack=0;a.stock=deals.map(()=>0);a.gold=0;return grantRunes(a,list,school??0)}
 delete a.runes;delete a.walls;
 a.pack=[0,1,2].includes(index)?index:0;
 a.stock=packStock(a.c,a.pack);while(a.stock.length<deals.length)a.stock.push(0);a.stock[9]=2;a.gold=0;
}
function marketAt(s,a){
 if(inHall(a)&&!s.duel)return {name:"City Hall"};
 if(s.duel)return;
 return markets.find(m=>{
  if(!same(a,m)||home(a)!==home(m))return false;
  if(Math.abs(m.x-a.x)>2.35||Math.abs(m.y+.4-a.y)>1.75)return false;
  const edge={x:clamp(a.x,m.x-1,m.x+1),y:clamp(a.y,m.y,m.y+.8),z:m.z};
  return D(a,edge)<1.35&&line(s,a,edge)
 })
}
function nearMarket(s,a){return !!marketAt(s,a)}
function buy(s,a,i){
 const market=marketAt(s,a);
 if(!Number.isInteger(i)||!deals[i]||!market)return;
 if(!runeAllowed(a.c,i))return notice(s,a,runeClass(i)+'-only rune');
 if(innate(a.c,i))return notice(s,a,'Frostbolt needs no charges');
 if(a.runes)return notice(s,a,'Your runes never run out');
 const [n,price]=deals[i];
 if(a.gold<price)return notice(s,a,'Need '+price+' gold');
 while(a.stock.length<=i)a.stock.push(0);
 a.gold-=price;a.stock[i]+=n;
 a.stats.trades??={};a.stats.trades[market.name]=(a.stats.trades[market.name]||0)+1;
 a.stats.spent=(a.stats.spent||0)+price;
 notice(s,a,'+'+n+' '+runes[i].name)
}
// One incoming encounter per victim. A heal during combat is not a disengagement.
// FFA reward tuning: retain the existing victim-level base and contribution
// share. Smooth the matchup multiplier; genuine retaliation has no disadvantage.
function xpMultiplier(level,victimLevel,defending=false){
 return clamp((victimLevel/level)**.6,defending?1:.4,1.5)
}
function encounterXP(level,victimLevel,share,defending=false){
 return share>0?Math.max(1,Math.round(100*victimLevel**.65*xpMultiplier(level,victimLevel,defending)*share)):0
}
// Pair-specific initiation is based on actual damaging contact, not aim, a
// missed shot or third-party damage. A new life or 5s without mutual contact
// starts a new pair encounter. Reward tracking never affects hit attribution.
function recordEngagement(s,a,b){
 const previous=a.engagements?.[b.id],first=previous?.life===b.life&&previous.last+5>s.time?previous.first:a.life;
 (a.engagements??={})[b.id]={life:b.life,first,last:s.time};
 (b.engagements??={})[a.id]={life:a.life,first,last:s.time}
}
function defendingAgainst(s,a,b){
 const pair=a.engagements?.[b.id];
 return !!(pair?.life===b.life&&pair.last+5>s.time&&pair.first===b.life)
}
const displayDamage=v=>Math.max(v>0?1:0,Math.round(v));
function recordHit(s,a,b,v){
 if(!(b.last+5>s.time))b.hits={};
 const rows=(b.hits[a.id]||[]).filter(([time,,life])=>time>s.time-30&&life===a.life);
 rows.push([s.time,v,a.life]);b.hits[a.id]=rows;b.last=s.time
}
// What hurt a human in the last 10 seconds. The raw rows sit under "hits", which the server never sends.
const spellName=(a,kind,spell)=>spell||(kind==='basic'?classes[a.c].skills[0][0]:kind==='special'?classes[a.c].skills[1][0]:a.c?'Blast':'Echo');
function wound(s,a,b,v,kind,spell){
 const rows=(b.trace?.hits||[]).filter(q=>q[0]>s.time-10),sum=new Map();
 rows.push([s.time,v,a.name,spellName(a,kind,spell)]);b.trace={hits:rows.slice(-120)};
 for(const [t,n,by,name] of b.trace.hits){const key=by+'/'+name,q=sum.get(key);sum.set(key,{by,spell:name,n:(q?.n||0)+n,t:+t.toFixed(2)})}
 b.wounds=[...sum.values()].sort((u,v)=>v.n-u.n).slice(0,8).map(q=>({...q,n:Math.round(q.n)}))
}
// City statistics per class: only lives that ended in death.
const emptyTally=()=>classes.map(()=>({kills:0,deaths:0,secs:0,best:0,ascended:0}));
function chronicle(s,b){
 const q=(s.tally??=emptyTally())[b.c];
 q.kills+=b.kills;q.deaths++;q.secs+=Math.max(0,Math.round(s.time-b.born));q.best=Math.max(q.best,b.kills);if(b.ascended)q.ascended++;
 if(b.soul)s.ended=[...(s.ended||[]),b.soul].slice(-24)
}
function contributors(s,b,final){
 const scores=[];
 for(const o of s.players){
  if(!o.hp||o===b||allied(o,b))continue;
  const amount=(b.hits[o.id]||[]).reduce((n,[time,d,life])=>time>s.time-30&&life===o.life?n+d:n,0);
  if(amount>0)scores.push([o,amount])
 }
 return scores.sort(([x,u],[y,v])=>v-u||Number(y===final)-Number(x===final)||x.id-y.id)
}
// Allocate whole items without creating extra loot. Reserve a coin per contributor when possible.
function divide(total,hits,sum,base=0){
 const left=total-base*hits.length, parts=hits.map(([,d],i)=>({i,value:left*d/sum}));
 const out=parts.map(p=>base+Math.floor(p.value));
 let rest=total-out.reduce((n,v)=>n+v,0);
 for(const p of parts.sort((a,b)=>b.value%1-a.value%1))if(rest-->0)out[p.i]++;
 return out
}
function drop(s,b,hits,sum,winner){
 const stock=b.stock||packs[0].stock,slot=stock.indexOf(Math.max(...stock));
 const n=winner.runes?0:Math.min(2,stock[slot]),gold=2+Math.min(16,Math.floor((b.gold||0)/2));
 const coins=divide(gold,hits,sum,gold>=hits.length?1:0),items=divide(n,hits,sum);
 const shares=hits.map(([o],i)=>({id:o.id,life:o.life,gold:coins[i],n:items[i]}));
 const gear=city(s)?gearDrop(b,winner):null;
 (s.loot??=[]).push({x:b.x,y:b.y,z:b.z,slot,n,gold,shares,publicAt:s.time+6,end:s.time+(gear?26:18),...(gear?{gear,finder:winner.id}:{})});
 if(b.ascended&&city(s))relicFall(s,b,winner)
}
// A fallen god always leaves a relic for whoever did the most: 20 seconds for that hunter alone.
function relicFall(s,b,winner){
 const best=Object.entries(b.hunters||{}).filter(([,q])=>q.at>s.time-hunterMemory).sort((u,v)=>v[1].score-u[1].score)
  .map(([id,q])=>s.players.find(o=>o.id===Number(id)&&o.name===q.name&&o.hp>0&&o.runes)).find(Boolean)||(winner.runes?winner:null);
 if(!best)return;
 const fresh=q=>!best.gearBag?.includes(q.id),pool=relicCatalog.filter(q=>q.rarity>=3&&q.id!=='relic-sun'&&(q.id!=='relic-chalice'||best.team!=null)&&fresh(q)),sun=gearById.get('relic-sun');
 const q=fresh(sun)&&(Math.random()<.5||!pool.length)?sun:pool[Math.floor(Math.random()*pool.length)]||sun;
 s.loot.push({x:b.x,y:b.y,z:b.z,slot:0,n:0,gold:0,shares:[],publicAt:s.time+20,end:s.time+45,gear:q.id,finder:best.id})
}
// Quality follows what the victim owned or could have earned by level.
// Epic at most: a killer never takes over a legendary.
function gearDrop(b,winner){
 const owned=Math.max(0,...(b.gearBag||[]).map(id=>gearById.get(id)?.rarity||0)),rich=b.ascended||owned===4;
 if(!rich&&Math.random()>=.3)return null;
 const best=Math.max(1,owned,gearMilestones.findLastIndex(n=>b.level>=n));
 const rarity=rich?3:clamp(best-(Math.random()<.35?1:0),1,3);
 // For built fighters three in ten finds are a relic instead of a weapon or shield.
 if(winner.runes&&!rich&&Math.random()<.3){
  const list=relicCatalog.filter(q=>q.rarity===rarity&&(q.id!=='relic-chalice'||winner.team!=null)&&!winner.gearBag?.includes(q.id));
  if(list.length)return list[Math.floor(Math.random()*list.length)].id
 }
 const pool=gearCatalog.filter(q=>q.c===winner.c&&q.rarity===rarity),fresh=pool.filter(q=>!winner.gearBag?.includes(q.id));
 const list=fresh.length?fresh:pool;
 return list[Math.floor(Math.random()*list.length)].id
}
// The killer has six seconds alone with the item. After that anyone of that class can take it.
function gearPickup(s,a,bag){
 const q=gearById.get(bag.gear);
 if(!q||!suits(a,q)||a.id!==bag.finder&&s.time<bag.publicAt&&!(s.war&&s.players.find(o=>o.id===bag.finder)?.team===a.team))return;
 delete bag.gear;delete bag.finder;
 a.stats.lootGear=(a.stats.lootGear||0)+1;
 if(!a.gearBag?.includes(q.id))return acquire(s,a,q);
 const gold=gearSalvage[q.rarity];a.gold+=gold;a.stats.lootGold=(a.stats.lootGold||0)+gold;
 a.gearNote=s.time+1.4;notice(s,a,q.name+' · +'+gold+' gold')
}
function claim(bag,a,t){
 return t<bag.publicAt?bag.shares.find(q=>q.id===a.id&&q.life===a.life):bag
}
function supplies(s,a){
 if(!a.stock)equip(a);
 const loot=s.loot;
 for(let j=loot.length-1;j>=0;j--){
  const bag=loot[j];
  if(!same(a,bag)||D(a,bag)>.85||!line(s,a,bag))continue;
  if(bag.gear){gearPickup(s,a,bag);if(!bag.gear&&!bag.n&&!bag.gold){loot.splice(j,1);continue}}
  const share=claim(bag,a,s.time);
  if(!share)continue;
  while(a.stock.length<=bag.slot)a.stock.push(0);
  const take=a.runes?0:share.n,gold=share.gold;
  if(!take&&!gold)continue;
  a.gold+=gold;a.stock[bag.slot]+=take;
  a.stats.lootGold=(a.stats.lootGold||0)+gold;
  a.stats.lootRunes=(a.stats.lootRunes||0)+take;
  if(!a.bot&&!(a.gearNote>s.time))notice(s,a,[gold?'+'+gold+' gold':'',take?'+'+take+' '+runes[bag.slot].name:''].filter(Boolean).join(' · '));
  if(share!==bag){share.gold=0;share.n-=take}
  bag.gold-=gold;bag.n-=take;
  if(!bag.n&&!bag.gold&&!bag.gear)loot.splice(j,1)
 }
}
// Armory v10: run-local equipment. The server and offline client use the
// identical catalog and validate commands in the shared simulation.
const gearRarities=Object.freeze(['Common','Uncommon','Rare','Epic','Legendary']);
const gearMilestones=Object.freeze([0,2,4,6,8]);
const gearGate=Object.freeze([1,1,3,5,7]),gearPrice=Object.freeze([0,15,40,90,320]),gearSalvage=Object.freeze([0,4,10,24,60]);
const gearColors=Object.freeze(['#bdc9cd','#8edbaa','#79caff','#c6a2ff','#ffca73']);
const gearCatalog=[];
// Legendary powers. Each text states exactly what the simulation does.
const powers=Object.freeze(Object.fromEntries(Object.entries({
 daybreak:['Second Dawn','Every 3rd Spark hit bursts for 14 damage and restores 6 mana.'],
 'daybreak-focus':['Cataclysm','Bigger Fireball with a dark second blast. Hitting 2+ enemies readies Blink 2.5s sooner.'],
 dawnbringer:['Worldbreaker','Every 3rd Cleave that lands sends a slowing shockwave forward. Combos heal 14.'],
 'dawnbringer-focus':['Wheel of Helios','Whirl leaves a burning ring. Each enemy hit takes 1s off Charge, up to 3s.'],
 sunpiercer:['Dawnpiercer','Basic arrows pierce. Enemies behind the first take 20% more.'],
 'sunpiercer-focus':['Thornheart','Volley on 2+ enemies heals 16 and gives speed. Combos root for 0.7s.'],
 'guard-4':['Aegis of the First Sun','Every 60 damage taken bursts back: 24 damage and a push. 6s recharge.']
}).map(([id,q])=>[id,Object.freeze(q)])));
const powerSpells=new Set(['Second Dawn','Cataclysm','Worldbreaker','Helios Ring','First Sun','Stormcaller','Royal Light']);
function gearEntry(id,c,slot,rarity,name,bonus,special,guard,tint,lore){
 gearCatalog.push(Object.freeze({id,c,slot,rarity,name,bonus,special,guard,tint,lore,...(powers[id]?{power:powers[id]}:{})}))
}
[['staff','Traveler’s Staff'],['sword','Cityblade'],['bow','Wayfarer Bow']].forEach(([id,name],c)=>gearEntry(id,c,'weapon',0,name,0,0,0,'#bfc9d0','Reliable starting equipment.'));
gearEntry('shield',1,'shield',0,'City Guard',0,0,0,'#c7a46d','Standard issue. No bonus beyond the Knight’s existing defenses.');
// Each tier is a choice, not a mandatory upgrade to one universal build.
const armoryNames=[
 [
  ['azure-rod','Azure Rod','Ember Scepter','#83d9ff','#ffab75','A shard of sky suspended in brass.','A coal that never cools.'],
  ['moonspindle','Moonspindle','Tideglass Staff','#b6c8ff','#7ff7eb','A silver focus shaped by lunar tides.','Salt glass holds the sea’s pulse.'],
  ['starweaver','Starweaver','Stormcall','#dbaaff','#9aeaff','Threads starlight into every spark.','A captured storm sings inside its crown.'],
  ['daybreak','Daybreak','Heart of the Eclipse','#ffd47d','#cf9dff','Forged in the first light over Sunfall.','A quiet sun behind a ring of midnight.']
 ],
 [
  ['watchblade','Watchblade','Duelist’s Sabre','#b8e3cc','#ffbc82','Worn by the harbor watch.','A quick-edged blade made for decisive strikes.'],
  ['saltsteel','Saltsteel','Sundering Edge','#b9dfff','#f8ca83','Salt-tempered steel from the old quay.','A blade with a golden spine.'],
  ['lionfang','Lionfang','Duskbreaker','#f4bd65','#cbacff','Proud steel with a lion’s golden crossguard.','Violet fire glints along the fuller.'],
  ['dawnbringer','Dawnbringer','Helios’ Judgement','#ffe299','#ffaa70','A sunlit blade of the ancient city.','The blade of an oath long remembered.']
 ],
 [
  ['oakstring','Oakstring','Viper Bow','#97f0b2','#dcc984','Carved from living oak.','Brass limbs coil like a serpent.'],
  ['silverleaf','Silverleaf','Falcon Bow','#b1e6ff','#ffd0a1','Silver leaf wraps its grip.','A bow shaped for the diving falcon.'],
  ['verdant-oath','Verdant Oath','Windpiercer','#9ffbd7','#b8aaff','The green oath of the coastal scouts.','A bow as light as the sea wind.'],
  ['sunpiercer','Sunpiercer','Heartwood of Dawn','#ffe28c','#7effca','A golden arc of sunlit wood.','An ancient greenwood bow lit from within.']
 ]
];
armoryNames.forEach((tiers,c)=>tiers.forEach(([id,first,second,tint1,tint2,lore1,lore2],i)=>{
 const rarity=i+1,bonus=[[2,3,4,5],[2,4,5,6],[2,3,5,6]][c][i];
 gearEntry(id,c,'weapon',rarity,first,bonus,0,0,tint1,lore1);
 gearEntry(id+'-focus',c,'weapon',rarity,second,0,[.05,.08,.12,.16][i],0,tint2,lore2)
}));
['Harbor Buckler','Tideguard','Lioncrest','Aegis of the First Sun'].forEach((name,i)=>gearEntry('guard-'+(i+1),1,'shield',i+1,name,0,0,[.03,.04,.06,.08][i],['#8edbaa','#81c9ee','#d7b1ff','#ffd376'][i],'Reinforced protection against incoming damage.'));
Object.freeze(gearCatalog);
// Relics v16: one worn at a time, for every class. They keep their own list, the weapon catalog stays as it was.
const relicCatalog=freeze([
 ['relic-feather',1,'Swift Feather','#a9ecff','Move 8% faster, 14% out of combat.','It never touches the ground.'],
 ['relic-heart',2,'Heartwood Charm','#8ef0a4','All healing you receive is 30% stronger.','Still green, still growing.'],
 ['relic-tooth',2,'Red Tooth','#ff7a6b','Every kill heals 25% of your health.','Something in the Drains is missing it.'],
 ['relic-ring',3,'Giant’s Ring','#e9c27b','18% more health.','Worn as a belt by its last owner.'],
 ['relic-glass',3,'Hourglass','#ffe3a1','All your cooldowns are 15% shorter.','The sand falls upward.'],
 ['relic-coal',3,'Everburning Coal','#ff9a54','Your runes deal 20% more damage.','Warm since the first dawn.'],
 ['relic-chalice',3,'Dawn Chalice','#ffeeb0','Heal allies 25% more. A third of it heals you too.','It is never empty while others drink.'],
 ['relic-phoenix',4,'Phoenix Feather','#ffb347','Once per life, survive a deadly hit with 30% health.','It has died many times.'],
 ['relic-sun',4,'Sun Shard','#fff0a8','Your runes count as one step further.','Only a fallen Ascended leaves one behind.']
].map(([id,rarity,name,tint,text,lore])=>({id,c:null,slot:'relic',rarity,name,bonus:0,special:0,guard:0,tint,lore,text})));
// v58, Last Light: one relic for a life, chosen before it. `need`: hero level. `rare`: legendary, until you die or become a god. A god has no relic at all.
const charmBook=Object.freeze(Object.fromEntries([
 ['wind',0,'Second Wind','Drop below 30% health and you heal 18% in 3 seconds. Once every 30 seconds.'],
 ['rally',0,'Rally',''],
 ['feather',2,'Swift Feather','','relic-feather'],['tooth',4,'Red Tooth','','relic-tooth'],['heart',6,'Heartwood Charm','','relic-heart'],
 ['glass',8,'Hourglass','','relic-glass'],['ring',10,'Giant’s Ring','','relic-ring'],
 ['phoenix',0,'Phoenix Feather','A deadly hit does not kill you: you rise with full health and mana and every skill ready.','relic-phoenix',true],
 ['sun',0,'Sun Shard','All your runes start two steps further and recharge 35% faster.','relic-sun',true],
 ['coal',0,'Everburning Coal','All your damage is 35% higher.','relic-coal',true]
].map(([id,need,name,text,relic,rare])=>[id,{id,need,name,text:text||charmText(id),relic:relic||null,rare:!!rare}])));
function charmText(id){const n=litRelics,pc=v=>Math.round(Math.abs(v-1)*100)+'%';return {rally:'Every kill heals '+Math.round(n.rally*100)+'%, at most once every 6 seconds.',feather:'Move '+pc(n.feather[1])+' faster, '+pc(n.feather[0])+' in combat.',tooth:'You heal '+Math.round(n.tooth*100)+'% of all damage you deal.',heart:'All healing you receive is '+pc(n.heart)+' stronger.',glass:'All your cooldowns are '+pc(n.glass)+' shorter.',ring:pc(n.ring)+' more health.'}[id]}
const charms=freeze(Object.values(charmBook)),plainCharms=charms.filter(q=>!q.rare).map(q=>q.id),rareCharms=charms.filter(q=>q.rare).map(q=>q.id);
const anyOf=l=>l[Math.floor(Math.random()*l.length)];
// `home`: the normal relic a hero goes back to when his legendary is used up.
function wearCharm(a,id,home){resize(a,()=>{const old=a.charm;a.charm=charmBook[id]?id:'wind';if(charmBook[a.charm].rare)a.charmHome=[home,old,a.charmHome,'wind'].find(k=>charmBook[k]&&!charmBook[k].rare);wakeCharm(a)})}
// v59: relics help you on the way up. A god has none, so nobody needs one for the leaderboards.
function wakeCharm(a){a.survival=a.ascended?2:a.charm==='wind'?0:a.charm==='rally'?1:2}
function burnCharm(a){if(charmBook[a.charm]?.rare){a.burnt=a.charm;a.charm=a.charmHome||'wind'}delete a.wind;wakeCharm(a)}
// A crazy run: three times a god, or 15 kills, in one life. It is worth one legendary relic in the bank of who did it, and one for whoever ends it.
function feat(s,a){if(a.deeds.feat||(a.deeds.gods||0)<sunRules.feat[0]&&(a.deeds.kills||0)<sunRules.feat[1])return;a.deeds.feat=1;a.tally.banked=(a.tally.banked||0)+1}
function fortune(s,a,b){
 if(!b.deeds?.feat||!a.lit)return;
 if(a.hp<=0||a.ascended||charmBook[a.charm]?.rare){a.tally.banked=(a.tally.banked||0)+1;a.luck={from:b.name,at:s.time};return}
 const id=anyOf(rareCharms);wearCharm(a,id);a.luck={from:b.name,at:s.time,id};fx(s,a,'ring','#ffb347',2.2,1.1,{effect:'Phoenix'})
}
const gearById=new Map([...gearCatalog,...relicCatalog].map(q=>[q.id,q]));
// The relic of Last Light as something the bag can show.
const charmGear=Object.fromEntries(charms.map(q=>{const g=gearById.get(q.relic);return [q.id,{...(g||{c:null,slot:'relic',bonus:0,special:0,guard:0,tint:q.id==='wind'?'#7ff0cd':'#ff9f7a',lore:''}),id:g?q.relic:'charm-'+q.id,rarity:q.rare?4:g?2:1,name:q.name,text:q.text}]}));
const gearFind=id=>gearById.get(id)||null;
// Relics only fit fighters with runes.
const suits=(a,q)=>q.c==null?!!a.runes:q.c===a.c;
function gearEnabled(s,a){return !!a&&!a.inMatch&&!s.party&&(!s.duel||a.training===true)}
function gearBase(a,slot){return gearCatalog.find(q=>q.c===a.c&&q.slot===slot&&q.rarity===0)||null}
function gearItem(a,slot){
 if(a.lit&&slot==='relic')return charmGear[a.charm]||null;
 const q=gearById.get(a.gear?.[slot]);
 return q&&suits(a,q)&&q.slot===slot&&(!q.rarity||a.training===true||a.gearBag?.includes(q.id)&&!asleep(a,q))?q:forged(a,slot)||gearBase(a,slot)
}
// v22: your own weapon. Levels reforge it in place, so a new level never adds an item to the bag.
const forged=(a,slot)=>{const q=gearById.get(a.forged?.[slot]);return q&&q.slot===slot&&a.gearBag?.includes(q.id)?q:null};
const isForged=(a,id)=>a.forged?.weapon===id||a.forged?.shield===id;
// Bought, looted and recalled items wait in a.asleep until their level is reached.
const asleep=(a,q)=>!!q&&!a.training&&!!a.asleep?.includes(q.id)&&a.level<gearGate[q.rarity];
function gearAsleep(s,a,item){return asleep(a,gearById.get(item?.id??item))}
function acquire(s,a,q){
 a.gearBag=[...(a.gearBag||[]),q.id];a.asleep=[...(a.asleep||[]),q.id];a.gearNote=s.time+1.4;
 if(q.slot==='relic')fx(s,a,'ring',q.tint,1.5,.9,{effect:'Relic',relic:q.id,tier:runeTier(a)});
 notice(s,a,q.name+(asleep(a,q)?' · Awakens at level '+gearGate[q.rarity]:' found'));awaken(s,a)
}
// New items equip themselves once they are awake, the fight is over and they beat what is worn.
function awaken(s,a){
 if(gearBlock(s,a))return;
 for(const id of a.asleep){
  const q=gearById.get(id);
  if(asleep(a,q))continue;
  a.asleep=a.asleep.filter(o=>o!==id);
  if(!q||!a.gearBag?.includes(id)||(q.slot==='relic'&&!a.bot?!!gearItem(a,'relic'):q.rarity<=(gearItem(a,q.slot)?.rarity||0)))continue;
  wear(a,q);a.gearNote=s.time+1.4;notice(s,a,q.name+' equipped')
 }
 if(!a.asleep.length)delete a.asleep
}
// Shelves change every four minutes and are the same for everyone at that counter.
const gearRotation=240;
function shelfHash(text){let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);h=Math.imul(h^h>>>15,2246822519);return (h^h>>>13)>>>0}
function gearStock(s,market,c){
 const name=typeof market==='string'?market:market?.name;
 if(!name)return [];
 const turn=Math.floor(s.time/gearRotation),out=[];
 for(let k=0;k<3;k++){
  if(c!=null&&c!==k)continue;
  const pool=gearCatalog.filter(q=>q.c===k&&q.rarity>0&&q.rarity<4),h=shelfHash(name+'/'+turn+'/'+k),first=pool[h%pool.length];
  const rest=pool.filter(q=>q.rarity!==first.rarity);
  out.push(first,rest[(h>>>9)%rest.length]);
  if(name==='City Hall')out.push(...gearCatalog.filter(q=>q.c===k&&q.rarity===4))
 }
 return out
}
// Two relics per counter on the same clock as the weapons. City Hall also keeps the Phoenix Feather.
function relicStock(s,market){
 const name=typeof market==='string'?market:market?.name;
 if(!name)return [];
 const pool=relicCatalog.filter(q=>q.rarity<4&&(q.id!=='relic-chalice'||s.war)),h=shelfHash(name+'/'+Math.floor(s.time/gearRotation)+'/relic'),first=pool[h%pool.length],rest=pool.filter(q=>q!==first);
 return [first,rest[(h>>>9)%rest.length],...(name==='City Hall'?[gearById.get('relic-phoenix')]:[])]
}
// The first relic wears itself. After that you choose: a swap keeps your share of health and mana.
function wear(a,q){
 const change=()=>{a.gear={...a.gear,[q.slot]:q.id}};
 if(q.slot==='relic')resize(a,change);else change()
}
function gearBuy(s,a,q){
 const market=marketAt(s,a),price=gearPrice[q.rarity];
 if(!market||!(q.slot==='relic'?relicStock(s,market):gearStock(s,market,a.c)).includes(q))return false;
 if(a.gearBag?.includes(q.id)){notice(s,a,'Already owned');return false}
 if(a.gold<price){notice(s,a,'Need '+price+' gold');return false}
 a.gold-=price;a.stats.spent=(a.stats.spent||0)+price;a.stats.gearBought=(a.stats.gearBought||0)+1;
 acquire(s,a,q);return true
}
// v23: mana potion. Drunk by hand, also in a fight. It gives no health, so it is never an escape.
const potion=Object.freeze({most:2,price:8,share:.6,rest:10});
const potions=a=>a.runes?a.potion??1:0;
function potionBuy(s,a){
 if(!a.runes||!city(s)||a.hp<=0||!nearMarket(s,a))return;
 if(potions(a)>=potion.most)return notice(s,a,'You carry '+potion.most+' potions');
 if(a.gold<potion.price)return notice(s,a,'Need '+potion.price+' gold');
 a.gold-=potion.price;a.potion=potions(a)+1;a.stats.spent=(a.stats.spent||0)+potion.price;a.stats.potionsBought=(a.stats.potionsBought||0)+1;notice(s,a,'Mana Potion · '+a.potion+' of '+potion.most)
}
function drinkPotion(s,a){
 if(!potions(a)||!city(s)||a.hp<=0||a.inMatch||a.beam||a.potionAt>s.time||a.mp>=maxMP(a)-1)return false;
 const gain=Math.min(maxMP(a)-a.mp,maxMP(a)*potion.share);
 a.potion=potions(a)-1;a.potionAt=s.time+potion.rest;a.mp+=gain;a.stats.potions=(a.stats.potions||0)+1;
 fx(s,a,'hit','#55aaff',1,.6,{text:'+'+Math.ceil(gain)+' MP'});fx(s,a,'ring','#55aaff',1.2,.45,{effect:'Mana Potion'});return true
}
// Sell what you found or bought. Your own weapon and what came out of the vault stay out of the trade.
function gearSell(s,a,q){
 if(!nearMarket(s,a)||!q.rarity||!a.gearBag?.includes(q.id)||isForged(a,q.id))return false;
 if(a.recalled?.includes(q.id)){notice(s,a,'Vault items cannot be sold');return false}
 resize(a,()=>{a.gearBag=a.gearBag.filter(id=>id!==q.id);if(a.asleep)a.asleep=a.asleep.filter(id=>id!==q.id);if(a.gear?.[q.slot]===q.id){a.gear={...a.gear};delete a.gear[q.slot]}});
 const gold=gearSalvage[q.rarity];a.gold+=gold;a.stats.sold=(a.stats.sold||0)+1;notice(s,a,q.name+' sold · +'+gold+' gold');return true
}
// The bank itself lives with the client. The run only hands items over or takes them back.
const banking=(s,a)=>s.localBank===true&&!s.trial&&visitor(a);
function gearStash(s,a,q){
 if(!banking(s,a)||!q.rarity||!a.gearBag?.includes(q.id))return false;
 if(isForged(a,q.id)){notice(s,a,'Your own '+q.slot+' stays with you');return false}
 if(a.stashed?.includes(q.rarity)){notice(s,a,'One '+gearRarities[q.rarity]+' item per life');return false}
 resize(a,()=>{
  a.gearBag=a.gearBag.filter(id=>id!==q.id);a.stashed=[...(a.stashed||[]),q.rarity];
  if(a.asleep)a.asleep=a.asleep.filter(id=>id!==q.id);
  if(a.gear?.[q.slot]===q.id){a.gear={...a.gear};delete a.gear[q.slot]}
 });
 a.outbox=[...(a.outbox||[]),q.id];notice(s,a,q.name+' stored');return true
}
function gearRecall(s,a,q){
 if(!banking(s,a)||!q.rarity||a.gearBag?.includes(q.id))return false;
 a.recalled=[...(a.recalled||[]),q.id];acquire(s,a,q);return true
}
function gearOwned(s,a){
 if(!gearEnabled(s,a))return [];
 return [...gearCatalog,...(a.runes?relicCatalog:[])].filter(q=>suits(a,q)&&(q.rarity?a.training===true||a.gearBag?.includes(q.id):a.training===true||!forged(a,q.slot)))
}
function gearChoices(s,a){
 if(!gearEnabled(s,a)||a.lit||a.training||(a.bot&&!smartCity(s))||a.hp<=0)return [];
 const list=gearCatalog.filter(q=>q.c===a.c&&q.rarity>(forged(a,q.slot)?.rarity||0)&&(a.level>=gearMilestones[q.rarity]||q.rarity===4&&a.kills>=15)&&!a.gearBag?.includes(q.id)&&!a.gearClaimed?.includes(q.rarity));
 // One step at a time for the Knight, who has two things to improve. The others go straight to the best step they reached.
 const step=list.length?Math[a.c===1?'min':'max'](...list.map(q=>q.rarity)):0;
 return list.filter(q=>q.rarity===step)
}
function gearBlock(s,a){
 if(!gearEnabled(s,a)||a.hp<=0)return 'Equipment unavailable in this match';
 if(!a.training&&a.combatUntil>s.time)return 'Leave combat to change gear';
 if(a.beam||a.echo||a.buffer||s.shots?.some(q=>q.id===a.id)||s.fields?.some(q=>q.id===a.id&&q.end>s.time))return 'Wait for your active abilities to finish';
 return ''
}
function gearChange(s,a,action,id){
 const q=gearById.get(id);
 if(!q||!suits(a,q)||!gearEnabled(s,a)||a.hp<=0)return false;
 if(action==='buy'&&!a.training)return gearBuy(s,a,q);
 if(gearBlock(s,a))return false;
 if(action==='stash'&&!a.training)return gearStash(s,a,q);
 if(action==='sell'&&!a.training)return gearSell(s,a,q);
 if(action==='recall'&&!a.training)return gearRecall(s,a,q);
 if(action==='claim'){
  if(!gearChoices(s,a).includes(q))return false;
  const old=forged(a,q.slot),worn=gearItem(a,q.slot);
  a.gearBag=[...(a.gearBag||[]).filter(id=>id!==old?.id),q.id];a.forged={...a.forged,[q.slot]:q.id};
  a.gearClaimed=[...new Set([...(a.gearClaimed||[]),...(a.c===1?[q.rarity]:[1,2,3,4].filter(n=>n<=q.rarity))])];
  // A better weapon you found stays in your hands.
  if(worn&&worn!==old&&worn.rarity>q.rarity){notice(s,a,'Your own '+q.slot+' is now '+q.name);return true}
  wear(a,q);notice(s,a,'Upgraded to '+q.name);return true
 }else if(action==='equip'){
  if(!gearOwned(s,a).includes(q))return false;
  if(asleep(a,q)){notice(s,a,'Awakens at level '+gearGate[q.rarity]);return false}
 }else return false;
 wear(a,q);
 notice(s,a,q.name+' equipped');return true
}
// Free-for-all starts: both temples and three plain corners. Side 2 asks for one of them; 0 and 1 stay the temples.
const starts=Object.freeze([...temples,{x:25.5,y:2.5},{x:8.5,y:39.5},{x:41.5,y:39.5}].map(q=>Object.freeze({...q})));
const freeForAll=s=>city(s)&&!s.war&&!s.trial;
const startRules=Object.freeze({room:9,floor:7,fight:6,busy:3,again:4,close:2});
function startPoint(s,self){
 const w=startRules,living=s.players.filter(o=>o!==self&&o.hp>0),list=[];
 starts.forEach((q,i)=>{
  let spot=null;
  for(const [x,y] of [[0,0],[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,1]]){const v={x:q.x+x,y:q.y+y,z:0};if(open(s,v)&&!living.some(o=>same(o,v)&&D(o,v)<1)){spot=v;break}}
  if(!spot)return;
  // An enemy on another floor needs a detour, so he counts as further away.
  let n=w.room,busy=false;
  for(const o of living){const d=D(o,q)+(o.z?w.floor:0);n=Math.min(n,d);if(o.combatUntil>s.time&&d<w.fight)busy=true}
  list.push({i,spot,n:n-(busy?w.busy:0)-(s.lastStart===i?w.again:0)})
 });
 if(!list.length)return null;
 const best=Math.max(...list.map(q=>q.n)),good=list.filter(q=>q.n>=best-w.close),q=good[Math.floor(Math.random()*good.length)];
 s.lastStart=q.i;return q.spot
}
function spawn(s,id,c,name,bot=false,side=0){
 const anywhere=side===2&&freeForAll(s);if(side===2)side=0;
 let a={life:s.nextLife=(s.nextLife||0)+1,id,name,c,bot,side,born:s.time,stats:{dealt:0,taken:0,healed:0,leech:0,blocked:0,combos:0,casts:[0,0,0,0,0],hits:0,damageByType:{basic:0,special:0,splash:0}},marks:{},slow:0,focus:null,...temples[side],z:0,level:1,xp:0,kills:0,hp:classes[c].hp,mp:classes[c].mp,cd:[0,0,0,0,0],buff:0,guard:0,angle:side?Math.PI:0,perks:[0,0,0],ranks:[0,0,0,0],choices:0,hits:{},last:-10,lock:0};
 if(bot){Object.assign(a,{role:roster[id%14],escapes:0,recovered:0});let b=tile(...[[7,14],[14,15],[19,5],[29,15],[38,16],[27,25],[8,27],[17,20],[32,11],[16,7],[6,7],[37,22],[18,15],[26,14]][id%14]);Object.assign(a,b);a.z=[10,9].includes(id%14)?1:0;
 if(safe(a)||!open(s,a)||s.players.some(x=>x.hp>0&&same(x,a)&&D(x,a)<1))for(let i=0;i<80;i++){let q=tile(Math.random()*W,Math.random()*H);if(open(s,q)&&!safe(q)){Object.assign(a,q);break}}}
 else a.soul=newSoul();
 if(anywhere){const q=startPoint(s,a);if(q){Object.assign(a,q);a.angle=Math.atan2(H/2-q.y,W/2-q.x);
  // A temple is protected ground, a corner is not. So whoever starts there is protected the same way: until he walks off or attacks.
  if(!safe(a)){a.arrive={x:a.x,y:a.y,end:s.time+15};notice(s,a,'Protected until you leave or attack')}}}
 equip(a);s.players.push(a);return a
}
// A human life keeps this name while it is parked, copied or moved to another city.
function newSoul(){return Date.now().toString(36)+Math.floor(Math.random()*2**40).toString(36)}
function create(){
 let s={balanceVersion:2,ledger:Array.from({length:14},()=>({deaths:0,best:0,peak:1,escapes:0,recovered:0})),uid:100,time:0,players:[],shots:[],walls:[],fx:[],feed:[],boxes:[[5,13],[6,13],[8,11],[14,11],[18,11],[20,12],[20,16],[26,17],[28,17],[35,17],[39,17],[40,17],[13,26],[11,26],[34,9],[34,10]].map(([x,y],id)=>({...tile(x,y),id,count:1}))};
 'Rook,Aster,Vale,Nyx,Ember,Onyx,Sol,Flint,Briar,Fen,Skye,Thorn,Kite,Rune'.split(',').forEach((n,i)=>armBot(spawn(s,i,i%3,n,true)));return s
}
function fx(s,a,type,color,r=1,life=.32,extra={}){s.fx.push({x:a.x,y:a.y,z:a.z,type,color,r,life,end:s.time+life,...extra})}
function notice(s,a,text){a.note=text;a.until=s.time+1.4}
const survival=[
 ['Second Wind','Cross below 30% HP and survive 0.8s. Recover 18% over 3s. 30s cooldown.'],
 ['Rally','Recover 12% of max HP on a credited kill. 6s cooldown.']
];
function recovery(s,a,fraction,source){
 const before=a.hp;heal(s,a,portion(a,fraction),source);
 a.stats.recoveryHP=(a.stats.recoveryHP||0)+a.hp-before
}
function windTick(s,a){
 if(!a.wind||a.wind.next>s.time)return;
 recovery(s,a,.03*(1+.05*perk(a,'third')),'wind');a.wind.next+=.5;
 if(!--a.wind.left)delete a.wind
}
function heal(s,a,n,source,healer=a){
 // Standing in the Embers of a built Mage.
 if(a.scorched>s.time)return;
 if(relic(a)==='relic-heart')n*=relicNumber(a,'heart');
 if(a.hunted>s.time)n*=craft.hunted.share;
 if(perk(a,'grit')&&a.hp<.25*maxHP(a))n*=1+.03*perk(a,'grit');
 if(healer!==a){if(a.ascended)n*=craft.godheal;if(relic(healer)==='relic-chalice')n*=craft.chalice.more}
 const value=Math.min(maxHP(a)-a.hp,n);
 if(value<=0)return;
 a.hp+=value;healer.stats.healed+=value;
 if(healer!==a){
  if(relic(healer)==='relic-chalice'&&healer.hp>0)heal(s,healer,value*craft.chalice.self,'relic');
  if(healer.team!=null)(healer.tally??={}).healed=(healer.tally.healed||0)+value;
  a.stats.allyHealingReceived=(a.stats.allyHealingReceived||0)+value;
  for(const o of s.players)if(o.hunters?.[a.id])credit(s,o,healer,value*.5)
 }
 if(source==='leech')a.stats.leech+=value;
 if(source)fx(s,a,'hit','#70ffae',1,.5,{text:'+'+Math.ceil(value)})
}
// Earned choices live on this life only. Tier numbers also protect against repeated inputs.
const paths=[
 [['Prism','Split Sunbeam into three rays. Each enemy takes one hit.'],['Echo','A second pulse hits the same lane after 0.65s.']],
 [['Vortex','Pull nearby enemies into cleave range.'],['Repulse','Knock enemies away and slow them for 1s.']],
 [['Lance','One fast bolt pierces enemies in a line.'],['Barbed Fan','Seven barbed arrows spread out and slow enemies for 1.3s.']],
 [['Pursuit','After moving, hit a basic within 3s to slow and refund 2s of movement cooldown.'],['Breakaway','Clear slows and push nearby enemies away as movement starts.']]
];
const mastery=[
 ['Great Fireball','Radius grows from 1.65 to 2.4 tiles.'],
 ['Greatsword','Cleave reaches 0.6 tiles farther. Healing runes also grant a 12 HP ward for 4s.'],
 ['Longbow','Faster basic arrows with longer reach.']
];
const blessings=[['Valor','+15% damage'],['Clarity','+50% mana recovery']];
function blessed(s,a,i){return a.blessing===i&&a.blessEnd>s.time}
function bless(s,a,i){
 if(s.duel||inHall(a)||!safe(a)||a.combatUntil>s.time||![0,1].includes(i))return;
 if(a.blessEnd>s.time)return notice(s,a,'Already blessed');
 if(a.gold<12)return notice(s,a,'Need 12 gold');
 a.gold-=12;a.blessing=i;a.blessEnd=s.time+60;
 a.stats.spent=(a.stats.spent||0)+12;
 a.stats.blessings??=[0,0];a.stats.blessings[i]++;
 fx(s,a,'ring','#ffdc87',1.8);notice(s,a,blessings[i][0]+' · 60s')
}
function switchSkill(s,a,rank,option){
 if(![1,2].includes(rank)||![0,1,2].includes(option)||(!a.training&&a.kills<rank*3)||a.beam)return;
 const key=rank===1?'special':'mobility';
 if(!a.training&&a[key]==null&&!a.chosen?.[rank])return;
 a.chosen??={};a.chosen[rank]=true;
 a[key]=option===2?null:option;
 a.stats.swaps=(a.stats.swaps||0)+1;
 notice(s,a,option===2?classes[a.c].skills[rank===1?1:3][0]:paths[rank===1?a.c:3][option][0])
}
function advanced(a){return a.level>=4&&!a.baseWeapon}
function innate(c,i){return c===0&&i===4}
// Haste protects movement independently of Charge's existing repeat-root immunity.
const hasteProtection=.75;
// Control still works on the Ascended, for half as long.
const grip=a=>a.ascended?.5:1;
function freeMovement(a,t){return a.c===0&&a.hasteFreeUntil>t||a.freeUntil>t}
function applySlow(a,t,duration,extend=true){
 duration*=grip(a)*(1-.04*perk(a,'footing'));
 if(!freeMovement(a,t)&&!(a.plates?.free>t)){a.slow=extend?Math.max(a.slow,t+duration):t+duration;a.slowK=.6}
}
// Last Light Paladin: Volley uses up the marks, and they decide how hard it slows. Once per enemy and Volley.
function volleySlow(s,a,b,q){
 const t=s.time;if((b.fanned??={})[a.id]===q.fan)return;b.fanned[a.id]=q.fan;
 const n=marked(a,b,t),[k,last]=craft.volley[n];
 if(n===1)delete b.marks[a.id];
 if(freeMovement(b,t)||b.plates?.free>t||b.slow>t&&(b.slowK??.6)<=k)return;
 b.slow=t+last*grip(b)*(1-.04*perk(b,'footing'));b.slowK=k
}
function rooted(a,t){return a.root>t||a.frozenUntil>t}
function thaw(a,t){
 if(a.frozenUntil>t){a.frozenUntil=t;a.iceBurst=t+.24}
}
function frostHit(s,a,b){
 if(safe(b)||b.arrive||b.protectedUntil>s.time)return;
 if(a.life==null){a.life=s.nextLife=(s.nextLife||0)+1;a.hits={}}
 const t=s.time;
 if(freeMovement(b,t))return;
 const prev=b.frostMark?.[a.id];
 b.frostMark??={};
 if(prev && prev.cast===a.boltCast-1 && prev.life===a.life && prev.until>t && (b.chill>t||b.ascended) && !(b.freezeImmune>t)){
  encase(s,a,b,1.25);credit(s,b,a,12);
  fx(s,b,'hit','#a2efff',1,.5,{text:'FREEZE'});
 }else{
  chillTarget(b,t,a);credit(s,b,a,3);
  b.frostMark[a.id]={cast:a.boltCast,life:a.life,until:t+3}
 }
}
function chillTarget(a,t,by){if(freeMovement(a,t)||a.plates?.free>t)return;a.chill=t+3*grip(a)*(1-.04*perk(a,'footing'));if(by&&frosty(by))a.deep=a.chill}
function slowed(a,t){return a.slow>t||a.chill>t}
// Pass the world as well to include Cataclysm's extra radius.
function fireball(a,s){return {damage:[34,22,28][a.c],radius:(a.c===0?(advanced(a)?2.7:2.2):1.65)+(s&&wields(s,a,'daybreak-focus')?.35:0)+(runeTier(a,'fireball')>=1?.5:0)}}
function reach(a,i){return (i?2.45:1.85+(advanced(a)?.6:0))+a.perks[1]*.32}
function tier(a){
 if(a.training||a.lit)return 0;
 return a.kills>=3&&a.special==null&&!a.chosen?.[1]?1:a.kills>=6&&a.mobility==null&&!a.chosen?.[2]?2:0
}
function evolve(s,a,rank,option){
 if(!rank||tier(a)!==rank||![0,1].includes(option))return;
 a[rank===1?'special':'mobility']=option;
 const name=paths[rank===1?a.c:3][option][0];
 fx(s,a,'ring','#ffdc87',1.45,.48);notice(s,a,name+' unlocked')
}
function shove(s,a,b,length){if(b.arrive&&b!==a)return;
 if(freeMovement(b,s.time))return;
 const d=D(a,b);if(!d)return;
 const scale=(length<0?Math.min(0,Math.max(length,.72-d)):length)*grip(b)*(1-(b===a?0:.04*perk(b,'anchor')))/d;
 move(s,b,(b.x-a.x)*scale,(b.y-a.y)*scale)
}
function rays(style){return style===0?[-.32,0,.32]:[0]}
function beamHit(s,a,from,base,style,echo=false){
 const hit=new Set();
 for(const delta of rays(style)){
  const angle=base+delta,b=endpoint(s,from,angle),range=D(from,b);
  fx(s,from,'beam',echo?'#eea5ff':style===0?'#64ffd7':'#a3eaff',range,.25,{angle,...(sunGod(a)&&!echo?{god:1}:{})});
  for(const o of targets(s,from,range+.1,true)){
   if(o===a||allied(a,o)||hit.has(o))continue;
   const x=o.x-from.x,y=o.y-from.y;
   if(x*Math.cos(angle)+y*Math.sin(angle)<=0||Math.abs(x*Math.sin(angle)-y*Math.cos(angle))>=.55)continue;
   hit.add(o);damage(s,a,o,echo?24:style===0?36:42,echo?'splash':'special')
  }
 }
}
// Powers and the hunt react after a hit is fully resolved. Power damage never feeds a power.
function damage(s,a,b,n,kind='splash',spell){
 if(b?.lit&&b.ascended)n*=1-sunRules.armour*sunStrong(s,b);
 const el=vows(s,a,'archmage')?elements[spell]:undefined,surge=!!el&&attuned(a,el,s.time);
 const hit=strike(s,a,b,surge?n*(1+rite.archmage.bonus):n,kind,spell);
 if(!hit)return;
 if(el)attune(s,a,b,el,surge);
 if(city(s))oath(s,a,b,kind,spell);
 if(!powerSpells.has(spell))legend(s,a,b,kind,spell,hit);
 return hit
}
// Promotions. Their own damage is 'splash' with a power name, so nothing can answer itself.
function promotable(a){
 return a&&a.hp>0&&a.level>=promotionLevel&&!a.promotion&&!a.inMatch?Object.keys(promotions).filter(id=>promotions[id].c===a.c):null
}
// Live state sits in a.promo: next+until (Archmage), n (Stormcaller), ready (Crusader), n+until (Warlord), until (Pathfinder).
function promote(s,a,id){
 if(!city(s)||!promotable(a)?.includes(id))return false;
 a.promotion=id;a.promo=id==='crusader'?{ready:s.time}:{n:0};a.stats.promotion=promotions[id].name;
 fx(s,a,'ring','#ffdc87',2.2,1.4,{effect:'Promotion',promotion:id});notice(s,a,promotions[id].name);return true
}
// Archmage: fire feeds ice and ice feeds fire. Every target of the empowered spell gets the bonus.
const elements={Fireball:'fire',Shatter:'fire',Meteor:'fire',Embers:'fire',Frostbolt:'ice','Frost Nova':'ice'};
function attuned(a,el,t){const q=a.promo;return q?.next===el?q.until>t:q?.used===t}
function attune(s,a,b,el,surge){
 const t=s.time;
 a.promo={next:el==='fire'?'ice':'fire',until:t+rite.archmage.end,...(surge?{used:t}:{})};
 if(!surge)return;
 if(el==='ice'&&b.hp>0&&b.chill>t)b.chill+=rite.archmage.chill*grip(b);
 fx(s,b,'ring',el==='fire'?'#ff8a3c':'#6fd8ff',1.3,.45,{effect:'Archmage'})
}
function oath(s,a,b,kind,spell){
 const t=s.time;
 if(b.hp<=0){
  if(a.promotion==='pathfinder'&&a.hp>0){a.runUntil=Math.max(a.runUntil||0,t+rite.pathfinder.run);fx(s,a,'ring','#7effca',1.2,.5,{effect:'Pathfinder'})}
 }else if(b.promotion==='crusader'&&b.hp<rite.crusader.below*maxHP(b)&&!(b.promo?.ready>t)){
  b.promo={ready:t+rite.crusader.rest};b.ward=Math.max(b.wardEnd>t?b.ward:0,Math.round(baseHP(b)*rite.crusader.ward));b.wardEnd=t+rite.crusader.last;
  fx(s,b,'ring','#ffe7a3',1.5,.7,{effect:'Crusader'})
 }
 if(a.hp<=0||kind==='splash'||powerSpells.has(spell))return;
 if(a.promotion==='warlord'){
  const old=a.promo?.until>t?a.promo.n:0,n=Math.min(rite.warlord.most,old+1);a.promo={n,until:t+rite.warlord.end};
  if(n>old)fx(s,a,'ring','#ff8559',.8+n*.1,.35,{effect:'Warlord',n})
 }
 if(a.promotion==='stormcaller'&&kind==='basic'&&(a.promo={n:(a.promo?.n||0)+1}).n>=rite.stormcaller.every){
  a.promo={n:0};const q=b.hp>0?b:foes(s,a,b,3.4)[0];
  if(q)chain(s,a,a,q,rite.stormcaller.hops,rite.stormcaller.n,'Stormcaller')
 }
}
const furious=(s,a)=>vows(s,a,'warlord')&&a.promo?.until>s.time?a.promo.n:0;
function keen(s,a,q){
 if(!vows(s,a,'pathfinder')||!(a.promo?.until>s.time))return q;
 return {...q,n:Math.round(q.n*(1+rite.pathfinder.bonus)),end:s.time+(q.end-s.time)*rite.pathfinder.range,keen:1}
}
// Share of maximum health per second out of combat, and the royal trickle inside it.
function mending(s,a){return vows(s,a,'crusader')?rite.crusader.regen:vows(s,a,'royal')?rite.royal.regen:1}
// Marks an attacker can use on b. A fighter on a long streak is everybody's prey: all marks count together.
// Last Light: what you carry is a secret above ten, so nothing may give it away, also not a rule. Only a god is prey there.
const prey=b=>b.kills>=craft.prey&&(!b.lit||!!b.ascended);
// What others can see of someone's light. A god burns in the open.
const lightSeen=a=>{const n=a.light||0;return a.ascended?n:n<sunRules.secret&&perk(a,'shade')?Math.max(0,n-1):Math.min(n,sunRules.secret)};
const hounded=(a,b)=>!!a.runes&&prey(b);
function marked(a,b,t){
 const own=b.marks[a.id];
 if(!hounded(a,b))return own?.end>t?own.n:0;
 let n=0;for(const id in b.marks)if(b.marks[id].end>t)n=Math.max(n,b.marks[id].n);
 return n
}
// Two or more different attackers within 3 seconds: a streak below Ascension heals only half as well.
function beset(s,b){
 const t=s.time,w=craft.hunted;let n=0;
 for(const id in b.hits)if(b.hits[id].some(q=>q[0]>t-w.within))n++;
 if(n<2)return;
 if(!(b.hunted>t))fx(s,b,'hit','#ff8d6b',1,.8,{text:'HUNTED'});
 b.hunted=+(t+w.within).toFixed(2)
}
// Judged: the light of a popped pair of marks flies back to the Paladin and to allies near him.
function judge(s,a,b){
 if(a.hp<=0)return;
 let any=false;if(a.knack==='arbiter')giveMana(a,8);
 for(const o of s.players){
  if(o!==a&&!(o.hp>0&&allied(a,o)&&same(a,o)&&D(a,o)<=craft.judged.r))continue;
  const hp=o.hp;heal(s,o,o===a?craft.judged.heal+(a.knack==='arbiter'?15:0):craft.judged.ally,'judged',a);
  if(o.hp>hp){any=true;fx(s,b,'ring','#ffe7a3',1,.6,lit(a,{effect:'Judged',to:o.id}))}
 }
 if(!any)fx(s,b,'ring','#ffe7a3',1,.6,lit(a,{effect:'Judged'}))
}
function strike(s,a,b,n,kind,spell){
 if(s.party&&(s.party.winner!=null||a.team==null||b.team==null||b.protectedUntil>s.time))return;
 if(s.war){if(s.war.phase!=='on'||b.protectedUntil>s.time)return;a.protectedUntil=0}
 if(a.arrive&&b!==a)delete a.arrive;if(b.arrive)return;
 if(b.mercy>s.time||b.hp<=0||safe(a)||safe(b)||allied(a,b)||a.id===b.id||a.hp<=0)return;
 if(['Fireball','Shatter','Meteor','Embers'].includes(spell)&&(b.frozenBy==null||b.frozenBy===a.id))thaw(b,s.time);
 const t=s.time,basic=kind==='basic',ember=spell==='Fireball'||spell==='Shatter',joint=hounded(a,b),combo=(kind==='special'||ember&&runeTier(a,'fireball')>=2)&&marked(a,b,t)===2;
 if(basic&&a.pursuit>t){
  a.pursuit=0;applySlow(b,t,1.4);a.cd[3]=Math.max(t,a.cd[3]-2);
  fx(s,b,'hit','#ffdc87',1,.5,{text:'PURSUIT'})
 }
 // The first Cleave after a Charge holds on for a moment. Under Haste's protection it waits for the next one.
 else if(basic&&a.catch>t&&!freeMovement(b,t)&&grips(s,a,b)){delete a.catch;applySlow(b,t,Math.max(0,(b.root||0)-t)+craft.catch.slow);fx(s,b,'hit','#ffdc87',1,.5,{text:'CAUGHT'})}
 if(basic){
  const q={n:Math.min(2,marked(a,b,t)+1),end:t+3.2+.1*perk(a,'brand')+.2*perk(a,'chainbrand')};
  if(joint)for(const id in b.marks)if(b.marks[id].end>t)b.marks[id]={...q};
  b.marks[a.id]=q
 }
 if(a.knack==='headsman'&&b.hp<.35*maxHP(b))n*=1.2;
 if(combo){
  if(a.knack==='weaver')for(const w of [a.runeCD,a.bookCD,a.castCD])for(const k in w||{})if(w[k]>t)w[k]=Math.max(t,w[k]-1.5);
  if(joint)b.marks={};else delete b.marks[a.id];a.stats.combos++;
  n+=[17,10,9][a.c];
  if(a.c===1)applySlow(b,t,1.35,false);
  if(a.c===2){a.buff=Math.max(a.buff,t+1.2);if(a.runes)judge(s,a,b)}
  if(a.lit&&a.tree){giveMana(a,2*perk(a,'sip'));a.popAt=t;if(a.cd[1]>t)a.cd[1]=Math.max(t,a.cd[1]-.06*perk(a,'rhythm'));if(a.cd[3]>t)a.cd[3]=Math.max(t,a.cd[3]-.1*perk(a,'sweet'));if(perk(a,'bitter'))recovery(s,a,.006*perk(a,'bitter'))}
  fx(s,b,'ring',classes[a.c].color,1.3);
  fx(s,b,'hit','#fff6a0',1,.8,{text:['FLARE','CRIPPLE','TAILWIND'][a.c]})
 }
 if(gearEnabled(s,a)){const weapon=gearItem(a,'weapon');if(basic)n+=weapon.bonus;else if(kind==='special')n*=1+weapon.special}
 if(basic)n+=3*(a.ranks?.[0]||0);
 else if(spell!=='Ignite'&&spell!=='Burst')n*=1+.07*(a.ranks?.[1]||0);
 if(a.runes)n*=runeBonus(a,kind,spell,t);
 if(a.bound?.until>t)n*=craft.chains.weak;
 if(b.ascended&&!a.ascended){
  // Every legend falls: above 100 kills the city's anger grows with each kill.
  n*=1+Math.min(craft.anger.most,Math.max(0,b.kills-craft.anger.from)*craft.anger.each);
  if(!a.bot)a.huntAt=t+15
 }else if(!a.bot&&b.posse!=null&&kind!=='splash'&&a.focus===b.id)a.betrayAt=t+8;
 if(frosty(a))n*=craft.frost.damage;
 if(b.lit&&b.tree){if(!(b.combatUntil>t))n*=1-.03*perk(b,'wary');if(rooted(b,t))n*=1-.04*perk(b,'stone')}
 b.veil=0;let raw=Math.round(n*(s.scale||1)*might(a)*(blessed(s,a,0)?1.15:1)*(1+rite.warlord.damage*furious(s,a))),guard=b.guard>t?(b.guard-t>1.3+.05*perk(b,'brace')?.2:.58):1;
 const plated=b.plates?.until>t&&D(a,b)>craft.charge.gap;if(plated)guard*=craft.charge.far;
 let incoming=Math.round(raw*guard*(1-.04*(b.ranks?.[3]||0))*(1-(gearEnabled(s,b)?gearItem(b,'shield')?.guard||0:0)));
 if(b.wardEnd>t&&b.ward>0){
  const absorbed=Math.min(b.ward,incoming);b.ward-=absorbed;incoming-=absorbed;
  fx(s,b,'hit','#9defff',1,.4,{text:'Ward '+displayDamage(absorbed)});
 }
 let v=Math.min(b.hp,incoming);
 b.stats.blocked+=Math.min(b.hp,raw)-v;
 if(!v){if(!s.duel&&incoming===0)a.combatUntil=b.combatUntil=t+5;return}
 a.stats.dealt+=v;a.stats.damageByType[kind]+=v;b.stats.taken+=v;
 if(kind!=='splash'){
  a.stats.hits++;
  // One leech payout per attack window, even if a volley hits five times.
  if(a.perks[2]&&!(a.drain>t)){
   a.drain=t+.36;heal(s,a,Math.min(6,Math.ceil(v*[0,.10,.16,.20][Math.min(3,a.perks[2])])),'leech')
  }
 }
 if(a.pact?.until>t)drink(s,a,v);
 if(a.link?.until>t)share(s,a,v);
 if(basic)onBasic(s,a,b,v);
 if(!a.bot)s.event={t,raw,v,kind,combo,target:b.name};
 if(!b.bot)s.received={t,raw,v,kind,combo,target:a.name};
 if(!b.bot&&v>0){
  b.struck={id:a.id,t:+t.toFixed(2)};
  b.stats.firstHit??=+(t-b.born).toFixed(2);
  b.recent=(b.recent||[]).filter(h=>t-h.time<=5).slice(-99);
  b.recent.push({name:a.name,level:a.level,time:t,kind:spell||kind,damage:v})
 }
 if(!s.duel&&v>0){
  a.combatUntil=s.time+5-.1*perk(a,'slip');b.combatUntil=s.time+5-.1*perk(b,'slip');
  if(!a.bot)a.stats.lastFight=+(s.time-a.born).toFixed(1);
  if(!b.bot)b.stats.lastFight=+(s.time-b.born).toFixed(1);
 }
 if(b.survival===0&&b.hp>v&&b.hp>=.30*maxHP(b)&&b.hp-v<.30*maxHP(b)&&!(b.recCD>t)){
  b.wind={next:t+1.3-.1*perk(b,'gasp'),left:6};b.recCD=t+30-perk(b,'breath');
  fx(s,b,'hit','#7effca',1,.75,{text:'SECOND WIND'})
 }
 if(!s.duel&&!s.party)recordEngagement(s,a,b);
 b.hp-=v;recordHit(s,a,b,v);if(b.runes&&prey(b)&&!b.ascended&&!b.lit)beset(s,b);if(!b.bot&&!s.party)wound(s,a,b,v,kind,spell);credit(s,b,a,v);fx(s,b,'hit',spell?'#a4eeff':kind==='special'?'#ff9859':'#ffdda3',1,.42,{text:'−'+displayDamage(v),...(plated?{plated:1}:{})});
 if(a.lit&&relic(a)==='relic-tooth')heal(s,a,v*litRelics.tooth,'relic');
 const result={v,combo};
 if(b.hp<=0&&relic(b)==='relic-phoenix'&&!b.reborn&&gearEnabled(s,b))reborn(s,b);
 if(b.hp)return result;
 if(b.poison)contagion(s,b);
 b.slain={by:a.name,spell:spellName(a,kind,spell)};if(city(s))chronicle(s,b);
 const hits=contributors(s,b,a),winner=s.duel||s.party?hits[0][0]:a,sum=hits.reduce((t,h)=>t+h[1],0);
 b.hits={};b.killer=winner.name;b.killerId=winner.id;b.killerBorn=winner.born;
 b.stats.finalBlow=a.name;
 if(s.party){for(const o of s.players){delete o.marks[b.id];if(o.focus===b.id)o.focus=null}b.dead=t+5;b.stats.deaths=(b.stats.deaths||0)+1;winner.kills++;for(const [o] of hits)if(o!==winner)o.stats.assists=(o.stats.assists||0)+1;s.feed.unshift({t,k:winner.name,b:b.name});s.feed.length=Math.min(5,s.feed.length);if(s.party.mode==='tdm'&&++s.party.score[a.team]>=s.party.limit)s.party.winner=a.team;return result}
 if(s.sun){sunFall(s,winner,b,hits);return result}
 if(!s.duel)drop(s,b,hits,sum,winner);
 const shares=city(s)&&b.ascended&&!s.war?fall(s,a,b):null;
 if(s.war){s.war.kills[a.team]++;(winner.tally??={}).kills=(winner.tally.kills||0)+1;(b.tally??={}).deaths=(b.tally.deaths||0)+1;for(const [o] of hits)if(o!==winner)(o.tally??={}).assists=(o.tally.assists||0)+1}
 if(b.bot&&!s.duel&&!s.war){
  const v=s.ledger[b.id];v.deaths++;v.best=Math.max(v.best,b.kills);v.peak=Math.max(v.peak,b.level);
  v.escapes+=b.escapes;v.recovered+=b.recovered
 }
 for(const o of s.players){delete o.marks[b.id];if(o.focus===b.id)o.focus=null}
 b.dead=s.time+(s.war?war.wait:b.bot?3:2);fx(s,b,'ring','#ffc061',1.25);
 for(let [o,v] of hits){
 const r=b.level/o.level,m=r<=.3?0:r<1?(r-.3)/.7:Math.min(1.5,r**.7),defending=!s.duel&&defendingAgainst(s,o,b);
 const xp=s.duel?Math.round(100*b.level**.65*m*v/sum):encounterXP(o.level,b.level,v/sum,defending);
 o.xp+=xp;while(o.xp>=25*o.level*(o.level+3)){o.level++;if(!s.duel&&o.level<=10)o.choices++;if(o.level===4)fx(s,o,"hit","#ffdc87",1,1.4,{text:mastery[o.c][0]});const before=o.hp;o.hp=Math.min(maxHP(o),o.hp+12);if(!o.bot)o.stats.levelHeal=(o.stats.levelHeal||0)+o.hp-before;if(!s.duel)fx(s,o,'progress','#ffe099',1.4,1.25,{text:o.bot?'':'LEVEL '+o.level});else fx(s,o,'ring','#ffe099',1.4)}
 const won=o===winner;
 if(!o.bot){
  if(!won)o.stats.assists=(o.stats.assists||0)+1;
  o.stats.lastCredit={victim:b.name,winner:winner.name,final:a.name,damage:v,total:sum,xp,defending}
 }
 if(won){if(o.runes)resize(o,()=>o.kills++);else o.kills++;const tally=b.bot?'botKills':'humanKills';o.stats[tally]=(o.stats[tally]||0)+1;if(!s.duel&&[3,6,10].includes(o.kills))fx(s,o,'progress','#ffbb77',1.4,1.25,{text:o.bot?'':o.kills+' KILL STREAK'});if(xp>0&&o.survival===1&&!(o.recCD>t)){
  o.recCD=t+6;recovery(s,o,(o.lit?litRelics.rally:.12),'rally');fx(s,o,'hit','#7effca',1,.65,{text:'RALLY'})
 }
 if(!s.duel&&xp>0){
  const bounty=shares?0:reward(o,b);if(b.kills>=4&&!shares){o.stats.contracts=(o.stats.contracts||0)+1;fx(s,o,"hit","#ffd06a",1,1.3,{text:"BOUNTY +"+bounty+"g"})}
  o.gold=(o.gold||0)+bounty;o.stats.bounties=(o.stats.bounties||0)+bounty
 }s.feed.unshift({t:s.time,k:o.name,b:b.name});s.feed.length=Math.min(5,s.feed.length)}
 if(!o.bot)notice(s,o,(won?'Kill':'Assist')+' · +'+xp+' XP'+(shares?' · +'+(shares.find(q=>q.id===o.id)?.gold||0)+'g':!s.duel&&won&&xp>0?' · +' +reward(o,b)+'g':'')+'  ·  '+b.name)
 }
 if(city(s)){if(winner.runes)triumph(s,winner,a===winner?spell:null);rise(s,winner)}
 return result
}
// Plan every displacement before committing any. The preview calls this same test.
function fitWall(s,b){
 const moves=[];
 for(const o of s.players){
  if(o.hp<=0||!same(o,b))continue;
  const dx=o.x-b.x,dy=o.y-b.y;
  if(Math.abs(dx)>=.73||Math.abs(dy)>=.73)continue;
  const choices=[];
  for(const [axis,d] of [['x',dx],['y',dy]])if(Math.abs(d)>=.5){
   const q={x:o.x,y:o.y,z:o.z};
   q[axis]=b[axis]+Math.sign(d)*.731;
   if(open(s,q)&&!safe(q)&&line(s,o,q))choices.push(q)
  }
  if(!choices.length)return null;
  choices.sort((u,v)=>D(o,u)-D(o,v));moves.push([o,choices[0]])
 }
 return moves
}
const attributes=[['Power','+3 basic damage'],['Sorcery','+7% skill and rune damage'],['Vitality','+12 maximum and current HP'],['Armour','Take 4% less damage']];
const infusions=[['Siphon','Heal 12% of basic damage, up to 5 HP.'],['Burst','Basic hits splash for 9 damage within 1.6 tiles.'],['Ignite','Basic hits burn for 3 × 3 damage. Refreshes on hit.']];
const forgeCost=8;
// v51, Last Light: four big choices, at 5, 10, 15 and 20 light. They last until you die or your reign ends.
// 1 and 3: one of your runes grows. 2: a basic skill changes. 4: a mastery for this life.
const knacks=Object.freeze({
 weaver:Object.freeze({c:0,name:'Spellweaver',text:'Every combo takes 1.5s off the wait of all your runes.'}),
 headsman:Object.freeze({c:1,name:'Headsman',text:'20% more damage to enemies below 35% health.'}),
 arbiter:Object.freeze({c:2,name:'Arbiter',text:'Judged heals 45 instead of 30 and gives back 8 mana.'})
});
// Short, because you read this in the middle of a fight.
const brief=[['Sunbeam splits into three rays.','Sunbeam hits a second time.'],['Whirl pulls enemies in.','Whirl pushes them away, slowed.'],['Volley is one fast bolt through all.','Volley: seven arrows that slow.'],['Your next hit after moving slows.','Moving shakes off slows and pushes.']];
function sunOffer(a){
 const k=a.picks?.length||0;if(!a.lit||k>=(a.stepped||0)||k>3)return null;
 if(k===1)return [0,1].map(i=>({id:'special'+i,kind:'special',name:paths[a.c][i][0],text:brief[a.c][i]})).concat([0,1].map(i=>({id:'move'+i,kind:'move',name:paths[3][i][0],text:brief[3][i]})));
 if(k===3)return Object.entries(promotions).concat(Object.entries(knacks)).filter(([,q])=>q.c===a.c).map(([id,q])=>({id,kind:'mastery',name:q.name,text:q.text}));
 return a.runes.filter(id=>(a.steps?.[id]||0)<2).map(id=>({id,kind:'rune',name:runeBook[id].name,text:runeBook[id].tiers[a.steps?.[id]||0]}))
}
function sunSteps(c,runes,first){
 const at=(n,steps={})=>sunOffer({lit:true,c,runes,stepped:4,picks:Array(n).fill(''),steps});
 return [at(0),at(1),at(2,first&&runes.includes(first)?{[first]:1}:{}),at(3)]
}
function sunPick(s,a,i){
 const q=Number.isInteger(i)&&sunOffer(a)?.[i];if(!q)return false;
 if(q.kind==='rune')(a.steps??={})[q.id]=(a.steps[q.id]||0)+1;
 else if(q.kind==='special')a.special=+q.id.at(-1);
 else if(q.kind==='move')a.mobility=+q.id.at(-1);
 else if(knacks[q.id])a.knack=q.id;
 else{a.promotion=q.id;a.promo=q.id==='crusader'?{ready:s.time}:{n:0}}
 (a.picks??=[]).push(q.id);a.choices=Math.max(0,a.stepped-a.picks.length);
 if(!a.bot){fx(s,a,'ring','#ffdc87',1.7,.9);notice(s,a,q.name)}
 return true
}
// v54: a path made in the menu picks by itself. A step that is empty, or that no longer fits these runes, asks you.
function sunRoute(a){const id=a.route?.[a.picks?.length||0];return id?(sunOffer(a)||[]).findIndex(q=>q.id===id):-1}
function sunFollow(s,a){if(a.choices&&a.route&&!a.bot)for(let i;(i=sunRoute(a))>=0;)sunPick(s,a,i)}
function sunForget(a){a.picks=[];a.steps={};a.special=a.mobility=null;a.choices=0;delete a.promotion;delete a.promo;delete a.knack;delete a.using}
function invest(a,i){
 if(a.lit)return;
 if(!Number.isInteger(i)||!attributes[i]||!(a.choices>0))return;
 const ranks=a.ranks??=[0,0,0,0];
 if(ranks[i]>=3)return;
 ranks[i]++;a.choices--;
 if(i===2)a.hp=Math.min(maxHP(a),a.hp+12)
}
function forge(s,a,i){
 if(!Number.isInteger(i)||!infusions[i]||a.infusion===i||a.level<4)return;
 if(!a.training){
  if(s.duel||!visitor(a)||a.gold<forgeCost)return;
  a.gold-=forgeCost;a.stats.spent=(a.stats.spent||0)+forgeCost
 }
 a.infusion=i;a.stats.infusion=infusions[i][0];notice(s,a,infusions[i][0]+' equipped')
}
function onBasic(s,a,b,v){
 if(a.infusion==null||a.procUntil>s.time)return;
 a.procUntil=s.time+.35;
 if(a.infusion===0)heal(s,a,Math.min(5,Math.ceil(v*.12)),'leech');
 if(a.infusion===1){
  fx(s,b,'ring','#ff965c',1.6);
  for(const o of targets(s,b,1.6,true))if(o!==a&&!allied(a,o)&&sight(s,a,o))damage(s,a,o,9,'splash','Burst')
 }
 if(a.infusion===2){
  const keep=b.burn?.id===a.id&&b.burn.born===a.born;
  b.burn={id:a.id,born:a.born,next:keep?b.burn.next:s.time+.65,left:3}
 }
}
function burnTick(s,b){
 const v=b.burn,a=s.players.find(o=>o.id===v.id&&o.born===v.born);
 if(!a?.hp||!b.hp||!same(a,b)||safe(a)||safe(b)){delete b.burn;return}
 if(s.time<v.next)return;
 v.next+=.65;fx(s,b,'ring','#ff9966',.4,.22);damage(s,a,b,3,'splash','Ignite');
 if(!--v.left)delete b.burn
}

function check(s,a,b,box=null){
 if(hatch(b)&&hatches.some(q=>D(q,b)<.8)||b.z<0&&s.gates?.some(o=>D(o,b)<.8)||!same(a,b)||!b.z&&b.x>16&&b.x<17&&b.y>2&&b.y<12||D(a,b)>(box?4.7:5.5)||safe(a)||safe(b)||!open(s,b,.22,box))return false;
 let h=home(b);
 if(box&&!b.z&&trees.some(o=>D(o,b)<1.25))return false;
 if(h&&(treads(h,b.z).some(q=>D(q,b)<.8)||top(a,h)!==b.z))return false;
 if(!box)return sight(s,a,b)&&!!fitWall(s,b);
 return line(s,a,b,box)&&!s.players.some(o=>o.hp>0&&same(o,b)&&Math.abs(o.x-b.x)<.74&&Math.abs(o.y-b.y)<.74)
}
function boxMove(s,a,id,b){
 let box=s.boxes.find(o=>o.id===id);if(safe(a)||safe(b)||!box||D(a,box)>1.95||!same(a,box)||!line(s,a,box,box)||D(b,box)<.2)return false;
 let target=s.boxes.find(o=>same(o,b)&&D(o,b)<.1);
 if(target){if(target.count>=2)return false;s.boxes.splice(s.boxes.indexOf(target),1)}
 let ok=check(s,a,b,box);if(target)s.boxes.push(target);if(!ok)return false;
 if(target)target.count++;else s.boxes.push({...b,count:1,id:++s.uid});
 if(!--box.count)s.boxes.splice(s.boxes.indexOf(box),1);return true
}
function stairTarget(a,up,reach=1.38){
 const h=a.z>=0&&home(a),q=h&&treads(h,a.z).find(q=>q.up===up&&D(a,q)<reach);
 return q?{x:q.x,y:q.y,z:a.z+up}:null
}
// Stairs take you when you walk onto them. After arriving you first have to step off.
const STEP=.52,OFF=.95;
function walkStairs(s,a,moving){
 const h=a.z>=0&&home(a),near=h?treads(h,a.z).filter(q=>D(a,q)<OFF):[];
 if(!near.length){delete a.landed;return false}
 if(a.landed||!moving||a.bound?.until>s.time)return false;
 const q=near.find(q=>D(a,q)<STEP);if(!q)return false;
 const keep=[a.buff,a.sprint];if(!enter(s,a,q.up,true))return false;
 [a.buff,a.sprint]=keep;return true
}
// What asks for a button: stacked crates up to a low roof, and the edge of a low roof down.
function climbTarget(s,a,up){
 if(a.z<0)return null;
 let h=home(a),b;
 if(up===1&&!a.z){
 for(let q of s.boxes)if(q.count===2&&D(a,q)<1.9&&line(s,a,q,q))for(let [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
 let r={x:q.x+x,y:q.y+y,z:1};if(home(r)?.n===1&&!home(q))b=r
 }}else if(up===-1&&h&&a.z===1&&h.n===1){
 let opts=[[h.x-.5,a.y],[h.x+h.w+.5,a.y],[a.x,h.y-.5],[a.x,h.y+h.h+.5]].map(([x,y])=>({x,y,z:0})).sort((u,v)=>D(u,a)-D(v,a));if(D(opts[0],a)<1.6)b=opts[0]
 }
 return b
}
function floorOptions(s,a){
 const grate=!s.duel&&hatch(a)&&line(s,a,{...hatch(a),z:a.z});
 const up=a.z<0?!!grate:!!climbTarget(s,a,1);
 const down=a.z===0?!!grate:a.z>0&&!!climbTarget(s,a,-1);
 const dir=down&&(!up||!a.z||a.floorDir===-1)?-1:up?1:0;
 return {up,down,dir}
}
function enter(s,a,up,walked=false){
 if(rooted(a,s.time)||a.lock>s.time)return false;
 if(a.bound?.until>s.time){notice(s,a,'Chained');return false}
 if(!walked&&transit(s,a,up))return true;
 const b=walked||a.bot?stairTarget(a,up)||climbTarget(s,a,up):climbTarget(s,a,up)||stairTarget(a,up);
 if(!b||!open(s,b)||safe(b)&&barred(s,a))return false;delete a.beam;delete a.echo;a.buff=0;a.sprint=0;Object.assign(a,b);a.landed=true;a.floorDir=up;a.lock=s.time+.35-.03*perk(a,'sill');return true
}
// Server-only history: never serialized or used by offline prediction.
const combatHistory=new WeakMap();
function recordCombat(s){
 let h=combatHistory.get(s),key=String(s.epoch??0)+':'+String(s.party?.phase??'ffa')+':'+String(s.party?.round??0);
 if(!h||h.key!==key||h.time>s.time){h={key,time:s.time,frames:[]};combatHistory.set(s,h)}
 h.time=s.time;h.frames.push({t:s.time,players:new Map(s.players.filter(p=>p.hp>0).map(p=>[p.id,{x:p.x,y:p.y,z:p.z,life:p.life,team:p.team}]))});
 while(h.frames.length>10)h.frames.shift();
}
function compensatedBasic(s,a,r,angle,ms){
 if(a.bot||a.c!==1||!Number.isFinite(ms)||ms<25||safe(a))return null;
 const h=combatHistory.get(s);if(!h||h.frames.length<2)return null;
 const wanted=s.time-Math.min(200,ms)/1000;
 const f=h.frames.reduce((best,q)=>Math.abs(q.t-wanted)<Math.abs(best.t-wanted)?q:best);
 const oldA=f.players.get(a.id);if(!oldA||oldA.life!==a.life||oldA.team!==a.team||!same(a,oldA)||safe(oldA)||D(a,oldA)>.65)return null;
 return s.players.filter(b=>{
  const old=f.players.get(b.id);
  return b!==a&&b.hp>0&&!allied(a,b)&&!(b.protectedUntil>s.time)&&old&&old.life===b.life&&old.team===b.team&&same(a,b)&&same(b,old)&&!safe(b)&&!safe(old)&&D(b,old)<=.65&&D(a,b)<=r+.45&&D(oldA,old)<=r&&Math.cos(Math.atan2(old.y-oldA.y,old.x-oldA.x)-angle)>.12&&line(s,a,b)&&line(s,oldA,old);
 }).sort((u,v)=>D(a,u)-D(a,v))[0]||null;
}
function targets(s,a,r,ranged=a.c!==1){
 return s.players.filter(b=>b!==a&&!allied(a,b)&&b.hp>0&&same(a,b)&&!safe(b)&&D(a,b)<=r&&(ranged?sight(s,a,b):line(s,a,b))).sort((u,v)=>D(u,a)-D(v,a))}
function candidatesFor(s,a){
 return targets(s,a,9).filter(o=>!(o.veil>s.time)).filter(o=>!home(o)||top(a,home(o))===o.z)
}
function movement(s,a,x,y,dt,predict=false){
 if(rooted(a,s.time))return;
 let l=Math.max(1,len(x,y)),speed=classes[a.c].speed;
 if(a.buff>s.time){speed*=a.c===1?3:1.5;if(a.c===1){x=Math.cos(a.rush);y=Math.sin(a.rush);l=1}}
 if(a.beam)speed*=.35;
 if(slowed(a,s.time))speed*=a.chill>s.time?a.deep>s.time?craft.frost.slow:.6:a.slowK??.6;if(a.haste>s.time)speed*=1.35;
 else if(a.buff<=s.time){
  if(a.runUntil>s.time)speed*=1.3;
  else if(a.c===1&&a.sprint>s.time)speed*=1.25;
  speed*=1+rite.warlord.speed*furious(s,a)
 }
 if(a.buff<=s.time)speed*=lightFeet(s,a,x,y);
 if(relic(a)==='relic-feather')speed*=relicNumber(a,'feather')[a.combatUntil>s.time?0:1];
 // Immediate braking, brief ramp from rest. Keep turning responsive when kiting.
 if(!x&&!y)a.stride=0;
 else if(a.buff<=s.time){a.stride=Math.min(1,(a.stride||.68)+dt*5);speed*=a.stride}
 if(x||y)a.angle=Math.atan2(y,x);
 let contact;
 if(a.buff>s.time&&a.c===1&&dt>0){
  const front=targets(s,a,1.05+speed*dt).find(o=>{
   const dx=o.x-a.x,dy=o.y-a.y;
   return dx*x+dy*y>0&&Math.abs(dx*y-dy*x)<.64
  });
  if(front){speed=Math.min(speed,Math.max(0,D(front,a)-.85)/dt);a.buff=s.time;a.sprint=s.time+1.5;contact=front}
 }
 move(s,a,x*speed*dt/l,y*speed*dt/l);
 if(!predict&&contact&&D(a,contact)<=1.06&&!safe(a)&&!safe(contact)&&!contact.arrive&&line(s,a,contact)&&!(contact.rootImmune>s.time)&&!freeMovement(contact,s.time)&&grips(s,a,contact)){
  contact.root=s.time+grip(contact)*held(contact);credit(s,contact,a,10);contact.rootImmune=s.time+3;contact.buff=0;contact.sprint=0;
  a.combatUntil=contact.combatUntil=s.time+5;
  a.stats.roots=(a.stats.roots||0)+1;
  fx(s,contact,'hit','#ffdc91',1,.55,{text:'ROOTED'})
 }
}
// Seconds between two uses of a class skill, before Ascension and Hourglass.
const skillCool=(a,i)=>a.runes&&i===4?craft.wall:(a.runes&&a.c===0&&i===3?craft.haste:classes[a.c].skills[i][1])*(i===3?1-.02*perk(a,'fleet'):i===2?1-.02*perk(a,'clear'):1);
const swift=a=>a.ascended?.75:1;
const basicRange=a=>a.c===1?reach(a,0):Math.min(9,.88*shotSpeed(a,0));
function fizzle(s,a,reason){
 a.fizzle=s.time+.4;notice(s,a,reason)
}
function volleySpread(style){return style===1?[-.54,-.36,-.18,0,.18,.36,.54]:style===0?[0]:[-.32,-.16,0,.16,.32]}
// Last Light Paladin: a cheaper Remedy. It only heals; Stride breaks roots, freezes and slows.
const skillMana=(a,i)=>a.lit&&a.c===2&&i===2?16:classes[a.c].skills[i][2];
const lightPaladin=['venom','mending','vault'];
function cast(s,a,i,angle,point,lagMs=0){
 let t=s.time,c=a.c,skill=classes[c].skills[i];if(!skill||a.hp<=0||a.cd[i]>t||a.mp<skillMana(a,i)||a.beam)return;
 let own=false;
 if(i===2&&c!==1&&a.runes&&a.hp>=maxHP(a)&&kindest(s,a)===a&&!(c===2&&(!a.lit&&slowed(a,t)||vows(s,a,'royal'))))return notice(s,a,'Full health');
 if(safe(a)&&i!==2&&i!==3){notice(s,a,'Leave the sanctuary');return}
 if(i===4){a.veil=0;if(!a.runes&&!s.duel&&!a.stock?.[3])return notice(s,a,'Out of walls');if(!point||!check(s,a,point))return fizzle(s,a,'Invalid wall tile');for(const [o,q] of fitWall(s,point))Object.assign(o,q);s.walls.push({...point,end:t+4+.2*perk(a,'mortar')});if(!a.runes&&!s.duel)a.stock[3]--}
 if(i===3){
 if(c===0){
  thaw(a,t);a.root=a.slow=a.chill=0;a.frostMark={};
  a.hasteFreeUntil=t+hasteProtection+.06*perk(a,'unbound')
 }else if(a.lit&&c===2){
  if(rooted(a,t))a.stats.strideBreaks=(a.stats.strideBreaks||0)+1;
  thaw(a,t);a.root=a.slow=a.chill=0;a.frostMark={}
 }else if(rooted(a,t))return notice(s,a,'Rooted · Cleanse to move');
 if(a.mobility===0){a.pursuit=t+3;fx(s,a,'ring','#ffc462',1.3)}
 if(a.mobility===1){
  a.slow=a.chill=0;a.frostMark={};
  if(!safe(a))for(const b of targets(s,a,2.4))shove(s,a,b,1.35);
  fx(s,a,'ring','#80fff1',2.4)
 }
 if(c===1&&a.runes){a.slow=a.chill=0;a.frostMark={};a.plates={until:+(t+craft.charge.last).toFixed(3),free:+(t+craft.charge.free+.1*perk(a,'unbound')).toFixed(3)};if(a.mobility!==0)a.catch=+(t+craft.catch.last).toFixed(3)}
 if(vows(s,a,'pathfinder'))a.promo={until:t+rite.pathfinder.end};
 a.buff=t+(c===1?.29:1.55*(1+.03*perk(a,'stride')));if(c===1)a.sprint=a.buff+1.5+.07*perk(a,'stride');let focus=c===1&&candidatesFor(s,a).find(o=>o.id===a.focus&&D(a,o)<5);
 a.rush=angle??(focus?Math.atan2(focus.y-a.y,focus.x-a.x):a.angle);fx(s,a,"ring",classes[c].color,.8)}
 if(i===2){if(c===1)a.guard=t+1.65+.05*perk(a,'brace');else{const o=!c&&a.runes?kindest(s,a):a;own=o===a&&!!a.runes&&a.hp<maxHP(a);heal(s,o,own?Math.max(c?34:40,portion(a,craft.mend.self[c]))*(1+.03*perk(a,'brace')):c?34:40,'spell',a);if(o!==a){fx(s,o,'ring','#79ffc5',1.1,.45,{effect:'Mend'});fx(s,a,'beam','#79ffc5',D(a,o),.3,{effect:'Mend',angle:Math.atan2(o.y-a.y,o.x-a.x),to:o.id})}if(c===2&&a.runes)remedy(s,a)}fx(s,a,'ring','#79ffc5',own?1.6:1);if(vows(s,a,'royal'))royalLight(s,a)}
 if(i<2){
 a.veil=0;
 if(angle==null){let list=candidatesFor(s,a),b=list.find(o=>o.id===a.focus)||list[0];angle=b?Math.atan2(b.y-a.y,b.x-a.x):a.angle}
 a.angle=angle;let color=classes[c].color;
 if(c===2&&i&&wields(s,a,'sunpiercer-focus'))a.volley=[];
 if(c===1){let r=reach(a,i);
 if(i&&a.special!=null){color=a.special?'#83e3ff':'#ffb461';fx(s,a,'wave',color,r,.36,{inward:!a.special})}fx(s,a,'arc',color,r,.28,{angle,full:!!i});
 const hits=targets(s,a,r,!!i).filter(o=>i||Math.cos(Math.atan2(o.y-a.y,o.x-a.x)-angle)>.12);
 if(!i&&!hits.length){const b=compensatedBasic(s,a,r,angle,lagMs);if(b)hits.push(b)}
 const ring=i&&wields(s,a,'dawnbringer-focus'),slam=!i&&hits.length&&wields(s,a,'dawnbringer');
 const fury=!i&&a.fury>t&&hits.length?craft.cry.n:1,pops=a.stats.combos;if(fury>1)delete a.fury;
 for(let o of hits){damage(s,a,o,(i?36:36+a.perks[0]*5)*fury,i?'special':'basic');
 if(i&&a.special!=null&&o.hp>0){
  if(a.special===1)applySlow(o,t,1);
  shove(s,a,o,a.special?1.8:-1.45)
 }}
 if(i&&a.runes&&a.cd[3]>t&&(hits.length>1||a.stats.combos>pops))a.cd[3]=+(t+(a.cd[3]-t)*craft.whirl).toFixed(3);
 if(ring)helios(s,a,r,hits.length);
 if(slam)worldbreaker(s,a,angle)}
 else if(c===0&&i){
  beamHit(s,a,a,angle,a.special);
  if(a.special===1)a.echo={x:a.x,y:a.y,z:a.z,angle,end:t+.65}
 }
 else if(c===2&&i&&a.special!=null){
  const barbed=a.special===1;
  for(const j of volleySpread(a.special))
   s.shots.push(keen(s,a,{x:a.x,y:a.y,z:a.z,angle:angle+j,id:a.id,speed:barbed?13:19,end:t+(barbed?.84:.62),color:barbed?'#62efaf':'#ffcf68',kind:'special',...(a.lit?{fan:t}:{}),n:barbed?9:44,slowArrow:barbed,pierced:barbed?null:[]}))
 }
 else for(let j of (i?volleySpread():[0]))s.shots.push(keen(s,a,{x:a.x,y:a.y,z:a.z,angle:angle+j,id:a.id,speed:c?(i?13:shotSpeed(a,0)):10,end:t+.88,color,...(sunGod(a)?{god:1}:{}),kind:i?'special':'basic',n:i?11:(c?30:22)+5*a.perks[0],...(i&&a.lit?{fan:t}:{}),...(!i&&wields(s,a,'sunpiercer')?{pierced:[]}:{})}));
 }
 a.stats.casts[i]++;a.mp-=skillMana(a,i);a.cd[i]=i===4&&a.runes?spendWall(a,t):t+(own||a.lit&&c===2&&i===2?craft.mend.cool[c]*(1-.02*perk(a,'clear')):skillCool(a,i))*(i===3?swift(a):1)*pace(a);
 if(a.lit&&a.tree){giveMana(a,skill[2]*(i===1?.03*perk(a,'sledge'):i===3?.1*perk(a,'twice')+(c===2?.04*perk(a,'unbound'):0):0));if(i===1&&a.popAt===t)a.cd[1]-=.06*perk(a,'rhythm')}
}
// Remedy of a built Paladin: slows and Chill go (in Last Light that is Stride's work), the closest ally gets half.
function remedy(s,a){
 if(!a.lit){a.slow=a.chill=0;a.frostMark={}}
 const o=s.players.filter(o=>o!==a&&o.hp>0&&o.hp<maxHP(o)&&allied(a,o)&&same(a,o)&&D(a,o)<=craft.judged.r&&sight(s,a,o)).sort((u,v)=>D(a,u)-D(a,v))[0];
 if(o){heal(s,o,17,'spell',a);fx(s,o,'ring','#79ffc5',1)}
}
// How fast a shot travels, in tiles per second. null = it lands at once. what: 0 basic attack, 1 class attack, or a rune id.
const shotSpeeds={venom:14,pierce:14,powershot:18,ricochet:14,spear:19};
function shotSpeed(a,what){
 if(what===0)return a.c===1?null:a.c===2?a.runes?craft.bolt[advanced(a)?1:0]:advanced(a)?17:13:10;
 if(what===1)return a.c!==2?null:a.special===0?19:13;
 return shotSpeeds[what]??null
}
// Where a shot from a meets b if b keeps running. Velocity is measured in every step. Houses and water stop the guess.
function lead(a,b,speed){
 let q={x:b.x,y:b.y};
 if(!(speed>0)||!b.vel)return q;
 const [vx,vy]=b.vel;let t=0;
 for(let i=0;i<4;i++)t=Math.min(.7,len(b.x+vx*t-a.x,b.y+vy*t-a.y)/speed);
 const n=Math.ceil(len(vx,vy)*t*5);
 for(let i=1;i<=n;i++){const p={x:b.x+vx*t*i/n,y:b.y+vy*t*i/n,z:b.z};if(!open(emptyCity,p))break;q={x:p.x,y:p.y}}
 return q
}
// Bots lead as well, the weaker ones only partly.
const foresight=[.3,.55,.8,.95];
function leadAngle(s,a,b,what){
 const p=lead(a,b,shotSpeed(a,what)),k=foresight[smartCity(s)?botRank(s,a):1];
 return Math.atan2(b.y+(p.y-b.y)*k-a.y,b.x+(p.x-b.x)*k-a.x)
}
function trackSpeed(s,before,dt){
 for(const a of s.players){
  const q=before.get(a);if(!q||!(dt>0))continue;
  let x=(a.x-q[0])/dt,y=(a.y-q[1])/dt;
  // Jumps, pulls and floor changes are not running.
  if(q[2]!==a.z||a.hp<=0||len(x,y)>8)x=y=0;
  const v=a.vel||[0,0];x=+(x*.6+v[0]*.4).toFixed(2);y=+(y*.6+v[1]*.4).toFixed(2);
  if(len(x,y)<.15)delete a.vel;else a.vel=[x,y]
 }
}
function endpoint(s,a,angle,r=8){
 let b={x:a.x,y:a.y,z:a.z};
 const n=Math.ceil(r*12),dx=Math.cos(angle)*r/n,dy=Math.sin(angle)*r/n;
 for(let i=1;i<=n;i++){
  const q={x:a.x+i*dx,y:a.y+i*dy,z:a.z};
  if(!shotStep(s,b,q))break;
  b=q
 }
 return b
}
// Temporary costs for the gesture trial. Wall shares the existing skill clock.
const books=[
 [['Lightning',21,4,'Chain through three nearby foes.'],['Frost Nova',22,5,'Chill nearby foes. Fireball shatters Chill.'],['Meteor',32,7,'Mark a blast for 0.9s before impact.'],['Aegis',24,8,'Absorb 30 damage for four seconds.'],['Blink',24,6,'Jump three clear tiles. No immunity.']],
 [['Shield Bash',12,4,'Knock back and interrupt nearby foes ahead.'],['Hook',16,6,'Pull the first enemy on the line and slow them by 40% for 2.5s.'],['Sunder',20,6,'Warn, then slow and crush a small area.'],['War Cry',15,8,'Cleanse slows and gain speed for two seconds.'],['Intercept',18,7,'Dash along a clear line. Stop at the first foe.'],['Spear Throw',14,5,'Throw a spear at a foe with two combo marks. Consumes the marks on hit.']],
 [['Pierce',14,4,'Fire through enemies until cover.'],['Power Shot',22,6,'Fire a powerful single-target bolt for 55 base damage.'],['Ricochet',18,5,'Bounce a shot to a second foe.'],['Veil',22,9,'Break focus and prevent auto-targeting for 2s. Aimed hits still land.'],['Snare',16,6,'Lay a trap that slows the first foe.'],['Vault',18,8,'Leap up to 3.5 clear tiles in the aimed direction. Stops at cover; no immunity or root cleanse.']]
];
function field(s,a,q,type,r,wait,life,extra){
 (s.fields??=[]).push({x:q.x,y:q.y,z:a.z,id:a.id,born:a.born,type,r,start:s.time+wait,end:s.time+wait+life,next:s.time+wait,...extra})
}
function foes(s,a,q,r){return s.players.filter(b=>b!==a&&b.hp>0&&!allied(a,b)&&same(q,b)&&D(q,b)<=r&&sight(s,q,b)).sort((u,v)=>D(u,q)-D(v,q))}
function arcLink(s,a,from,b,n,color,name,extra){
 fx(s,from,'beam',color,D(from,b),.21,{effect:name,angle:Math.atan2(b.y-from.y,b.x-from.x),...extra});
 damage(s,a,b,n,'splash',name)
}
function chain(s,a,q,b,hops,n,name,extra,slow=0){
 const used=new Set();
 while(b&&hops-->0){
  used.add(b);if(slow)applySlow(b,s.time,slow);arcLink(s,a,q,b,n,'#83deff',name,extra);
  n=Math.round(n*.72);q=b;b=foes(s,a,q,3.4).find(o=>!used.has(o))
 }
}
function jumpTarget(s,a,q,ray){
 const angle=Math.atan2(q.y-a.y,q.x-a.x),dx=Math.cos(angle),dy=Math.sin(angle);
 if(a.c===1&&ray===undefined)ray=foes(s,a,a,7).find(o=>(o.x-a.x)*dx+(o.y-a.y)*dy>0&&Math.abs((o.x-a.x)*dy-(o.y-a.y)*dx)<.58);
 const r=Math.min(D(a,q),(a.c===0?3:a.c===2?3.5:4)+(runeTier(a,['blink','intercept','vault'][a.c])>=1?a.c===1?1.5:1:0),ray&&a.c===1?Math.max(0,D(ray,a)-.72):Infinity);
 let end={x:a.x,y:a.y,z:a.z};
 for(let j=1;j<=Math.ceil(r*16);j++){
  const k=Math.min(r,j/16),b={x:a.x+dx*k,y:a.y+dy*k,z:a.z};
  if(!open(s,b)||safe(b))break;
  end=b
 }
 return end
}
// Which rune a class book or an old rune number is. The numbers are the client's language since v5.
const bookIds=[['lightning','frostnova','meteor','aegis','blink'],['shieldbash','hook','sunder','warcry','intercept','spear'],['pierce','powershot','ricochet','veil','snare','vault']];
const runeIds=['fireball','disintegrate','mending',null,null,'cleanse','embers','rupture','sprint',null,'venom'];
// A rune can be cast when it is in the build and awake. Otherwise the player reads why not.
function usable(s,a,id){
 if(s.duel&&a.runes)a.awake=true;
 if(runeAwake(a,id))return true;
 notice(s,a,holds(a,id)?'Wakes at '+wakeAt+' kills':'Not in your build');return false
}
function bookCast(s,a,q,i){
 if(!Number.isInteger(i)||!books[a.c][i])return;
 const id=bookIds[a.c][i];if(a.runes&&!usable(s,a,id))return;
 const [name,mana,delay]=books[a.c][i],t=s.time,key=a.c===1&&i===5?-1:a.c*5+i,g=runeTier(a,a.using=id),again=key===4&&a.again>t,cost=again?0:mana;
 if(safe(a)||a.beam||a.bookLock>t||a.bookCD?.[i]>t||a.mp<cost)return notice(s,a,safe(a)?'Leave the sanctuary':a.mp<cost?'Need '+cost+' MP':'Recovering');
 const angle=Math.atan2(q.y-a.y,q.x-a.x),dir=Math.cos(angle),dy=Math.sin(angle);
 if((key===4||key===9||key===15)&&rooted(a,t))return notice(s,a,'Rooted · Cleanse to move');
 const end=endpoint(s,a,angle,Math.min(7,D(a,q)));
 const ray=foes(s,a,a,key===6&&g>=1?9:7).find(o=>(o.x-a.x)*dir+(o.y-a.y)*dy>0&&Math.abs((o.x-a.x)*dy-(o.y-a.y)*dir)<.58);
 const mark=extra=>lit(a,{effect:name,...extra}),shot=(turn,extra)=>s.shots.push(keen(s,a,{x:a.x,y:a.y,z:a.z,angle:angle+turn,id:a.id,color:'#ffc95a',kind:'special',spell:name,...(g?{tier:g}:{}),...extra}));
 a.veil=0;
 if(key===-1){
  const ready=ray&&!safe(ray)&&marked(a,ray,t)===2;
  if(!ready&&g<3)return fizzle(s,a,'Need two combo marks on target');
  s.shots.push({x:a.x,y:a.y,z:a.z,angle,id:a.id,speed:19,end:t+.42,color:'#ffc075',kind:'special',n:32,spell:name,targetLife:ray?.life,ownerLife:a.life,...(g?{tier:g}:{}),...(g>=3?{free:1,pierced:[]}:{})});
 }else if(key===0||key===6){
  if(!ray&&!(key===6&&g>=3&&foes(s,a,a,5).length))return fizzle(s,a,'Missed line');
  if(key===0){
   chain(s,a,a,ray,g?4:3,23,name,lit(a),g>=2?1.2:0);
   if(g>=3)later(s,a,'lightning',.35,{x:+(a.x+dir*3).toFixed(2),y:+(a.y+dy*3).toFixed(2),to:ray.id})
  }else for(const o of hooked(s,a,ray,g)){arcLink(s,a,a,o,12,'#ffc075',name,lit(a));if(o.hp>0&&!safe(o)&&grips(s,a,o)){shove(s,a,o,g?-8.3:-3.3);applySlow(o,t,2.5)}}
 }else if(key===1)frostNova(s,a,g);
 else if(key===5){
  const r=g>=3?3:2;if(a.runes)a.mirror=t+craft.mirror;
  fx(s,a,'ring','#ffb560',r,.36,mark({angle}));
  for(const b of foes(s,a,a,r)){
   if(g<3&&(b.x-a.x)*dir+(b.y-a.y)*dy<0)continue;
   delete b.beam;const push=g?2.6:1.4,from={x:b.x,y:b.y};shove(s,a,b,push);
   if(a.runes&&!freeMovement(b,t)&&D(from,b)<push*grip(b)*.6)pin(s,a,b,.8);
   if(g>=2)a.cd[3]=Math.max(t,a.cd[3]-craft.bash);
   applySlow(b,t,1.6);damage(s,a,b,20,'splash',name)
  }
 }else if(key===2||key===7||key===14){
  const trap=key===14;
  if(trap&&(!open(s,q)||!sight(s,a,q)||D(q,a)>6||hatch(q)))return fizzle(s,a,'Invalid trap');
  if(trap)for(const o of beside(s,a,q,angle,g>=3?1.6:0))field(s,a,o,name,g>=2?1.3:.85,.45,9,{...(g?{tier:g}:{}),...(a.runes?{mark:1}:{})});
  else if(key===2)beside(s,a,end,angle,g>=3?2.2:0).forEach((o,k)=>{
   field(s,a,o,name,g?2.6:2,.9+k*.22,.3,g?{tier:g}:{});
   if(g>=2)field(s,a,o,'Embers',1.6,1.2+k*.22,2.2,{tier:g})
  });
  else for(const [k,o] of crushSpots(s,a,angle,end,g).entries())field(s,a,o,name,g?2.4:1.75,.55+k*.2,.3,g?{tier:g}:{})
 }else if(key===3){a.ward=a.runes?craft.aegis[g?1:0]:30;a.wardEnd=t+4;if(g>=2)a.shell=1;if(g>=3){a.freeUntil=t+4;a.slow=a.chill=0}fx(s,a,'ring','#76e4ff',1,.42,mark())}
 else if(key===4||key===9||key===15){
  const origin={x:a.x,y:a.y,z:a.z};
  Object.assign(a,jumpTarget(s,a,q,ray));
  if(D(a,origin)<.01)return fizzle(s,a,'Blocked');
  fx(s,origin,'beam',classes[a.c].color,D(origin,a),.19,lit(a,{angle,...(key===15?{effect:'Vault'}:a.runes?{effect:name}:{})}));
  if(key===15&&vows(s,a,'pathfinder'))a.promo={until:t+rite.pathfinder.end};
  if(key===9&&ray&&D(ray,a)<1.2&&sight(s,a,ray)){if(g>=2)pin(s,a,ray,.8);applySlow(ray,t,1,false);damage(s,a,ray,17,'splash',name)}
  if(g>=2||key===9&&g>=3)landing(s,a,origin,key,g,name)
 }else if(key===8){
  a.slow=a.chill=0;a.frostMark={};a.haste=t+(g?3.5:2);if(a.runes)a.fury=t+craft.cry.last;fx(s,a,'ring','#ffbc65',g>=2?4:2,.42,mark());
  if(g>=2)for(const b of foes(s,a,a,4)){applySlow(b,t,1.5);credit(s,b,a,4)}
  if(g>=3)for(const o of s.players)if(o===a||o.hp>0&&allied(a,o)&&same(o,a)&&D(a,o)<4)o.cry=a.haste
 }else if(key===13){
  a.veil=t+(g?3:2);if(g>=2)a.runUntil=Math.max(a.runUntil||0,t+2);if(g>=3)a.ambush=a.veil+3;
  for(const b of s.players)if(b.focus===a.id)b.focus=null;fx(s,a,'ring','#72e9b5',1,.42,mark())
 }else for(const turn of key===10&&g>=3?[0,-.16,.16]:[0])shot(turn,{speed:key===11?18:14,end:t+(key===11?.48:.66),n:key===11?55:24,pierced:key===10?[]:null});
 a.angle=angle;a.mp-=cost;a.bookLock=t+.65;(a.bookCD??=[])[i]=t+delay*swift(a)*pace(a);
 if(again)delete a.again;
 else if(key===4&&g>=3){a.again=t+2;a.bookLock=t+.3;a.bookCD[i]=t+.3}
 const count=a.stats.spells??={};count[name]=(count[name]||0)+1
}
// Growth steps of the class runes.
function hooked(s,a,ray,g){
 if(g>=3){const near=foes(s,a,a,5);return ray&&!near.includes(ray)?[ray,...near]:near}
 return g===2?[ray,...foes(s,a,ray,3.2).filter(o=>o!==ray&&sight(s,a,o)).slice(0,1)]:[ray]
}
function frostNova(s,a,g){
 const t=s.time,r=g?4:3;
 fx(s,a,'ring','#8be2ff',r,.36,lit(a,{effect:'Frost Nova',angle:a.angle}));
 for(const b of foes(s,a,a,r)){
  // Whoever stands next to a built Mage freezes. Someone just thawed is only chilled.
  if(a.runes&&(g>=2||D(a,b)<=(frosty(a)?craft.frost.near:craft.nova.near))&&!(b.freezeImmune>t))ice(s,a,b,craft.nova.freeze);else chillTarget(b,t,a);
  damage(s,a,b,14,'splash','Frost Nova')
 }
 if(g>=3&&!a.later?.some(q=>q.kind==='nova'))later(s,a,'nova',.8)
}
// Two more spots left and right of q, as far as they are free and in view.
function beside(s,a,q,angle,gap){
 return [q,...(gap?[-gap,gap].map(d=>({x:q.x-Math.sin(angle)*d,y:q.y+Math.cos(angle)*d,z:q.z})).filter(o=>open(s,o)&&!safe(o)&&!hatch(o)&&sight(s,a,o)):[])]
}
const crushSpots=(s,a,angle,end,g)=>g>=3?[0,1.9,3.8].map(far=>endpoint(s,a,angle,Math.max(.1,Math.min(7,Math.max(0,D(a,end)-1.9)+far)))):[end];
function landing(s,a,from,key,g,name){
 const t=s.time;
 if(key===4){
  fx(s,from,'ring','#8be2ff',2.2,.42,lit(a,{effect:'Blink'}));
  for(const b of foes(s,a,from,2.2)){chillTarget(b,t);damage(s,a,b,20,'splash',name)}
 }else if(key===9&&g>=3){
  fx(s,a,'ring','#ff8559',2.2,.42,lit(a,{effect:name}));
  for(const b of foes(s,a,a,2.2))damage(s,a,b,30,'splash',name)
 }else if(key===15){
  if(!hatch(from))field(s,a,from,'Snare',1.3,.3,6,{tier:g});
  const b=g>=3&&foes(s,a,a,8)[0];
  if(b)for(const turn of [-.1,0,.1])s.shots.push({x:a.x,y:a.y,z:a.z,angle:Math.atan2(b.y-a.y,b.x-a.x)+turn,id:a.id,speed:17,end:t+.55,color:'#7effca',kind:'splash',n:20,spell:'Vault',tier:g})
 }
}
// True while a Knight may hold b. The first grip opens a window for the follow-up; after it b slips out of every Knight's grip for a while.
function grips(s,a,b){
 const t=s.time;if(a.c!==1||!a.runes||b.ascended)return true;
 if(b.slipUntil>t){if(t<=b.gripUntil)return true;if(!(b.slipShown>t)){b.slipShown=t+1;fx(s,b,'hit','#a2ffe1',1,.5,{text:'SLIPPED'})}return false}
 b.gripUntil=+(t+craft.grab.open).toFixed(3);b.slipUntil=+(t+craft.grab.free).toFixed(3);return true
}
const frosty=a=>a.c===0&&a.school===1&&!!a.runes;
// Ice belongs to who made it. thawAt: when b can be frozen again.
function encase(s,a,b,seconds){
 const t=s.time,hold=seconds*(frosty(a)?craft.frost.hold:1)*grip(b)*held(b);
 b.frostMark={};b.chill=0;b.frozenUntil=t+hold;b.frozenBy=a.id;b.freezeImmune=t+hold+(a.runes?frosty(a)?craft.frost.thaw:craft.thaw:6-hold);b.iceBurst=b.frozenUntil+.24;if(b.c===1)b.buff=0
}
function held(b){return 1-.03*perk(b,'thaw')}
function pin(s,a,b,seconds){
 const t=s.time;
 if(b.hp<=0||b.rootImmune>t||freeMovement(b,t)||!grips(s,a,b))return;
 b.root=t+seconds*grip(b)*held(b);b.rootImmune=t+3;b.buff=b.sprint=0;credit(s,b,a,8);
 fx(s,b,'hit','#ffdc91',1,.55,{text:'ROOTED'})
}
function ice(s,a,b,seconds){
 const t=s.time;
 if(b.freezeImmune>t||freeMovement(b,t))return;
 encase(s,a,b,seconds);
 credit(s,b,a,10);fx(s,b,'hit','#a2efff',1,.5,{text:'FREEZE'})
}
function envenom(s,a,b){
 const long=runeTier(a,'venom')>=1;
 b.poison={id:a.id,born:a.born,left:long?8:4,next:s.time+.75,end:s.time+(long?6.1:3.1)}
}
// The poison looks for a new home when its bearer dies.
function contagion(s,b){
 const v=b.poison,a=s.players.find(o=>o.id===v.id&&o.born===v.born);delete b.poison;
 if(!a||a.hp<=0||runeTier(a,'venom')<2||!same(a,b))return;
 for(const o of foes(s,a,b,3.5)){envenom(s,a,o);fx(s,b,'beam','#b4ff59',D(b,o),.3,lit(a,{effect:'Venom',angle:Math.atan2(o.y-b.y,o.x-b.x)}))}
}
function bounce(s,a,b,g){
 const used=new Set([b]);let from=b;
 for(let k=g>=3?5:2;k>0;k--){
  const o=foes(s,a,from,3.6).find(o=>o!==from&&(g>=3||!used.has(o)));
  if(!o)return;
  used.add(o);if(g>=2)applySlow(o,s.time,1.2);
  arcLink(s,a,from,o,17,'#90ffc9','Ricochet',lit(a));from=o
 }
}
function arrowBonus(q,b,g){
 if(g<2)return 1;
 return q.spell==='Pierce'?1+.3*(q.pierced?.length||0):q.spell==='Power Shot'&&b.hp<.4*maxHP(b)?1.4:1
}
function arrowHit(s,a,b,q,g){
 const t=s.time;
 if(q.spell==='Pierce')applySlow(b,t,1.2);
 else if(q.spell==='Spear Throw')pin(s,a,b,.8);
 else if(q.spell==='Venom'&&g>=3)field(s,a,b,'Venom',1.6,.3,3,{n:8,repeat:true,color:'#b4ff59',tier:g});
 else if(q.spell==='Power Shot'){
  if(b.hp>0)shove(s,a,b,1.8);
  if(g>=3){fx(s,b,'ring','#ffc95a',2,.4,lit(a,{effect:'Power Shot'}));for(const o of foes(s,a,b,2))if(o!==b)damage(s,a,o,30,'splash','Power Shot')}
 }
}
// Second strikes wait on their owner, so they vanish with that life.
function later(s,a,kind,wait,extra){(a.later??=[]).push({at:+(s.time+wait).toFixed(3),kind,...extra})}
function strikeLater(s,a,q){
 if(safe(a))return;
 const g=runeTier(a,a.using={nova:'frostnova',shine:'radiance',mend:'mending'}[q.kind]||q.kind);
 if(q.kind==='nova')frostNova(s,a,2);
 else if(q.kind==='shine')shine(s,a,3,.6);
 else if(q.kind==='mend'){const o=s.players.find(o=>o.id===q.to&&o.hp>0);if(o){heal(s,o,mendingN(a,o)*.5,'rune',a);fx(s,o,'ring','#7fffc1',1.4,.5,lit(a,{effect:'Mending'}))}}
 else if(q.kind==='lightning'){const list=foes(s,a,a,7.5),o=list.find(o=>o.id===q.to)||list[0];if(o)chain(s,a,a,o,4,23,'Lightning',lit(a),g>=2?1.2:0)}
}

function pulse(s){
 for(const b of s.players)if(b.burn)burnTick(s,b);
 const t=s.time;
 for(const b of s.players)if(b.poison){
  const v=b.poison,a=s.players.find(o=>o.id===v.id&&o.born===v.born);
  if(!a||!a.hp||!b.hp||!same(a,b)||safe(a)||safe(b)||v.end<t)delete b.poison;
  else if(t>=v.next){v.next+=.75;damage(s,a,b,6,'splash','Venom');if(!--v.left)delete b.poison}
 }
 if(!s.fields)return;
 s.fields=s.fields.filter(f=>{
  const a=s.players.find(o=>o.id===f.id&&o.born===f.born);
  if(!a||!a.hp||!same(a,f)||safe(a)||t>f.end)return false;
  if(t<f.next)return true;
  if(f.type==='Thousand Dawns')return false;
  if(f.n!=null)return eruption(s,a,f);
  const list=foes(s,a,f,f.r),trap=f.type==='Snare',fire=f.type==='Embers';
  if(trap&&!list.length)return true;
  f.next=t+.6;
  fx(s,f,'ring',trap?'#68ffbc':fire||f.type==='Meteor'?'#ff9966':'#ffc05b',f.r,.36,{effect:f.type,...(f.tier!=null?{tier:f.tier}:{})});
  if(f.type==='Sunder'&&f.tier>=2)crush(s,f,list);
  for(const b of list){
   if(trap||f.type==='Sunder')applySlow(b,t,2);else if(f.slow)applySlow(b,t,f.slow);
   if(trap&&f.tier)pin(s,a,b,.8);
   if(f.mark)b.marks[a.id]={n:2,end:t+3.2};
   if(f.scorch)b.scorched=t+.8;
   damage(s,a,b,trap?14:fire?8:f.type==='Meteor'?48:30,'splash',f.type);
   if(trap&&!(f.tier>=2))break
  }
  return fire
 })
}

function royalLight(s,a){
 fx(s,a,'ring','#ffe7a3',rite.royal.r,.55,{effect:'Royal Light'});
 for(const b of foes(s,a,a,rite.royal.r))damage(s,a,b,rite.royal.n,'splash','Royal Light')
}

// Legendary powers. Counters live in a.power; the server strips keys named "hits".
function wields(s,a,id){return gearEnabled(s,a)&&(gearItem(a,'weapon')?.id===id||a.c===1&&gearItem(a,'shield')?.id===id)}
const charges=a=>a.power??={n:0,aegis:0,at:0};
function proc(a){a.stats.powerProcs=(a.stats.powerProcs||0)+1;return charges(a)}
function eruption(s,a,f){
 f.next=s.time+.55;
 fx(s,f,'ring',f.color||'#ffcf6a',f.r,.45,{effect:f.type,...(f.wave!=null?{n:f.wave}:{}),...(f.tier!=null?{tier:f.tier}:{})});
 for(const b of foes(s,a,f,f.r)){
  if(f.slow)applySlow(b,s.time,f.slow);
  if(f.push)shove(s,f,b,f.push);
  damage(s,a,b,f.n,'splash',f.type)
 }
 return !!f.repeat
}
function cataclysm(s,a,q,struck){
 const p=proc(a);
 field(s,a,q,'Cataclysm',2,.55,.3,{n:18,color:'#b06bff'});
 if(struck<2||p.at>s.time)return;
 p.at=s.time+4;a.bookCD??=[];a.bookCD[4]=Math.max(s.time,(a.bookCD[4]||0)-2.5)
}
function helios(s,a,r,count){
 proc(a);field(s,a,a,'Helios Ring',r,.35,1.85,{n:8,repeat:true,color:'#ff9f45'});
 a.cd[3]=Math.max(s.time,a.cd[3]-Math.min(3,count))
}
function worldbreaker(s,a,angle){
 const p=charges(a);
 if(++p.n<3)return;
 p.n=0;proc(a);
 const x=Math.cos(angle),y=Math.sin(angle),r=D(a,endpoint(s,a,angle,4.5));
 fx(s,a,'beam','#ffb347',r,.45,{effect:'Worldbreaker',angle});
 for(const b of foes(s,a,a,r+.3)){
  const u=b.x-a.x,v=b.y-a.y;
  if(u*x+v*y<=0||Math.abs(u*y-v*x)>.85)continue;
  applySlow(b,s.time,.8);damage(s,a,b,22,'splash','Worldbreaker')
 }
}
function pierceDamage(s,a,b,q){
 if(q.kind!=='basic'||!q.pierced?.length)return q.n;
 proc(a);fx(s,b,'beam','#ffe28c',1.6,.3,{effect:'Dawnpiercer',angle:q.angle});
 const bonus=gearItem(a,'weapon').bonus;
 return (q.n+bonus)*1.2-bonus
}
function legend(s,a,b,kind,spell,{v,combo}){
 const t=s.time;
 if(b.hp>0&&b.c===1&&wields(s,b,'guard-4'))aegis(s,b,v);
 if(a.hp<=0||kind==='splash')return;
 if(kind==='basic'&&wields(s,a,'daybreak')){
  const p=charges(a);
  if(++p.n>=3){
   p.n=0;proc(a);a.mp=Math.min(maxMP(a),a.mp+6);
   fx(s,b,'ring','#ffd47d',1.6,.4,{effect:'Second Dawn'});
   for(const o of foes(s,a,b,1.6))damage(s,a,o,14,'splash','Second Dawn')
  }
 }
 if(combo&&wields(s,a,'dawnbringer')){proc(a);heal(s,a,14,'power')}
 if(kind!=='special'||!wields(s,a,'sunpiercer-focus'))return;
 if(!spell&&a.volley&&!a.volley.includes(b.id)&&a.volley.push(b.id)===2){
  proc(a);heal(s,a,16,'power');a.buff=Math.max(a.buff,t+1.2);
  fx(s,a,'ring','#7effca',1.4,.45,{effect:'Thornheart'})
 }
 if(combo&&b.hp>0&&!(b.rootImmune>t)&&!freeMovement(b,t)){
  b.root=t+.7*grip(b);b.rootImmune=t+3;b.buff=b.sprint=0;proc(a);credit(s,b,a,8);
  fx(s,b,'ring','#7effca',.9,.5,{effect:'Thornheart'})
 }
}
function aegis(s,b,v){
 const p=charges(b);
 if(p.at>s.time)return;
 p.aegis=+Math.min(60,p.aegis+v).toFixed(1);
 if(p.aegis<60)return;
 p.aegis=0;p.at=s.time+6;proc(b);
 fx(s,b,'ring','#ffd376',2.4,.5,{effect:'First Sun'});
 for(const o of foes(s,b,b,2.4)){shove(s,b,o,1.5);damage(s,b,o,24,'splash','First Sun')}
}

// Omens are the city's announcements. Clients read them once by their rising number.
function omen(s,type,a,extra={}){
 if(s.war)return;
 s.omenN=(s.omenN||0)+1;
 (s.omens??=[]).push({n:s.omenN,t:+s.time.toFixed(2),type,id:a.id,name:a.name,c:a.c,bot:!!a.bot,rank:a.ascended?.rank||0,streak:a.kills,...extra});
 if(s.omens.length>8)s.omens.splice(0,s.omens.length-8)
}
const hunterMemory=120;
// The ledger lives on the boss, so it survives hunters who die or leave.
function credit(s,b,a,n){
 if(!b.ascended||a===b||!(n>0)||!city(s))return;
 const q=(b.hunters??={})[a.id],keep=q&&q.name===a.name&&q.at>s.time-hunterMemory;
 b.hunters[a.id]={name:a.name,born:a.born,bot:!!a.bot,score:+((keep?q.score:0)+n).toFixed(1),at:+s.time.toFixed(2)}
}
function fall(s,a,b){
 const rows=Object.entries(b.hunters||{}).filter(([,q])=>q.at>s.time-hunterMemory);
 const all=rows.reduce((n,[,q])=>n+q.score,0),pot=bounty(b);
 const list=rows.filter(([,q])=>q.score>=all*.03).sort((u,v)=>v[1].score-u[1].score);
 const gold=list.length?divide(pot,list.map(([,q])=>[q,q.score]),list.reduce((n,[,q])=>n+q.score,0)):[];
 const shares=list.map(([key,q],i)=>{
  const id=Number(key),o=s.players.find(o=>o.id===id&&o.name===q.name&&o.hp>0),share={id,name:q.name,bot:q.bot,gold:gold[i],score:Math.round(q.score)};
  // On hand for bots, and for humans where no bank listens. Otherwise the client pays from the omen.
  if(o&&(q.bot||!s.localBank)){o.gold=(o.gold||0)+gold[i];o.stats.bounties=(o.stats.bounties||0)+gold[i];share.hand=true}
  return share
 });
 omen(s,'fall',b,{killer:a.name,killerId:a.id,pot,solo:shares.length===1,shares});
 fx(s,b,'ring','#ffcf6a',4,1.6,{effect:'Godfall',n:b.ascended.rank,c:b.c});
 return shares
}
// 25 kills in one life, for everyone.
function ascendNeed(){return 25}
function rise(s,a){
 if(a.hp<=0||a.inMatch)return;
 if(!a.ascended){
  if(a.kills===10)omen(s,'champion',a);
  if(a.kills===15)omen(s,'legend',a);
  if(a.kills>=ascendNeed())ascend(s,a)
 }else if(godRank(a)>a.ascended.rank)ascend(s,a)
}
function lift(a,level){
 if(level<=a.level)return;
 a.choices+=Math.max(0,Math.min(10,level)-Math.min(10,a.level));a.level=level;a.xp=Math.max(a.xp,25*(level-1)*(level+2))
}
function ascend(s,a){
 const old=a.ascended,rank=Math.max(1,old?.rank||0,godRank(a)),name=ascendRanks[rank].name;
 resize(a,()=>{a.ascended={rank,at:old?.at??s.time,seed:old?.seed??Math.floor(Math.random()*1e6),name};delete a.floor;if(a.lit)burnCharm(a)});
 // The rebirth itself is the reward: never start a reign on the last drop of health.
 if(a.lit&&!old){delete a.walls;a.cd[4]=Math.min(a.cd[4],s.time)}
 if(!old){a.hp=Math.max(a.hp,maxHP(a)*.75);a.mp=Math.max(a.mp,maxMP(a)*.75);a.wrathAt=s.time+1;a.hunters={};a.retreat=false;s.quietAt=null}
 s.age=Math.max(s.age||0,ascendRanks[rank].age);
 delete a.posse;evict(s,a);
 omen(s,old?'rank':'ascend',a,{title:name,pot:bounty(a),district:district(a)});
 fx(s,a,'ring','#ffcf6a',3,1.6,{effect:'Ascension',n:rank})
}
// No sanctuary for a god: step out to the nearest open tile.
function evict(s,a){
 if(!safe(a))return;
 for(let r=1;r<14;r++)for(let i=0;i<16;i++){
  const q=tile(a.x+Math.cos(i*Math.PI/8)*r,a.y+Math.sin(i*Math.PI/8)*r,a.z);
  if(open(s,q)&&!safe(q)&&!home(q)){Object.assign(a,q);return}
 }
}
// Trial mode and tests: a fighter with a believable streak, ready to be hunted.
function ordain(s,a,kills=25){
 if(!a||a.hp<=0||a.inMatch||!city(s))return false;
 a.kills=Math.max(1,Math.floor(kills)||25);
 lift(a,Math.min(30,Math.round(5+a.kills*.28)));
 a.hp=maxHP(a);a.mp=maxMP(a);ascend(s,a);return true
}
function realm(s){
 const t=s.time,lords=s.players.filter(a=>a.ascended&&a.hp>0).sort((u,v)=>v.ascended.rank-u.ascended.rank||v.kills-u.kills);
 const age=lords.length?ascendRanks[lords[0].ascended.rank].age:0;
 if(s.age!==age)s.age=age;
 for(const a of s.players){
  if(!a.ascended&&(a.floor||0)!==age)resize(a,()=>{if(age)a.floor=age;else delete a.floor});
  if(a.asleep)awaken(s,a)
 }
 if(!lords.length){
  // Only a note of when the last reign ended. It changes nothing.
  s.quietAt??=t;
  if(s.sighting)delete s.sighting
 }else{
  s.quietAt=null;
  for(const a of lords)if(safe(a))evict(s,a);
  if(s.sighting?.id!==lords[0].id||t>=s.sighting.at+10)s.sighting=glimpse(s,lords[0])
 }
 if(s.war||s.musterAt>t)return;
 s.musterAt=t+1;muster(s,lords);
 for(const a of lords)a.drift={x:+a.x.toFixed(2),y:+a.y.toFixed(2),dx:+(a.x-(a.drift?.x??a.x)).toFixed(2),dy:+(a.y-(a.drift?.y??a.y)).toFixed(2)};
 for(const a of lords)for(const [id,q] of Object.entries(a.hunters||{}))if(q.at<=t-hunterMemory)delete a.hunters[id]
}
function glimpse(s,a){
 let q=a;
 for(let i=0;i<14;i++){
  const r=1+Math.random()*2.4,angle=Math.random()*Math.PI*2,b={x:a.x+Math.cos(angle)*r,y:a.y+Math.sin(angle)*r,z:a.z};
  if(open(s,b)&&!safe(b)){q=b;break}
 }
 return {id:a.id,x:+q.x.toFixed(2),y:+q.y.toFixed(2),z:a.z,district:district(a),at:s.time}
}
// The city needs time to answer: one hunter after 10s, another every 10s until the posse is full.
// The nearest willing bots join and keep their place while they stay healthy.
function muster(s,lords){
 const free=s.players.filter(a=>a.bot&&a.hp>0&&!a.ascended);
 for(const a of free)if(a.posse!=null&&!lords.some(o=>o.id===a.posse))delete a.posse;
 for(const boss of lords){
  const size=Math.min(ages[ascendRanks[boss.ascended.rank].age].posse,Math.floor((s.time-(boss.ascended.back??boss.ascended.at))/10));
  const far=a=>D(a,boss)+(same(a,boss)?0:9)+(a.posse===boss.id?-7:0)+(a.role==='Survivor'?6:0)+(a.hp<.45*maxHP(a)?14:0);
  const list=free.filter(a=>a.posse==null||a.posse===boss.id).sort((u,v)=>far(u)-far(v));
  list.forEach((a,i)=>{if(i<size)a.posse=boss.id;else delete a.posse})
 }
}

// Ultimates of the Ascended: a 0.9s warning, then the sky answers.
const noise=(seed,k)=>{const v=Math.sin(seed*12.9898+k*78.233)*43758.5453;return v-Math.floor(v)};
function leap(s,a,q,range){
 const r=Math.min(D(a,q),range),angle=Math.atan2(q.y-a.y,q.x-a.x);let end={x:a.x,y:a.y,z:a.z};
 for(let j=1;j<=Math.ceil(r*16);j++){
  const k=Math.min(r,j/16),b={x:a.x+Math.cos(angle)*k,y:a.y+Math.sin(angle)*k,z:a.z};
  if(!open(s,b)||safe(b))break;
  end=b
 }
 return end
}
function wrath(s,a,q){
 const t=s.time;
 if(!a.ascended||a.hp<=0||a.beam||safe(a)||!city(s))return false;
 const name=wrathNames[a.c][0];
 if(a.wrathAt>t){notice(s,a,name+' · '+(a.wrathAt-t).toFixed(1)+'s');return false}
 const start=t+.9,seed=Math.floor(Math.random()*1e6),angle=Math.atan2(q.y-a.y,q.x-a.x),r=Math.min(8,D(a,q));
 let p={x:a.x,y:a.y,z:a.z},end=start+1;
 if(a.c===0){
  p={x:a.x+Math.cos(angle)*r,y:a.y+Math.sin(angle)*r,z:a.z};
  if(!clearShot(s,p))p=endpoint(s,a,angle,r);
  for(let k=0;k<7;k++)field(s,a,k?scatterPoint(s,p,seed,k):p,name,1.7,.9+k*2.2/6,.3,{n:38,wave:k});
  end=start+2.3
 }else if(a.c===1){
  if(!rooted(a,t))p=leap(s,a,q,5);
  [[1.9,36],[3,30],[4.1,24]].forEach(([size,n],k)=>field(s,a,p,name,size,.9+k*.35,.3,{n,wave:k,push:.7,slow:1}))
 }else field(s,a,p,name,6.6,.9,.1);
 (s.wraths??=[]).push({id:a.id,born:a.born,c:a.c,x:p.x,y:p.y,z:p.z,start,end,seed,step:0});
 a.angle=angle;a.wrathAt=t+ascendRanks[a.ascended.rank].wrath*pace(a);a.stats.wraths=(a.stats.wraths||0)+1;a.veil=0;
 notice(s,a,name);return true
}
function scatterPoint(s,p,seed,k){
 for(let j=0;j<6;j++){
  const turn=(k+noise(seed,k*7+j)*.7)*Math.PI/3,r=1.5+noise(seed,k*7+j+40)*2,b={x:p.x+Math.cos(turn)*r,y:p.y+Math.sin(turn)*r,z:p.z};
  if(clearShot(s,b))return b
 }
 return p
}
function wrathTick(s){
 const t=s.time;
 s.wraths=s.wraths.filter(w=>{
  const a=s.players.find(o=>o.id===w.id&&o.born===w.born);
  if(!a||a.hp<=0||t>w.end||a.z!==w.z)return false;
  if(w.c===2&&t<w.start){
   const f=s.fields?.find(f=>f.id===a.id&&f.type==='Thousand Dawns');
   w.x=a.x;w.y=a.y;if(f){f.x=a.x;f.y=a.y}
  }
  if(t<w.start)return true;
  if(w.c===1&&!w.step){w.step=1;land(s,a,w)}
  while(w.c===2&&w.step<3&&t>=w.start+w.step*.4)dawnRing(s,a,w);
  return true
 })
}
function land(s,a,w){
 const from={x:a.x,y:a.y,z:a.z},to={x:w.x,y:w.y,z:w.z};
 if(!open(s,to)||safe(to)||D(from,to)<.05)return;
 fx(s,from,'beam','#ffb347',D(from,to),.3,{effect:'Judgement Leap',angle:Math.atan2(to.y-from.y,to.x-from.x)});
 Object.assign(a,to);a.buff=0
}
function dawnRing(s,a,w){
 const turn=noise(w.seed,1)*Math.PI+w.step*Math.PI/21;
 if(!w.step)heal(s,a,baseHP(a)*.15,'wrath');
 fx(s,a,'ring','#ffcf6a',1.6,.45,{effect:'Thousand Dawns',n:w.step});
 for(let k=0;k<14;k++)s.shots.push({x:a.x,y:a.y,z:a.z,angle:+(turn+k*Math.PI/7).toFixed(3),id:a.id,speed:11,end:s.time+.6,color:'#ffe08a',kind:'splash',n:24,spell:'Thousand Dawns'});
 w.step++
}

// Original combat: Fireball 1, Disintegrate .5, Heal 2.5, Wall .7 city/6 duel,
// Frostbolt 3 (innate), Frost 2, Cleanse 2.5, Embers 2.5, Rupture 1.2, Sprint 10, Mana Potion 6.
const originalRuneDelays=Object.freeze([1,.5,2.5,6,2,2.5,2.5,1.2,10,6]);
const runes=[
 {name:'Fireball',color:'#ff9966',cost:0,delay:1.0},
 {name:'Disintegrate',color:'#7ce7ff',cost:0,delay:1},
 {name:'Heal',color:'#7fffc1',cost:0,delay:1},
 {name:'Wall',color:'#c6a6ff',cost:0,delay:1},
 {name:'Frost',color:'#94e6ff',cost:0,delay:1},
 {name:'Cleanse',color:'#6fffd1',cost:0,delay:1},
 {name:'Embers',color:'#ff975d',cost:0,delay:1},
 {name:'Rupture',color:'#ce9aff',cost:0,delay:1},
 {name:'Sprint',color:'#5af5d9',cost:0,delay:1},
 {name:'Mana Potion',color:'#55aaff',cost:0,delay:1},
 {name:'Venom',color:'#b4ff59',cost:0,delay:1}
];
// v24: one tap, a curved wall in the given direction. Three cells: the middle one far, its neighbours one step closer, like a banana around you.
function rampartCells(a,ang,close=false){
 const k=Math.round(ang/(Math.PI/4)),dx=Math.round(Math.cos(k*Math.PI/4)),dy=Math.round(Math.sin(k*Math.PI/4)),c=tile(a.x,a.y,a.z),at=(x,y)=>({x:c.x+x,y:c.y+y,z:a.z});
 if(dx&&dy)return [at(dx,dy),at(2*dx,0),at(0,2*dy)];
 // Somebody at arm's length: a straight wall right in front of him, or he would stand inside the curve.
 return [at(dx*(close?1:2),dy*(close?1:2)),at(dx-dy,dy+dx),at(dx+dy,dy-dx)]
}
function rampart(s,a,q){
 const t=s.time;if(!a.runes||a.hp<=0||a.beam||a.cd[4]>t)return;
 if(safe(a))return notice(s,a,'Leave the sanctuary');
 const left=wallCharges(a,t).n;let n=0;
 for(const o of rampartCells(a,Math.atan2(q.y-a.y,q.x-a.x),D(a,q)<2.3)){
  if(n>=left||!check(s,a,o)||s.walls.some(w=>same(w,o)&&D(w,o)<.9))continue;
  for(const [b,v] of fitWall(s,o))Object.assign(b,v);
  s.walls.push({...o,end:t+4+.2*perk(a,'mortar'),...(sunGod(a)?{god:1}:{})});a.cd[4]=spendWall(a,t);n++
 }
 if(!n)return fizzle(s,a,'No room for a wall');
 a.veil=0;a.stats.casts[4]++;a.stats.ramparts=(a.stats.ramparts||0)+1
}
function useRune(s,a,q,i,mode){
 if(!Number.isInteger(i)||i<0||i>=runes.length)return;
 if(!runeAllowed(a.c,i))return notice(s,a,runeClass(i)+'-only rune');
 const r=runes[i],t=s.time,g=runeTier(a,a.using=runeIds[i]);
 if(a.runes){if(i!==3&&!innate(a.c,i)&&!usable(s,a,runeIds[i]))return}
 else if(!s.duel&&!innate(a.c,i)&&!a.stock?.[i])return notice(s,a,i>=4?'Empty · Visit City Hall':'Empty · Green shops on map');
 a.runeCD??=[0,0,0,0];
 const ready=i===3?a.cd[4]:a.runeCD[i];
 if(ready>t)return notice(s,a,r.name+' · '+(ready-t).toFixed(1)+'s');
 if(a.beam)return notice(s,a,'Channeling');

 if(i!==2&&i!==9&&safe(a))return notice(s,a,'Leave the sanctuary');
 if(i===8){
  if(rooted(a,t))return notice(s,a,'Rooted · Cleanse to move');
  if(!a.runes&&(a.buff>t||a.sprint>t||a.haste>t||a.runUntil>t))return notice(s,a,'Already moving faster')
 }
 a.veil=0;
 if(i===9){
  if(a.mp>=maxMP(a))return notice(s,a,'Full mana');
  const gain=Math.min(60,maxMP(a)-a.mp);a.mp+=gain;fx(s,a,'hit',r.color,1,.5,{text:'+'+Math.ceil(gain)+' MP'});
 }else if(i===8){
  const run=g?3:1.8;a.runUntil=Math.max(a.runUntil||0,t+run);fx(s,a,'ring',r.color,1.25,.4,a.runes?lit(a,{effect:'Sprint'}):{});
  if(g>=2){a.freeUntil=t+run;a.slow=a.chill=0;delete a.bound}
  if(g>=3)a.dash={until:t+run,next:t}
 }else if(i===5){
  if(a.runes&&(rooted(a,t)||slowed(a,t)||a.bound)){const o=foes(s,a,a,craft.shed.r)[0];if(o){applySlow(o,t,craft.shed.slow);fx(s,a,'beam','#7fffc1',D(a,o),.25,lit(a,{effect:'Cleanse',angle:Math.atan2(o.y-a.y,o.x-a.x)}))}}
  delete a.poison;delete a.burn;delete a.bound;thaw(a,t);a.root=0;a.slow=a.chill=0;a.frostMark={};fx(s,a,'ring','#7fffc1',g>=3?craft.cleanse.r:1.25,.4,lit(a,{effect:r.name}));
  if(g>=1)a.freeUntil=t+craft.cleanse.free;
  if(g>=2)heal(s,a,craft.cleanse.n,'rune');
  if(g>=3)for(const o of foes(s,a,a,craft.cleanse.r)){shove(s,a,o,1.5);damage(s,a,o,craft.cleanse.burst,'splash','Cleanse')}
 }else if(i===10){
  const angle=Math.atan2(q.y-a.y,q.x-a.x);a.angle=angle;
  s.shots.push({x:a.x,y:a.y,z:a.z,angle,id:a.id,speed:14,end:t+.66,color:r.color,kind:'special',n:12,spell:'Venom',...(g?{tier:g}:{})});
 }else if(i===6){
  if(!sight(s,a,q)||!open(s,q)||D(a,q)>6||hatch(q))return fizzle(s,a,'Invalid field');
  for(const o of beside(s,a,q,Math.atan2(q.y-a.y,q.x-a.x),g>=3?2.4:0))field(s,a,o,'Embers',g?2:1.35,.35,3.1,{...(g?{tier:g}:{}),...(g>=2?{slow:.9}:{}),...(a.runes?{scorch:1}:{})})
 }else if(i===4){
  const b=endpoint(s,a,Math.atan2(q.y-a.y,q.x-a.x),Math.min(7,D(a,q)));
  if(innate(a.c,i))fx(s,a,'beam',r.color,D(a,b),.16,{angle:Math.atan2(b.y-a.y,b.x-a.x)});
  fx(s,b,'ring',r.color,1.65,.39,{effect:r.name});
  const bolt=innate(a.c,i);
  if(bolt)a.boltCast=(a.boltCast||0)+1;
  for(const o of foes(s,a,b,1.65)){if(bolt)frostHit(s,a,o);else chillTarget(o,t);damage(s,a,o,10,'splash',innate(a.c,i)?'Frostbolt':'Frost')}
 }else if(i===2){
  let target=a.runes&&mode!=='aim'?kindest(s,a):a;
  if(mode==='aim'){
   target=s.players.filter(o=>o.hp>0&&same(a,o)&&(o===a||allied(a,o))&&D(o,q)<=1.05)
    .sort((x,y)=>D(x,q)-D(y,q))[0];
   if(!target)return fizzle(s,a,'Aim at yourself or an ally');
   if(target!==a&&(safe(a)||safe(target)||D(a,target)>6||!sight(s,a,target)))return fizzle(s,a,'Ally out of reach')
  }
  if(target.hp>=maxHP(target))return notice(s,a,'Full health');
  if(a.runes)mend(s,a,target,g);else heal(s,target,34,'rune',a);
  if(target===a&&a.c===1&&a.level>=4&&g<2){a.ward=12;a.wardEnd=t+4}
  fx(s,target,'ring',r.color,1.2,.32,a.runes?lit(a,{effect:'Mending'}):{})
 }else if(i===3){
  const b=tile(q.x,q.y,q.z);
  if(!check(s,a,b))return fizzle(s,a,'Invalid wall tile');
  cast(s,a,4,null,b)
 }else if(a.runes&&(i===1||i===7)){
  if(!(i===1?unmake(s,a,q,g):ruptureWall(s,a,q,g)))return
 }else if(i===1||i===7){
  const w=s.walls.filter(w=>same(q,w)&&D(q,w)<1.05).sort((u,v)=>D(q,u)-D(q,v))[0];
  if(!w)return fizzle(s,a,'Tap a magic wall');
  if(D(a,w)>6||!sight(s,a,w,w))return fizzle(s,a,'Wall out of reach');
  s.walls.splice(s.walls.indexOf(w),1);fx(s,w,'ring',r.color,i===7?2:1,.38,{effect:r.name});
  if(i===7)for(const o of foes(s,a,w,2))damage(s,a,o,28,'splash','Rupture')
 }else{
  const dir=Math.atan2(q.y-a.y,q.x-a.x);
  const far=Math.min(8,D(a,q)),spell=fireball(a,s),burned=new Set();let struck=0,main;
  a.boltCast=(a.boltCast||0)+1;
  for(const turn of g>=3?[0,-.34,.34]:[0]){
  q=endpoint(s,a,dir+turn,far);main??=q;
  fx(s,a,'beam',r.color,D(a,q),.14,{angle:dir+turn});
  const gate=boards(s,q);if(gate&&D(gate,q)<.65)breach(s,a,gate);
  fx(s,q,'ring',r.color,spell.radius,.32,g?{tier:g}:{});fx(s,q,'ring','#ffdf84',spell.radius*.65,.23);
  for(const b of targets(s,q,spell.radius,true))if(b!==a){
   if(allied(a,b))continue;
   // Three blasts cover more ground, but each enemy burns once per cast.
   if(burned.has(b))continue;burned.add(b);
   struck++;const before=b.hp,shatter=b.chill>t;
   if(shatter){b.chill=0;b.frostMark={};fx(s,b,'hit','#94e6ff',1,.65,{text:'SHATTER'})}
   damage(s,a,b,spell.damage+(shatter?16:0),'splash',shatter?'Shatter':'Fireball');
   a.stats.fireDamage=(a.stats.fireDamage||0)+before-b.hp
  }}
  if(wields(s,a,'daybreak-focus'))cataclysm(s,a,main,struck)
 }
 if(i!==3){if(!a.runes&&!s.duel&&!innate(a.c,i))a.stock[i]--;a.runeCD[i]=t+(innate(a.c,i)?2*pace(a):a.runes?runeCool(a,runeIds[i]):r.delay)}
 a.stats.runeCasts??=[0,0,0,0];a.stats.runeCasts[i]=(a.stats.runeCasts[i]||0)+1
}
const mendingN=(a,o)=>o===a?Math.max(craft.mending.n,portion(a,craft.mending.self)):craft.mending.n;
function mend(s,a,o,g){
 const t=s.time,q=craft.mending;
 if(g>=1){delete o.poison;delete o.burn;o.slow=o.chill=0;o.frostMark={}}
 heal(s,o,mendingN(a,o),'rune',a);
 if(g>=2){o.ward=Math.max(o.wardEnd>t?o.ward:0,q.ward);o.wardEnd=t+4}
 if(g>=3)later(s,a,'mend',1,{to:o.id})
}
const wallAt=(s,q)=>s.walls.filter(w=>same(q,w)&&D(q,w)<1.05).sort((u,v)=>D(q,u)-D(q,v))[0];
function wallsAway(s,q,r){const n=s.walls.length;s.walls=s.walls.filter(w=>!same(w,q)||D(w,q)>r);return n-s.walls.length}
function strip(b){b.ward=0;b.haste=b.runUntil=b.sprint=0;b.buff=0;delete b.shell}
function crush(s,q,list){wallsAway(s,q,q.r);for(const b of list){b.ward=0;delete b.shell}}
function unmake(s,a,q,g){
 const t=s.time,w=wallAt(s,q),b=w?null:foes(s,a,a,7).filter(o=>D(o,q)<1.4).sort((u,v)=>D(u,q)-D(v,q))[0],at=w||b;
 if(!at)return fizzle(s,a,'Aim at a magic wall or an enemy');
 if(w&&(D(a,w)>6||!sight(s,a,w,w)))return fizzle(s,a,'Wall out of reach');
 const p={x:at.x,y:at.y,z:at.z};
 if(w){s.walls.splice(s.walls.indexOf(w),1);gainWall(a,t)}else{strip(b);credit(s,b,a,5);if(g<3)damage(s,a,b,craft.strip,'splash','Disintegrate')}
 fx(s,a,'beam','#7ce7ff',D(a,p),.16,lit(a,{effect:'Disintegrate',angle:Math.atan2(p.y-a.y,p.x-a.x)}));
 fx(s,p,'ring','#7ce7ff',g>=2?3:1,.38,lit(a,{effect:'Disintegrate'}));
 if(g>=1)a.runUntil=Math.max(a.runUntil||0,t+1.5);
 if(g>=2)wallsAway(s,p,3);
 if(g>=3)for(const o of foes(s,a,p,3)){strip(o);applySlow(o,t,1.5);damage(s,a,o,40,'splash','Disintegrate')}
 return true
}
function ruptureWall(s,a,q,g){
 const w=wallAt(s,q);
 if(!w&&g<3)return fizzle(s,a,'Aim at a magic wall');
 if(w&&(D(a,w)>6||!sight(s,a,w,w)))return fizzle(s,a,'Wall out of reach');
 const p=w?{x:w.x,y:w.y,z:w.z}:endpoint(s,a,Math.atan2(q.y-a.y,q.x-a.x),Math.min(6,D(a,q))),r=g?2.9:2;
 if(w)s.walls.splice(s.walls.indexOf(w),1);
 fx(s,p,'ring','#ce9aff',r,.38,lit(a,{effect:'Rupture'}));
 for(const o of foes(s,a,p,r)){if(g>=2){shove(s,p,o,1.5);applySlow(o,s.time,1.5)}damage(s,a,o,28,'splash','Rupture')}
 if(g>=3){delete a.walls;a.cd[4]=Math.min(a.cd[4],s.time)}
 return true
}
// One command for every rune. Known spells go through their old functions, new ones live here.
function castRune(s,a,q,id,mode){
 if(typeof id!=='string'||!Object.hasOwn(runeBook,id))return;
 if(!usable(s,a,id))return;
 const old=runeIds.indexOf(id),book=bookIds[a.c].indexOf(id);
 if(old>=0)return useRune(s,a,q,old,mode);
 if(book>=0)return bookCast(s,a,q,book);
 const t=s.time,r=runeBook[id],g=runeTier(a,a.using=id);
 if(safe(a))return notice(s,a,'Leave the sanctuary');
 if(a.beam)return notice(s,a,'Channeling');
 if(a.castCD?.[id]>t)return notice(s,a,r.name+' · '+(a.castCD[id]-t).toFixed(1)+'s');
 if(a.mp<r.mana)return notice(s,a,'Need '+r.mana+' MP');
 if(!({chains,decoy,bloodpact,radiance,lifelink})[id](s,a,q,g))return;
 a.mp-=r.mana;(a.castCD??={})[id]=t+runeCool(a,id);
 const count=a.stats.spells??={};count[r.name]=(count[r.name]||0)+1
}
function chains(s,a,q,g){
 const t=s.time,w=craft.chains,angle=Math.atan2(q.y-a.y,q.x-a.x),far=D(a,q),aimed=o=>D(o,q)<1.8||far>.3&&Math.cos(Math.atan2(o.y-a.y,o.x-a.x)-angle)>.94;
 const free=foes(s,a,a,w.reach).filter(o=>!freeMovement(o,t)),first=free.filter(aimed).sort((u,v)=>D(u,q)-D(v,q))[0];
 if(!first)return fizzle(s,a,'No enemy in reach');
 a.veil=0;
 for(const b of [first,...free.filter(o=>o!==first&&D(o,first)<3.5)].slice(0,w.count[g])){
  b.bound={id:a.id,born:a.born,until:+(t+w.hold[g]*grip(b)).toFixed(3),r:w.r[g]};credit(s,b,a,6);
  if(g>=1)applySlow(b,t,1);
  delete b.beam;delete b.echo;delete b.buffer;damage(s,a,b,craft.chain,'splash','Chains');
  a.combatUntil=b.combatUntil=t+5;
  fx(s,a,'beam','#b9aeff',D(a,b),.35,lit(a,{effect:'Chains',angle:Math.atan2(b.y-a.y,b.x-a.x)}))
 }
 return true
}
function decoy(s,a,q,g){
 const t=s.time,w=craft.decoy,angle=D(a,q)>.05?Math.atan2(q.y-a.y,q.x-a.x):a.angle,made=[];
 for(const turn of g>=3?[0,1.05,-1.05]:[0]){
  const d={id:++s.uid,owner:a.id,born:a.born,x:a.x,y:a.y,z:a.z,angle:+(angle+turn).toFixed(3),start:t,end:t+w.last,tier:g};
  (s.decoys??=[]).push(d);made.push(d)
 }
 // Anyone chasing you loses you for a moment. Bots may take the copy for you, sharp ones less often.
 for(const b of s.players){
  if(b.focus===a.id)b.focus=null;
  if(b.bot&&b.prey===a.id&&same(a,b)&&D(a,b)<w.reach&&Math.random()<[.95,.85,.7,.55][smartCity(s)?botRank(s,b):1])b.fooled=made[Math.floor(Math.random()*made.length)].id
 }
 a.veil=t+w.veil[g];if(g>=2)a.runUntil=Math.max(a.runUntil||0,t+2);
 fx(s,a,'ring','#7ff5e8',1.2,.5,lit(a,{effect:'Decoy'}));return true
}
function bloodpact(s,a,q,g){
 a.pact={until:s.time+craft.pact.last[g],tier:g,...(g>=3?{next:s.time}:{})};
 fx(s,a,'ring','#ff5d6c',1.4,.6,lit(a,{effect:'Blood Pact'}));return true
}
function drink(s,a,v){
 if(a.hp<=0)return;
 // v25: a god has eight lives of health and hits a crowd at once. Full leech made him immortal.
 const w=craft.pact,n=v*(a.ascended?w.god:w.share[a.pact.tier||0]),over=a.hp+n-maxHP(a);
 heal(s,a,n,'pact');
 if(over>0&&a.pact.tier>=2){a.ward=Math.max(a.ward||0,Math.min(w.most*maxHP(a),(a.wardEnd>s.time?a.ward:0)+over));a.wardEnd=s.time+4}
}
const runeSpells=new Set([...Object.values(runeBook).map(q=>q.name),'Shatter','Decoy Burst']);
function runeBonus(a,kind,spell,t){
 let n=1;
 if((a.lit||runeSpells.has(spell))&&relic(a)==='relic-coal')n*=relicNumber(a,'coal');
 if(a.cry>t)n*=1.2;
 if(a.ambush>t&&kind!=='splash'){n*=1.6;delete a.ambush}
 return n
}
const slotReady=(a,id)=>{const old=runeIds.indexOf(id),book=bookIds[a.c].indexOf(id);return old>=0?a.runeCD?.[old]:book>=0?Math.max(a.bookLock||0,a.bookCD?.[book]||0):a.castCD?.[id]};
// Simulation time at which a rune can be cast again. In the past means ready.
function runeReady(a,id){return a&&Object.hasOwn(runeBook,id)?slotReady(a,id)||0:0}
function runeCool(a,id){const q=runeBook[id];return q?q.cool*(1-.02*perk(a,'focus')-(a.fresh?.05*perk(a,'unbroken'):0))*(bookIds[a.c].includes(id)?swift(a):1)*pace(a)*(a.lit&&relic(a)==='relic-sun'?litRelics.shine:1):0}
// What a rune would touch right now when aimed at q: the aim guides draw exactly this. Pass the world to respect magic walls and crates too.
const shapes={fireball:8,meteor:7,sunder:7,snare:6,embers:6,rupture:6,hook:7,chains:6.5,shieldbash:2,frostnova:3,warcry:4,cleanse:2.4,disintegrate:7,lightning:7,spear:8,venom:9,pierce:9,powershot:8.6,ricochet:9,blink:3,vault:3.5,intercept:4,decoy:9};
function runeShape(a,id,q,s=emptyCity){
 if(!Object.hasOwn(shapes,id))return null;
 const g=runeTier(a,id),me={x:a.x,y:a.y},angle=Math.atan2(q.y-a.y,q.x-a.x),far=D(a,q),aim=(r,turn=0)=>endpoint(s,a,angle+turn,Math.max(.01,Math.min(r,far))),flat=o=>({x:o.x,y:o.y}),spot={x:q.x,y:q.y,z:a.z},out={kind:id,reach:shapes[id],r:0,spots:[]};
 if(id==='fireball'){out.r=fireball(a,s===emptyCity?undefined:s).radius;out.spots=(g>=3?[0,-.34,.34]:[0]).map(k=>flat(aim(8,k)))}
 else if(id==='meteor'){out.r=g?2.6:2;out.spots=beside(s,a,aim(7),angle,g>=3?2.2:0).map(flat)}
 else if(id==='sunder'){out.r=g?2.4:1.75;out.spots=crushSpots(s,a,angle,aim(7),g).map(flat)}
 else if(id==='snare'){out.r=g>=2?1.3:.85;out.spots=beside(s,a,spot,angle,g>=3?1.6:0).map(flat)}
 else if(id==='embers'){out.r=g?2:1.35;out.spots=beside(s,a,spot,angle,g>=3?2.4:0).map(flat)}
 else if(id==='rupture'){out.r=g?2.9:2;out.spots=[flat(q)]}
 else if(id==='hook'){if(g)out.reach=9;if(g>=3)out.ring=5}
 else if(id==='chains')out.ring=craft.chains.r[g];
 else if(id==='shieldbash'){out.r=out.reach=g>=3?3:2;out.spots=[me]}
 else if(id==='frostnova'){out.r=out.reach=g?4:3;if(g<2)out.inner=craft.nova.near;out.spots=[me]}
 else if(id==='warcry'){out.r=g>=2?4:0;out.spots=[me]}
 else if(id==='cleanse'){out.r=g>=3?craft.cleanse.r:0;out.spots=[me]}
 else if(id==='blink'||id==='vault'||id==='intercept')out.reach+=g?id==='intercept'?1.5:1:0;
 return out
}
// Shares of health count from mortal health for the Ascended, or every hunter they kill would refill a god.
// A god's own healing counts double in Last Light: he has 2.4 times the health, and until v36 he healed no more than a mortal.
const portion=(a,n)=>(a.ascended?baseHP(a):maxHP(a))*n*(sunGod(a)?2:1);
function triumph(s,a,spell){
 if(a.hp<=0||a.inMatch)return;
 const t=s.time;
 a.runUntil=Math.max(a.runUntil||0,t+craft.burst.run*(a.hunted>t?craft.hunted.share:1));a.cd[3]=Math.min(a.cd[3],t);
 heal(s,a,portion(a,craft.burst.heal+(relic(a)==='relic-tooth'&&!a.lit?craft.tooth:0)),'burst');
 if(a.kills===craft.gift&&!a.lit)gift(s,a);
 if(a.pact?.until>t&&a.pact.tier>=1)a.pact.until=Math.min(t+12,a.pact.until+3);
 if(spell==='Spear Throw'&&runeTier(a,'spear')>=2&&a.bookCD)a.bookCD[5]=0;
 fx(s,a,'ring','#ffdf84',1.8,.55,lit(a,{effect:'Kill Burst'}))
}
// The tenth kill of a life always brings a new relic.
function gift(s,a){
 const list=relicCatalog.filter(q=>(q.rarity===2||q.rarity===3)&&(q.id!=='relic-chalice'||a.team!=null)&&!a.gearBag?.includes(q.id));
 if(list.length)acquire(s,a,list[Math.floor(Math.random()*list.length)])
}
function reborn(s,b){
 const t=s.time;
 b.reborn=true;b.hp=maxHP(b)*relicNumber(b,'phoenix');b.mercy=t+(b.lit?2:craft.mercy);if(b.lit){b.mp=maxMP(b);b.cd=b.cd.map(()=>t);if(b.walls)b.walls.n=wallCharges(b,t).max}delete b.poison;delete b.burn;thaw(b,t);b.root=b.slow=b.chill=0;
 fx(s,b,'ring','#ffb347',2.4,1.1,lit(b,{effect:'Phoenix'}));notice(s,b,'Phoenix Feather')
}
function growRunes(s,a){
 if(s.duel)a.awake=true;
 const g=runeTier(a,null),old=a.runeStep,third=a.runes[2],up=runeAwake(a,third),woke=up&&a.woke===false;
 if(old===g&&a.woke===up)return;
 a.runeStep=g;a.woke=up;
 if(!(g>old)&&!woke)return;
 fx(s,a,'ring','#ffdc87',1.7,1.2,{effect:'Rune Up',tier:g,...(woke?{woke:third}:{})});notice(s,a,woke?runeBook[third].name+' is awake':'Your runes grow stronger')
}
function runeTick(s,dt){
 const t=s.time;
 for(const a of s.players){
  if(a.bound)hold(s,a,dt);
  if(!a.runes||a.hp<=0)continue;
  if(a.shell&&!(a.ward>0))shatterShell(s,a);else if(a.shell&&a.wardEnd<=t)delete a.shell;
  if(a.again&&a.again<=t){(a.bookCD??=[])[4]=Math.max(a.bookCD[4]||0,a.again-2+runeCool(a,'blink'));delete a.again}
  if(a.dash){
   if(a.dash.until<=t||safe(a))delete a.dash;
   else if(a.dash.next<=t){a.dash.next=t+.4;fx(s,a,'ring','#5af5d9',1.5,.3,lit(a,{effect:'Sprint'}));for(const b of foes(s,a,a,1.5)){applySlow(b,t,1);damage(s,a,b,14,'splash','Sprint')}}
  }
  if(a.link?.until<=t)delete a.link;
  if(a.pact){
   if(a.pact.until<=t)delete a.pact;
   else if(a.pact.next<=t&&!safe(a)){a.pact.next=t+.6;for(const b of foes(s,a,a,craft.pact.r)){damage(s,a,b,craft.pact.bleed,'splash','Blood Pact');if(!a.pact)break}}
  }
  if(a.later){
   const due=a.later.filter(q=>q.at<=t);a.later=a.later.filter(q=>q.at>t);
   if(!a.later.length)delete a.later;
   for(const q of due)if(a.hp>0)strikeLater(s,a,q)
  }
 }
 if(s.decoys)phantoms(s,dt)
}
// A broken Aegis answers after the hit is over, so a counter blow can never interrupt it.
function shatterShell(s,b){
 delete b.shell;if(runeTier(b,'aegis')>=3)b.freeUntil=Math.min(b.freeUntil||0,s.time);
 fx(s,b,'ring','#76e4ff',2.4,.45,lit(b,{effect:'Aegis'}));
 for(const o of foes(s,b,b,2.4))damage(s,b,o,30,'splash','Aegis')
}
// The chain pulls, but walls, floors, sanctuaries and free movement are stronger.
function hold(s,b,dt){
 const q=b.bound,a=s.players.find(o=>o.id===q.id&&o.born===q.born),d=a?D(a,b):0;
 if(!a||a.hp<=0||b.hp<=0||q.until<=s.time||!same(a,b)||safe(a)||safe(b)||freeMovement(b,s.time)||d>q.r+6){delete b.bound;return}
 if(d<=q.r)return;
 const k=Math.min(d-q.r,craft.chains.pull*dt*(1-.04*perk(b,'anchor')))/d;move(s,b,(a.x-b.x)*k,(a.y-b.y)*k)
}
function phantoms(s,dt){
 const t=s.time;
 s.decoys=s.decoys.filter(d=>{
  const a=s.players.find(o=>o.id===d.owner&&o.born===d.born);
  if(!a||a.hp<=0)return false;
  if(t>=d.end){
   if(d.tier>=1&&same(a,d)&&!safe(a)){fx(s,d,'ring','#7ff5e8',craft.decoy.r,.45,{effect:'Decoy Burst',tier:d.tier});for(const b of foes(s,a,d,craft.decoy.r)){applySlow(b,t,1.5);damage(s,a,b,craft.decoy.n,'splash','Decoy Burst')}}
   return false
  }
  const step=classes[a.c].speed*dt,x=d.x,y=d.y;
  // The copy is no fighter: `move` only needs to know that sanctuaries are closed to it.
  const body={x:d.x,y:d.y,z:d.z,bot:true};move(s,body,Math.cos(d.angle)*step,Math.sin(d.angle)*step);d.x=body.x;d.y=body.y;
  if(D({x,y},d)<step*.4)d.angle=+(d.angle+1.1).toFixed(3);
  return true
 });
 if(!s.decoys.length)delete s.decoys
}
// Copies stop ordinary shots of other fighters.
function blocked(s,a,q){
 if(q.pierced)return false;
 const d=s.decoys.find(d=>d.owner!==a.id&&same(d,q)&&D(d,q)<.4);
 if(!d)return false;
 const o=s.players.find(o=>o.id===d.owner);
 if(!o||allied(a,o))return false;
 fx(s,q,'ring','#7ff5e8',.5,.25);return true
}
function visitor(a){return !!a&&!a.bot&&a.hp>0&&inHall(a)&&!a.inMatch}
function social(s,a,action,id,value){
 if(s.duel||a.bot||a.inMatch)return;
 const find=id=>s.players.find(o=>o.id===id&&!o.bot&&o!==a);
 if(action==='leave'){
  const b=find(a.partner);if(b?.partner===a.id)b.partner=null;
  a.partner=null;return
 }
 if(!visitor(a))return;
 if(action==='say'){
  if(typeof id!=='string'||a.nextChat>s.time)return;
  const message=id.replace(/[\u0000-\u001f]/g,' ').slice(0,120).trim();
  if(!message)return;
  a.nextChat=s.time+.6;
  (s.chat??=[]).push(a.name+' · '+message);s.chat=s.chat.slice(-12);return
 }
 if(action==='decline'){delete a.invite;return}
 if(action==='accept'){
  const req=a.invite;
  if(!req||req.serial!==id||req.end<s.time)return;
  delete a.invite;
  const b=find(req.from);if(!visitor(b))return;
  if(req.type==='duo'&&!a.partner&&!b.partner){
   a.partner=b.id;b.partner=a.id
  }else if(req.type==='trade'){
   if(a.runes||b.runes)return;
   if(b.stock[req.slot]<1||a.gold<2)return notice(s,a,'Offer unavailable');
   b.stock[req.slot]--;a.stock[req.slot]++;a.gold-=2;b.gold+=2;
   notice(s,b,'Sold '+runes[req.slot].name);notice(s,a,'Bought '+runes[req.slot].name)
  }else if(req.type==='duel'){
   a.inMatch=b.id;b.inMatch=a.id;delete b.invite
  }
  return
 }
 const b=find(id);
 if(!visitor(b)||!['duo','duel','trade'].includes(action)||a.nextOffer>s.time)return;
 if(action==='duo'&&(a.partner||b.partner))return;
 if(action==='trade'&&(a.runes||b.runes))return notice(s,a,'Runes cannot be traded');
 if(action==='trade'&&(![0,1,2,3].includes(value)||!a.stock[value]))return;
 if(b.invite&&b.invite.end>s.time)return notice(s,a,'Busy');
 b.invite={type:action,from:a.id,slot:value,serial:++s.uid,end:s.time+20};
 a.nextOffer=s.time+1;notice(s,a,'Offer sent')
}
function arena(a,b,time){
 const match=create();match.players=[];match.duel=true;match.spar=true;match.time=time;match.deadline=time+90;
 for(const [i,o] of [a,b].entries()){
  const fighter=spawn(match,o.id,o.c,o.name);if(o.runes){equip(fighter,0,o.runes);fighter.awake=fighter.woke=true}
  Object.assign(fighter,{x:i?16.5:11.5,y:14.5,angle:i?Math.PI:0,bot:!!o.bot,next:time+.8})
 }
 return match
}
function input(s,a,u,dt){
 if(a?.inMatch)return;
 if(!a||a.hp<=0||s.party&&(a.team==null||s.party.winner!=null||s.party.phase!=='active'))return;let t=s.time;
 movement(s,a,clamp(+u.x||0,-1,1),clamp(+u.y||0,-1,1),dt);walkStairs(s,a,!!(u.x||u.y)||a.buff>s.time);
 if(a.focus!=null&&!candidatesFor(s,a).some(o=>o.id===a.focus))a.focus=null;
 let angle=Number.isFinite(u.angle)?u.angle:null;
 if(a.buffer&&a.buffer.end<t)delete a.buffer;
 if(a.buffer&&a.cd[a.buffer.i]<=t&&!a.beam){
  let q=a.buffer;delete a.buffer;cast(s,a,q.i,q.angle)
 }
 if(s.party&&(u.fire||(u.cmd||[]).some(c=>Number.isInteger(c[0])||c[0]==='book'||c[0]==='rune'||c[0]==='cast')))a.protectedUntil=0;
 if(u.fire)cast(s,a,0,angle,null,u.lagMs);
 for(let cmd of (u.cmd||[]).slice(0,6)){
 let [i,x,y]=cmd;if(s.party&&['hall','bless','buy','forge','stat','evolve','survival'].includes(i))continue;let point=Number.isFinite(x)&&Number.isFinite(y)?tile(x,y,a.z):null;
 if(a.inMatch)break;
 if(i==='gear')gearChange(s,a,x,y);
 else if(i==='potion'){if(x==='buy')potionBuy(s,a);else drinkPotion(s,a)}
 else if(i==='wrath'){if(point)wrath(s,a,{x,y,z:a.z})}
 else if(i==='promote')promote(s,a,x);
 else if(i==='vault')vault(s,a);
 else if(i==='break'){
  const o=boards(s,a);if(o&&!(a.smash>t)){breach(s,a,o);a.smash=t+.35}
 }
 else if(i==='hall')social(s,a,x,y,cmd[3]);
 else if(i==='bless')bless(s,a,x);
 else if(i==='switch')switchSkill(s,a,x,y);
 else if(i==='weapon'&&a.level>=4&&[0,1].includes(x))a.baseWeapon=x===0;
 else if(i==='buy')buy(s,a,x);
 else if(i==='book'&&point)bookCast(s,a,{x,y,z:a.z},cmd[3]);
 else if(i==='rampart'&&point)rampart(s,a,{x,y});
 else if(i==='rune'&&point)useRune(s,a,{x,y,z:a.z},cmd[3],cmd[4]);
 else if(i==='cast'&&point)castRune(s,a,{x,y,z:a.z},cmd[3],cmd[4]);
 else if(i==='tier'){if(a.training&&[0,1,2,3].includes(x))resize(a,()=>{a.runeTry=x})}
 else if(i==='focus'){a.focus=candidatesFor(s,a).some(o=>o.id===x)?x:null}
 else if(i==='evolve')evolve(s,a,x,y);
 else if(i==='survival'&&a.level>=2&&a.survival==null&&(x===0||x===1)){
  a.survival=x;a.stats.survival=survival[x][0];notice(s,a,survival[x][0]+' chosen')
 }
 else if(i==='stat')invest(a,x);
 else if(i==='sun'){if(a.lit&&sunPick(s,a,x))sunFollow(s,a)}
 else if(i==='forge')forge(s,a,x);
 else if(i==='floor'){if(!enter(s,a,x===1?1:-1))notice(s,a,'Stairs: just walk onto them. This works at sewers, stacked crates and low roof edges')}
 else if(i==='box'&&point){if(!boxMove(s,a,cmd[3],point))notice(s,a,'Cannot move that crate')}
 else if(Number.isInteger(i)&&i>=0&&i<=4){
  const dir=point?Math.atan2(y-a.y,x-a.x):null;
  if(i>=1&&i<=3&&a.cd[i]>t&&a.cd[i]-t<=.14)a.buffer={i,angle:dir,end:t+.18};
  else cast(s,a,i,dir,point,i===0?u.lagMs:0)
 }
 }
}
// Long chases walk several cells per search, as far as the body fits in a straight line.
function strideAhead(s,a,n){
 const steps=[];for(;n.prev;n=n.prev)steps.unshift({x:n.x,y:n.y,z:n.z});
 let best=steps[0];
 for(const q of steps.slice(1,8)){
  const m=Math.ceil(D(a,q)*4);let clear=true;
  for(let i=1;clear&&i<=m;i++){const p={x:a.x+(q.x-a.x)*i/m,y:a.y+(q.y-a.y)*i/m,z:a.z};clear=open(s,p)&&!safe(p)}
  if(!clear)break;
  best=q
 }
 return best
}
// Plan a short route across walkable cells when direct pursuit is blocked.
// The city itself never moves: remember which steps between tiles are walkable.
// Both sides of the edge count, or east and south walls would look open.
const compass=[[1,0],[0,1],[-1,0],[0,-1]],lanes=[],emptyCity={walls:[],boxes:[]};
function lane(q,d,x,y){
 if(q.x<0||q.y<0||q.x>=W||q.y>=H)return false;
 const map=lanes[q.z+1]??=new Uint8Array(W*H*4),i=(Math.floor(q.y)*W+Math.floor(q.x))*4+d;
 if(!map[i])map[i]=terrain(q.x,q.y,q.z)&&terrain(q.x-x*.43,q.y-y*.43,q.z)&&terrain(q.x-x*.57,q.y-y*.57,q.z)&&!safe(q)&&open(emptyCity,q)?1:2;
 return map[i]===1
}
function route(s,a,b,limit=s.party?2200:500){
 const start=tile(a.x,a.y,a.z),queue=[start],seen=new Uint8Array(W*(H+3));seen[Math.floor(a.x)+W*(Math.floor(a.y)+1)]=1;
 for(let i=0;i<queue.length&&i<limit;i++){
  const n=queue[i];
  // Hunters must really reach the spot: a boss behind a thin wall is near, but not caught.
  if(i&&D(n,b)<(s.party?.mode==='ctf'?.7:1.25)&&(limit<=2200||line(s,n,b)))return limit>2200?strideAhead(s,a,n):n.first;
  for(let d=0;d<4;d++){
   const x=compass[d][0],y=compass[d][1],q={x:n.x+x,y:n.y+y,z:n.z},key=Math.floor(q.x)+W*(Math.floor(q.y)+1);
   // A wall blocks this step only: the same tile may still be reached from another side.
   if(seen[key]||!lane(q,d,x,y)||!open(s,q))continue;
   seen[key]=1;
   q.first=n.first||{...q};if(limit>2200)q.prev=n;queue.push(q)
  }
 }
}
// Temperaments affect decisions, never damage, cooldowns or resource costs.
// Columns: retreat health, aim error, attack interval, movement effort.
const styles={
 Berserker:[.04,.21,.76,.93], Opportunist:[.29,.12,.68,.86],
 Survivor:[.49,.14,.8,.93], Hunter:[.24,.095,.64,.97],
 Predator:[.34,.075,.59,.9], Veteran:[.37,.045,.51,1],
 Lurker:[.4,.06,.58,.98], Holder:[.24,.1,.62,.95]
};
const roster=['Berserker','Survivor','Hunter','Predator','Berserker','Opportunist','Veteran','Hunter','Survivor','Opportunist','Veteran','Berserker','Predator','Berserker'];
const patrol=[[6,34],[19,36],[30,34],[39,34],[26,36],[6,14],[12,11],[16,15],[19,12],[26,15],[34,15],[39,17],[34,26],[28,24],[19,24],[11,26],[5,18],[12,6],[20,5],[26,5],[35,7]];
function forget(s,id){
 for(const o of s.players){delete o.hits[id];delete o.marks[id];delete o.engagements?.[id];if(o.focus===id)o.focus=null}
 s.shots=s.shots.filter(q=>q.id!==id)
}
function fillCity(s){
 while(s.reserves?.length&&s.players.length<14){
  const {id,c,name}=s.reserves.pop();armBot(spawn(s,id,c,name,true))
 }
}
function leave(s,id,extra){
 const lord=city(s)&&s.players.find(a=>a.id===id&&a.hp>0&&a.ascended);
 if(lord)omen(s,'vanish',lord,extra);
 for(const a of s.players){if(a.partner===id)a.partner=null;if(a.invite?.from===id)delete a.invite}
 s.players=s.players.filter(o=>o.id!==id);forget(s,id)
}
// Parking keeps a living hero for later. The copy is plain JSON: times are relative ("ago", "left"),
// health is a fraction, and nothing in it points at the city it came from.
const parkRest=Object.freeze([10,20]);
function parkBan(s,a){
 if(!city(s)||s.trial)return 'Only in the city';
 if(!a||a.bot||a.hp<=0||!s.players.includes(a))return 'Only a living hero';
 return a.inMatch?'Finish your duel first':''
}
function canPark(s,a){
 const ban=parkBan(s,a);if(ban)return ban;
 // Combat ends 5 seconds after the last blow, so combatUntil also tells when that was.
 const left=Math.ceil((a.combatUntil||0)-5+parkRest[a.ascended?1:0]-s.time);
 if(left>0)return 'In combat · wait '+left+'s';
 return a.ascended||safe(a)?'':'Go to City Hall or a temple'
}
const parkedKeys=['c','name','level','xp','kills','choices','ranks','special','mobility','chosen','survival','infusion','baseWeapon','pack','stock','gold','gear','gearBag','gearClaimed','forged','potion','recalled','asleep','stashed','promotion','runes','school','reborn','blessing','stats','title','rays','outfit'];
// force: a safety copy, taken from a clone when the page may disappear. It ignores combat and place only.
function park(s,a,force=false){
 if(force?parkBan(s,a):canPark(s,a))return null;
 const t=s.time,ago=n=>+Math.max(0,t-n).toFixed(2),left=n=>+Math.max(0,(n||0)-t).toFixed(2),copy={v:1,soul:a.soul??=newSoul(),id:a.id};
 for(const k of parkedKeys)if(a[k]!=null)copy[k]=a[k];
 // A life without runes says so. Copies from before v16 say nothing and get the class default.
 if(!a.runes)copy.runes=null;else if(a.walls)copy.walls={n:wallCharges(a,t).n};
 Object.assign(copy,{hp:+(a.hp/maxHP(a)).toFixed(4),mp:+(a.mp/maxMP(a)).toFixed(4),ago:ago(a.born),left:{bless:left(a.blessEnd),rec:left(a.recCD),wall:left(a.runes&&wallCharges(a,t).next),holy:left(a.promo?.ready),wrath:left(a.wrathAt)}});
 if(a.ascended)copy.ascended={rank:a.ascended.rank,seed:a.ascended.seed,ago:ago(a.ascended.at)};
 if(a.hunters)copy.hunters=Object.fromEntries(Object.entries(a.hunters).map(([id,q])=>[id,{name:q.name,bot:q.bot,score:q.score,ago:ago(q.at)}]));
 const out=JSON.parse(JSON.stringify(copy));
 leave(s,a.id,{parked:true});
 const mine=q=>q.id!==a.id||q.born!==a.born;
 if(s.decoys)s.decoys=s.decoys.filter(q=>q.owner!==a.id);
 if(s.fields)s.fields=s.fields.filter(mine);if(s.wraths)s.wraths=s.wraths.filter(mine);
 for(const o of s.players)for(const k of ['burn','poison','bound'])if(o[k]&&!mine(o[k]))delete o[k];
 return out
}
const whole=(v,min,max,other=min)=>Number.isFinite(v)?clamp(Math.floor(v),min,max):other;
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const idList=(v,ok)=>Array.isArray(v)?[...new Set(v)].filter(ok):[];
// Numbers, two names and four known tables. Anything else in old or damaged statistics is dropped.
function cleanStats(fresh,old){
 if(!plain(old))return fresh;
 const out={...fresh},num=v=>Number.isFinite(v)?v:0;
 for(const [k,v] of Object.entries(old).slice(0,80)){
  if(k==='__proto__')continue;
  if(['casts','runeCasts','blessings'].includes(k)){if(Array.isArray(v))out[k]=Array.from({length:Math.max(k==='casts'?5:k==='blessings'?2:4,Math.min(12,v.length))},(_,i)=>num(v[i]))}
  else if(['spells','trades','damageByType'].includes(k)){if(plain(v))out[k]={...(fresh[k]||{}),...Object.fromEntries(Object.entries(v).filter(([n,q])=>n!=='__proto__'&&Number.isFinite(q)).slice(0,40))}}
  else if(['infusion','survival','promotion'].includes(k)){if(typeof v==='string')out[k]=v.slice(0,24)}
  else if(Number.isFinite(v))out[k]=v
 }
 return out
}
// Every value is checked against the rules: a damaged copy can lose things, never win them.
function unpark(s,id,copy){
 if(!city(s)||s.trial||!Number.isSafeInteger(id)||!plain(copy)||![0,1,2].includes(copy.c)||typeof copy.soul!=='string'||!copy.soul||copy.soul.length>40)return null;
 if(copy.v!=null&&copy.v!==1||!Number.isFinite(copy.hp)||copy.hp<=0||s.ended?.includes(copy.soul)||s.players.some(o=>o.hp>0&&(o.id===id||o.soul===copy.soul)))return null;
 if(s.players.some(o=>o.id===id))leave(s,id);
 const t=s.time,c=copy.c,name=typeof copy.name==='string'&&copy.name.trim()?copy.name.slice(0,24):'Hero',left=plain(copy.left)?copy.left:{},until=(v,max)=>t+(Number.isFinite(v)?clamp(v,0,max):0);
 const a=spawn(s,id,c,name),own=v=>{const q=gearById.get(v);return !!q&&(q.c===c||q.c==null)&&q.rarity>0};
 if(copy.runes!==null)a.runes=runeSet(c,copy.runes);if(copy.reborn===true)a.reborn=true;
 a.soul=copy.soul;a.born=t-(Number.isFinite(copy.ago)?Math.max(0,copy.ago):0);
 a.level=whole(copy.level,1,99);a.kills=whole(copy.kills,0,9999);a.xp=whole(copy.xp,0,25*a.level*(a.level+3)-1);a.gold=whole(copy.gold,0,99999);
 a.ranks=[0,1,2,3].map(i=>whole(copy.ranks?.[i],0,3));
 a.choices=whole(copy.choices,0,Math.max(0,Math.min(10,a.level)-1-a.ranks.reduce((n,v)=>n+v,0)));
 if([0,1].includes(copy.special)&&a.kills>=3)a.special=copy.special;
 if([0,1].includes(copy.mobility)&&a.kills>=6)a.mobility=copy.mobility;
 if(plain(copy.chosen))a.chosen={...(copy.chosen[1]?{1:true}:{}),...(copy.chosen[2]?{2:true}:{})};
 if([0,1].includes(copy.survival)&&a.level>=2)a.survival=copy.survival;
 if([0,1,2].includes(copy.infusion)&&a.level>=4)a.infusion=copy.infusion;
 if(copy.baseWeapon===true)a.baseWeapon=true;
 a.pack=whole(copy.pack,0,2);a.stock=deals.map((_,i)=>runeAllowed(c,i)?whole(copy.stock?.[i],0,999):0);
 a.gearBag=idList(copy.gearBag,own);a.gearClaimed=idList(copy.gearClaimed,n=>[1,2,3,4].includes(n));a.stashed=idList(copy.stashed,n=>[1,2,3,4].includes(n));
 if(a.c===0&&copy.school===1)a.school=1;if(copy.potion!=null)a.potion=whole(copy.potion,0,potion.most);const back=idList(copy.recalled,v=>a.gearBag.includes(v));if(back.length)a.recalled=back;
 a.forged={};
 if(plain(copy.forged)){for(const k of ['weapon','shield']){const q=gearById.get(copy.forged[k]);if(q&&q.slot===k&&a.gearBag.includes(q.id))a.forged[k]=q.id}}
 else{
  // Before v22 every level reward was a separate item. The best one becomes your own, the steps below it melt into it.
  const won=a.gearClaimed.map(n=>a.gearBag.find(v=>{const q=gearById.get(v);return q.rarity===n&&q.slot!=='relic'})).filter(Boolean).map(v=>gearById.get(v)).sort((u,v)=>v.rarity-u.rarity);
  for(const q of won)if(!a.forged[q.slot])a.forged[q.slot]=q.id;else a.gearBag=a.gearBag.filter(v=>v!==q.id)
 }
 if(!a.forged.weapon&&!a.forged.shield)delete a.forged;
 a.asleep=idList(copy.asleep,v=>a.gearBag.includes(v));if(!a.asleep.length)delete a.asleep;
 a.gear={};for(const slot of ['weapon','shield','relic']){const v=copy.gear?.[slot],q=gearById.get(v);if(q&&(q.c===c||q.c==null)&&q.slot===slot&&(!q.rarity||a.gearBag.includes(v)))a.gear[slot]=v}
 if(Object.hasOwn(promotions,copy.promotion)&&promotions[copy.promotion].c===c&&a.level>=promotionLevel){a.promotion=copy.promotion;a.promo=a.promotion==='crusader'?{ready:until(left.holy,rite.crusader.rest)}:{n:0}}
 if([0,1].includes(copy.blessing)&&left.bless>0){a.blessing=copy.blessing;a.blessEnd=until(left.bless,60)}
 if(left.rec>0)a.recCD=until(left.rec,30);
 a.stats=cleanStats(a.stats,copy.stats);
 if(typeof copy.title==='string')a.title=copy.title.slice(0,40);
 if(typeof copy.outfit==='string')a.outfit=copy.outfit.slice(0,16);
 if(copy.rays!=null)a.rays=whole(copy.rays,0,7);
 // The temple with the most room around it.
 const room=q=>Math.min(99,...s.players.filter(o=>o!==a&&o.hp>0&&!o.z).map(o=>D(o,q)));
 Object.assign(a,temples.slice().sort((u,v)=>room(v)-room(u))[0]);
 const rank=plain(copy.ascended)?Math.min(whole(copy.ascended.rank,0,5),ascendRank(a.kills)):0;
 if(rank>0){
  const since=copy.ascended.ago;
  a.ascended={rank,at:t-(Number.isFinite(since)?Math.max(0,since):0),seed:whole(copy.ascended.seed,0,1e6),name:ascendRanks[rank].name,back:t};
  a.wrathAt=Math.max(t+1,until(left.wrath,14));a.hunters=oldHunters(s,id,copy.hunters)
 }
 if(a.runes&&plain(copy.walls)&&copy.walls.n<craft.walls.max&&Number.isFinite(left.wall)){a.walls={n:whole(copy.walls.n,0,craft.walls.max),at:until(left.wall,craft.wall)};if(!a.walls.n)a.cd[4]=a.walls.at}
 a.runeStep=runeTier(a,null);if(a.runes)a.woke=runeAwake(a,a.runes[2]);
 a.hp=maxHP(a)*clamp(copy.hp,.01,1);a.mp=maxMP(a)*clamp(Number.isFinite(copy.mp)?copy.mp:0,0,1);
 if(copy.id!==id)rename(s,copy.id,a);
 if(rank>0){evict(s,a);s.quietAt=null;realm(s);omen(s,'return',a,{title:a.ascended.name,pot:bounty(a),district:district(a)});fx(s,a,'ring','#ffcf6a',3,1.6,{effect:'Ascension',n:rank})}
 return a
}
function oldHunters(s,id,list){
 const out={};
 if(plain(list))for(const [key,q] of Object.entries(list).slice(0,40)){
  if(!/^\d{1,9}$/.test(key)||Number(key)===id||!plain(q)||typeof q.name!=='string'||!(q.score>0)||!(q.ago>=0&&q.ago<hunterMemory))continue;
  out[key]={name:q.name.slice(0,24),bot:!!q.bot,score:Math.min(q.score,1e6),at:+(s.time-q.ago).toFixed(2)}
 }
 return out
}
// A hunter who comes back under another number keeps the damage already done to a living god.
function rename(s,old,a){
 if(!Number.isSafeInteger(old)||s.players.some(o=>o.id===old))return;
 for(const o of s.players){
  const q=o.hunters?.[old];if(!q||q.name!==a.name||o===a)continue;
  const now=o.hunters[a.id];if(now?.name===a.name){now.score=+(now.score+q.score).toFixed(1);now.at=Math.max(now.at,q.at)}else o.hunters[a.id]=q;
  delete o.hunters[old]
 }
}
// Combat Intelligence is opt-in for the local FFA city. Duels, team battles
// and server worlds without a preset retain their own planners.
const botSkills=['Apprentice','Experienced','Veteran','Elite'];
const smartCity=s=>!s.duel&&!s.party&&(s.botMode==='Mixed'||botSkills.includes(s.botMode));
function botRank(s,a){
 // Distribute ranks across each class, independently of temperament and kills.
 return s.botMode==='Mixed'?(a.id*3+1)%4:Math.max(0,botSkills.indexOf(s.botMode))
}
const reflex=[.54,.37,.25,.17],spacing=[.49,.33,.23,.16],scatter=[.23,.135,.075,.039];
function outfit(s,a){
 if(a.level<2||a.combatUntil>s.time||a.nextGear>s.time)return;
 a.nextGear=s.time+.85;
 const choices=gearChoices(s,a);
 if(!choices.length||gearBlock(s,a))return;
 const tier=choices[0].rarity,defensive=['Survivor','Veteran'].includes(a.role);
 const shield=a.c===1&&(defensive?tier%2===1:tier===2);
 const focus=a.role==='Opportunist'||a.role==='Hunter'||a.c===0&&a.role==='Veteran';
 const choice=choices.find(q=>q.rarity===tier&&(shield?q.slot==='shield':q.slot==='weapon'&&!!q.special===focus));
 if(choice)gearChange(s,a,'claim',choice.id)
}
function shopGear(s,a){
 if(a.c===0&&!potions(a)&&a.gold>=potion.price)potionBuy(s,a);
 if(a.runes&&!gearItem(a,'relic')){
  const q=relicStock(s,marketAt(s,a)).filter(q=>gearPrice[q.rarity]<=a.gold&&a.level>=gearGate[q.rarity]&&!a.gearBag?.includes(q.id)).sort((u,v)=>v.rarity-u.rarity)[0];
  if(q)return gearChange(s,a,'buy',q.id)
 }
 const best=slot=>gearItem(a,slot)?.rarity||0;
 const q=gearStock(s,marketAt(s,a),a.c).filter(q=>q.rarity>best(q.slot)&&gearPrice[q.rarity]<=a.gold-8&&!a.gearBag?.includes(q.id)&&a.level>=gearGate[q.rarity]).sort((u,v)=>v.rarity-u.rarity)[0];
 if(q)gearChange(s,a,'buy',q.id)
}
function refillSlot(a){
 if(a.runes)return null;
 const offense=a.c===0?0:a.c===2?10:null;
 const priority=[a.stock[2]<2?2:null,offense,a.stock[2]<4?2:null,!a.stock[9]?9:null,!a.stock[3]?3:null];
 return priority.find(i=>i!=null&&(i!==offense||a.stock[i]<2)&&a.gold>=deals[i][1])
}
// Use public pickups or a bot's own share, and walk to a real counter.
// Give up on inaccessible detours and release the goal when combat resumes.
function errand(s,a){
 const t=s.time;
 if(a.nextShop>t)return false;
 const slot=refillSlot(a);
 if(slot==null&&!(a.nextArms>t)&&a.gold>=(a.runes?8:35)&&nearMarket(s,a)){a.nextArms=t+6;shopGear(s,a)}
 if(slot!=null&&nearMarket(s,a)){
  buy(s,a,slot);a.nextShop=t+.55;a.goal=a.path=null;a.intent='Resupplying';a.dx=a.dy=0;return true
 }
 if(a.detourUntil>t&&a.goal&&same(a,a.goal)){
  if(D(a,a.goal)>.45)return false;
  a.detourUntil=0;a.goal=a.path=null
 }
 if(a.checkRoute>t)return false;
 a.checkRoute=t+1.25;
 let q,dist=5;
 for(const bag of s.loot||[]){
  if(!same(a,bag)||D(a,bag)>dist||!line(s,a,bag))continue;
  const share=claim(bag,a,t);
  const item=bag.gear&&gearById.get(bag.gear),wanted=item&&suits(a,item)&&(bag.finder===a.id||t>=bag.publicAt);
  if(!wanted&&(!share||!(share.gold||!a.runes&&share.n&&runeAllowed(a.c,bag.slot))))continue;
  q=bag;dist=D(a,bag)
 }
 if(!q&&(slot!=null||a.runes&&a.gold>=40&&!gearItem(a,'relic'))&&!(a.shopRetry>t)){
  a.shopRetry=t+12;
  const m=markets.filter(m=>same(a,m)&&D(a,m)<17).sort((u,v)=>D(a,u)-D(a,v))[0];
  if(m)q={x:m.x,y:m.y-.65,z:m.z}
 }
 if(q){
  a.goal={x:q.x,y:q.y,z:q.z};a.detourUntil=a.goalUntil=t+Math.min(10,2+D(a,q)*.52);a.path=null
 }
 return false
}
// When a bot reaches for a rune: each rule returns where to aim, or nothing.
const aside=(a,ang,r)=>({x:a.x+Math.cos(ang)*r,y:a.y+Math.sin(ang)*r,z:a.z});
const botRunes={
 cleanse:(s,a,b,q)=>(rooted(a,s.time)||a.bound||slowed(a,s.time)&&(q.flee||a.c===1&&q.d<7)||a.poison&&q.hp<.4)&&a,
 mending:(s,a,b,q)=>q.hp<.7&&a,
 radiance:(s,a,b,q)=>q.hp<.62&&a,lifelink:(s,a,b,q)=>b&&!q.flee&&q.d<7&&(q.hp<.85||a.team!=null)&&a,
 decoy:(s,a,b,q)=>q.near&&(q.flee&&q.close<6.5||q.hp<.42&&q.close<5)&&aside(a,q.away+(a.id%2?1.2:-1.2),3),
 sprint:(s,a,b,q)=>!(a.runUntil>s.time)&&!rooted(a,s.time)&&(q.flee&&q.close<6||b&&!q.flee&&a.c===1&&q.d>2.6&&q.d<8)&&a,
 chains:(s,a,b,q)=>b&&b.c===1&&a.c!==1&&q.d<2.6&&!b.bound&&b||b&&!q.flee&&q.d<6.3&&!b.bound&&!freeMovement(b,s.time)&&(q.d>2.4||b.hp<.4*maxHP(b))&&b,
 bloodpact:(s,a,b,q)=>b&&!q.flee&&q.hp<.85&&q.d<(a.c===1?2.6:7)&&a,
 embers:(s,a,b,q)=>b&&q.d<5.9&&(q.crowd||q.d<3.2||slowed(b,s.time)||rooted(b,s.time))&&b,
 disintegrate:(s,a,b,q)=>b&&a.c===1&&!q.flee&&s.walls.find(w=>same(w,a)&&D(a,w)<4&&D(w,b)<q.d&&D(a,w)<q.d)||b&&q.d<6.4&&(b.wardEnd>s.time&&b.ward>18||b.runUntil>s.time&&q.d>3)&&b,
 rupture:(s,a,b,q)=>b&&q.d<6&&(runeTier(a,'rupture')>=3?b:s.walls.find(w=>same(w,b)&&D(w,b)<1.7&&D(a,w)<5.8)),
 fireball:(s,a,b,q)=>b&&q.d<8&&b,lightning:(s,a,b,q)=>b&&q.d<6.8&&b,frostnova:(s,a,b,q)=>q.near&&(q.close<1.95||q.crowd&&q.close<2.9)&&!(q.near.freezeImmune>s.time)&&a,
 meteor:(s,a,b,q)=>b&&q.d<7&&(q.crowd||slowed(b,s.time)||q.d<4)&&b,aegis:(s,a,b,q)=>b&&q.hp<.8&&q.close<7&&a,
 blink:(s,a,b,q)=>q.near&&q.close<3.5&&q.flee&&aside(a,q.away,4),vault:(s,a,b,q)=>q.near&&q.close<3.5&&q.flee&&aside(a,q.away,4),
 hook:(s,a,b,q)=>b&&!q.flee&&q.d>2.6&&q.d<6.9&&b,shieldbash:(s,a,b,q)=>b&&q.d<1.9&&b,sunder:(s,a,b,q)=>b&&q.d<3.4&&b,
 warcry:(s,a,b,q)=>b&&(slowed(a,s.time)||q.d>4.4)&&a,intercept:(s,a,b,q)=>b&&!q.flee&&q.d>1.7&&q.d<4.8&&b,
 spear:(s,a,b,q)=>b&&q.d<6.9&&(runeTier(a,'spear')>=3||marked(a,b,s.time)===2)&&b,
 venom:(s,a,b,q)=>b&&q.d<7.7&&!(b.poison?.end>s.time)&&b,pierce:(s,a,b,q)=>b&&q.d<7.4&&b,powershot:(s,a,b,q)=>b&&q.d<8&&b,
 ricochet:(s,a,b,q)=>b&&q.d<7&&b,veil:(s,a,b,q)=>q.near&&q.flee&&a,snare:(s,a,b,q)=>b&&q.d<4.4&&!slowed(b,s.time)&&b
};
const newRunes=['radiance','lifelink','cleanse','decoy','sprint','chains','bloodpact','embers','disintegrate','rupture'];
function handy(s,a,b,visible,flee,only){
 if(!a.runes||a.beam||safe(a))return false;
 const near=visible[0],q={d:b?D(a,b):99,hp:a.hp/maxHP(a),flee,near,close:near?D(a,near):99,away:near?Math.atan2(a.y-near.y,a.x-near.x):0,crowd:!!b&&visible.some(o=>o!==b&&D(o,b)<2.2)};
 for(const id of a.runes){
  if(!runeAwake(a,id)||only&&!only.includes(id)||runeReady(a,id)>s.time||a.mp<runeBook[id].mana)continue;
  const at=botRunes[id](s,a,b,q);
  if(!at)continue;
  castRune(s,a,{x:at.x,y:at.y,z:a.z},id);
  if(runeReady(a,id)>s.time)return true
 }
 return false
}
// A bot that took a copy for the real one runs after it and shoots at it.
function lured(s,a,b){
 const d=s.decoys?.find(d=>d.id===a.fooled);
 if(!d||!same(a,d)||!sight(s,a,d)){delete a.fooled;return false}
 if(b&&D(a,b)<3)return false;
 const l=D(a,d),ang=Math.atan2(d.y-a.y,d.x-a.x);
 a.intent='Chasing';a.goal=a.path=null;
 if(!(a.next>s.time)&&l<(a.c===1?1.8:7.5)){cast(s,a,0,ang);a.next=s.time+.8}
 steer(s,a,l>(a.c===1?1:3.5)?ang:ang+Math.PI/2,1);return true
}
// A free tile between a bot and the fighter who chases it: straight ahead first, then left and right of that.
function bulwark(s,a,o){
 const ang=Math.atan2(o.y-a.y,o.x-a.x),d=D(a,o);
 for(const [turn,r] of [[0,Math.min(1.5,d*.55)],[.75,1.5],[-.75,1.5]]){
  const q=tile(a.x+Math.cos(ang+turn)*r,a.y+Math.sin(ang+turn)*r,a.z);
  if(D(q,a)>.7&&!s.walls.some(w=>same(w,q)&&D(w,q)<.5)&&check(s,a,q))return q
 }
}
function combatDecision(s,a,b,visible,flee,rank){
 const t=s.time,c=a.c,hp=a.hp/maxHP(a);
 if(a.beam||a.actionAt>t||safe(a)||c===1&&a.buff>t)return;
 const d=b?D(a,b):Infinity;
 const angle=b?Math.atan2(b.y-a.y,b.x-a.x):a.angle;
 const aim=angle+(Math.random()*2-1)*scatter[rank];
 const point=(dir,r)=>({x:a.x+Math.cos(dir)*r,y:a.y+Math.sin(dir)*r,z:a.z});
 const q=b?point(aim,d):a,ahead=what=>a.runes&&b&&shotSpeed(a,what)?leadAngle(s,a,b,what)+aim-angle:aim;
 const ready=i=>!(a.cd[i]>t)&&a.mp>=skillMana(a,i)&&(i!==3||c===0||a.lit&&c===2||!(rooted(a,t)));
 const magic=i=>(!a.runes||runeAwake(a,bookIds[c][i]))&&!(a.bookLock>t)&&!(a.bookCD?.[i]>t)&&a.mp>=books[c][i][1];
 const stocked=i=>(innate(c,i)||(a.runes?runeAwake(a,runeIds[i]):a.stock[i]>0))&&!(a.runeCD?.[i]>t);
 const wait=()=>{a.actionAt=t+spacing[rank]*(.92+Math.random()*.22)};
 const skill=(i,ang=ahead(i))=>{cast(s,a,i,ang);wait()};
 const spell=(i,target=b?point(ahead(bookIds[c][i]),d):q)=>{bookCast(s,a,target,i);wait()};
 const rune=(i,target=b?point(ahead(runeIds[i]),d):q)=>{useRune(s,a,target,i);wait()};
 const danger=visible.length>1||d<3;
 const urgent=hp<[.28,.39,.5,.61][rank];
 if(a.lit&&c===2&&ready(3)&&(rooted(a,t)||slowed(a,t)&&(flee||d<4)))return skill(3,b?angle+Math.PI:undefined);
 if(c===0&&ready(3)&&(rooted(a,t)||slowed(a,t)&&(flee||d<4)))return skill(3);
 if(a.runes&&handy(s,a,b,visible,flee,newRunes))return wait();
 if(urgent&&stocked(2))return rune(2,a);
 if(c===1&&ready(2)&&(d<2.55||d<5&&hp<.56)&&!(a.guard>t))return skill(2);
 if(c!==1&&hp<.71&&ready(2)&&(!danger||hp<.45||!b))return skill(2);
 if(a.mp<maxMP(a)-54&&stocked(9)&&(a.mp<28||!b))return rune(9,a);
 if(!b)return;
 if(rooted(a,t)||slowed(a,t)&&flee){
  if(stocked(5))return rune(5,a);
  if(c===1&&magic(3))return spell(3,a)
 }
 const nearest=visible[0],close=D(a,nearest);
 const away=Math.atan2(a.y-nearest.y,a.x-nearest.x);
 const jump=c===0?4:5;
 if(a.runes&&c!==1&&nearest.c===1){
  const held=rooted(nearest,t)||nearest.freezeImmune>t;
  if(c===0&&close<1.95&&!held&&magic(1))return spell(1,a);
  // Someone with a sword is on them: put stone in between, up to a full barricade.
  if(rank>0&&ready(4)&&close>1.15&&close<4&&(flee||hp<.8)){const q=bulwark(s,a,nearest);if(q)return rune(3,q)}
 }
 if(c!==1&&close<(flee?4.1:2.45)&&!(rooted(a,t))&&magic(jump)){
  // Probe escape routes, including diagonals near a wall. Avoid jumping into a second enemy.
  let best=close+.8,dest;
  for(const off of [0,.7,-.7,1.3,-1.3]){
   const to=point(away+off,3.5),end=jumpTarget(s,a,to);
   const clear=Math.min(...visible.map(o=>D(end,o)));
   if(clear>best){best=clear;dest=to}
  }
  if(dest)return spell(jump,dest)
 }
 if(flee&&close<5&&ready(3)&&!(a.buff>t))return skill(3,away);
 if(c===0&&magic(3)&&!(a.wardEnd>t&&a.ward>0)&&(hp<.64||danger&&hp<.88))return spell(3,a);
 if(c===2&&flee&&magic(3)&&!(a.veil>t))return spell(3,a);
 if(c===2&&a.veil>t&&flee)return;
 if(hp<.78&&stocked(2)&&danger&&rank>0)return rune(2,a);
 if(hp<.69&&c!==1&&ready(2))return skill(2);
 if(flee&&close>2.65&&close<5.5&&rank>=2&&ready(4)&&(a.runes||a.stock[3])){
  const wall=point(away+Math.PI,1.55),cell=tile(wall.x,wall.y,a.z);
  if(check(s,a,cell))return rune(3,cell)
 }
 if(flee&&d>5)return;
 const primed=marked(a,b,t)===2;
 const cluster=visible.filter(o=>D(b,o)<2.1).length>1;
 const basic=ready(0)&&!(a.next>t);
 const aggressive=rank>=2||a.role==='Berserker';
 if(c===0){
  const chill=b.chill>t,fire=d<=8&&stocked(0)&&!(a.fireAt>t);
  // Keep Chill for a second Frostbolt on someone who comes closer. Vulnerable, grouped or freeze-immune targets burn at once.
  const immune=b.freezeImmune>t||freeMovement(b,t),pursuer=!cluster&&!immune&&d<5&&b.hp>=80&&(b.c===1||b.prey===a.id&&d<3.5);
  const second=b.frostMark?.[a.id],hold=rank>0&&pursuer&&second?.until>t&&second.cast===(a.boltCast||0)&&chill&&(a.runeCD?.[4]||0)<Math.min(second.until,b.chill)-.1;
  if(hold){
   if(stocked(4))return rune(4);
   if(basic){a.next=t+[.89,.67,.5,.4][rank];return skill(0)}
   if(d<2.6&&ready(3)&&!(a.buff>t))return skill(3,away);
   return
  }
  if(fire&&chill){a.fireAt=t+[2.8,1.65,1.18,1][rank];return rune(0)}
  if(d<2.88&&magic(1)&&!chill)return spell(1);
  if(d<=7&&!chill&&stocked(4)&&(fire||rank>0))return rune(4);
  if(fire&&(rank>=2||cluster||b.hp<80||Math.random()<.54)){
   a.fireAt=t+[2.8,1.65,1.18,1][rank];return rune(0)
  }
  if(d<7&&magic(2)&&(cluster||slowed(b,t)||rooted(b,t)||d<4&&aggressive))return spell(2);
  if(d<7&&ready(1)&&(primed||cluster||d<3))return skill(1);
  if(d<7&&magic(0)&&(cluster||b.hp<65||(a.runes?!basic||!runeAwake(a,'fireball'):!a.stock[0])&&a.mp>49))return spell(0);
  if(d<3.6&&ready(3)&&!(a.buff>t))return skill(3,away);
 }else if(c===1){
  const r=reach(a,0);
  // War Cry shakes off Chill before the second Frostbolt can freeze.
  if(rank>=2&&a.chill>t&&d>r&&d<7&&!flee&&magic(3))return spell(3,a);
  if(d<=6.95&&primed&&magic(5)&&(d>r||b.hp<72||!ready(1)))return spell(5);
  if(a.runes&&b.c!==1&&d>2.5&&d<7&&a.mp>40&&magic(0))return spell(0);
  if(d<1.95&&magic(0)&&(b.beam||flee||b.hp<25))return spell(0);
  if(!flee&&d>r&&d<=7){
   if(d>3.7&&magic(1)&&!(rooted(b,t)))return spell(1);
   if(d<=3.65&&ready(3)&&!(b.rootImmune>t))return skill(3);
   if(d<=4.85&&magic(4)&&!(rooted(a,t))&&D(a,jumpTarget(s,a,q))>1.05)return spell(4);
   if(magic(1)&&d>3)return spell(1);
   if(d<4&&ready(3))return skill(3)
  }
  if(d<=reach(a,1)&&ready(1)&&(primed||cluster||!basic))return skill(1);
  if(d<=r&&basic){a.next=t+[.93,.72,.56,.52][rank];return skill(0)}
  if(d<3.6&&magic(2)&&(rooted(b,t)||slowed(b,t)||cluster||d<2))return spell(2);
  if(d<1.9&&magic(0)&&!(rooted(b,t))&&a.mp>=30)return spell(0);
  if(!flee&&d>4.5&&magic(3)&&!(a.sprint>t))return spell(3,a);
  return
 }else{
  // A Pathfinder opens every exchange with Stride: the next arrows are the strong ones.
  if(a.promotion==='pathfinder'&&d<8&&ready(3)&&!(a.promo?.until>t+.4))return skill(3,d<4?away:angle);
  if(d<7.7&&stocked(10)&&!(b.poison?.end>t)&&!(a.venomAt>t)){
   a.venomAt=t+(rank?2.8:4.2);return rune(10)
  }
  if(d<8.2&&magic(1)&&(primed||b.hp<95||slowed(b,t)||d<5||aggressive))return spell(1);
  if(d<3.85&&ready(3)&&!(a.buff>t))return skill(3,away);
  if(d<7&&ready(1)&&(a.lit&&rank>0?primed||b.hp<45||d<2.2&&marked(a,b,t)===1:primed||cluster||d<4||aggressive))return skill(1);
  if(d<4.2&&magic(4)&&!slowed(b,t)){
   const trap=point(aim,d*.72);
   if(open(s,trap)&&sight(s,a,trap)&&!hatch(trap))return spell(4,trap)
  }
  if((cluster||a.runes&&!basic&&a.mp>40)&&magic(2)&&d<7)return spell(2);
  if(d<7.4&&magic(0)&&a.mp>42&&!basic)return spell(0)
 }
 if(basic&&d<8.3){
  a.next=t+Math.max(classes[c].skills[0][1],[.89,.67,.5,.4][rank]);
  return skill(0)
 }
}

// The hunt. A posse shares a truce, but every bot has restless moments in which old habits return.
function restless(s,a){return Math.floor(s.time/6+a.id*1.7)%7===0}
// v25: who hunts together leaves each other alone. A person counts as a hunter near the god or shortly after hitting it,
// until he picks another hunter as his target. From 50 kills on nobody has restless moments any more.
function hunting(s,o,boss){
 if(!boss||o.ascended||o.hp<=0||o.betrayAt>s.time)return false;
 return o.bot?o.posse===boss.id:o.huntAt>s.time||same(o,boss)&&D(o,boss)<10
}
function truce(s,a,o){
 if(a.posse==null)return false;
 const boss=s.players.find(q=>q.id===a.posse&&q.ascended&&q.hp>0);if(!hunting(s,o,boss))return false;
 return !o.bot||boss.kills>=50||!restless(s,a)&&!restless(s,o)
}
function quarry(s,a){
 if(a.ascended){
  const near=s.players.filter(o=>o!==a&&o.hp>0&&!allied(a,o)&&!safe(o)).sort((u,v)=>D(u,a)+(same(u,a)?0:14)-D(v,a)-(same(v,a)?0:14));
  return near[0]&&{x:near[0].x,y:near[0].y,z:near[0].z}
 }
 if(a.hunt)return {x:a.hunt.x,y:a.hunt.y,z:a.hunt.z};
 const boss=a.posse!=null&&s.players.find(o=>o.id===a.posse&&o.ascended&&o.hp>0);
 if(!boss)return null;
 // Hunters know the sighting. Close by, or when another hunter has the boss in view, they follow the real trail.
 const called=s.players.some(o=>o!==a&&o.posse===boss.id&&o.prey===boss.id&&o.hp>0&&same(o,boss));
 if(!called&&s.sighting?.id===boss.id&&(D(a,boss)>9||!same(a,boss))&&D(a,s.sighting)>2.5)return {x:s.sighting.x,y:s.sighting.y,z:s.sighting.z};
 return called&&a.id%2?ahead(s,boss,D(a,boss)*.45):{x:boss.x,y:boss.y,z:boss.z}
}
// Where a running boss will be: every other hunter cuts the road off instead of following.
function ahead(s,b,lead){
 const v=b.drift,l=v?len(v.dx,v.dy):0;
 for(let k=l<.6?0:Math.min(5,lead);k>.5;k--){
  const q={x:b.x+v.dx/l*k,y:b.y+v.dy/l*k,z:b.z};
  if(open(s,q)&&!safe(q))return q
 }
 return {x:b.x,y:b.y,z:b.z}
}
// Walk towards a point on any floor. Returns true when the bot just changed floor.
function pursue(s,a,q){
 const t=s.time;let goal=q;
 if(a.z!==q.z){
  const near=o=>hatches.slice().sort((u,v)=>D(o,u)-D(o,v))[0];
  if(a.z===-1||q.z===-1&&a.z===0){
   goal=near(a.z===-1?a:q);
   if(hatch(a)&&a.lock+1.5<t&&enter(s,a,a.z===-1?1:-1))return true
  }else{
   const up=a.z<q.z&&home(q)&&(!a.z||home(a)===home(q)),h=up?home(q):home(a);
   if(h)goal=stairs(h,up?a.z:a.z-1);
   if((!h||D(a,goal)<.9)&&a.lock+.4<t&&enter(s,a,up?1:-1))return true
  }
 }
 const spot={x:goal.x,y:goal.y,z:a.z};
 if(!a.goal||D(a.goal,spot)>1.2||a.goal.z!==a.z){a.goal=spot;a.path=a.path&&a.path.z===a.z?a.path:null}
 a.goalUntil=t+4;a.trail=null;a.detourUntil=0;
 return false
}
function unleash(s,a,b){
 if(!a.ascended||a.wrathAt>s.time||a.beam)return;
 const d=D(a,b);
 if(d>(a.c===0?7.5:a.c===1?6:5))return;
 const lead=a.c===0?.5:.7;
 wrath(s,a,{x:b.x+(b.dx||0)*lead*3,y:b.y+(b.dy||0)*lead*3,z:a.z})
}
// A pack: enough others are on the same streak fighter right now. Then a hurt bot does not run.
const prized=(a,b)=>!!a.runes&&!!b&&prey(b)&&!b.ascended;
function packed(s,a,b){
 if(!prized(a,b)||s.party)return false;
 let n=0;
 for(const o of s.players)if(o!==a&&o!==b&&o.hp>0&&same(o,b)&&D(o,b)<=craft.pack.r&&(o.bot&&o.prey===b.id||b.hits[o.id]?.some(q=>q[0]>s.time-4)))n++;
 return n>=craft.pack.others
}
// Whoever sees a streak fighter joins the hunt for a few seconds. Hunters of the same prey leave each other alone
// and follow it out of sight for as long as one of them still sees it. People who hit it count as hunters too.
function scent(s,a){
 const t=s.time;
 if(a.hunt&&(a.hunt.until<=t||!s.players.some(o=>o.id===a.hunt.id&&o.hp>0&&prey(o)&&!o.ascended)))delete a.hunt;
 if(!a.runes||a.ascended||a.kills>=craft.prey||s.party||a.posse!=null){delete a.hunt;return}
 const near=candidatesFor(s,a).filter(o=>prized(a,o)).sort((u,v)=>v.kills-u.kills)[0];
 // Three hunters are a pack. More would make every long streak hopeless.
 const full=id=>a.hunt?.id!==id&&s.players.filter(o=>o!==a&&o.hp>0&&o.hunt?.id===id).length>=craft.pack.most;
 if(near&&full(near.id)){delete a.hunt;return}
 if(near)a.hunt={id:near.id,until:+(t+craft.pack.memory).toFixed(2),x:+near.x.toFixed(2),y:+near.y.toFixed(2),z:near.z};
 else if(a.hunt){const mate=s.players.find(o=>o!==a&&o.hp>0&&o.hunt?.id===a.hunt.id&&o.hunt.until>a.hunt.until);if(mate&&D(a,mate)<14)a.hunt={...mate.hunt,until:Math.min(mate.hunt.until,t+craft.pack.memory-.5)}}
}
const mates=(s,a,o)=>!!a.hunt&&o.id!==a.hunt.id&&(o.hunt?.id===a.hunt.id||!o.bot&&!!s.players.find(q=>q.id===a.hunt.id)?.hits[o.id]?.some(q=>q[0]>s.time-4));
function plan(s,a,objective=null){
 if(s.war&&s.war.phase!=='on'){a.dx=a.dy=0;return}
 const smart=smartCity(s),rank=smart?botRank(s,a):0;
 if(smart&&!s.war&&!s.sun)outfit(s,a);
 const t=s.time,role=a.role,[retreat,error,interval,effort]=styles[role],hp=a.hp/maxHP(a);
 const veteran=role==='Veteran',hunt=role==='Hunter',farm=role==='Predator',shy=role==='Survivor',bold=role==='Berserker';
 if(!smart&&(shy||veteran||hunt)&&hp<.36&&(a.runes?runeAwake(a,'mending'):a.stock[2])&&!(a.runeCD?.[2]>t))useRune(s,a,a,2);
 if(!smart&&!a.runes&&!s.party&&a.gold>=8&&a.stock[2]<3&&nearMarket(s,a))buy(s,a,2);
 if(tier(a)===1)evolve(s,a,1,shy||veteran||a.role==='Opportunist'?1:0);
 if(tier(a)===2)evolve(s,a,2,shy||farm||veteran?1:0);
 if(a.level>=promotionLevel&&!a.promotion&&!s.party)promote(s,a,(promotable(a)||[])[(a.life||0)%2]);
 scent(s,a);
 const visible=candidatesFor(s,a).filter(o=>!mates(s,a,o)).filter(o=>s.party?o.team===1-a.team:!truce(s,a,o));
 const ghost=a.fooled!=null&&s.decoys?.find(d=>d.id===a.fooled);if(ghost)for(let i=visible.length;i--;)if(visible[i].id===ghost.owner)visible.splice(i,1);
 if(s.sun)sunCare(s,a,visible);
 let best=-Infinity,b;
 for(const o of visible){
  const injured=1-o.hp/maxHP(o),risk=o.level-a.level;
  let score=-D(o,a)+injured*(role==='Opportunist'?14:4)+(o.id===a.prey?1.4:0);
  if(a.kills>=3&&o.kills>=4&&!shy)score+=6;
  if(hunt)score+=Math.min(10,o.kills)*1.6;
  if(farm||shy||veteran)score-=clamp(risk,-3,5)*(farm?2:1.2);
  if(o.level<=a.level*.3&&!bold&&!a.ascended)score-=6;
  if(o.ascended&&!a.ascended)score+=a.posse===o.id?12:(bold||hunt)&&restless(s,a)?0:-10;
  // Hunters gather on a streak that others already marked.
  if(!s.party&&prized(a,o)&&Object.entries(o.marks).some(([id,q])=>+id!==a.id&&q.end>t))score+=craft.pack.bonus;
  // At war: the called name first, then whoever stands where he should not.
  if(s.war){if(s.war.call?.[a.team]===o.id)score+=5;if(o.ascended&&!a.ascended)score+=7;if(a.orders?.cx!=null&&Math.hypot(o.x-a.orders.cx,o.y-a.orders.cy)<war.r+.6)score+=4;score+=injured*4}
  if(s.sun)score+=sunWorth(s,a,o);
  if(score>best){best=score;b=o}
 }
 if(objective?.target&&visible.includes(objective.target))b=objective.target;
 if(a.fooled!=null&&!a.ascended&&lured(s,a,b)){a.prey=undefined;return}
 a.previouslySeen=a.prey;a.prey=b?.id;
 if(smart){
  if(b&&a.seenLife!==b.life)a.reactAt=t+reflex[rank]*(.94+Math.random()*.24);
  a.seenLife=b?.life;
  if(b&&!s.war){a.detourUntil=0;a.goal=a.path=null}
 }
 if(!smart&&!a.runes&&b&&a.previouslySeen===b.id&&!shy&&hp>retreat&&(s.party||a.kills>=2)&&!a.beam&&!(a.bookLock>t)&&D(a,b)<5&&t>(a.nextBook||0)){
  const id=a.c===0?(D(a,b)<2.5?1:2):a.c===1?(D(a,b)<2?0:1):1;
  bookCast(s,a,b,id);a.nextBook=t+7;
  if(b.hp<=0)b=null
 }
 if(a.choices&&a.lit){const o=sunOffer(a);if(o)sunPick(s,a,Math.floor(Math.random()*o.length));else a.choices=0}
 else if(a.choices){
  const k=(shy?[2,3,1,0]:bold?[0,1,2,3]:[1,0,3,2]).find(i=>!(a.ranks?.[i]>=3));
  invest(a,k)
 }
 let danger=visible.filter(o=>D(o,a)<4).length;
 let threshold=retreat+(bold?0:Math.min(.14,a.kills*.025)+Math.min(.1,Math.max(0,danger-1)*.05));
 if(a.ascended)threshold=.14;
 else if(a.posse!=null)threshold=Math.min(threshold,.24);
 const pack=!a.ascended&&packed(s,a,b);
 const low=!pack&&(hp<threshold||a.retreat&&hp<(a.ascended?.35:a.posse!=null?.62:.81));
 if(low&&!a.retreat)a.escapes++;
 if(a.retreat&&!low)a.recovered++;
 a.retreat=low;
 let avoid=b&&!(a.kills>=3&&b.kills>=4&&!shy&&hp>.67)&&!bold&&!hunt&&(shy||farm||veteran||a.kills>=3)&&b.hp/maxHP(b)>.62&&
  (b.level>a.level+1||a.kills>=3&&b.kills>=3&&t-a.last>3);
 // Bystanders give a god a wide berth, hunters do not.
 if(!a.ascended&&b?.ascended)avoid=a.posse!==b.id&&!((bold||hunt)&&restless(s,a));
 if(s.sun&&cornered(s,a,b,visible,rank))avoid=true;
 if(a.ascended||pack)avoid=false;
 const flee=low||avoid;
 if(b)unleash(s,a,b);
 if(!smart&&a.runes&&!(a.nextBook>t)&&(!s.party||a.team!=null)&&handy(s,a,b&&b.hp>0?b:null,visible,flee)){a.nextBook=t+1.1;if(s.party)a.protectedUntil=0;if(b?.hp<=0)b=null}
 if(b&&a.mp<maxMP(a)*.22&&potions(a))drinkPotion(s,a);
 // Passing a counter outside a fight: spend what you have.
 if(smart&&a.runes&&!s.war&&!a.ascended&&a.gold>=potion.price&&a.combatUntil<=t&&!(a.nextArms>t)&&nearMarket(s,a)){a.nextArms=t+6;shopGear(s,a)}
 const helped=s.war&&aid(s,a,visible);
 if(smart){
  if(!helped&&(!b||!(a.reactAt>t)))combatDecision(s,a,b,visible,flee,rank);
  if(b&&b.hp<=0){a.dx=a.dy=0;return}
  if(!b&&!low&&!a.ascended&&!s.war&&!s.sun&&errand(s,a))return
 }
 if(!smart&&a.c!==1&&hp<.68&&a.cd[2]<=t)cast(s,a,2);
 if(!smart&&a.c===1&&b&&D(a,b)<(flee?5:2.6)&&a.cd[2]<=t)cast(s,a,2);
 // Orders: out of place means walk there, also in the middle of a fight. In place means fight like always.
 const duty=s.war?wayTo(s,a):s.sun?a.sunGoal:null,away2=duty&&(duty.z!==a.z||D(a,duty)>duty.r);
 if(away2&&!(s.sun&&flee)&&!(rooted(a,t))&&!(s.sun&&b&&(sunHot(s,a,b)||duty.key[0]!=='d'&&lurks(a)&&!company(s,a,b))&&!(duty.key[0]==='d'&&D(a,duty)<2.5))&&(!b||s.sun&&duty.key[0]==='d'||duty.z!==a.z||D(a,duty)>duty.r+1.5||s.war&&a.hp<maxHP(a)*.4)){
  a.intent=s.sun?'Following the light':'Orders';if(pursue(s,a,duty))return;
  if(b&&!smart){}
  if(!a.path||D(a,a.path)<.35||t>a.pathEnd){a.path=a.goal&&(line(s,a,a.goal)?a.goal:route(s,a,a.goal,2201));a.pathEnd=t+.8}
  const q=a.path||a.goal||duty;return steer(s,a,Math.atan2(q.y-a.y,q.x-a.x),1)
 }
 const chase=!s.party&&!b&&!low?s.war||s.sun&&duty?duty:quarry(s,a):null;
 if(chase){
  if(pursue(s,a,chase))return
 }else if(!s.party&&!b&&!low&&a.trail?.end>t&&a.trail.z===a.z){
  if(enter(s,a,a.trail.dir))return;
  a.goal=a.trail;a.goalUntil=a.trail.end
 }else if(!s.party&&!b&&a.z===-1){
  const exit=hatch(a);
  if(exit&&a.lock+2<t&&enter(s,a,1))return;
  if(!a.goal||a.goal.z!==-1||a.goalUntil<t||D(a,a.goal)<1){
   const dest=hatches.filter(h=>D(a,h)>3).sort((u,v)=>D(a,u)-D(a,v))[Math.random()<.6?0:1];
   a.goal={...dest,z:-1};a.goalUntil=t+13;a.path=null
  }
  const gate=boards(s,a);if(gate&&!(a.smash>t)){breach(s,a,gate);a.smash=t+.45}
 }else if(!s.party&&!b&&!a.z&&hatch(a)&&a.lock+6<t&&a.id%3===0&&enter(s,a,-1))return;
 else if(!s.party&&a.z>0&&!b){
  const h=home(a);
  if(h&&enter(s,a,-1))return;
  a.goal=h?{...stairs(h,a.z-1),z:a.z}:{x:a.x-3,y:a.y,z:a.z}
 }
 let ang=0,speed=effort;
 if(b){
  let l=D(a,b),theta=Math.atan2(b.y-a.y,b.x-a.x),range=a.c===1?1.3:smart?4.6+.32*rank:4.7;
  if(!s.war&&(!s.party||!objective?.urgent||flee)){a.goal=null;a.path=null}
  if(flee){
   ang=Math.atan2(a.y-visible[0].y,a.x-visible[0].x);speed=1;
   a.intent=low?'Escaping':'Avoiding';
   if(!smart&&a.c===2&&l<3.2&&!(a.bookCD?.[5]>t)&&!(a.bookLock>t)&&!s.party)bookCast(s,a,{x:a.x+Math.cos(ang)*3.5,y:a.y+Math.sin(ang)*3.5,z:a.z},5);
   if(!smart&&l<5&&a.cd[3]<=t)cast(s,a,3,ang);
   if(!smart&&veteran&&l>2.7&&l<5&&a.cd[4]<=t){
    const q=tile(a.x+1.55*Math.cos(theta),a.y+1.55*Math.sin(theta),a.z);
    cast(s,a,4,null,q)
   }
  }else{
   a.intent=hunt&&b.kills>=3?'Hunting':l>range?'Closing':'Fighting';
   // The posse presses a boss that runs and closes in from both sides.
   const press=a.posse!=null&&a.posse===b.id&&!s.party;
   if(press){const q=ahead(s,b,l*.4);if(a.c!==1)range-=.9;theta=Math.atan2(q.y-a.y,q.x-a.x)}
   ang=press&&l>range?theta+(l>4?(a.id%3-1)*.35:0):l>range?theta:(!bold||smart&&rank>=2)&&a.c!==1&&l<(press?2.2:smart?3+.4*rank:3)?theta+Math.PI:theta+(a.id%2?1:-1)*1.66;
   if(!smart&&a.c===1&&l>2&&l<4&&a.cd[3]<=t)cast(s,a,3,theta);
   if(!smart&&a.c!==1&&l<2.6&&!bold&&a.cd[3]<=t)cast(s,a,3,ang);
  }
  if(!smart&&!a.beam&&(!avoid||l<3)&&l<(a.c===1?1.83:7.6)&&!(a.next>t)){
   const primed=marked(a,b,t)===2;
   const special=a.cd[1]<=t&&(primed||bold&&Math.random()<.35)&&a.mp>=classes[a.c].skills[1][2]&&!(flee&&a.c===0);
   if(s.party)a.protectedUntil=0;
   cast(s,a,special?1:0,(a.runes?leadAngle(s,a,b,special?1:0):theta)+error*(Math.random()*2-1));
   a.next=t+interval*(.9+Math.random()*.22)
  }
 }else{
  a.intent=low?'Recovering':chase?'Hunting':'Patrolling';
  if(low&&t-a.last>1.3&&!(s.party?.mode==='ctf'&&s.party.flags[1-a.team]?.carrier===a.id)){a.dx=a.dy=0;return}
  if(!s.party&&!chase&&a.z>=0&&(!a.goal||D(a,a.goal)<(smart&&a.detourUntil>t?.42:1)||a.goalUntil<t)){
   a.goal=tile(...patrol[Math.floor(Math.random()*patrol.length)]);
   a.goalUntil=t+8;a.path=null
  }
  if(s.party){partyMove(s,a,objective?.goal,objective?.intent,effort);return}
  if(!a.goal){a.dx=a.dy=0;return}
  if(!a.path||D(a,a.path)<.35||t>a.pathEnd){
   a.path=line(s,a,a.goal)?a.goal:route(s,a,a.goal,chase?2201:500);
   a.pathEnd=t+(chase?1.1:.7);
   if(!a.path){a.goalUntil=0;if(chase)a.path=tile(...patrol[Math.floor(Math.random()*patrol.length)],a.z)}
  }
  const q=a.path||a.goal;
  ang=Math.atan2(q.y-a.y,q.x-a.x)
 }
 if(s.party&&b&&!flee&&objective?.urgent&&objective.goal){partyMove(s,a,objective.goal,objective.intent,effort);return}
 steer(s,a,ang,speed)
}
function steer(s,a,ang,speed){
 // Probe walkable headings so a retreat can turn a corner.
 for(const delta of [0,.62,-.62,1.22,-1.22,1.72,-1.72,Math.PI]){
  let x=Math.cos(ang+delta),y=Math.sin(ang+delta),q={x:a.x+x*.6,y:a.y+y*.6,z:a.z};
  if(open(s,q)&&!safe(q)){a.dx=x*speed;a.dy=y*speed;return}
 }
 a.dx=a.dy=0
}
function partyMove(s,a,goal,intent,effort){
 if(!goal||goal.z!==a.z||D(a,goal)<.35){a.dx=a.dy=0;return}
 const t=s.time,q={x:goal.x,y:goal.y,z:goal.z};
 if(!a.goal||D(a.goal,q)>1.5||t>=a.pathEnd||a.path&&D(a,a.path)<.35){a.goal=q;a.path=line(s,a,q)?q:route(s,a,q);a.pathEnd=t+.7}
 const dest=a.path||q,ang=Math.atan2(dest.y-a.y,dest.x-a.x);a.intent=intent;
 for(const delta of [0,.62,-.62,1.22,-1.22,1.72,-1.72]){const x=Math.cos(ang+delta),y=Math.sin(ang+delta);const p={x:a.x+x*.6,y:a.y+y*.6,z:a.z};if(open(s,p)&&!safe(p)){a.dx=x*effort;a.dy=y*effort;return}}a.dx=a.dy=0;
}
function partyPlan(s,a){
 const t=s.time,m=s.party,base=m.bases[a.team];if(!base||m.winner!=null||m.phase!=='active'){a.dx=a.dy=0;return}
 const friends=s.players.filter(o=>o!==a&&o.hp>0&&o.team===a.team&&same(o,a)),enemies=s.players.filter(o=>o.hp>0&&o.team===1-a.team&&same(o,a)&&!safe(o));
 const hp=a.hp/maxHP(a);
 // Deliberate, occasional support: keep a reserve and do not heal through walls or sanctuary.
 if(t>=(a.nextSupport||0)){a.nextSupport=t+1.4+Math.random()*1.8;
  if(hp>.65&&(a.runes?runeAwake(a,'mending'):a.stock?.[2]>2)&&!(a.runeCD?.[2]>t)&&!a.beam&&!safe(a)&&Math.random()<(a.role==='Veteran'||a.role==='Survivor'?.65:.35)){
   const ally=friends.filter(o=>o.hp/maxHP(o)<.4&&maxHP(o)-o.hp>=34&&!safe(o)&&D(a,o)<5&&sight(s,a,o)).sort((u,v)=>u.hp/maxHP(u)-v.hp/maxHP(v))[0];
   if(ally)useRune(s,a,ally,2,'aim');
  }
 }
 let goal=enemies.sort((u,v)=>D(a,u)-D(a,v))[0]||m.bases[1-a.team],urgent=false,target,intent='Hunting';
 if(m.mode==='ctf'){const own=m.flags[a.team],other=m.flags[1-a.team],carrier=s.players.find(o=>o.id===own.carrier),escort=s.players.find(o=>o.id===other.carrier);
  if(other.carrier===a.id){goal=base;urgent=true;intent='Returning flag'}else if(own.returnAt){goal=own;urgent=true;intent='Recovering flag'}else if(carrier&&a.id%3!==0){goal=carrier;target=carrier;urgent=true;intent='Intercepting'}else if(escort){goal=escort;intent='Escorting'}else if(a.id%3===0&&friends.length>1&&own.carrier==null){goal=base;intent='Defending'}else{goal=other;urgent=true;intent='Capturing flag'}
 }else if(m.mode==='siege'){goal=a.team===1&&m.gate.hp>0?m.gate:m.keep;urgent=a.team===1;intent=a.team===1?'Attacking objective':'Defending keep'}
 else if(hp<.3&&friends.length){goal=friends.sort((u,v)=>D(a,u)-D(a,v))[0];intent='Regrouping'}
 plan(s,a,{goal,urgent,target,intent});
}
function cityBot(s,a,dt){
 if(!(a.think>s.time)){(s.party?partyPlan:plan)(s,a);a.think=s.time+(smartCity(s)?[.165,.129,.097,.076][botRank(s,a)]+Math.random()*.025:.105+Math.random()*.055)}
 movement(s,a,a.dx||0,a.dy||0,dt)
}

// Shield Bash: a shot that meets the raised shield flies back and belongs to the Knight from then on.
function reflect(s,b,q){
 fx(s,q,'ring','#ffb560',.8,.3,lit(b,{effect:'Shield Bash'}));
 Object.assign(q,{id:b.id,angle:q.angle+Math.PI,end:s.time+.7,turned:1,...(q.pierced?{pierced:[]}:{}),...(q.spell==='Spear Throw'?{free:1}:{})});delete q.tier
}
// ---------------------------------------------------------------- GOD WAR v21: two sides, three sun shrines
// City rules with teams. Everyone starts Ascended. Three gods each, after that you return as a mortal.
const war=Object.freeze({side:6,gods:3,last:480,goal:600,r:2.4,take:4,wait:6,shift:75,warn:6,
 spots:{
  bridge:[[23,15],[23,25],[23,5],[23,36]],
  roof:[[30.5,22.5,1],[15.5,34.5,1],[29.5,33.5,1],[7.5,7.5,1],[39.5,11.5,1]],
  tunnel:[[19.5,16.5,-1],[30.5,25.5,-1],[24.5,36.5,-1],[19.5,33.5,-1]]},
 gates:[[[5.5,12.5],[6.5,16.5],[3.5,18],[7.5,14]],[[41.5,17.5],[38.5,16.5],[43.5,18.5],[40.5,14.8]]]});
const fielded=(s,team)=>s.players.filter(a=>a.team===team);
function warCreate(hero){
 const s=create();s.players=[];s.botMode="Elite";repair(s);s.loot=[];
 s.war={phase:'ready',start:3,end:3+war.last,score:[0,0],kills:[0,0],shrines:[],bag:{bridge:[],roof:[],tunnel:[]},n:0};
 // Two of every class on each side. One Mage per side is the healer.
 const need=[[0,0,1,1,2,2],[0,0,1,1,2,2]],names='Rook,Aster,Vale,Nyx,Ember,Onyx,Sol,Flint,Briar,Fen,Skye,Thorn'.split(',');
 const human=spawn(s,hero.id,hero.c,hero.name,false,0);human.runes=runeSet(hero.c,hero.runes);if(hero.c===0)human.school=hero.school===1?1:0;human.team=0;human.soul??='war';
 need[0].splice(need[0].indexOf(hero.c),1);
 let id=0;for(const team of [0,1])need[team].forEach((c,i)=>{
  const a=spawn(s,id,c,names[id],true,team);id++;a.team=team;armBot(a);
  if(c===0&&i===need[team].indexOf(0))medic(a);
 });
 for(const a of s.players){a.godsLeft=war.gods;enlist(s,a)}
 for(const kind of ['bridge','roof','tunnel'])light(s,kind,3+war.shift*({bridge:.7,roof:1,tunnel:1.3})[kind]);
 return s
}
function medic(a){a.medic=true;grantRunes(a,['mending','radiance','lifelink'])}
// A god as he would come out of the city: level, choices, gear and a relic.
function enlist(s,a){
 const mortal=a.godsLeft<=0,gate=war.gates[a.team];
 let q=null;for(let i=0;i<30&&!q;i++){const g=gate[Math.floor(Math.random()*gate.length)],v={x:g[0]+(Math.random()-.5)*2,y:g[1]+(Math.random()-.5)*2,z:0};if(open(s,v,.3)&&!safe(v)&&!home(v)&&!s.players.some(o=>o!==a&&o.hp>0&&same(o,v)&&D(o,v)<.7))q=v}
 Object.assign(a,q||{x:gate[0][0],y:gate[0][1],z:0});
 a.gearBag??=[];a.kills=0;
 if(mortal){lift(a,10);a.kills=12}
 for(const slot of ['weapon','shield']){
  const best=gearCatalog.filter(g=>g.c===a.c&&g.slot===slot&&g.rarity===3)[a.id%2]||gearCatalog.find(g=>g.c===a.c&&g.slot===slot&&g.rarity===3);
  if(best){if(!a.gearBag.includes(best.id))a.gearBag.push(best.id);a.forged={...a.forged,[slot]:best.id};a.gearClaimed=[1,2,3,4];a.gear={...(a.gear||{}),[slot]:best.id}}
 }
 if(!gearById.get(a.gear?.relic)){
  const pool=a.medic||a.runes.includes('radiance')||a.runes.includes('lifelink')?['relic-chalice']:['relic-ring','relic-glass','relic-coal','relic-heart','relic-feather'].filter(id=>id!=='relic-coal'||a.c!==1);
  const id=pool[Math.floor(Math.random()*pool.length)];a.gearBag.push(id);a.gear={...a.gear,relic:id}
 }
 if(!mortal)ordain(s,a,25);
 a.survival??=a.id%2;a.special??=a.id%2;a.mobility??=(a.id>>1)%2;
 for(let k=0,i=0;a.choices>0&&k<40;k++,i=(i+1)%4)invest(a,i);a.choices=0;
 if(a.level>=promotionLevel&&!a.promotion)promote(s,a,(promotable(a)||[])[a.id%2]);
 a.hp=maxHP(a);a.mp=maxMP(a);a.wrathAt=s.time+12;a.protectedUntil=s.time+3;a.angle=a.team?Math.PI:0;a.woke=true
}
// Next god, or a mortal when they are used up. Same fighter, new life, own score stays.
function muster2(s,a,c=a.c){
 const keep={team:a.team,godsLeft:Math.max(0,a.godsLeft-1),medic:a.medic,role:a.role,tally:a.tally,stats:a.stats},was=a.runes,gear=a.gearBag?.filter(id=>gearById.get(id)?.slot==='relic')||[],worn=a.gear?.relic,runesFor=a.nextRunes;
 s.players=s.players.filter(o=>o!==a);forget(s,a.id);
 const b=spawn(s,a.id,c,a.name,a.bot,a.team);Object.assign(b,keep);b.soul=a.soul;
 b.gearBag=[...(b.gearBag||[]),...gear];if(worn&&gear.includes(worn))b.gear={...(b.gear||{}),relic:worn};
 if(b.bot){if(b.medic)medic(b);else armBot(b)}else grantRunes(b,c===a.c?was:runesFor||runeDefaults[c],a.nextSchool??a.school??0);
 enlist(s,b);return b
}
function light(s,kind,until){
 const m=s.war,bag=m.bag[kind];if(!bag.length)bag.push(...war.spots[kind].map((_,i)=>[Math.random(),i]).sort((u,v)=>u[0]-v[0]).map(q=>q[1]));
 const old=m.shrines.find(q=>q.kind===kind);let i=bag.shift();if(old&&old.spot===i&&bag.length){bag.push(i);i=bag.shift()}
 const [x,y,z=0]=war.spots[kind][i],value=m.n>2&&!m.shrines.some(q=>q!==old&&q.value===2)&&Math.random()<.4?2:1;m.n++;
 const q={id:m.n,kind,spot:i,x,y,z,value,owner:null,hold:0,by:null,open:+(s.time+(old?war.warn:0)).toFixed(2),until:+until.toFixed(2)};
 if(old)m.shrines[m.shrines.indexOf(old)]=q;else m.shrines.push(q);
 fx(s,q,'ring','#ffe08a',war.r,1.2,{effect:'Shrine'})
}
function warTick(s,dt){
 const m=s.war,t=s.time;
 if(m.phase==='ready'&&t>=m.start)m.phase='on';
 if(m.phase!=='on')return;
 for(const q of m.shrines){
  if(t>=q.until){light(s,q.kind,t+war.warn+war.shift);continue}
  if(t<q.open)continue;
  const near=[0,1].map(k=>s.players.filter(a=>a.hp>0&&a.team===k&&same(a,q)&&D(a,q)<=war.r).length),lead=near[0]===near[1]?null:near[0]>near[1]?0:1;
  q.near=near;
  // More people means faster, but never faster than two.
  const pull=lead==null?0:Math.min(2,Math.abs(near[0]-near[1]))/war.take*.75;
  if(lead!=null&&q.owner!==lead){
   if(q.by!==lead){q.hold-=pull*dt*1.5;if(q.hold<=0){q.hold=0;q.by=lead;if(q.owner!=null){q.owner=null}}}
   else{q.hold+=pull*dt;if(q.hold>=1){q.hold=1;q.owner=lead;m.taken=(m.taken||0)+1;fx(s,q,'ring',lead?'#ff7a6b':'#7ab8ff',war.r+.6,1,{effect:'Shrine Taken',team:lead});
    for(const a of s.players)if(a.team===lead&&a.hp>0&&same(a,q)&&D(a,q)<=war.r){a.tally??={};a.tally.shrines=(a.tally.shrines||0)+1}}}
  }else if(lead!=null&&q.hold<1)q.hold=Math.min(1,q.hold+pull*dt);
  if(q.owner!=null)m.score[q.owner]+=q.value*dt
 }
 for(const a of [...s.players])if(a.hp<=0&&a.dead<=t&&(a.bot||a.ready||a.dead+6<=t))muster2(s,a,a.bot?a.c:a.nextClass??a.c);
 if(!(m.think>t)){m.think=t+.8;command(s,0);command(s,1)}
 const top=m.score[0]>=war.goal||m.score[1]>=war.goal;
 if(top||t>=m.end){m.phase='over';m.winner=m.score[0]===m.score[1]?null:m.score[0]>m.score[1]?0:1;m.overAt=t}
}
// ---------------------------------------------------------------- LAST LIGHT v34: a free-for-all about places, not about kills
// The sun falls. Its last light comes up in three moving places. A place throws out pieces of light; whoever walks over one has it.
// Nobody has to stand still: a mage circles, a knight charges in, a paladin shoots whoever goes for it.
// You carry what you gather, everybody sees it, and it lies on the ground when you die. a.light is the truth;
// a.kills follows it, so names, hunters and Ascension of the city work on light here. Real kills are in a.tally.
const sunRules=Object.freeze({feat:Object.freeze([3,15]),need:25,cap:999,r:2.4,every:3.7,fly:.9,from:1.7,reach:5.4,stays:14,store:9,extra:8,last:55,warn:7,back:5,near:5.5,secret:10,kill:1,level:4,steps:[5,10,15,20],keep:.5,lies:30,grab:.95,
 // A god burns his light. The longer he rules, the faster it goes: every reign ends.
 burn:.35,faster:60,
 // The first minute is his: no light burns and he takes far less damage. Then that fades, until the city gets him.
 calm:60,armour:.35,fade:90,
 // Eight minutes without a god: the places give more and more, however few people there are.
 patience:480,rise:90,most:2});
// How much of the armour of a new god is left, 1 to 0.
const sunStrong=(s,a)=>a.lit&&a.ascended?clamp(1-(s.time-a.ascended.at-sunRules.calm)/sunRules.fade,0,1):0;
function sunCreate(hero,botMode='Mixed'){
 const s=create();repair(s);s.botMode=smartCity({botMode})?botMode:'Mixed';s.loot=[];
 s.sun={places:[],drops:[],bag:{bridge:[],roof:[],tunnel:[]},n:0,pool:0,gods:0,first:null,since:0,help:0,reigns:[]};
 // Fourteen in the city, the person included: he takes the place of a bot of his own class.
 const out=s.players.filter(a=>a.c===hero.c).at(-1);s.players=s.players.filter(a=>a!==out);delete s.reserves;
 for(const a of s.players)sunKit(s,a);
 const h=spawn(s,hero.id,hero.c,hero.name,false,2);grantRunes(h,hero.runes||(hero.c===2?lightPaladin:runeDefaults[hero.c]),hero.school===1?1:0);h.tree=growTree(hero.tree);sunKit(s,h,hero.charm,hero.charmHome);
 ['bridge','roof','tunnel'].forEach((kind,i)=>sunPlace(s,kind,3+i*9,i*8));
 return s
}
// What somebody did: a.deeds in this life, a.tally in this whole visit. Light has three sources: `fought` (a kill, or what fell from
// somebody you helped to kill), `street` (thrown out by a place) and `stolen` (what others fought for).
function deed(a,k,n=1){for(const q of [a.deeds??={},a.tally])q[k]=+((q[k]||0)+n).toFixed(2)}
// Everybody starts the same: a full kit with all three runes awake. Only light makes a difference.
function sunKit(s,a,charm,home){
 a.deeds={};
 a.lit=true;a.light=0;a.gave={};a.kills=0;a.peak=0;a.stepped=0;a.awake=true;a.level=sunRules.level;a.xp=25*(a.level-1)*(a.level+2);sunForget(a);a.gold=0;a.gearClaimed=[1,2,3,4];
 if(a.bot){sunWay(a);sunArm(a)}
 a.tally??={kills:0,deaths:0,gods:0,best:0,taken:0};
 if(a.bot&&a.tally.banked>0){a.tally.banked--;charm=anyOf(rareCharms)}wearCharm(a,charm||(a.bot?anyOf(plainCharms):'wind'),a.bot?anyOf(plainCharms):home);a.hp=maxHP(a);a.mp=maxMP(a);if(a.runes){a.runeStep=0;a.woke=true}
}
// Back in the same city after a death: same fighter, no light.
function sunBack(s,id,c,runes,school,tree,charm,home){
 const old=s.players.find(a=>a.id===id);if(!old||old.hp>0)return old;
 s.players=s.players.filter(a=>a!==old);forget(s,id);
 const a=spawn(s,id,c??old.c,old.name,old.bot,old.bot?0:2);a.tally=old.tally;a.soul=old.soul;if(old.way)a.way=old.way;a.tree=tree?growTree(tree):old.tree;
 if(a.bot)Object.assign(a,sunStart(s,a));else{grantRunes(a,runes||(c===2&&old.c!==2?lightPaladin:old.runes),school??old.school??0)}
 sunKit(s,a,charm,home);if(old.killerId!=null)a.slayer=old.killerId;
 if(old.ember){const n=a.tally.taken;sunGive(s,a,1);a.tally.taken=n}
 return a
}
function sunPlace(s,kind,open,more=0){
 const m=s.sun,w=sunRules,bag=m.bag[kind];if(!bag.length)bag.push(...war.spots[kind].map((_,i)=>[Math.random(),i]).sort((u,v)=>u[0]-v[0]).map(q=>q[1]));
 const old=m.places.find(q=>q.kind===kind);let i=bag.shift();if(old&&old.spot===i&&bag.length){bag.push(i);i=bag.shift()}
 // Half of what the dead carried comes back here: that place is brighter.
 const add=Math.min(w.extra,Math.floor(m.pool)),[x,y,z=0]=war.spots[kind][i];m.pool-=add;m.n++;
 const q={id:m.n,kind,x,y,z,spot:i,left:w.store+add,full:w.store+add,bright:add>=4,open:+(s.time+open).toFixed(2),until:+(s.time+open+w.last+more).toFixed(2),next:+(s.time+open).toFixed(2),in:0};
 if(old)m.places[m.places.indexOf(old)]=q;else m.places.push(q);
 fx(s,q,'ring','#ffe08a',w.r,1.2,{effect:'Shrine'})
}
// Where a piece comes down: a few steps away, on ground you can walk to from the place.
function sunLand(s,q){
 const w=sunRules;
 for(let i=0;i<30;i++){const v=Math.random()*Math.PI*2,r=w.from+Math.random()*(w.reach-w.from),o={x:q.x+Math.cos(v)*r,y:q.y+Math.sin(v)*r,z:q.z};if(open(s,o)&&!safe(o)&&line(s,q,o)&&!(home(o)&&treads(home(o),o.z).some(u=>D(u,o)<1.2)))return o}
 return {x:q.x,y:q.y,z:q.z}
}
// Who died comes back far from the light: the winner has a moment.
function sunStart(s,a){
 let best={x:a.x,y:a.y,z:a.z},top=-1;
 for(let i=0;i<40;i++){const q={...tile(Math.random()*W,Math.random()*H),z:0};if(!open(s,q)||safe(q))continue;
  const v=Math.min(18,...s.sun.places.map(o=>D(o,q)))+Math.min(7,...s.players.filter(o=>o!==a&&o.hp>0&&!o.z).map(o=>D(o,q)));if(v>top){top=v;best=q}}
 return best
}
function sunGive(s,a,n){
 const w=sunRules,k0=a.kills;a.light=clamp(a.light+n,0,w.cap);const k=Math.floor(a.light+1e-6);
 if(k!==k0)resize(a,()=>a.kills=k);
 a.peak=Math.max(a.peak||0,k);a.tally.best=Math.max(a.tally.best,k);if(n>0)a.tally.taken=+(a.tally.taken+n).toFixed(2);
 if(n<=0)return;
 while(a.stepped<w.steps.length&&k>=w.steps[a.stepped]){a.stepped++;a.choices++;fx(s,a,'progress','#ffe099',1.4,1.25,{text:a.bot||sunRoute(a)>=0?'':'CHOOSE AN UPGRADE'});}
 sunFollow(s,a);
 if(k>k0&&!a.ascended){
  if(k0<10&&k>=10)omen(s,'champion',a);if(k0<15&&k>=15)omen(s,'legend',a);
  if(k>=w.need){a.light=Math.max(a.light,w.need);ascend(s,a);deed(a,'gods');feat(s,a);a.reign=0;s.sun.gods++;s.sun.first??=+s.time.toFixed(1)}
 }
}
// The god's light is gone: a mortal again, alive, with nothing.
function sunset(s,a){
 sunReign(s,a,'burned out');
 resize(a,()=>{delete a.ascended;wakeCharm(a);a.kills=0;a.light=0;sunForget(a);a.stepped=0;if(a.walls)a.walls.n=Math.min(a.walls.n,craft.walls.max-1)});a.runeStep=0;a.hunters={};a.hp=Math.min(a.hp,maxHP(a));
 for(const o of s.players)if(o.posse===a.id)delete o.posse;
 omen(s,'sunset',a);fx(s,a,'ring','#ffcf6a',4,1.6,{effect:'Godfall',n:1,c:a.c})
}
// Every reign counts, also of a bot: how long, and how it ended.
function sunReign(s,a,end){s.sun.reigns.push({n:++s.sun.n,id:a.id,name:a.name,c:a.c,bot:!!a.bot,secs:+(s.time-a.ascended.at).toFixed(1),light:Math.floor(a.peak||0),end});a.ruled=+(s.time-a.ascended.at).toFixed(1)}
function sunFall(s,a,b,hits){
 const m=s.sun,t=s.time,n=Math.floor(b.light+1e-6),moved=n>0?1:0,lies=Math.ceil((n-moved)*sunRules.keep),god=!!b.ascended;
 deed(a,'kills');feat(s,a);if(a.ascended){deed(a,'godKills');a.reign=(a.reign||0)+1}if(god)deed(a,'godsSlain');fortune(s,a,b);for(const [o] of hits)if(o!==a)deed(o,'assists');b.tally.deaths++;b.lost=n;b.left=lies;m.pool+=n-moved-lies;
 if(perk(b,'ember')&&n>=10&&m.pool>=1){b.ember=1;m.pool--}
 for(const [o] of hits)if(o!==a&&perk(o,'spoils')&&o.cd[3]>t)o.cd[3]=t+(o.cd[3]-t)*(1-.04*perk(o,'spoils'));
 if(a.lit&&a.tree&&a.hp>0){giveMana(a,2*perk(a,'bane')+(a.slayer===b.id?5*perk(a,'grudge'):0));if(a.walls&&perk(a,'trophy')){a.walls.at-=.4*perk(a,'trophy');if(wallCharges(a,t).n)a.cd[4]=Math.min(a.cd[4],t+craft.walls.gap)}}if(a.slayer===b.id)delete a.slayer;
 if(lies)m.drops.push({id:++m.n,x:b.x,y:b.y,z:b.z,n:lies,had:n,hit:[a.id,...hits.map(q=>q[0].id)],...(god?{god:1}:{}),from:b.name,at:+t.toFixed(2),end:t+sunRules.lies});
 if(god)sunReign(s,b,a.name);
 if(god)omen(s,'fall',b,{killer:a.name,killerId:a.id,pot:0,solo:hits.length===1,shares:[],lies});
 if(god)fx(s,b,'ring','#ffcf6a',4,1.6,{effect:'Godfall',n:1,c:b.c});
 for(const o of s.players){delete o.marks[b.id];if(o.focus===b.id)o.focus=null;if(o.posse===b.id)delete o.posse}
 b.dead=t+sunRules.back-.05*perk(b,'dawn')-.2*perk(b,'stream');fx(s,b,'ring','#ffc061',1.25);
 s.feed.unshift({t,k:a.name,b:b.name});s.feed.length=Math.min(5,s.feed.length);
 for(const [o] of hits)if(!o.bot)notice(s,o,(o===a?'Kill':'Assist')+(o===a?' '+a.deeds.kills:'')+' · '+b.name+(n?' had '+n+' light':'')+(o===a?' · +1 light':'')+(lies?' · '+lies+' on the ground':''));
 if(a.runes)triumph(s,a,null);
 // Every kill is worth one light, straight to whoever made it: from the fallen, or from the city if there was nothing to take.
 if(a.hp>0){if(moved)a.gave[b.name]=(a.gave[b.name]||0)+1;deed(a,'fought',sunRules.kill);sunGive(s,a,sunRules.kill)}
}
function sunTick(s,dt){
 const m=s.sun,t=s.time,w=sunRules;
 if(s.players.some(a=>a.ascended&&a.hp>0))m.since=t;
 m.help=clamp((t-m.since-w.patience)/w.rise,0,w.most);
 for(const a of [...s.players])if(a.hp<=0&&a.bot&&a.dead<=t)sunBack(s,a.id);
 const living=s.players.filter(a=>a.hp>0);
 for(const q of m.places){
  if(t<q.open)continue;
  if(t>=q.until||q.left<1){m.pool+=q.left*.5;sunPlace(s,q.kind,w.warn);continue}
  q.in=living.filter(a=>same(a,q)&&D(a,q)<=w.near).length;
  if(t>=q.next){const n=q.bright&&q.left>=2?2:1,to=sunLand(s,q);q.next=t+w.every/(1+m.help*.5);q.left-=n;
   m.drops.push({id:++m.n,...to,n:n+Math.floor(m.help),spark:true,fx:q.x,fy:q.y,at:+t.toFixed(2),lands:t+w.fly,end:t+w.fly+w.stays})}
 }
 m.drops=m.drops.filter(q=>{
  if(q.end<=t){m.pool+=q.n;return false}
  if(t<(q.lands??q.at+.5))return true;
  const a=living.filter(a=>same(a,q)&&D(a,q)<w.grab+.02*perk(a,'grasp')+.04*perk(a,'lode')).sort((u,v)=>D(u,q)-D(v,q))[0];if(!a)return true;
  if(a.tree){a.glintAt=t;if(perk(a,'warm'))recovery(s,a,.005*perk(a,'warm'));giveMana(a,q.from?q.from!==a.name?2*perk(a,'glean'):0:perk(a,'opening'));
   if(perk(a,'spare')){a.spare=(a.spare||0)+q.n;const each=perk(a,'spare')>1?30:40;if(a.spare>=each&&m.pool>=1){a.spare-=each;m.pool--;q.n++}}}
  if(q.from&&q.from!==a.name)a.gave[q.from]=(a.gave[q.from]||0)+q.n;
  if(q.spark||!q.from)deed(a,'street',q.n);else if(q.from!==a.name)deed(a,q.hit?.includes(a.id)?'fought':'stolen',q.n);
  sunGive(s,a,q.n);fx(s,a,'ring','#ffd36a',q.spark?1:1.7,q.spark?.35:.6);if(!a.bot)notice(s,a,'+'+q.n+' light');return false
 });
 for(const a of living)a.fresh=young(s,a);
 for(const a of living)if(a.ascended){
  deed(a,'godTime',dt);
  const q=t-a.ascended.at-w.calm;a.burn=q<0?0:w.burn*(1+q/w.faster);if(a.burn)sunGive(s,a,-a.burn*dt);if(a.light<=0)sunset(s,a)
 }
}
// What another fighter is worth to a bot: the light he carries, or that he stands where the bot wants to be.
function sunWorth(s,a,o){
 const q=a.sunGoal,n=lightSeen(o);return (lurks(a)?(1-o.hp/maxHP(o))*8-company(s,a,o)*2.5:0)+Math.min(16,n*.6)+n*.5*(1-o.hp/maxHP(o))+(q&&same(o,q)&&D(o,q)<2.5?3:0)
}
// Rich and close: worth more than any place. A wounded one is worth following far.
// A spot at the edge of a crowded place, on the side where he already is, away from everybody.
function edgeOf(s,a,q){
 const own=Math.atan2(a.y-q.y,a.x-q.x);let best=null,top=-99;
 if(q.z)return null;
 for(let k=0;k<8;k++){const ang=own+k*Math.PI/4,e={x:q.x+Math.cos(ang)*7,y:q.y+Math.sin(ang)*7,z:q.z};if(!open(s,e)||safe(e))continue;
  const v=Math.min(6,...s.players.filter(o=>o!==a&&o.hp>0&&same(o,e)).map(o=>D(o,e)))-Math.min(k,8-k)*.8;if(v>top){top=v;best=e}}
 return best
}
function sunHot(s,a,o){if(a.role==='Holder'&&!a.ascended&&a.sunGoal?.key[0]==='p'&&!(o.hp<.4*maxHP(o)&&D(a,o)<4.5))return false;const n=lightSeen(o);return !!o.ascended?a.posse===o.id||!!a.ascended:n>=4&&n*(1.4-o.hp/maxHP(o))>=D(a,o)*.55}
// The Lurker (owner's own way to stay alive): at the edge of the fight, one enemy at a time, away as soon as a second one comes,
// back when they are busy with each other. Close to god he goes for the last pieces himself.
const lurks=a=>a.role==='Lurker'&&!a.ascended&&a.posse==null&&(a.light||0)<sunRules.need-4;
const company=(s,a,o,r=5)=>s.players.filter(u=>u!==a&&u!==o&&u.hp>0&&same(u,o)&&D(u,o)<r).length;
// Two at him, or one more on the way. A beginner sees it late, and nobody lets a nearly dead one go.
function cornered(s,a,b,visible,rank){
 if(!lurks(a))return false;
 const t=s.time,on=visible.filter(o=>D(o,a)<6&&((a.hits[o.id]||[]).some(q=>q[0]>t-3)||o.prey===a.id||!o.bot&&o.focus===a.id)).length;
 if(b&&b.hp<.2*maxHP(b)&&D(a,b)<6&&a.hp>.35*maxHP(a))return false;
 return on>=(rank?2:3)
}
// Where to go now, and whom to leave alone. Bots do not fight strangers without light who are not in the way.
function sunCare(s,a,visible){
 const m=s.sun,t=s.time,w=sunRules;
 if(!(a.sunThink>t)){
  a.sunThink=t+.5+Math.random()*.3;
  const rich=a.light||0,hp=a.hp/maxHP(a),far=q=>D(a,q)+(a.z===q.z?0:a.z===-1||q.z===-1?9:3),bold=a.role==='Berserker'||a.role==='Hunter'||!!a.ascended,lurk=lurks(a),holder=a.role==='Holder'&&!a.ascended;
  let best=null,top=1;
  const offer=(q,key,v,r)=>{v+=key===a.sunGoal?.key?3:0;if(v>top){top=v;best={x:q.x,y:q.y,z:q.z,key,r}}};
  for(const q of m.drops){const d=far(q);if(d/3.6>q.end-t)continue;
   const first=s.players.some(o=>o!==a&&o.hp>0&&same(o,q)&&D(o,q)<d-1);offer(q,'d'+q.id,q.spark?6+q.n*3-d*(first?1.6:1):7+q.n*1.5-d*.7,.3)}
  for(const q of m.places){
   const d=far(q),soon=Math.max(0,q.open-t),reach=Math.max(d/3.6,soon),light=Math.min(q.left,Math.max(0,q.until-t-reach)/w.every*(q.bright?2:1));
   const foes=s.players.filter(o=>o!==a&&o.hp>0&&same(o,q)&&D(o,q)<5),worst=foes.some(o=>o.ascended);
   // Lurkers wait seven steps outside a crowded place, Holders love it, a roof most of all.
   if(lurk&&foes.length>1){const e=edgeOf(s,a,q);if(e)offer(e,'e'+q.id,Math.min(12,light)+4-far(e)*.5,2.5);continue}
   offer(q,'p'+q.id,(holder?5+(q.z>0?4:0)+(foes.length<4?foes.length*1.2:0):0)+Math.min(12,light)+7-d*.5-Math.max(0,soon-d/3.6)*.6-(foes.length*(bold?.8:2)+(worst&&!a.ascended?7:0))*(hp<.6?1.8:1)-(rich>=15&&!a.ascended?foes.length*1.5:0)+((a.id*7+q.id*5)%9)*.6,2.6)
  }
  // Everybody sees the glow. Two or three follow the same man, the others keep to the light.
  for(const o of s.players)if(o!==a&&o.hp>0&&o.light>=5&&hp>.5&&far(o)<17&&!safe(o)&&!(o.ascended&&a.posse!==o.id)){
   const after=s.players.filter(u=>u!==a&&u!==o&&u.bot&&u.hp>0&&u.sunGoal?.key==='h'+o.id).length;
   offer(o,'h'+o.id,4+lightSeen(o)*(.55+.75*(1-o.hp/maxHP(o)))-far(o)*.6+(bold?3:0)-Math.max(0,after-1)*4,1)
  }
  // Somebody alone is worth a walk, even without light: a kill is always one light.
  if(lurk&&hp>.5)for(const o of s.players)if(o!==a&&o.hp>0&&!o.ascended&&!safe(o)&&!o.arrive&&far(o)<16&&!company(s,a,o,4)){
   offer(o,'h'+o.id,8+lightSeen(o)*.6+6*(1-o.hp/maxHP(o))-far(o)*.45,1)}
  if(a.posse!=null&&!a.ascended&&rich<15)best=null;
  if(best){const k=a.id%6,ring=best.key[0]==='p'?1.7:0,q={...best,x:best.x+Math.cos(k*1.05)*ring,y:best.y+Math.sin(k*1.05)*ring};a.sunGoal=open(s,q)?q:best}else a.sunGoal=null
 }
 const q=a.sunGoal;
 for(let i=visible.length;i--;){const o=visible[i];if(o.light>=3||lurks(a)&&!company(s,a,o)||o.ascended||a.posse===o.id||D(a,o)<2.2||q&&same(o,q)&&D(o,q)<4.5||(a.hits[o.id]||[]).some(h=>h[0]>t-4))continue;visible.splice(i,1)}
}

// ---- The captain of a side. Every fighter gets one place to be; how he fights there is his own business.
function command(s,team){
 const m=s.war,t=s.time,own=fielded(s,team).filter(a=>a.hp>0),foe=fielded(s,1-team).filter(a=>a.hp>0);
 const far=(a,q)=>D(a,q)+(a.z===q.z?0:a.z===-1||q.z===-1?9:7),at=(list,q,r)=>list.filter(a=>same(a,q)&&D(a,q)<r).length;
 const goals=m.shrines.map(q=>{
  const mine=q.owner===team,soon=q.open>t,left=q.until-Math.max(t,q.open),threat=at(foe,q,7);
  let want=mine?Math.max(1,threat+(threat?1:0)):Math.max(2,threat+1);if(q.value===2)want++;
  return {q,mine,threat,want:Math.min(5,want),worth:(q.value===2?16:8)*(left<8?.3:1)*(mine&&!threat?.7:1)+(q.owner===1-team?3:0)-(soon&&q.open-t>5?2:0),n:0}
 });
 // People count as well: the captain leaves room for what they already do.
 for(const a of own.filter(a=>!a.bot)){const g=goals.slice().sort((u,v)=>far(a,u.q)-far(a,v.q))[0];if(g&&far(a,g.q)<8)g.n++}
 const bots=own.filter(a=>a.bot&&!a.medic).sort((u,v)=>u.id-v.id);
 for(const a of bots){
  let best=null,top=-Infinity;
  for(const g of goals){
   const missing=g.want-g.n,v=g.worth+(missing>0?5:-7*(1-missing))-far(a,g.q)*.45+(a.orders?.id===g.q.id?5:0);
   if(v>top){top=v;best=g}
  }
  if(!best)continue;best.n++;
  const k=a.id%6,ring=best.q.z===1?.9:1.25;
  a.orders={id:best.q.id,x:best.q.x+Math.cos(k*1.05)*ring,y:best.q.y+Math.sin(k*1.05)*ring*.8,z:best.q.z,r:best.threat?3.6:1.7,cx:best.q.x,cy:best.q.y};
  if(!open(s,a.orders))Object.assign(a.orders,{x:best.q.x,y:best.q.y});
  // Alone against a crowd: wait for the others a little outside, they are on their way.
  const here=at(own,best.q,8);
  a.orders.hold=far(a,best.q)>5&&far(a,best.q)<11&&best.threat>=here+2&&bots.some(o=>o!==a&&o.orders?.id===best.q.id)&&!(a.held>t+3)
 }
 // The healer goes with whoever needs him most: many friends, much damage, not too far.
 for(const a of own.filter(a=>a.bot&&a.medic)){
  let best=null,top=-Infinity;
  for(const o of own)if(o!==a){
   const crowd=own.filter(u=>u!==a&&u!==o&&same(u,o)&&D(u,o)<5).length,v=(1-o.hp/maxHP(o))*9+crowd*2.2-far(a,o)*.4+(foe.some(u=>same(u,o)&&D(u,o)<7)?3:0)+(a.ward2===o.id?2:0);
   if(v>top){top=v;best=o}
  }
  if(!best){a.orders=null;continue}
  a.ward2=best.id;const danger=foe.filter(o=>same(o,best)).sort((u,v)=>D(best,u)-D(best,v))[0],ang=danger?Math.atan2(best.y-danger.y,best.x-danger.x):a.id;
  const spot={x:best.x+Math.cos(ang)*2.6,y:best.y+Math.sin(ang)*2.6,z:best.z};
  a.orders={id:'ally'+best.id,...(open(s,spot)&&line(s,best,spot)?spot:{x:best.x,y:best.y,z:best.z}),r:2.2}
 }
 // One name is called. Everybody who can see him helps on the same target.
 let call=null,top=1;for(const o of foe){const v=own.filter(a=>same(a,o)&&D(a,o)<8).length*1.2+(1-o.hp/maxHP(o))*4+(o.medic||o.runes?.includes('radiance')?1.6:0);if(v>top){top=v;call=o}}
 (m.call??=[null,null])[team]=call?.id??null
}
// Where a fighter with orders walks: to his place, or to the healer when he is badly hurt.
function wayTo(s,a){
 const q=a.orders;if(!q)return null;
 if(!a.medic&&a.hp<maxHP(a)*.4){
  const o=fielded(s,a.team).find(o=>o!==a&&o.medic&&o.hp>0&&D(o,a)+(same(o,a)?0:9)<16);if(o)return {x:o.x,y:o.y,z:o.z,r:3}
 }
 if(q.hold)return {x:a.x,y:a.y,z:a.z,r:1};
 return q
}
// The friend who needs it most. Yourself, unless he is clearly worse off.
function kindest(s,a,r=6){
 let best=a,low=a.hp/maxHP(a)-.08;
 for(const o of s.players)if(o!==a&&o.hp>0&&o.hp<maxHP(o)&&allied(a,o)&&same(a,o)&&!safe(o)&&D(a,o)<=r&&o.hp/maxHP(o)<low&&sight(s,a,o)){low=o.hp/maxHP(o);best=o}
 return best
}
// What a bot does for his side before he thinks about himself.
function aid(s,a,visible){
 const t=s.time;if(a.team==null||a.beam||a.actionAt>t||safe(a))return false;
 const hurt=kindest(s,a),low=hurt.hp/maxHP(hurt),ready=id=>a.runes?.includes(id)&&runeAwake(a,id)&&runeReady(a,id)<=t&&a.mp>=runeBook[id].mana,done=()=>{a.actionAt=t+.3;return true};
 const many=s.players.filter(o=>o.hp>0&&allied(a,o)&&same(a,o)&&D(a,o)<=craft.radiance.r[runeTier(a,'radiance')]&&o.hp<maxHP(o)*.8).length+(a.hp<maxHP(a)*.8?1:0);
 if(ready('radiance')&&(many>=2||many&&low<.45)){castRune(s,a,a,'radiance');return done()}
 if(ready('mending')&&low<(a.medic?.8:.55)&&(a.medic||hurt!==a||low<.4)){castRune(s,a,hurt,'mending');return done()}
 if(ready('lifelink')&&visible.length&&low<.85){castRune(s,a,a,'lifelink');return done()}
 if(a.c!==1&&low<(a.medic?.85:.6)&&!(a.cd[2]>t)&&a.mp>=classes[a.c].skills[2][2]){cast(s,a,2);return done()}
 return false
}
function radiance(s,a,q,g){
 const w=craft.radiance;shine(s,a,g);if(g>=3){later(s,a,'shine',1);later(s,a,'shine',2)}
 return true
}
function shine(s,a,g,part=1){
 const w=craft.radiance,r=w.r[g];
 for(const o of s.players)if(o.hp>0&&(o===a||allied(a,o)&&same(a,o)&&D(a,o)<=r)){
  if(g>=2){delete o.poison;delete o.burn;o.slow=o.chill=0;o.frostMark={}}
  heal(s,o,w.n*part*(o===a&&a.ascended?craft.godheal:1),'rune',a);if(o!==a)fx(s,a,'beam','#ffeeb0',D(a,o),.35,lit(a,{effect:'Radiance',angle:Math.atan2(o.y-a.y,o.x-a.x),to:o.id}))
 }
 fx(s,a,'ring','#ffeeb0',r,.7,lit(a,{effect:'Radiance'}))
}
function lifelink(s,a,q,g){
 a.link={until:s.time+craft.lifelink.last[g],tier:g};fx(s,a,'ring','#9dffc4',1.5,.6,lit(a,{effect:'Lifelink'}));return true
}
function share(s,a,v){
 const w=craft.lifelink,g=a.link.tier,n=v*w.share,friends=s.players.filter(o=>o!==a&&o.hp>0&&o.hp<maxHP(o)&&allied(a,o)&&same(a,o)&&D(a,o)<=w.r).sort((u,v)=>u.hp/maxHP(u)-v.hp/maxHP(v));
 const list=g>=3?friends:friends.slice(0,1);
 for(const o of list){heal(s,o,n/Math.max(1,list.length)*(g>=3?1.5:1),'rune',a);if(!(a.link.seen>s.time)){fx(s,a,'beam','#9dffc4',D(a,o),.3,lit(a,{effect:'Lifelink',angle:Math.atan2(o.y-a.y,o.x-a.x),to:o.id}))}}
 a.link.seen=s.time+.35;
 if(!list.length||g>=2)heal(s,a,n*(list.length?.25:.6),'rune')
}
function step(s,dt,inputs){
 s.uid??=100;s.time+=dt;let t=s.time;s.walls=s.walls.filter(w=>w.end>t);s.fx=s.fx.filter(f=>f.end>t);
 if(!s.duel){
  districtState(s);
  for(const o of s.gates)if(!o.hp&&t>=o.back&&open(s,o,.49)&&!s.players.some(a=>a.hp&&same(a,o)&&D(a,o)<1.2))o.hp=2
 }
 if(!s.duel)s.loot=(s.loot||[]).filter(o=>o.end>t);
 if(s.war)warTick(s,dt);
 if(s.sun)sunTick(s,dt);
 if(city(s))realm(s);
 for(const o of s.players){
  if(o.life==null){o.life=s.nextLife=(s.nextLife||0)+1;o.hits={}}
  if(o.last+5<=t&&Object.keys(o.hits).length)o.hits={};
  if(o.engagements)for(const id in o.engagements)if(o.engagements[id].last+5<=t)delete o.engagements[id]
 }
 const before=new Map(s.players.map(a=>[a,[a.x,a.y,a.z]]));
 for(let a of [...s.players]){
 if(a.hp<=0){if(a.bot&&!s.duel&&!s.party&&!s.war&&!s.sun&&a.dead<=t){
  leave(s,a.id);
  if(s.reserves&&s.botTarget===undefined&&s.players.length>=14)s.reserves.push({id:a.id,c:a.c,name:a.name});
  else armBot(spawn(s,a.id,a.c,a.name,true))
 }continue}
 if(a.arrive&&(a.arrive.end<=t||a.z||D(a,a.arrive)>1.9))delete a.arrive;
 if(a.bot&&a.level>=2&&a.survival==null)a.survival=a.id%2;
 windTick(s,a);
 if(a.invite&&(a.invite.end<t||!visitor(a)||!visitor(s.players.find(o=>o.id===a.invite.from))))delete a.invite;
 if(a.partner&&!s.players.some(o=>o.id===a.partner&&o.hp>0))a.partner=null;
 if(!s.duel&&!s.party)supplies(s,a);
 if(a.runes)growRunes(s,a);
 a.mp=Math.min(maxMP(a),a.mp+dt*(blessed(s,a,1)?13.5:9)*(a.ascended?1.35:1)*clearMind(s,a));if((s.duel?t-a.last>5:!(a.combatUntil>t))||safe(a)){
  const before=a.hp,key=safe(a)?'sanctuary':'regen';
  a.hp=Math.min(maxHP(a),a.hp+dt*(s.duel?3:a.ascended?t-a.last>9?baseHP(a)*.1:0:maxHP(a)*(safe(a)?.30:(a.c===1?.22:.16)*mending(s,a)*(1+.03*perk(a,'early')))));
  if(!a.bot)a.stats[key]=(a.stats[key]||0)+a.hp-before;
 }else if(vows(s,a,'royal'))a.hp=Math.min(maxHP(a),a.hp+dt*baseHP(a)*rite.royal.combat);
 if(!a.bot)input(s,a,inputs[a.id]||{},dt);
 else if(!s.duel)cityBot(s,a,dt);
 else{
 let candidates=s.players.filter(o=>!(o.veil>t)&&!o.arrive&&o.hp>0&&o!==a&&same(o,a)&&!safe(o)).sort((u,v)=>D(u,a)-D(v,a));
 let wanted=candidates.filter(o=>o.kills>=3&&D(a,o)<9&&sight(s,a,o)).sort((u,v)=>v.kills-u.kills)[0];
 let b=wanted||candidates.find(o=>D(o,a)<6&&sight(s,a,o))||candidates[0];
 if(s.dummy)continue;
 if(a.runes&&!(a.nextBook>t)&&handy(s,a,b?.hp&&sight(s,a,b)?b:null,b?.hp&&sight(s,a,b)?[b]:[],a.hp<maxHP(a)*.3))a.nextBook=t+1.1;
 if((a.hp<maxHP(a)*.52||s.duel&&a.c===1&&b&&D(a,b)<2.5)&&a.cd[2]<=t)cast(s,a,2);
 if(!b&&a.z)b={...stairs(home(a)||homes[0],a.z-1),z:a.z,hp:0};
 if(b&&!b.hp&&D(a,b)<1.2){enter(s,a,-1);continue}
 if(a.choices)invest(a,[0,1,2,3].find(i=>!(a.ranks?.[i]>=3)));
 if(b){let l=D(a,b),theta=Math.atan2(b.y-a.y,b.x-a.x),clear=l<8&&sight(s,a,b),range=a.c===1?1.35:4;
 if(b.hp&&clear&&l<range+1&&t>a.next){cast(s,a,(b.marks[a.id]?.n===2&&b.marks[a.id].end>t&&a.cd[1]<=t||!s.duel&&Math.random()<.22)?1:0,theta+.24*(Math.random()-.5));a.next=t+(.91+Math.random()*.55)/(s.pace||1)}
 a.next??=t+1;
 let ang=clear?(l>range?theta:theta+(a.id%2?1:-1)*1.62):theta+Math.sin(t*.92+a.id)*1.32;
 if(!clear){
 if(!(a.repath>t)){a.repath=t+.38;a.path=route(s,a,b)}
 if(a.path)ang=Math.atan2(a.path.y-a.y,a.path.x-a.x)
 }else if(a.c===1&&l>2&&l<4&&a.cd[3]<=t)cast(s,a,3,theta);
 if(s.duel&&clear&&a.c!==1&&l<2.8)ang=theta+Math.PI;
 if(a.buff>t&&a.c===1)ang=a.rush;
 a.angle=theta;if(a.buff>t&&a.c===1)movement(s,a,0,0,dt);else if(!a.beam&&!(rooted(a,t)))move(s,a,Math.cos(ang)*dt*(slowed(a,t)?.6:1)*(a.buff>t?8:2.35*(s.pace||1)),Math.sin(ang)*dt*(slowed(a,t)?.6:1)*(a.buff>t?8:2.35*(s.pace||1)))
 }}
 if(a.beam&&safe(a))delete a.beam;
 if(a.echo){
  if(!same(a,a.echo)||safe(a)||!clearShot(s,a.echo))delete a.echo;
  else if(t>=a.echo.end){beamHit(s,a,a.echo,a.echo.angle,1,true);delete a.echo}
 }
 if(a.beam&&t>=a.beam.end){
  const {angle,style}=a.beam;delete a.beam;
  beamHit(s,a,a,angle,style);
  if(style===1)a.echo={x:a.x,y:a.y,z:a.z,angle,end:t+.65}
 }
 }
 trackSpeed(s,before,dt);
 if(s.wraths?.length)wrathTick(s);
 pulse(s);
 runeTick(s,dt);
 s.shots=s.shots.filter(q=>{
 let a=s.players.find(o=>o.id===q.id);if(!a||q.end<t||a.hp<=0||!same(a,q))return false;
 for(let i=0;i<5;i++){const prevX=q.x,prevY=q.y;q.x+=Math.cos(q.angle)*dt*q.speed/5;q.y+=Math.sin(q.angle)*dt*q.speed/5;
 if(!shotStep(s,{x:prevX,y:prevY},q)){
 const gate=q.z<0&&s.gates?.find(o=>o.hp&&Math.abs(o.x-q.x)<.5&&Math.abs(o.y-q.y)<.5);
 if(gate)breach(s,a,gate);
 fx(s,{x:prevX,y:prevY,z:q.z},'ring',q.color,.36,.17);return false}
 if(s.decoys?.length&&blocked(s,a,q))return false;
 // v55: how many of a Paladin's aimed arrows came at you, and how many hit. Only for the tip on the death card.
 if(a.lit&&a.c===2&&!q.fan&&!q.seen)for(const o of s.players)if(!o.bot&&o!==a&&o.hp>0&&same(o,q)&&D(o,q)<1.6){q.seen=1;((o.arrows??={})[a.id]??=[0,0])[0]++}
 let b=s.players.find(o=>o!==a&&!allied(a,o)&&!q.pierced?.includes(o.id)&&o.hp>0&&same(o,q)&&D(o,q)<.4&&sight(s,q,o));if(b){
 if(b.mirror>t&&!q.turned){reflect(s,b,q);return true}
 if(q.spell==='Spear Throw'&&!q.free&&(a.life!==q.ownerLife||b.life!==q.targetLife||marked(a,b,t)!==2))return false;
 if(q.frost||q.slowArrow)applySlow(b,t,1.3);
 if(q.fan&&!safe(b)&&!(b.protectedUntil>t)&&!b.arrive)volleySlow(s,a,b,q);
 if(q.spell==='Venom')envenom(s,a,b);
 if(!b.bot&&q.seen===1&&b.arrows?.[a.id]){q.seen=2;b.arrows[a.id][1]++}
 const g=q.tier||0;
 if(q.spell==='Ricochet'&&g)bounce(s,a,b,g);
 else if(q.spell==='Ricochet'){const next=foes(s,a,b,3.6).find(o=>o!==b);if(next)arcLink(s,a,b,next,17,'#90ffc9','Ricochet')}
 const hurt=damage(s,a,b,pierceDamage(s,a,b,q)*(g?arrowBonus(q,b,g):1),q.kind,q.spell);if(g&&hurt)arrowHit(s,a,b,q,g);if(a.perks[1]){fx(s,q,'ring','#ff965c',1.7);for(let o of targets(s,q,1.7))if(o!==b&&o!==a)damage(s,a,o,10*a.perks[1])}
 if(q.pierced){q.pierced.push(b.id);continue}
 return false}
 }return true})
}
return {charms,charmBook,charmGear,wearCharm,sunOffer,sunSteps,sunRoute,sunPick,knacks,namedBuilds,buildOf,skillMana,lightPaladin,trial:Object.freeze({damage,cast,heal,shove,encase,rampart,enter,stairTarget,lightFeet}),heroTree,treeNames,treePoints,treeRows,rowGate,growTree,prey,lightSeen,treads,hunting,rampartCells,frosty,potion,potions,isForged,war,warCreate,sunRules,sunCreate,sunBack,sunStrong,kindest,runeAwake,wallCharges,wakeAt,skillCool,lead,shotSpeed,runeShape,marked,runeBook,runeDefaults,runeChoices,runeTier,runeReady,runeCool,runeSet,grantRunes,castRune,streakPower,streakTable,relicCatalog,relicStock,relic,gearFind,basicRange,craft,promotions,promotionLevel,promotable,rite,canPark,park,unpark,ascendRanks,ascendRank,ascendNeed,ages,wrathNames,bounty,ordain,powers,wields,might,baseHP,gearGate,gearPrice,gearSalvage,gearRotation,gearStock,gearAsleep,hasteProtection,botSkills,botRank,xpMultiplier,encounterXP,gearRarities,gearMilestones,gearColors,gearCatalog,gearEnabled,gearBase,gearItem,gearOwned,gearChoices,gearBlock,recordCombat,compensatedBasic,jumpTarget,floorOptions,innate,runeAllowed,packStock,slowed,volleySpread,claim,survival,fillCity,attributes,infusions,forgeCost,books,windowExit,hatches,hatch,boards,tunnel,passages,district,reward,visitor,arena,sight,hall,inHall,allied,mastery,advanced,blessings,blessed,fireball,paths,tier,rays,markets,marketAt,packs,deals,runeClass,originalRuneDelays,equip,nearMarket,runes,repair,leave,movement,candidatesFor,W,H,classes,perks,trees,homes,walks,span,top,home,inH,mid,stairs,safe,temples,starts,startPoint,bridge,clamp,D,tile,open,line,move,spawn,create,step,input,check,maxHP,maxMP,endpoint}
})();if(typeof module!=='undefined')module.exports=City
