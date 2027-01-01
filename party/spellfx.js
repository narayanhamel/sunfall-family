'use strict';
// SUNFALL SPELLFX: a WebGL2 effects layer for the painted 2D game.
// The 2D renderer still paints the world, buildings and fighters. This file adds
// particles with height, energy ribbons, spell light on the painted scene, bloom and
// shockwaves. It only reads the simulation. If WebGL2 is missing, the old effects run.
window.SFX = (() => {
  const TAU = Math.PI * 2,
    rnd = Math.random,
    rr = (a, b) => a + (b - a) * rnd(),
    lerp = (a, b, k) => a + (b - a) * k,
    cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    sm = x => {
      x = cl(x);
      return x * x * (3 - 2 * x);
    },
    ez = x => 1 - Math.pow(1 - cl(x), 3),
    T = 32;
  const read = k => {
      try {
        return localStorage.getItem('sunfall.fx.' + k);
      } catch {
        return null;
      }
    },
    save = (k, v) => {
      try {
        localStorage.setItem('sunfall.fx.' + k, v);
      } catch {}
    };
  // Calm and Light both use the quiet look. Light also draws fewer pixels, fewer pictures and no decoration.
  const NOQ = {};
  const api = {
    get q() {
      return window.QUALITY?.q || NOQ;
    },
    // plain: no decoration (Light, or a weak phone). over: the effects lie as their own thin picture on top of the street, so the street never has to go through the video chip a second time.
    get plain() {
      return this.level === 'light' || !!this.q.plain;
    },
    get over() {
      return !!this.q.over;
    },
    get light() {
      return this.level === 'light';
    },
    get calm() {
      return this.level === 'calm' || this.level === 'light';
    },
    on: false,
    lean: false,
    ready: false,
    level:
      read('level') || (window.matchMedia?.('(prefers-reduced-motion:reduce)').matches ? 'calm' : 'full'),
    dt: 0,
    scale: window.matchMedia?.('(pointer:coarse)').matches ? 0.7 : 1,
  };
  let gl,
    view,
    lab,
    lx,
    W = 0,
    H = 0,
    P = {},
    tex = {},
    rt = {},
    vao,
    ibuf,
    rvao,
    rbuf,
    mvao,
    mbuf,
    now = 0,
    last = 0,
    cam = null,
    mask = 0,
    shake = 0,
    dim = 0,
    dimT = 0,
    seedN = 0,
    lightList = [],
    houses = [],
    plates = [],
    inFrame = false,
    zNow = null,
    slowN = 0,
    fastN = 0,
    resc = 1,
    veilT = 0;
  const hex = new Map(),
    lin = c => {
      if (typeof c !== 'string') return c;
      let v = hex.get(c);
      if (!v) {
        v = [1, 3, 5].map(i => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2));
        hex.set(c, v);
      }
      return v;
    };

  // ---------------------------------------------------------------- shaders
  const NOISE = `uniform sampler2D uN;uniform float uT;
float fb(vec2 p){return texture(uN,p).r;}
float pst(float x,float n){x*=n;float f=floor(x);return (f+smoothstep(.30,.70,x-f))/n;}
vec3 ramp(float t,vec3 a,vec3 b){vec3 dk=a*a*.35+a*.05+vec3(.012,.006,.02);t=clamp(t,0.,1.);
 return t<.3?mix(dk,a,t/.3):t<.62?mix(a,b,(t-.3)/.32):mix(b,vec3(1.,.95,.82)*1.12,(t-.62)/.38);}`;
  const VS = `#version 300 es
layout(location=0) in vec2 q;layout(location=1) in vec4 a;layout(location=2) in vec4 b;layout(location=3) in vec4 c;layout(location=4) in vec4 d;layout(location=5) in vec4 e;
uniform vec4 uV;out vec2 v;flat out vec4 fb_,fc,fd,fe;
void main(){v=q;fb_=b;fc=c;fd=d;fe=e;vec2 s=q*b.xy;float n=sin(a.w),k=cos(a.w);vec2 w=vec2(a.x,a.y-a.z)+vec2(s.x*k-s.y*n,s.x*n+s.y*k);gl_Position=vec4((w-uV.xy)*uV.zw,0.,1.);}`;
  const MASKF = `uniform sampler2D uM;uniform vec2 uR;bool hid(float m){int k=int(m+.5);if(k==0)return false;int id=int(texelFetch(uM,ivec2(gl_FragCoord.xy*uR),0).r*255.+.5);return id>0&&((k>>(id-1))&1)==1;}`;
  const FS = `#version 300 es
precision highp float;precision highp int;in vec2 v;flat in vec4 fb_,fc,fd,fe;out vec4 o;
${NOISE}${MASKF}uniform sampler2D uG;uniform vec4 uH;
#define PI 3.14159265
float bd(float x,float w){return 1.-smoothstep(0.,w,abs(x));}
void main(){if(hid(fe.z))discard;
 int k=int(fb_.z+.5);float sd=fb_.w,u=fd.w,A=fc.a,ad=fe.w,al=0.,r=length(v),t=atan(v.y,v.x);vec3 a=fc.rgb,b=fd.rgb,c=a;vec2 p=v;
 if(k==0){al=max(0.,1.-r);al*=al;c=mix(a,b,al*al);}
 else if(k==1){vec2 q=abs(v);float s=pow(max(0.,1.-r),2.)*.35;float x=max(0.,1.-q.x-q.y*9.),y=max(0.,1.-q.y-q.x*9.);al=s+(x+y)*1.6;c=mix(a,b,clamp(x+y,0.,1.));}
 else if(k==2){ // painted smoke: cel-shaded lobes lit from the upper left
  float n=fb(v*.19+sd)*.65+texture(uN,v*.42+sd*1.7).a*.5,D=1.-r*(.86+u*.12)+(n-.58)*1.15;al=smoothstep(.02,.16,D)*(1.-smoothstep(.45,1.,u));
  float n2=fb((v+vec2(.13,.16))*.19+sd)*.65+texture(uN,(v+vec2(.13,.16))*.42+sd*1.7).a*.5;float li=pst(clamp(.45+(n-n2)*3.2-(v.x+v.y)*.34,0.,1.),3.);c=mix(a,b,li);c=mix(a*.45,c,smoothstep(.02,.24,D));}
 else if(k==3){ // hand-shaped flame tongue
  vec2 q=vec2(v.x,-v.y);float hh=q.y*.5+.5;float n=fb(vec2(sd*3.7+v.x*.05,v.y*.11+uT*.42+sd)),n2=texture(uN,vec2(v.x*.10-sd,v.y*.16+uT*.6)).a;q.x+=(n-.5)*1.15*hh+(n2-.5)*.35*hh;
  float w=.78*pow(max(0.,1.-hh),.62)*min(1.,.45+hh*2.1);float D=1.-abs(q.x)/max(w,.02);al=smoothstep(0.,.10,D)*smoothstep(0.,.1,hh);float tt=pst(clamp(D*.78+(.55-hh)*.55-u*.35+.04,0.,1.),4.);c=ramp(tt,a,b)*(1.+smoothstep(.62,1.,tt)*1.1);ad*=smoothstep(.2,.8,tt);}
 else if(k==4){float x=v.x*.5+.5;float w=x*x*(1.-smoothstep(.9,1.,x));al=smoothstep(w,w*.2,abs(v.y))*x;c=mix(a,b,smoothstep(.55,1.,x));}
 else if(k==5){ // faceted crystal chip
  vec2 q=abs(v);float D=1.-q.x-q.y*2.3;al=smoothstep(0.,.05,D);float f=v.y<0.?1.:.45;f=mix(f,1.5,step(v.x*.6+.15,v.y*-.9));c=mix(a*.35,b,f*.62);c=mix(a*.12,c,smoothstep(0.,.13,D));}
 else if(k==6){vec2 q=vec2(v.x,v.y+v.x*v.x*.3-.12);float w=.42*(1.-v.x*v.x);float D=w-abs(q.y);al=smoothstep(0.,.05,D);c=mix(a,b,step(q.y,0.)*.8);c=mix(c,a*.3,bd(q.y,.05)*.7);c=mix(a*.2,c,smoothstep(0.,.1,D));}
 else if(k==7){vec2 q=abs(v);float D=.92-max(min(q.x,q.y)*3.2,max(q.x,q.y)*1.1);al=smoothstep(0.,.1,D);c=mix(a,b,smoothstep(.1,.5,D));}
 else if(k==8){float D=1.-r+(fb(v*.16+sd)-.5)*1.1-.2;al=smoothstep(0.,.05,D);float f=pst(clamp(.5-(v.x+v.y*1.3)*.6,0.,1.),2.);c=mix(a,b,f);c=mix(a*.2,c,smoothstep(0.,.16,D));}
 else if(k==9){ // tall ice spike, rooted at the bottom edge
  float hh=.5-v.y*.5;float w=.62*(1.-hh)*(.85+.25*hh);float D=w-abs(v.x+hh*.12*sin(sd*9.));al=smoothstep(0.,.03,D)*step(0.,hh)*smoothstep(-1.02,-.9,-v.y+.0);float f=step(v.x+hh*.1,.05)*.55+.35+hh*.35+step(.0,sin(hh*13.+v.x*6.+sd*20.))*.12;c=mix(a,b,f);c=mix(a*.25,c,smoothstep(0.,.07,D));c+=b*bd(v.x+.18*(1.-hh),.03)*.8;}
 else if(k==10){float e=smoothstep(.0,.2,1.-r);al=e*(.35+.65*smoothstep(.45,.8,r))+pow(max(0.,1.-length(v-vec2(-.3,-.35))*3.),2.);c=mix(a,b,smoothstep(.6,.95,r));}
 else if(k==11){ // soft contact shade, darkens the ground so light reads in daytime
  al=pow(max(0.,1.-r),1.3);c=a;}
 else if(k==20){ // volumetric painted explosion
  float g=.30+.62*(1.-pow(1.-min(u*2.2,1.),3.));vec2 dr=v/max(r,.001);float n=fb(v*.24-dr*u*.16+sd)*.62+texture(uN,v*.55-dr*u*.32+sd*2.3).a*.36+.07;
  float D=1.-r/g+(n-.60)*1.75;float hole=smoothstep(.16,.85,u)*1.5*(1.-r*.75);D-=hole*(.55+n*.6);
  al=smoothstep(.0,.13,D)*(1.-smoothstep(.72,1.,u));float n2=fb((v+vec2(.09,.12))*.24-dr*u*.16+sd);float li=clamp(.5+(n-n2*.62-.36)*2.2,0.,1.);
  float T=D*.85+li*.42+.31-u*.95;float q=pst(clamp(T,0.,1.),5.);vec3 sm=mix(vec3(.030,.016,.030),vec3(.17,.105,.10),pst(li,3.));c=ramp(q,a,b)*(1.+smoothstep(.55,1.,q)*1.1);c=mix(sm,c,smoothstep(.02,.22,T));ad*=smoothstep(.45,1.,T)*.55;}
 else if(k==21){ // shockwave ring; p0 = half angle (0 full), p1 = thickness
  float R=.93*(1.-pow(1.-u,2.6)),w=fe.y*(1.-u*.75)+.012;float n=texture(uN,vec2(t/PI*1.0+sd,r*.25-uT*.1)).r;float D=(r-R)/w;float body=smoothstep(-1.5-n*1.6,0.,D)*(1.-smoothstep(.55,1.,D+(n-.5)*.5));
  float edge=bd(D-.15,.5);al=(body*(.35+n*.6)+edge)*(1.-smoothstep(.45,1.,u));if(fe.x>0.)al*=1.-smoothstep(fe.x*.72,fe.x,abs(t));c=mix(a,b,edge*.8)*(1.+edge*1.2);ad*=.45;}
 else if(k==22){ // drawn rune circle from the glyph sheet
  float s=smoothstep(0.,.22,u)*(1.-smoothstep(.62,1.,u));vec2 q=v/(.72+.28*(1.-pow(1.-min(u*4.,1.),3.)));float an=sd*6.+uT*fe.y;q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;if(max(abs(q.x),abs(q.y))>.99)discard;
  float ci=fe.x;vec2 g=(q*.5+.5+vec2(mod(ci,2.),floor(ci*.5+.001)))*vec2(.5,.33333);vec4 tx=texture(uG,g);float wipe=smoothstep(-.1,.1,u*4.5-fract(t/(2.*PI)+.5));al=(tx.r+tx.g*.5)*wipe*s*(.95+.2*sin(uT*18.+t*3.))+max(0.,1.-r)*.10*s;c=mix(a*.9,b,smoothstep(.6,1.,tx.r)*.55)*(1.+tx.r*.9);ad*=.42;al=min(al,1.);}
 else if(k==23){ // sword crescent; p0 = half sweep, p1 = direction
  float ex=fe.x,dirn=fe.y,sw=1.-pow(1.-min(u*3.4,1.),2.2);float x=(t*dirn+ex)/(2.*ex);if(x<0.||x>1.)discard;float hd=sw*1.02;float tl=clamp(x/max(hd,.01),0.,1.)*step(x,hd);
  float prof=pow(sin(PI*clamp(x*.86+.1,0.,1.)),.55)*pow(tl,.75);float w=.36*prof*(1.-u*.35);float ed=.95-r;float n=texture(uN,vec2(x*.55+sd,ed*1.5)).r,st=texture(uN,vec2(x*.16+sd,ed*4.2+sd)).a;
  float D=clamp(1.-ed/max(w,.004),0.,1.)*step(0.,ed);al=smoothstep(0.,.18,D)*smoothstep(-.02,.012,ed);al*=mix(1.,smoothstep(.28,.62,st+D*.5),.8);float fa=1.-smoothstep(.28,1.,u+(1.-tl)*.35);al*=fa;
  float q=pst(clamp(D*.75+tl*.22+(n-.5)*.35-u*.3,0.,1.),5.);c=ramp(q*.92+.05,a,b)*(1.+smoothstep(.86,1.,D)*2.2*tl);ad*=.18+.5*smoothstep(.75,1.,D);al=min(al*1.25,1.);}
 else if(k==24){ // frost blooming over the pavement
  float R=.97*(1.-pow(1.-min(u*3.2,1.),3.));float s=PI/6.,q=mod(t+s+sd,2.*s)-s;vec2 m=vec2(cos(q),abs(sin(q)))*r;float arm=bd(m.y,.028*(1.15-r));for(int i=1;i<5;i++){float x0=float(i)*.19;vec2 w=m-vec2(x0,0.);arm=max(arm,bd(w.y-w.x*1.15,.022)*step(0.,w.x)*step(w.x,.15-float(i)*.018));}
  float vo=texture(uN,v*.62+sd).b,cr=smoothstep(.09,.0,abs(vo-.42)),n=fb(v*.3+sd);float in_=smoothstep(R,R-.10,r+(n-.5)*.22);al=in_*(.10+arm*.75+cr*.30+n*.12)*(1.-smoothstep(.5,1.,u));c=mix(a,b,clamp(arm+cr*.4+bd(r-R+.05,.05),0.,1.))*(1.+arm*.7);}
 else if(k==25){ // glowing fissures
  float R=.98*(1.-pow(1.-min(u*7.,1.),3.)),N=fe.x,i=floor((t/PI*.5+.5)*N),h=fract(sin(i*17.3+sd*51.)*43.7);float d=(fract((t/PI*.5+.5)*N)-.5)*2.*PI/N*r;float j=(texture(uN,vec2(r*.42+i*.31,i*.17+sd)).r-.5)*.52*smoothstep(0.,.3,r);float w=.055*(1.05-r)*(1.-smoothstep(R*(.62+.36*h),R*(.68+.36*h),r));
  float D=1.-abs(d-j)/max(w,.001);float cr=smoothstep(0.,.35,D)*step(.0001,w);float hot=smoothstep(.25,.8,D)*(1.-smoothstep(.15,.85,u));al=cr*(1.-smoothstep(.7,1.,u));c=mix(vec3(.018,.010,.014),mix(a,b,smoothstep(.55,1.,D))*2.6,hot);ad*=hot;}
 else if(k==26){float n=fb(v*.28+sd);float D=1.-r+(n-.55)*.9;al=smoothstep(.05,.5,D)*(1.-smoothstep(.6,1.,u))*.8;float em=smoothstep(.70,.86,texture(uN,v*.8+sd).a)*pow(1.-u,9.);c=mix(vec3(.022,.013,.014),mix(a,b,.4)*2.2,em);ad*=em;}
 else if(k==28){ // pillar of light, rooted at the bottom edge
  float hh=.5-v.y*.5;float w=mix(1.,.62,hh);float x=abs(v.x)/w;float n=texture(uN,vec2(v.x*.55+sd,hh*.22+uT*.32)).r,n2=texture(uN,vec2(v.x*1.3-sd,hh*.35+uT*.6)).a;al=pow(max(0.,1.-x),1.5)*(.30+smoothstep(.35,.8,n)*.7+n2*.25)*pow(1.-hh,.9)*smoothstep(0.,.05,hh);float cr=pow(max(0.,1.-x*2.4),2.)*(1.-hh);al+=cr*.3;c=mix(a,b,cr);al*=1.35*smoothstep(0.,.12,u)*(1.-smoothstep(.35,1.,u));ad*=.55;}
 else if(k==29){ // barrier: glass sphere with drawn facets
  if(r>1.)discard;float z=sqrt(1.-r*r);vec2 h=v/(z*.55+.5)*2.6;vec2 g=vec2(h.x+h.y*.57735,h.y*1.1547);vec2 f=abs(fract(g+vec2(uT*.05,0.))-.5);float hx=smoothstep(.41,.485,max(f.x,f.y));float fr=pow(1.-z,1.7);float sw=smoothstep(.10,0.,abs(fract(v.y*.42-v.x*.18-uT*.36)-.5));float sp=pow(max(0.,1.-length(v-vec2(-.38,-.48))*2.6),2.);
  al=fr*1.15+hx*(.17+fr*.6)+sw*.16*z+sp*.7+.045;al*=smoothstep(0.,.05,1.-r)*(.9+.1*sin(uT*5.));c=mix(a,b,clamp(fr*.45+sp+hx*.3,0.,1.));ad*=.5;}
 else if(k==30){ // vortex; p0 = pull(+)/push(-)
  float n=texture(uN,vec2(t/PI*1.+log(r+.05)*.42*fe.x+uT*.45*fe.x+sd,log(r+.06)*.35+uT*.35*fe.x)).r;float arms=pst(smoothstep(.42,.72,n),3.);al=arms*smoothstep(1.,.72,r)*smoothstep(.06,.35,r)*smoothstep(0.,.15,u)*(1.-smoothstep(.45,1.,u));c=mix(a,b,arms*smoothstep(1.,.3,r)*.7);ad*=.35;}
 else if(k==31){float x=abs(v.x);al=pow(max(0.,1.-x),2.4)*exp(-abs(v.y)*(14.+x*30.))*1.6+pow(max(0.,1.-r*1.6),3.);c=mix(a,b,exp(-r*5.));}
 else if(k==33){ // dust kicked outward along the ground
  float R=.88*(1.-pow(1.-u,2.4)),n=fb(v*.42-v/max(r,.01)*u*.2+sd)*.6+texture(uN,v*.9+sd).a*.5;float D=1.-abs(r-R)/(.20+.12*u)+(n-.62)*1.6;al=smoothstep(.05,.4,D)*(1.-smoothstep(.25,1.,u))*.62;c=mix(a,b,pst(clamp(n*1.4-.2-v.y*.2,0.,1.),3.));}
 else if(k==34){ // sword of light, point down; p0 = how much of the blade shows
  float yy=v.y,hy=.62;float bl=step(-.52,yy);float w=yy>.72?.17*(1.-(yy-.72)/.28):.17;float D=(w-abs(v.x))/.17;float blade=smoothstep(0.,.10,D)*bl;
  float g1=1.-smoothstep(.0,.03,abs(yy+.55)-.045+abs(v.x)*.03);g1*=1.-smoothstep(.58,.62,abs(v.x));float hl=(1.-smoothstep(.05,.075,abs(v.x)))*step(yy,-.55)*step(-.88,yy);float po=1.-smoothstep(.09,.12,length(v-vec2(0.,-.90)));
  float n=texture(uN,vec2(v.x*.7+sd,yy*.35-uT*.5)).r;float q=pst(clamp(.22+D*.38+(v.x<0.?.22:-.12)+(n-.5)*.35,0.,1.),4.);c=ramp(q,a,b)*.92;c=mix(a*a*.12,c,smoothstep(.0,.26,D));c+=b*(1.-smoothstep(.0,.10,abs(v.x)/.17))*.5;
  float hd=max(max(g1,hl),po);vec3 hc=mix(a*a*.12,mix(a,b,v.x<0.?.75:.35)*.9,smoothstep(.45,1.,hd));c=mix(c,hc,hd);al=max(blade,hd);al=max(al,exp(-abs(v.x)*7.)*.30*smoothstep(1.,.6,abs(yy)));al*=1.-smoothstep(.55,1.,u);ad*=.35;}
 else if(k==35){ // painted sun: ink rim, cel disc, turning rays
  float an=t+uT*fe.x+sd,nn=12.;float s=abs(fract(an*nn/(2.*PI))-.5)*2.;float lg=mod(floor(an*nn/(2.*PI)),2.);float R=.50+(lg>.5?.46:.28)*(1.-s);float D=R-r;float di=step(r,.50);
  al=smoothstep(0.,.03,D);float f=pst(clamp(.78-(v.x+v.y*1.2)*.42-r*.25+(fb(v*.35+sd-uT*.05)-.5)*.5,0.,1.),4.);vec3 dc=mix(a*.9,b,f)*(.72+f*.42);dc=mix(dc,b*1.25,(1.-smoothstep(.02,.05,abs(r-.40)))*.8);vec3 rc=mix(a*.62,mix(a,b,.55)*.95,step(.5,fract(an*nn/(2.*PI))));
  c=mix(rc,dc,di);c=mix(a*a*.12,c,smoothstep(.02,.065,di>.5?.50-r:min(D,r-.50+.03)));al=max(al,pow(max(0.,1.-r),2.)*.4);al*=1.-smoothstep(.6,1.,u);ad*=.25;}
 if(k==2||k==20||k==21||k==33||k==26||k==8)al*=1.-smoothstep(.84,.99,r);
 // Keep the player's own fighter visible inside fire and smoke.
 if(k==2||k==20||k==3)al*=mix(uH.w,1.,smoothstep(.45,1.,length((gl_FragCoord.xy-uH.xy)/vec2(uH.z,uH.z*1.35))));al*=A;if(al<.004)discard;al=min(al,1.5);c*=mix(1.,.50,ad);o=vec4(c*al,min(1.,al)*(1.-ad));}`;
  const RVS = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;uniform vec4 uV;out vec2 v;flat out vec2 k;out vec4 vc;flat out vec4 vd;
void main(){v=a.zw;k=b.xy;vc=c;vd=vec4(d.rgb,b.z);gl_Position=vec4((a.xy-uV.xy)*uV.zw,0.,1.);}`;
  const RFS = `#version 300 es
precision highp float;precision highp int;in vec2 v;flat in vec2 k;in vec4 vc;flat in vec4 vd;out vec4 o;
${NOISE}${MASKF}
void main(){if(hid(vd.w))discard;int m=int(k.x+.5);float sd=k.y,y=abs(v.y),al=0.;vec3 c=vc.rgb,b=vd.rgb;float ad=.55;
 if(m==0){ // energy beam, v.x runs in tiles
  float n=texture(uN,vec2(v.x*.12-uT*1.3+sd,v.y*.16+sd)).r,n2=texture(uN,vec2(v.x*.3-uT*2.4,v.y*.34-sd)).a;float w=.50+.62*(n-.3);float D=1.-y/w;al=smoothstep(0.,.5,D)*.75+smoothstep(.45,.95,D+n2*.25)*1.1;float q=pst(clamp(D*.8+(n2-.5)*.6,0.,1.),4.);c=mix(c*.9,b,q)*(1.+smoothstep(.55,1.,1.-y*1.9)*2.4);}
 else if(m==1){float n=texture(uN,vec2(v.x*.20-uT*1.7+sd,v.y*.24+sd)).r,n2=texture(uN,vec2(v.x*.42-uT*2.8,v.y*.5)).a;float D=1.-y*1.12+(n-.62)*1.5;al=smoothstep(.02,.16,D);float q=pst(clamp(D*.75+n2*.35-.12,0.,1.),5.);c=ramp(q,c,b)*(1.+smoothstep(.6,1.,q)*2.);ad=smoothstep(.12,.5,q);}
 else if(m==2){al=exp(-y*5.5)*1.6+exp(-y*1.9)*.42;al*=smoothstep(1.,.7,y);c=mix(c*.8,b,exp(-y*7.))*(1.+exp(-y*10.)*2.6);ad=.35;}
 else if(m==3){float n=texture(uN,vec2(v.x*.4+sd,v.y*.3)).r;float w=.35+.65*v.x;float D=1.-y/w;al=smoothstep(0.,.55,D)*v.x*(.65+n*.6);c=mix(c,b,smoothstep(.45,1.,D)*v.x)*(1.+smoothstep(.75,1.,D)*v.x*1.5);}
 else if(m==4){float D=1.-y;al=smoothstep(0.,.6,D);c=mix(c,b,smoothstep(.5,1.,D))*(1.+smoothstep(.7,1.,D));}
 al*=vc.a;if(al<.004)discard;c*=mix(1.,.55,ad);o=vec4(c*al,min(1.,al)*(1.-ad*.8));}`;
  const LFS = `#version 300 es
precision highp float;in vec2 v;flat in vec4 fb_,fc,fd,fe;layout(location=0) out vec4 o;layout(location=1) out vec4 p;
void main(){float r=length(v);if(r>1.)discard;if(fb_.z>1.5){float g=smoothstep(1.,.45,r)*fc.a;o=vec4(0,0,0,g);p=vec4(0);return;}if(fb_.z>.5){float w=fe.x,D=(r-fe.y)/w;float f=exp(-D*D*3.)*fc.a*(1.-smoothstep(.85,1.,r));o=vec4(0);p=vec4(0,0,v/max(r,.01)*f);return;}
 float f=1.-r*r;f=f*f*f*.55+pow(max(0.,1.-r),5.)*.8;f*=fc.a;float l=dot(fc.rgb,vec3(.33));o=vec4(fc.rgb*f,0.);p=vec4(-v/max(r,.12)*f*l*smoothstep(0.,.18,r),0,0);}`;
  const QVS = `#version 300 es
layout(location=0) in vec2 q;out vec2 v;void main(){v=q*.5+.5;gl_Position=vec4(q,0.,1.);}`;
  const DOWN = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float f;
vec3 s(vec2 d){vec3 c=texture(t,v+d*px).rgb;c=vec3(c.r>0.?min(c.r,30.):0.,c.g>0.?min(c.g,30.):0.,c.b>0.?min(c.b,30.):0.);if(f>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.35,1.6,l);}return c;}
void main(){o=vec4((s(vec2(0))*4.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1))+2.*(s(vec2(-1,0))+s(vec2(1,0))+s(vec2(0,1))+s(vec2(0,-1))))/16.,1.);}`;
  const UP = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float f;
void main(){vec3 c=texture(t,v).rgb*4.+2.*(texture(t,v+px*vec2(1,0)).rgb+texture(t,v-px*vec2(1,0)).rgb+texture(t,v+px*vec2(0,1)).rgb+texture(t,v-px*vec2(0,1)).rgb)+texture(t,v+px).rgb+texture(t,v-px).rgb+texture(t,v+px*vec2(1,-1)).rgb+texture(t,v+px*vec2(-1,1)).rgb;o=vec4(c/16.*f,1.);}`;
  // With no active effect this pass returns the painted frame unchanged.
  const FIN = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uS,uF,uB,uL,uD;uniform vec2 px,sh;uniform float dim,lit,glow;
float lm(vec3 c){return dot(c,vec3(.3,.55,.15));}
void main(){vec2 u=v+sh;vec4 d=texture(uD,u);vec2 w=vec2(d.z,-d.w)*.035;w*=min(1.,.022/max(length(w),1e-4));u+=w;vec2 su=vec2(u.x,1.-u.y);vec3 s=texture(uS,su).rgb;
 vec4 l4=texture(uL,u);float pr=min(l4.a,1.35);vec3 L=l4.rgb*lit;L/=1.+max(0.,lm(L)-.45)*1.1;L*=1.-.6*pr;vec4 f=texture(uF,u);f=vec4(f.r>0.?min(f.r,30.):0.,f.g>0.?min(f.g,30.):0.,f.b>0.?min(f.b,30.):0.,f.a>0.?min(f.a,1.):0.)*(1.-.6*pr);vec3 c=pow(s,vec3(2.2));float ll=lm(L);
 if(ll>.002||dim>.001){vec2 e=px*1.6;float x0=lm(texture(uS,su-vec2(e.x,0)).rgb),x1=lm(texture(uS,su+vec2(e.x,0)).rgb),y0=lm(texture(uS,su-vec2(0,e.y)).rgb),y1=lm(texture(uS,su+vec2(0,e.y)).rgb);
  vec2 n=vec2(x0-x1,y0-y1)*2.6;vec2 dr=d.xy/max(lm(texture(uL,u).rgb),.02);float df=clamp(.72+dot(n,dr)*1.5,.12,2.4);
  vec3 base=c*(1.-dim*(1.-clamp(ll*1.5,0.,1.)));c=base+(c*.85+.022)*L*df;}
 c=c*(1.-f.a)+f.rgb+texture(uB,u).rgb*glow*(1.-.6*pr);float m=max(c.r,max(c.g,c.b));if(m>1.){vec3 h=c/m;float x=m-1.;c=mix(h,vec3(1.),1.-exp(-x*.13));}
 o=vec4(pow(c,vec3(1./2.2)),1.);}`;
  // The light version of the pass above: only the effects, as a see-through picture that lies on the street. What it does to a street of
  // middle brightness is worked out here, so fire, glow and spell light look the same without reading the street.
  const LAY = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uF,uB,uL;uniform float dim,lit,glow;
float lm(vec3 c){return dot(c,vec3(.3,.55,.15));}
void main(){vec4 l4=texture(uL,v);float pr=1.-.6*min(l4.a,1.35);vec3 L=l4.rgb*lit;L/=1.+max(0.,lm(L)-.45)*1.1;L*=pr;float ll=lm(L);
 vec4 f=texture(uF,v);f=vec4(f.r>0.?min(f.r,30.):0.,f.g>0.?min(f.g,30.):0.,f.b>0.?min(f.b,30.):0.,f.a>0.?min(f.a,1.):0.)*pr;
 float k=(1.-f.a)*(1.-dim*(1.-clamp(ll*1.5,0.,1.)));vec3 c=.18*k+.126*L*(1.-f.a)+f.rgb+texture(uB,v).rgb*glow*pr;float m=max(c.r,max(c.g,c.b));if(m>1.){vec3 h=c/m;c=mix(h,vec3(1.),1.-exp((1.-m)*.13));}
 float s=pow(max(k,0.),1./2.2);o=vec4(max(pow(c,vec3(1./2.2))-.4587*s,vec3(0.)),1.-s);}`;
  const CPY = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;void main(){vec4 c=texture(t,v);o=vec4(pow(min(c.rgb,vec3(1.)),vec3(1./2.2)),c.a);}`;
  const MVS = `#version 300 es
layout(location=0) in vec3 a;uniform vec4 uV;flat out float i;void main(){i=a.z;gl_Position=vec4((a.xy-uV.xy)*uV.zw,0.,1.);}`,
    MFS = `#version 300 es
precision highp float;flat in float i;out vec4 o;void main(){o=vec4(i/255.,0,0,1);}`;

  // First all shaders go to the video chip, then the results are asked: so it can work on them side by side.
  function prog(vs, fs) {
    const p = gl.createProgram(),
      l = [];
    for (const [t, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      gl.attachShader(p, h);
      l.push(h);
    }
    gl.linkProgram(p);
    return { p, l };
  }
  function linked({ p, l }) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      for (const h of l)
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error('fx shader ' + gl.getShaderInfoLog(h));
      throw Error('fx link ' + gl.getProgramInfoLog(p));
    }
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name;
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  }
  function target(w, h, n = 1, filter = gl.LINEAR, fmt = gl.RGBA16F, type = gl.HALF_FLOAT) {
    const f = gl.createFramebuffer(),
      t = [];
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (let i = 0; i < n; i++) {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, gl.RGBA, type, null);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, filter],
        [gl.TEXTURE_MAG_FILTER, filter],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
      t.push(x);
    }
    gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('fx target');
    return { f, t, w, h };
  }
  const drop = r => {
    if (r) {
      gl.deleteFramebuffer(r.f);
      r.t.forEach(t => gl.deleteTexture(t));
    }
  };

  function noise() {
    const n = 256,
      d = new Uint8Array(n * n * 4);
    let q = 91;
    const R = () => (q = (q * 16807) % 2147483647) / 2147483647,
      F = t => t * t * t * (t * (t * 6 - 15) + 10);
    // Every number is the same as when each point worked out its own sines; with tables it takes a tenth of the time, and this runs while the game loads.
    const lat = f => {
      const N = f * f,
        X = new Float64Array(N),
        Y = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        const q = Math.fround(R() * TAU);
        X[i] = Math.cos(q);
        Y[i] = Math.sin(q);
      }
      return (x, y) => {
        const u = (x * f) / n,
          v = (y * f) / n,
          i = u | 0,
          j = v | 0,
          a = u - i,
          b = v - j,
          p = F(a),
          q = F(b),
          r = (j % f) * f,
          s = ((j + 1) % f) * f,
          k = i % f,
          l = (i + 1) % f,
          A = X[r + k] * a + Y[r + k] * b,
          B = X[r + l] * (a - 1) + Y[r + l] * b,
          C = X[s + k] * a + Y[s + k] * (b - 1),
          D = X[s + l] * (a - 1) + Y[s + l] * (b - 1),
          g = A + (B - A) * p,
          h = C + (D - C) * p;
        return 0.5 + 0.72 * (g + (h - g) * q);
      };
    };
    const a = [4, 8, 16, 32, 64].map(lat),
      b = [6, 12, 24, 48, 96].map(lat),
      px = new Float64Array(80),
      py = new Float64Array(80),
      vv = new Float64Array(80);
    for (let i = 0; i < 80; i++) {
      px[i] = R() * n;
      py[i] = R() * n;
    }
    for (let y = 0; y < n; y++) {
      for (let i = 0; i < 80; i++) {
        let v = Math.abs(py[i] - y);
        v = Math.min(v, n - v);
        vv[i] = v * v;
      }
      for (let x = 0; x < n; x++) {
        let s = 0,
          s2 = 0,
          last = 0,
          w = 2;
        for (let i = 0; i < 5; i++) {
          last = a[i](x, y);
          s += last / w;
          s2 += b[i](x, y) / w;
          w *= 2;
        }
        let m = 1e9,
          m2 = 1e9;
        for (let i = 0; i < 80; i++) {
          let u = Math.abs(px[i] - x);
          if (u > n - u) u = n - u;
          const z = u * u + vv[i];
          if (z < m) {
            m2 = m;
            m = z;
          } else if (z < m2) m2 = z;
        }
        const j = (y * n + x) * 4;
        d[j] = cl((s - 0.485) * 2.5 + 0.5) * 255;
        d[j + 1] = last * 255;
        d[j + 2] = cl((Math.sqrt(m2) - Math.sqrt(m)) / 16) * 255;
        d[j + 3] = cl((s2 - 0.485) * 2.5 + 0.5) * 255;
      }
    }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }
  // Glyph sheet: 0 mage constellation, 1 knight sun crest, 2 paladin leaf compass, 3 ice star
  function glyphs() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1536;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, 1024, 1536);
    x.globalCompositeOperation = 'lighter';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    const M = '#f00',
      S = '#0b0',
      R = (r, w, k = M) => {
        x.lineWidth = w;
        x.strokeStyle = k;
        x.beginPath();
        x.arc(0, 0, r, 0, TAU);
        x.stroke();
      },
      L = (p, w, k = M, z = false) => {
        x.lineWidth = w;
        x.strokeStyle = k;
        x.beginPath();
        p.forEach(q => x.lineTo(...q));
        if (z) x.closePath();
        x.stroke();
      },
      F = (p, k = M) => {
        x.fillStyle = k;
        x.beginPath();
        p.forEach(q => x.lineTo(...q));
        x.closePath();
        x.fill();
      },
      pol = (n, r, o = 0, st = 1) =>
        Array.from({ length: n }, (_, i) => [
          Math.cos((i * st * TAU) / n + o) * r,
          Math.sin((i * st * TAU) / n + o) * r,
        ]),
      each = (n, f) => {
        for (let i = 0; i < n; i++) {
          x.save();
          x.rotate((i * TAU) / n);
          f(i);
          x.restore();
        }
      };
    const rune = i => {
      const a = [
        [
          [0, -11],
          [0, 11],
        ],
        [
          [0, -7],
          [7, -1],
        ],
        [
          [0, 1],
          [7, 7],
        ],
        [
          [-7, -9],
          [0, -2],
        ],
        [
          [-7, 9],
          [7, -9],
        ],
        [
          [-6, -11],
          [6, -11],
        ],
        [
          [0, 11],
          [-7, 3],
        ],
      ];
      x.lineWidth = 2.6;
      x.strokeStyle = M;
      [0, 1 + (i % 6), 1 + ((i * 3 + 2) % 6)].forEach(j => {
        x.beginPath();
        x.moveTo(...a[j][0]);
        x.lineTo(...a[j][1]);
        x.stroke();
      });
    };
    const cell = (i, f) => {
      x.save();
      x.translate(256 + (i % 2) * 512, 256 + (i >> 1) * 512);
      f();
      x.restore();
    };
    cell(0, () => {
      R(240, 5);
      R(228, 2);
      R(176, 3);
      R(168, 9, S);
      each(20, i => {
        x.translate(0, -202);
        rune(i);
      });
      L(pol(7, 166, -1.57, 3), 2.6, M, true);
      R(84, 3);
      R(74, 2, S);
      each(7, () => {
        x.translate(0, -166);
        F([
          [0, -15],
          [4, -4],
          [15, 0],
          [4, 4],
          [0, 15],
          [-4, 4],
          [-15, 0],
          [-4, -4],
        ]);
      });
      F(pol(4, 30, 0).flatMap((p, i) => [p, pol(4, 8, 0.785)[i]]));
      each(3, () => {
        x.beginPath();
        x.lineWidth = 3;
        x.strokeStyle = M;
        x.arc(0, -46, 16, 0.5, 4.2);
        x.stroke();
      });
    });
    cell(1, () => {
      R(238, 8);
      R(222, 2);
      R(150, 4);
      each(16, i =>
        i % 2
          ? F([
              [-13, -158],
              [0, -214],
              [13, -158],
            ])
          : F(
              [
                [-9, -160],
                [0, -196],
                [9, -160],
              ],
              S,
            ),
      );
      each(8, () =>
        F([
          [-17, -62],
          [0, -140],
          [17, -62],
        ]),
      );
      R(60, 5);
      R(46, 10, S);
      F([
        [0, -40],
        [7, -9],
        [30, -9],
        [30, 5],
        [7, 5],
        [5, 44],
        [-5, 44],
        [-7, 5],
        [-30, 5],
        [-30, -9],
        [-7, -9],
      ]);
      each(4, () => {
        x.translate(0, -230);
        F([
          [0, -16],
          [12, 0],
          [0, 16],
          [-12, 0],
        ]);
      });
    });
    cell(2, () => {
      R(238, 4);
      R(170, 3);
      each(18, () => {
        x.translate(0, -203);
        x.rotate(0.55);
        x.beginPath();
        x.moveTo(0, 28);
        x.quadraticCurveTo(17, 2, 0, -28);
        x.quadraticCurveTo(-17, 2, 0, 28);
        x.fillStyle = S;
        x.fill();
        x.lineWidth = 2.5;
        x.strokeStyle = M;
        x.stroke();
        L(
          [
            [0, 28],
            [0, -16],
          ],
          2,
        );
      });
      each(4, () => {
        F([
          [-14, -44],
          [0, -160],
          [14, -44],
        ]);
        L(
          [
            [0, -44],
            [0, -150],
          ],
          3,
          S,
        );
      });
      each(4, () => {
        x.rotate(0.785);
        F(
          [
            [-8, -42],
            [0, -104],
            [8, -42],
          ],
          S,
        );
      });
      R(44, 4);
      R(30, 8, S);
      each(4, () => {
        x.beginPath();
        x.lineWidth = 4;
        x.strokeStyle = M;
        x.arc(0, -112, 34, 0.6, 2.55);
        x.stroke();
      });
    });
    cell(3, () => {
      R(240, 3);
      R(226, 2, S);
      each(6, () => {
        L(
          [
            [0, 0],
            [0, -222],
          ],
          6,
        );
        for (const [y, l] of [
          [70, 34],
          [118, 46],
          [164, 34],
          [200, 18],
        ]) {
          L(
            [
              [-l, -y - l * 0.8],
              [0, -y],
              [l, -y - l * 0.8],
            ],
            4,
          );
        }
        F([
          [0, -238],
          [9, -218],
          [0, -198],
          [-9, -218],
        ]);
        x.rotate(TAU / 12);
        L(
          [
            [0, -40],
            [0, -128],
          ],
          3,
          S,
        );
        F([
          [0, -150],
          [8, -134],
          [0, -118],
          [-8, -134],
        ]);
      });
      L(pol(6, 92, 0), 3, M, true);
      R(34, 4);
    });
    // 4: the Paladin's sun: a long star, a ring of small flames of light, no leaves
    cell(4, () => {
      R(238, 3);
      R(226, 8, S);
      R(132, 3);
      each(24, i => {
        const l = i % 2 ? 178 : 204;
        F(
          [
            [-7, -146],
            [0, -l],
            [7, -146],
          ],
          i % 2 ? S : M,
        );
      });
      each(4, () => {
        F([
          [-13, -34],
          [0, -222],
          [13, -34],
        ]);
        L(
          [
            [0, -40],
            [0, -214],
          ],
          3,
          S,
        );
      });
      each(4, () => {
        x.rotate(0.785);
        F(
          [
            [-9, -30],
            [0, -118],
            [9, -30],
          ],
          S,
        );
        x.translate(0, -226);
        F([
          [0, -13],
          [4, -4],
          [13, 0],
          [4, 4],
          [0, 13],
          [-4, 4],
          [-13, 0],
          [-4, -4],
        ]);
      });
      R(38, 5);
      R(24, 10, S);
    });
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }

  // ---------------------------------------------------------------- batches
  const ST = 20,
    MAX = 5200,
    G = new Float32Array(900 * ST),
    A = new Float32Array(MAX * ST),
    Lb = new Float32Array(160 * ST),
    RV = 16,
    Rb = new Float32Array(26000 * RV);
  let gMark = 0,
    gN = 0,
    aN = 0,
    lN = 0,
    rN = 0;
  // A number that is no number may never reach the video chip: the glow would smear it over the whole screen.
  function put(B, n, x, y, h, rot, sx, sy, kind, sd, c, a, c2, u, p0, p1, add, m) {
    const i = n * ST;
    if (!(m >= 0)) m = 0;
    if (
      !Number.isFinite(
        x +
          y +
          h +
          rot +
          sx +
          sy +
          kind +
          sd +
          a +
          u +
          p0 +
          p1 +
          add +
          c[0] +
          c[1] +
          c[2] +
          c2[0] +
          c2[1] +
          c2[2],
      )
    ) {
      for (let j = 0; j < ST; j++) B[i + j] = 0;
      return;
    }
    B[i] = x;
    B[i + 1] = y;
    B[i + 2] = h;
    B[i + 3] = rot;
    B[i + 4] = sx;
    B[i + 5] = sy;
    B[i + 6] = kind;
    B[i + 7] = sd;
    B[i + 8] = c[0];
    B[i + 9] = c[1];
    B[i + 10] = c[2];
    B[i + 11] = a;
    B[i + 12] = c2[0];
    B[i + 13] = c2[1];
    B[i + 14] = c2[2];
    B[i + 15] = u;
    B[i + 16] = p0;
    B[i + 17] = p1;
    B[i + 18] = m;
    B[i + 19] = add;
  }
  // ground decal / air sprite. Sizes in pixels of the 32px grid; o: rot, u, p0, p1, add, sy, sd
  const gd = (k, x, y, r, c, a, c2, o = {}) => {
    if (gN < 900 && a > 0.003)
      put(
        G,
        gN++,
        x,
        y,
        0,
        o.rot || 0,
        r,
        o.sy ?? r,
        k,
        o.sd ?? 0,
        lin(c),
        a,
        lin(c2 || c),
        o.u ?? 0,
        o.p0 ?? 0,
        o.p1 ?? 0,
        o.add ?? 1,
        o.m ?? mask,
      );
  };
  const ar = (k, x, y, h, r, c, a, c2, o = {}) => {
    if (aN < MAX && a > 0.003)
      put(
        A,
        aN++,
        x,
        y,
        h,
        o.rot || 0,
        r,
        o.sy ?? r,
        k,
        o.sd ?? 0,
        lin(c),
        a,
        lin(c2 || c),
        o.u ?? 0,
        o.p0 ?? 0,
        o.p1 ?? 0,
        o.add ?? 1,
        o.m ?? mask,
      );
  };
  const Z = [0, 0, 0];
  // Fighters stay readable: light, fire and bloom are weaker over a painted body (final pass).
  const guardBody = (x, y, k, a = 1) => {
    if (lN < 156) put(Lb, lN++, x, y, 18 * k, 0, 23 * k, 30 * k, 2, 0, Z, a, Z, 0, 0, 0, 1, 0);
  };
  function light(x, y, h, r, c, i) {
    if (i < 0.01) return;
    c = lin(c);
    lightList.push([x, y, r, c, i]);
    if (lN < 140) put(Lb, lN++, x, y, h * 0.6, 0, r, r, 0, 0, c, i, Z, 0, 0, 0, 1, 0);
  }
  const warp = (x, y, h, r, R, w, k) => {
    if (!api.calm && lN < 146) put(Lb, lN++, x, y, h, 0, r, r, 1, 0, Z, k, Z, 0, w, R, 1, 0);
  };
  // ribbon through [x,y] points with width(q) and alpha(q); v.x is distance unless trail
  function ribbon(kind, pts, w, c, c2, alpha, o = {}) {
    const n = pts.length;
    if (n < 2) return;
    for (const q of pts) if (!Number.isFinite(q[0] + q[1])) return;
    c = lin(c);
    c2 = lin(c2);
    const sd = o.sd ?? 0,
      m = (o.m ?? mask) >= 0 ? (o.m ?? mask) : 0;
    let dist = 0;
    const L = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(n - 1, i + 1)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1,
        q = i / (n - 1);
      if (i) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const ww = typeof w === 'function' ? w(q) : w;
      L.push([
        pts[i][0],
        pts[i][1],
        (-dy / l) * ww,
        (dx / l) * ww,
        o.trail ? q : dist / T,
        typeof alpha === 'function' ? alpha(q) : alpha,
      ]);
    }
    const ve = (p, s) => {
      const i = rN++ * RV;
      Rb[i] = p[0] + p[2] * s;
      Rb[i + 1] = p[1] + p[3] * s;
      Rb[i + 2] = p[4];
      Rb[i + 3] = s;
      Rb[i + 4] = kind;
      Rb[i + 5] = sd;
      Rb[i + 6] = m;
      Rb[i + 7] = 0;
      Rb[i + 8] = c[0];
      Rb[i + 9] = c[1];
      Rb[i + 10] = c[2];
      Rb[i + 11] = p[5];
      Rb[i + 12] = c2[0];
      Rb[i + 13] = c2[1];
      Rb[i + 14] = c2[2];
      Rb[i + 15] = 0;
    };
    for (let i = 0; i < n - 1; i++) {
      if (rN > 25990) return;
      const a = L[i],
        b = L[i + 1];
      ve(a, -1);
      ve(a, 1);
      ve(b, -1);
      ve(a, 1);
      ve(b, 1);
      ve(b, -1);
    }
  }

  // ---------------------------------------------------------------- particles with height, gravity and bounce
  // Fights at the edge of the screen get fewer particles; thin is set for each event.
  let parts = [],
    acts = [],
    thin = 1;
  function pt(k, x, y, h, vx, vy, vh, L, s, c, c2, o = {}) {
    if (parts.length > (api.q.max || 3600)) return;
    parts.push({
      k,
      x,
      y,
      h,
      vx,
      vy,
      vh,
      t: 0,
      L,
      s,
      e: o.e ?? 0,
      c: lin(c),
      c2: lin(c2 || c),
      a: o.a ?? 1,
      g: o.g || 0,
      d: o.d ?? 1.5,
      w: o.w || 0,
      rot: o.rot ?? rnd() * TAU,
      st: o.st || 0,
      b: o.b ?? 0,
      add: o.add ?? 1,
      sd: rnd(),
      i: o.i ?? 1,
      sy: o.sy || 1,
      m: mask,
      sw: o.sw || 0,
      dl: o.dl || 0,
      gl: o.gl || 0,
      fi: o.fi ?? 0,
    });
  }
  function burst(n, k, x, y, h, sp, L, s, c, c2, o = {}) {
    n = Math.max(
      1,
      Math.round(
        n * thin * (api.light ? 0.35 : api.calm ? 0.6 : 1) * (api.lean ? 0.5 : 1) * (api.q.parts ?? 1),
      ),
    );
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? rnd() * TAU : o.dir + rr(-1, 1) * (o.fan ?? 0.5),
        v = sp * rr(0.25, 1),
        d = (o.r || 0) * Math.sqrt(rnd());
      pt(
        k,
        x + Math.cos(a) * d,
        y + Math.sin(a) * d,
        h + rr(0, o.hr || 0),
        Math.cos(a) * v,
        Math.sin(a) * v,
        rr(o.v0 ?? 0, o.v1 ?? 0),
        L * rr(0.6, 1.2),
        s * rr(0.6, 1.35),
        c,
        c2,
        o,
      );
    }
  }
  const act = (L, f, dl = 0) => acts.push({ t: -dl, L, f, m: mask });
  const TC = [0, 0, 0];
  function tick(dt) {
    for (let i = acts.length; i--;) {
      const a = acts[i];
      a.t += dt;
      if (a.t > a.L) {
        acts.splice(i, 1);
        continue;
      }
      if (a.t < 0) continue;
      mask = a.m;
      a.f(a.t / a.L, a.t, dt, a);
    }
    let lastD = NaN,
      lastK = 1;
    for (let i = parts.length; i--;) {
      const p = parts[i];
      if (p.dl > 0) {
        p.dl -= dt;
        continue;
      }
      p.t += dt;
      if (p.t >= p.L) {
        parts[i] = parts[parts.length - 1];
        parts.pop();
        continue;
      }
      const k = p.d === lastD ? lastK : ((lastD = p.d), (lastK = Math.exp(-p.d * dt)));
      p.vx *= k;
      p.vy *= k;
      p.vh = p.vh * (p.g > 0 ? 1 : k) - p.g * dt;
      if (p.sw) {
        const z = p.sw * dt,
          q = p.vx;
        p.vx = q * Math.cos(z) - p.vy * Math.sin(z);
        p.vy = q * Math.sin(z) + p.vy * Math.cos(z);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.h += p.vh * dt;
      p.rot += p.w * dt;
      if (p.h < 0) {
        p.h = 0;
        p.vh = p.vh < -24 ? -p.vh * p.b : 0;
        p.vx *= 0.6;
        p.vy *= 0.6;
        p.w *= 0.5;
      }
      const u = p.t / p.L,
        s = lerp(p.s, p.e, p.k === 2 ? Math.sqrt(u) : u),
        f = (p.fi ? cl(u / p.fi) : 1) * (p.k === 2 || p.k === 3 ? 1 : Math.min(1, (1 - u) * 2.4)) * p.a;
      let rot = p.rot,
        sx = s;
      if (p.st) {
        const X = p.vx,
          Y = p.vy - p.vh,
          v = Math.hypot(X, Y);
        rot = Math.atan2(Y, X);
        sx = s * (1 + Math.min(v * p.st, 13));
      }
      if (aN < MAX) {
        const own = p.k === 2 || p.k === 3 || p.k === 5 || p.k === 6 || p.k === 8 || p.k === 9;
        if (!own) {
          const i2 = p.i * (1 - u * 0.5);
          TC[0] = lerp(p.c2[0], p.c[0], u) * i2;
          TC[1] = lerp(p.c2[1], p.c[1], u) * i2;
          TC[2] = lerp(p.c2[2], p.c[2], u) * i2;
        }
        put(
          A,
          aN++,
          p.x,
          p.y,
          p.h,
          rot,
          sx,
          s * p.sy,
          p.k,
          p.sd,
          own ? p.c : TC,
          f,
          own ? p.c2 : TC,
          u,
          0,
          0,
          p.add,
          p.m,
        );
      }
      if (p.h > 5 && (p.k === 8 || p.k === 5) && gN < 880)
        put(G, gN++, p.x, p.y, 0, 0, s * 0.9, s * 0.5, 11, 0, Z, 0.4, Z, u, 0, 0, 0, p.m);
      if (p.gl) light(p.x, p.y, p.h, p.gl, p.c2, 0.35 * (1 - u));
    }
  }
  const bump = v => {
      if (api.level === 'full') shake = Math.max(shake, v);
    },
    darken = v => {
      dimT = Math.max(dimT, v);
    };
  const near = (x, y, r) => cam && Math.hypot(x - cam.px, y - cam.py) < r * T;

  // ---------------------------------------------------------------- building blocks
  const FIRE = ['#f2641a', '#ffb52e'],
    PYRE = FIRE,
    ICE = ['#2f86e6', '#d6fbff'],
    BOLT = ['#3f6dff', '#e6f6ff'],
    LEAF = ['#1fae6a', '#d4ffb0'],
    GOLDC = ['#ff8a1e', '#ffdf86'],
    ARC = ['#7a3cf0', '#f0ccff'];
  // Paladin light: nearly white with a thin gold edge, so it is not an Ascended's gold and not a Ranger's green.
  const HOLY = ['#f0bd5a', '#fffdf4'],
    CIRCLE = [0, 1, 4];
  const cross = (x, y, h, r, L = 0.24, a = 1) =>
    act(L, u => {
      const k = (1 - u) * a,
        q = ez(u * 5);
      ar(31, x, y, h, r * 0.8 * q, HOLY[0], 1.25 * k, '#ffffff', { sy: r * 0.34 });
      ar(31, x, y, h - r * 0.18, r * 1.25 * q, HOLY[0], 1.35 * k, '#ffffff', {
        rot: Math.PI / 2,
        sy: r * 0.34,
      });
      ar(0, x, y, h, r * 0.5, HOLY[0], 0.5 * k, '#ffffff');
    });
  const holyHeal = (x, y, r = 1) => {
    shade(x, y, 30, 0.3, 0.6);
    glyph(x, y, 28 * Math.max(1, r * 0.95), 4, HOLY, 1, { spin: 0.5, a: 0.9 });
    act(0.95, u => {
      const k = Math.sin(Math.PI * cl(u));
      ar(28, x, y, 46, 17, HOLY[0], 1, HOLY[1], { u, sy: 46, sd: 0.2 });
      ar(28, x, y, 46, 6, '#ffffff', 0.7, '#ffffff', { u, sy: 46, sd: 0.6 });
      light(x, y, 20, 92, '#ffe2a0', 0.95 * k);
    });
    ring(x, y, 34, HOLY, 0.5, { w: 0.08 });
    motes(13, x, y, 17, HOLY, { k: 7, s: 2.8, L: 1.1, v0: 28, v1: 80 });
    feathers(5, x, y, 42, HOLY, { L: 1.5, s: 4.2, sp: 26 });
  };
  const ring = (x, y, r, c, L = 0.42, o = {}) =>
    act(
      L,
      u =>
        gd(21, x, y, r, c[0], o.a ?? 1, c[1], {
          u,
          p0: o.half || 0,
          p1: o.w ?? 0.13,
          rot: o.rot || 0,
          sd: o.sd ?? 0.3,
        }),
      o.dl || 0,
    );
  const glyph = (x, y, r, cell, c, L, o = {}) => {
    const sd = rnd();
    act(L, u => gd(22, x, y, r, c[0], o.a ?? 1, c[1], { u, p0: cell, p1: o.spin ?? 0.8, sd }), o.dl || 0);
  };
  const flash = (x, y, h, r, c, L = 0.16, a = 1) => {
    const q = rnd() * TAU;
    act(L, u => {
      const k = 1 - u;
      ar(1, x, y, h, r * (1.1 - u * 0.35), c[0], a * k * 1.15, '#ffffff', { rot: q });
      ar(0, x, y, h, r * 0.6, c[0], a * k * 0.8, c[1]);
    });
  };
  const flare = (x, y, h, r, c, L = 0.3) =>
    act(L, u => ar(31, x, y, h, r * (1 + u * 0.25), c[0], (1 - u) * (1 - u) * 1.1, c[1], { sy: r * 0.5 }));
  const glow = (x, y, h, r, c, i, L) => act(L, u => light(x, y, h, r, c, i * (1 - u) * (1 - u)));
  const shade = (x, y, r, a, L) =>
    act(L, u => gd(11, x, y, r, '#1a0d16', a * (1 - sm(u)), '#1a0d16', { add: 0 }));
  const wave = (x, y, h, r, k, L = 0.38) => act(L, u => warp(x, y, h, r, 0.9 * ez(u), 0.09, k * (1 - u)));
  const smoke = (n, x, y, h, sp, L, s, o = {}) =>
    burst(n, 2, x, y, h, sp, L, s, o.c || '#2a1a26', o.c2 || '#8d6a5c', {
      e: s * (o.gr || 2),
      add: 0,
      a: o.a ?? 0.55,
      v0: o.v0 ?? 10,
      v1: o.v1 ?? 34,
      d: o.d ?? 2.6,
      r: o.r ?? 8,
      fi: 0.12,
      dl: o.dl || 0,
      dir: o.dir,
      fan: o.fan,
    });
  const sparks = (n, x, y, h, sp, c, o = {}) =>
    burst(n, 4, x, y, h, sp, o.L || 0.55, o.s || 2, c[0], c[1], {
      st: 0.045,
      g: o.g ?? 420,
      b: 0.42,
      v0: o.v0 ?? 20,
      v1: o.v1 ?? 170,
      d: 1.1,
      i: 2.6,
      e: 0.5,
      dir: o.dir,
      fan: o.fan,
      r: o.r || 3,
    });
  const rocks = (n, x, y, sp, s, c = '#5b4034', c2 = '#c89a72', o = {}) =>
    burst(n, 8, x, y, 2, sp, 0.95, s, c, c2, {
      g: 520,
      b: 0.38,
      v0: 90,
      v1: o.v1 || 230,
      add: 0,
      w: rr(-9, 9),
      d: 0.7,
      e: s * 0.7,
      r: o.r || 8,
    });
  const motes = (n, x, y, r, c, o = {}) =>
    burst(n, o.k ?? 1, x, y, o.h ?? 2, o.sp ?? 14, o.L || 0.95, o.s || 3.4, c[0], c[1], {
      r,
      v0: o.v0 ?? 18,
      v1: o.v1 ?? 70,
      d: 0.9,
      i: 1.9,
      rot: o.k === 7 ? 0 : undefined,
      w: o.k === 7 ? 0 : 3,
      sw: o.sw || 0,
    });
  const leaves = (n, x, y, sp, o = {}) =>
    burst(n, 6, x, y, o.h ?? 10, sp, o.L || 1, o.s || 4.2, '#1c7a48', '#a8f0a0', {
      g: 60,
      v0: 20,
      v1: 95,
      add: 0.1,
      w: rr(-8, 8),
      d: 1.7,
      sw: o.sw ?? 2.4,
      r: o.r || 10,
    });

  // ---------------------------------------------------------------- spells
  // Blasts that land together share one light and one scorch mark, so fighters inside stay visible.
  let blasts = [];
  function explosion(x, y, r, big = false, FIRE = PYRE, hot = '#fb7a1c', top = '#ffd450') {
    blasts = blasts.filter(b => now - b[2] < 3.2);
    const mate = blasts.filter(b => now - b[2] < 0.22 && Math.hypot(b[0] - x, b[1] - y) < r * T * 1.7).length,
      burnt = blasts.some(b => Math.hypot(b[0] - x, b[1] - y) < r * T * 0.8);
    const crowd = blasts.filter(b => now - b[2] < 0.8).length;
    blasts.push([x, y, now]);
    smother(x, y, (r + 0.8) * T, 0.55);
    if (mate || crowd > 1) return pop(x, y, r * T, FIRE, hot, top, mate);
    const R = r * T,
      k = big ? 1.5 : 1,
      sd = rnd();
    shade(x, y, R * 1.5, 0.75, 0.55);
    act(big ? 1.15 : 0.85, u =>
      ar(20, x, y, 6 + u * 16, R * 1.28, FIRE[0], 1, FIRE[1], { u, sd, rot: sd * 6 }),
    );
    act(
      big ? 0.8 : 0.55,
      u =>
        ar(20, x + R * 0.18, y - R * 0.1, 14 + u * 22, R * 0.82, hot, 1, top, {
          u,
          sd: sd + 0.4,
          rot: sd * 3,
        }),
      0.045,
    );
    ring(x, y, R * 1.12, FIRE, 0.42, { w: 0.17, a: 1.2 });
    if (big) ring(x, y, R * 1.7, GOLDC, 0.6, { w: 0.08, dl: 0.08 });
    flash(x, y, 10, R * 0.95, GOLDC, 0.13);
    flare(x, y, 10, R * 2.6, ['#ff7a2a', '#fff0c0'], 0.26);
    sparks(34 * k, x, y, 8, R * 4.2, GOLDC, { L: 0.75, s: 2.2, v1: 240 });
    rocks(8 * k, x, y, R * 2.2, big ? 5 : 3);
    smoke(8 * k, x, y, 8, R * 1.1, 1.2, R * 0.2, { r: R * 0.5, dl: 0.2, a: 0.45 });
    for (let i = 0; i < 10 * k; i++) {
      const a = rnd() * TAU,
        d = R * rr(0.35, 0.85);
      pt(
        3,
        x + Math.cos(a) * d,
        y + Math.sin(a) * d,
        5,
        Math.cos(a) * 26,
        Math.sin(a) * 18,
        rr(8, 28),
        rr(0.35, 0.95),
        rr(7, 13) * k,
        FIRE[0],
        FIRE[1],
        { e: 2, rot: 0, sy: 1.35, add: 0.75, d: 3 },
      );
    }
    if (!burnt) act(4.5, u => gd(26, x, y, R * 1.02, FIRE[0], 0.95, FIRE[1], { u, sd, add: 1 }));
    glow(x, y, 20, R * 4.2, hot, big ? 3.6 : 2.5, 0.62);
    act(1.3, u => light(x, y, 8, R * 2.1, FIRE[0], 0.55 * (1 - u) * (0.8 + 0.2 * Math.sin(now * 31))));
    wave(x, y, 6, R * 1.9, big ? 0.8 : 0.42);
    if (near(x, y, 9)) bump(big ? 7 : 3.4);
    if (big) darken(0.34);
  }
  // second and third blast of one volley: rolling rim fire instead of another white flash
  function pop(x, y, R, c, hot, top, n) {
    const sd = rnd(),
      dl = 0.05 * n;
    act(
      0.6,
      u => ar(20, x, y, 8 + u * 14, R * 0.8, c[0], 0.55, c[1], { u: 0.18 + u * 0.82, sd, rot: sd * 6 }),
      dl,
    );
    ring(x, y, R * 1.08, c, 0.42, { w: 0.15, dl, a: 1 });
    ring(x, y, R * 0.6, GOLDC, 0.34, { w: 0.1, dl: dl + 0.05, a: 0.8 });
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9 + sd;
      pt(
        3,
        x + Math.cos(a) * R * 0.86,
        y + Math.sin(a) * R * 0.86,
        5,
        Math.cos(a) * 26,
        Math.sin(a) * 18,
        rr(12, 30),
        rr(0.4, 0.7),
        rr(9, 13),
        c[0],
        c[1],
        { e: 2, rot: 0, sy: 1.4, add: 0.75, d: 3, dl },
      );
    }
    sparks(12, x, y, 8, R * 3.6, GOLDC, { L: 0.6, v1: 200 });
    glow(x, y, 14, R * 2.4, hot, 0.7, 0.4);
  }
  function frost(x, y, r, nova) {
    const R = r * T,
      sd = rnd();
    shade(x, y, R * 1.2, 0.5, 0.5);
    act(nova ? 1.7 : 1.25, u => gd(24, x, y, R * 1.02, ICE[0], 1.15, ICE[1], { u, sd, add: 0.65 }));
    ring(x, y, R * 1.05, ICE, 0.4, { w: 0.13 });
    if (nova) glyph(x, y, R * 0.72, 3, ['#58baff', '#f2ffff'], 0.8, { spin: 0.5 });
    const n = nova ? 17 : 9;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + sd * 6,
        d = R * (nova ? rr(0.62, 0.95) : rr(0.2, 0.82)),
        X = x + Math.cos(a) * d,
        Y = y + Math.sin(a) * d,
        s = rr(9, 17) * (nova ? 1.15 : 0.95),
        q = Math.cos(a) * 0.38,
        z = rnd(),
        dl = (d / R) * 0.09;
      act(
        rr(0.6, 0.95),
        u => {
          const g = ez(u * 7) * (1 - sm((u - 0.66) / 0.34) * 0.75);
          ar(9, X, Y, s * g, s * 0.44, ICE[0], 1 - sm((u - 0.72) / 0.28), ICE[1], {
            sy: s * g,
            rot: q,
            sd: z,
            add: 0.12,
          });
        },
        dl,
      );
      act(0.05, () => {}, dl);
      if (i % 2)
        pt(5, X, Y, 8, Math.cos(a) * 40, Math.sin(a) * 40, rr(50, 120), 0.7, rr(2.5, 4.5), ICE[0], ICE[1], {
          g: 330,
          b: 0.3,
          add: 0.15,
          w: 8,
          dl: dl + 0.5,
        });
    }
    burst(16, 5, x, y, 8, R * 2.4, 0.7, 3.6, ICE[0], ICE[1], {
      g: 260,
      v0: 40,
      v1: 150,
      b: 0.4,
      add: 0.15,
      w: 9,
    });
    burst(6, 2, x, y, 3, R * 1.6, 1.3, R * 0.16, '#3f86c8', '#d2efff', {
      e: R * 0.36,
      add: 0.1,
      a: 0.26,
      r: R * 0.6,
      d: 3,
      fi: 0.15,
      v0: 2,
      v1: 12,
    });
    motes(18, x, y, R * 0.8, ICE, { L: 1.2 });
    flash(x, y, 8, R * 0.6, ICE, 0.16);
    glow(x, y, 12, R * 3, '#58baff', nova ? 1.3 : 1.1, 0.65);
    wave(x, y, 4, R * 1.5, 0.3);
    if (nova && near(x, y, 4)) bump(2.4);
  }
  function lightning(f) {
    const n = Math.max(4, Math.ceil(f.r * 3.2)),
      ax = f.x * T,
      ay = f.y * T - 13,
      bx = ax + Math.cos(f.angle) * f.r * T,
      by = ay + Math.sin(f.angle) * f.r * T,
      nx = -Math.sin(f.angle),
      ny = Math.cos(f.angle);
    let strands = [],
      at = -1;
    const make = amp => {
      const p = [[ax, ay]];
      for (let i = 1; i < n; i++) {
        const q = i / n,
          o = (rnd() - 0.5) * amp * Math.sin(Math.PI * q);
        p.push([lerp(ax, bx, q) + nx * o, lerp(ay, by, q) + ny * o]);
      }
      p.push([bx, by]);
      return p;
    };
    act(0.42, (u, t) => {
      if (t - at > 0.045) {
        at = t;
        strands = [make(26), make(44)];
        const b = strands[0];
        strands.forks = [];
        for (let i = 1; i < b.length - 1; i++)
          if (rnd() < 0.5) {
            let [X, Y] = b[i],
              a = f.angle + rr(-1.2, 1.2);
            const q = [[X, Y]];
            for (let j = 0; j < 4; j++) {
              a += rr(-0.7, 0.7);
              X += Math.cos(a) * rr(5, 11);
              Y += Math.sin(a) * rr(5, 11);
              q.push([X, Y]);
            }
            strands.forks.push(q);
          }
      }
      const k = Math.pow(1 - u, 1.3);
      ribbon(
        4,
        [
          [ax, ay],
          [bx, by],
        ],
        26,
        '#3f6dff',
        '#7fb4ff',
        0.16 * k,
      );
      ribbon(2, strands[0], 13, BOLT[0], BOLT[1], 1.35 * k);
      ribbon(2, strands[1], 8, '#5a8cff', '#cfe8ff', 0.75 * k);
      for (const q of strands.forks) ribbon(2, q, z => 5 * (1 - z * 0.7), BOLT[0], '#cfe8ff', 0.8 * k);
      for (const q of [0.15, 0.5, 0.85])
        light(lerp(ax, bx, q), lerp(ay, by, q) + 13, 10, 86, '#6a9cff', 1.25 * k);
      ar(1, bx, by, 0, 26 * (1 - u * 0.4), '#7fb4ff', 1.5 * k, '#ffffff', { rot: t * 5 });
    });
    flash(bx, by, 0, 34, BOLT, 0.2);
    sparks(16, bx, by + 13, 13, 150, ['#5a8cff', '#eaf6ff'], { L: 0.5 });
    act(
      0.6,
      u => {
        if (rnd() < 0.5) {
          const a = rnd() * TAU,
            p = [[bx, by]];
          let X = bx,
            Y = by,
            z = a;
          for (let j = 0; j < 4; j++) {
            z += rr(-1, 1);
            X += Math.cos(z) * 6;
            Y += Math.sin(z) * 6;
            p.push([X, Y]);
          }
          ribbon(2, p, 3.5, BOLT[0], BOLT[1], 0.9 * (1 - u));
        }
      },
      0.1,
    );
    gdStain(bx, by + 13, 20, '#2c1a38');
    if (near(f.x * T, f.y * T, 5)) bump(2);
  }
  const gdStain = (x, y, r, c) => {
    const sd = rnd();
    act(2.6, u => gd(26, x, y, r, '#5a6cff', 0.75, '#cfe0ff', { u, sd }));
  };
  // ---- The god version of the Mage (Last Light): the same skills, but they look like the sun. Pictures only, no rule reads this.
  const SUN = ['#ff9d1e', '#fff6cf'],
    SKY = ['#2f8cff', '#e2f6ff'];
  // Sunbeam becomes a pillar of light: three braided ribbons, a sun at the hand, suns running along it, a glowing line on the ground.
  function godbeam(f) {
    const ax = f.x * T,
      ay = f.y * T - 12,
      dx = Math.cos(f.angle),
      dy = Math.sin(f.angle),
      L = f.r * T,
      bx = ax + dx * L,
      by = ay + dy * L,
      sd = rnd(),
      calm = api.calm ? 0.55 : 1;
    act(0.62, (u, t) => {
      const k = 1 - sm((u - 0.25) / 0.75),
        P = [];
      for (let i = 0; i <= 10; i++) P.push([lerp(ax, bx, i / 10), lerp(ay, by, i / 10)]);
      darken(0.3 * k);
      ribbon(4, P, 58 * (0.5 + 0.5 * k), SUN[0], SUN[0], 0.34 * k * calm);
      ribbon(0, P, 27 * k + 3, SUN[0], SUN[1], 1.35 * k, { sd });
      ribbon(0, P, 10 * k + 1, '#ffffff', '#ffffff', 1.2 * k, { sd: sd + 0.3 });
      for (const s of [0, 2.09, 4.19]) {
        const q = [],
          m = Math.ceil(L / 7);
        for (let i = 0; i <= m; i++) {
          const z = i / m,
            o = Math.sin(z * L * 0.06 - t * 26 + s) * 22 * (0.4 + 0.6 * k);
          q.push([ax + dx * z * L - dy * o, ay + dy * z * L + dx * o]);
        }
        ribbon(
          2,
          q,
          4.5,
          s ? SUN[0] : SKY[0],
          s ? SUN[1] : SKY[1],
          z => 1.1 * k * Math.sin(Math.PI * cl(z * 1.04)),
        );
      }
      for (let j = 0; j < 4; j++) {
        const z = (t * 2.6 + j / 4) % 1;
        ar(1, ax + dx * z * L, ay + dy * z * L, 0, 26 * k, SUN[0], 1.1 * k, '#ffffff', { rot: t * 8 + j });
      }
      ar(1, ax + dx * 12, ay + dy * 12, 0, 40 * k + 4, SUN[0], 1.2 * k, '#ffffff', { rot: -t * 7 });
      ar(1, bx, by, 0, 54 * k, SUN[0], 1.5 * k, '#ffffff', { rot: t * 6 });
      for (let i = 0; i < 6; i++)
        light(lerp(ax, bx, (i + 0.5) / 6), lerp(ay, by, (i + 0.5) / 6) + 12, 8, 150, '#ffb040', 1.3 * k);
    });
    act(1.5, u =>
      ribbon(
        4,
        [
          [ax, ay + 12],
          [bx, by + 12],
        ],
        15 * (1 - u * 0.5),
        SUN[0],
        SUN[1],
        0.55 * (1 - u) * (1 - u),
      ),
    );
    for (let i = 0, n = Math.round((L / 16) * calm) + 3; i < n; i++) {
      const z = i / n;
      ring(ax + dx * z * L, ay + dy * z * L + 12, 17, SUN, 0.45, { w: 0.1, dl: z * 0.16, a: 0.8 });
    }
    burst(Math.round(26 * calm), 1, bx, by + 12, 14, 150, 0.8, 3.2, SUN[0], SUN[1], {
      v0: 20,
      v1: 150,
      r: 10,
      i: 2.2,
      d: 2,
    });
    sparks(Math.round(26 * calm), bx, by + 12, 12, 230, GOLDC, {
      dir: f.angle + Math.PI,
      fan: 1.6,
      L: 0.7,
      g: 240,
    });
    flare(bx, by + 12, 12, 130, SUN, 0.4);
    ring(bx, by + 12, 46, SUN, 0.5, { w: 0.16 });
    ring(bx, by + 12, 70, SKY, 0.6, { w: 0.07, dl: 0.07 });
    glyph(ax - dx * 2, ay + 12, 46, 1, SUN, 0.8, { spin: 2.6 });
    if (near(ax, ay, 8)) bump(3);
  }
  // The spark becomes a small sun with a tail; where it ends it splits into little ones.
  function godshot(x, y, q, t) {
    const P = q.p;
    if (P.length > 1) {
      ribbon(3, P, 24, SUN[0], SUN[1], 1.15, { trail: 1 });
      ribbon(2, P, 5, SUN[0], '#ffffff', 0.9, { trail: 1 });
    }
    ar(1, x, y - 12, 0, 40 + 3 * Math.sin(t * 30), SUN[0], 1.5, '#ffffff', { rot: t * 9 });
    ar(0, x, y - 12, 0, 24, SUN[0], 1.4, SUN[1]);
    ar(0, x, y - 12, 0, 11, '#ffffff', 1.4, '#ffffff');
    light(x, y, 12, 120, '#ffb648', 1.1);
    if (rnd() < api.dt * (api.calm ? 20 : 46))
      pt(1, x + rr(-4, 4), y, 12 + rr(-4, 4), rr(-26, 26), rr(-26, 26), rr(0, 30), 0.5, 3, SUN[0], SUN[1], {
        i: 2,
        d: 1.5,
      });
  }
  function godsplit(x, y) {
    const n = api.calm ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + rnd() * 0.5;
      pt(1, x, y + 12, 12, Math.cos(a) * 105, Math.sin(a) * 85, rr(20, 70), 0.55, 7, SUN[0], SUN[1], {
        i: 2.2,
        d: 2.6,
        g: 140,
        b: 0.4,
      });
    }
    ring(x, y + 12, 30, SUN, 0.36, { w: 0.16 });
    ring(x, y + 12, 18, SKY, 0.3, { w: 0.12, dl: 0.04 });
    flash(x, y + 12, 12, 30, SUN, 0.16);
    glow(x, y + 12, 12, 120, '#ffb648', 1.2, 0.35);
  }
  // Mend, Haste and every step.
  function godmend(x, y) {
    glyph(x, y, 54, 1, SUN, 1.2, { spin: 1.6 });
    column(x, y, 150, 26, SUN, 1);
    for (let i = 0; i < 3; i++) ring(x, y, 30 + 18 * i, i % 2 ? SKY : SUN, 0.6, { w: 0.1, dl: i * 0.12 });
    motes(api.calm ? 14 : 30, x, y, 34, SUN, { L: 1.2, s: 4.2, v0: 40, v1: 130 });
    glow(x, y, 20, 190, '#ffd070', 1.5, 0.8);
  }
  function godhaste(x, y, a) {
    feathers(api.calm ? 8 : 18, x, y, 16, SUN, { L: 1.3, s: 6, sp: 120, r: 14 });
    ring(x, y, 62, SUN, 0.45, { w: 0.16 });
    ring(x, y, 40, SKY, 0.38, { w: 0.1 });
    flash(x, y, 14, 44, SUN, 0.2);
    wave(x, y, 6, 90, 0.5);
    act(0.5, u =>
      ar(23, x, y, 14, 40 * (1 + u), SUN[0], 1 - u, SUN[1], { u, rot: a + Math.PI, p0: 1.6, p1: 1, sd: 0.4 }),
    );
  }
  function beam(f) {
    if (f.god) return godbeam(f);
    const C1 = { '#64ffd7': ['#12b8a0', '#c8fff0'], '#eea5ff': ARC }[f.color] || ['#1f8fe8', '#dffaff'],
      ax = f.x * T,
      ay = f.y * T - 12,
      dx = Math.cos(f.angle),
      dy = Math.sin(f.angle),
      L = f.r * T,
      bx = ax + dx * L,
      by = ay + dy * L,
      sd = rnd(),
      w0 = f.color === '#64ffd7' ? 12 : 16;
    act(0.46, (u, t) => {
      const k = 1 - sm((u - 0.18) / 0.82),
        w = w0 * (0.35 + 0.65 * k) * (1 + 0.35 * Math.max(0, 1 - u * 8)),
        P = [];
      for (let i = 0; i <= 10; i++) P.push([lerp(ax, bx, i / 10), lerp(ay, by, i / 10)]);
      ribbon(4, P, w * 2.6, C1[0], C1[0], 0.26 * k);
      ribbon(0, P, w, C1[0], C1[1], 1.25 * k, { sd });
      for (const s of [0, Math.PI]) {
        const q = [];
        const m = Math.ceil(L / 7);
        for (let i = 0; i <= m; i++) {
          const z = i / m,
            o = Math.sin(z * L * 0.075 - t * 30 + s) * w * 0.95;
          q.push([ax + dx * z * L - dy * o, ay + dy * z * L + dx * o]);
        }
        ribbon(2, q, 3.2, C1[0], C1[1], z => 0.85 * k * Math.sin(Math.PI * cl(z * 1.04)));
      }
      ar(29, ax + dx * 9, ay + dy * 9, 0, 13 * k + 3, C1[0], 0.9 * k, C1[1], {
        rot: f.angle,
        sy: 19 * k + 5,
      });
      ar(1, bx, by, 0, 34 * k, C1[0], 1.5 * k, '#ffffff', { rot: t * 6 });
      ar(0, bx, by, 0, 30 * k, C1[0], 1.1 * k, C1[1]);
      for (let i = 0; i < 5; i++)
        light(lerp(ax, bx, (i + 0.5) / 5), lerp(ay, by, (i + 0.5) / 5) + 12, 8, 96, C1[0], 1.0 * k);
      if (u < 0.5 && rnd() < 0.9) {
        const z = rnd();
        pt(
          1,
          ax + dx * z * L,
          ay + dy * z * L + 12,
          12,
          rr(-30, 30),
          rr(-30, 30),
          rr(0, 50),
          rr(0.3, 0.8),
          rr(2, 4),
          C1[0],
          C1[1],
          { i: 2.2, d: 2 },
        );
      }
    });
    flash(ax + dx * 8, ay + dy * 8 + 12, 12, 24, C1, 0.16);
    sparks(20, bx, by + 12, 12, 190, C1, { dir: f.angle + Math.PI, fan: 1.3, L: 0.6, g: 240 });
    flare(bx, by + 12, 12, 60, C1, 0.3);
    ring(bx, by + 12, 24, C1, 0.35, { w: 0.2 });
    act(1, u => {
      const P = [
        [ax, ay + 12],
        [bx, by + 12],
      ];
      ribbon(4, P, 7, C1[0], C1[0], 0.22 * (1 - u));
    });
    if (near(ax, ay, 1)) bump(1.6);
  }
  function firestream(f) {
    const ax = f.x * T,
      ay = f.y * T - 12,
      dx = Math.cos(f.angle),
      dy = Math.sin(f.angle),
      L = f.r * T,
      sd = rnd();
    act(0.34, u => {
      const k = 1 - u,
        a = cl(u * 1.3 - 0.25),
        P = [];
      for (let i = 0; i <= 10; i++) {
        const z = lerp(a, 1, i / 10);
        P.push([ax + dx * z * L, ay + dy * z * L]);
      }
      ribbon(
        1,
        P,
        q => (5 + 11 * q) * (0.5 + 0.5 * k),
        FIRE[0],
        FIRE[1],
        q => (0.35 + 0.65 * q) * k * 1.3,
        { sd },
      );
      light(ax + dx * L * 0.6, ay + dy * L * 0.6 + 12, 8, 90, '#ff7a30', 1.1 * k);
    });
    for (let i = 0; i < 9; i++) {
      const z = rnd();
      pt(
        3,
        ax + dx * z * L,
        ay + dy * z * L + 12,
        10,
        dx * 30 + rr(-14, 14),
        dy * 30 + rr(-14, 14),
        rr(8, 30),
        rr(0.25, 0.55),
        rr(5, 10),
        FIRE[0],
        FIRE[1],
        { e: 1, rot: 0, sy: 1.3, add: 0.75 },
      );
    }
    flash(ax + dx * 9, ay + dy * 9 + 12, 12, 20, GOLDC, 0.14);
  }
  function slash(f) {
    const x = f.x * T,
      y = f.y * T,
      r = f.r * T,
      full = f.full,
      dir = ++seedN % 2 ? 1 : -1,
      sd = rnd(),
      a = f.angle || 0,
      ST2 = ['#e0481a', '#ffc04a'];
    if (full) {
      for (let i = 0; i < 2; i++)
        act(
          0.44,
          u =>
            ar(23, x, y, 8, r * 1.12, ST2[0], 1.15, ST2[1], {
              u,
              rot: a + i * Math.PI + u * 3.2,
              p0: 1.62,
              p1: 1,
              sd: sd + i * 0.3,
              add: 0.85,
            }),
          i * 0.05,
        );
      act(
        0.5,
        u =>
          ar(23, x, y, 14, r * 0.82, '#ff7a26', 0.7, '#ffe49a', {
            u,
            rot: a + 1.4 + u * 4,
            p0: 2.2,
            p1: 1,
            sd: sd + 0.7,
          }),
        0.04,
      );
      ring(x, y, r * 1.1, GOLDC, 0.4, { w: 0.09 });
      act(0.55, u => gd(33, x, y, r * 1.25, '#6a4a38', 1, '#e2c49a', { u, sd, add: 0 }));
      sparks(22, x, y, 12, r * 3.6, GOLDC, { L: 0.5, r: r * 0.6 });
      glow(x, y, 14, r * 2.6, '#ff9a4a', 1.2, 0.4);
      wave(x, y, 8, r * 1.3, 0.45);
    } else {
      act(0.34, u =>
        ar(23, x, y, 8, r * 1.12, ST2[0], 1.2, ST2[1], { u, rot: a, p0: 1.45, p1: dir, sd, add: 0.85 }),
      );
      act(
        0.3,
        u =>
          ar(23, x, y, 13, r * 0.93, '#ff8f2a', 0.7, '#fff0b8', {
            u,
            rot: a + dir * 0.12,
            p0: 1.2,
            p1: dir,
            sd: sd + 0.5,
          }),
        0.035,
      );
      act(0.4, u =>
        gd(33, x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * 0.75, '#6a4a38', 0.55, '#e2c49a', {
          u,
          sd,
          add: 0,
        }),
      );
      for (let i = 0; i < 9; i++) {
        const q = a + dir * lerp(-1.2, 1.35, i / 8),
          d = r * rr(0.82, 1);
        pt(
          4,
          x + Math.cos(q) * d,
          y + Math.sin(q) * d,
          10,
          -Math.sin(q) * dir * 150,
          Math.cos(q) * dir * 150,
          rr(10, 60),
          rr(0.18, 0.42),
          1.7,
          GOLDC[0],
          GOLDC[1],
          { st: 0.05, g: 300, i: 2.6, dl: i * 0.012, e: 0.4 },
        );
      }
      glow(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, 12, r * 1.9, '#ffa050', 1.05, 0.26);
    }
  }
  function heal(x, y, r, c = LEAF, strong = true) {
    shade(x, y, 30, 0.35, 0.7);
    glyph(x, y, 26 * Math.max(1, r * 0.95), 2, c, 1.0, { spin: 0.9 });
    act(0.95, u => ar(28, x, y, 44, 20, c[0], 0.95, c[1], { u, sy: 44, sd: 0.2 }));
    act(0.95, (u, t) => {
      for (const s of [0, Math.PI]) {
        const q = [];
        for (let i = 0; i <= 20; i++) {
          const z = i / 20,
            b = z * 7 - t * 7 + s,
            w = 17 * (1 - z * 0.35),
            hh = z * 50 * ez(u * 2.2);
          q.push([x + Math.cos(b) * w, y + Math.sin(b) * w * 0.4 - hh]);
        }
        ribbon(3, q, 4.5, c[0], c[1], Math.sin(Math.PI * cl(u)) * 1.5, { trail: 1 });
      }
      light(x, y, 20, 95, c[0], 1.25 * Math.sin(Math.PI * cl(u)));
    });
    motes(12, x, y, 18, c, { k: 7, s: 3, L: 1.1, v0: 28, v1: 70 });
    motes(14, x, y, 20, c, { L: 1.2 });
    if (strong) leaves(9, x, y, 46);
  }
  function cracks(x, y, r, c, n, gold) {
    const R = r * T,
      sd = rnd();
    shade(x, y, R * 1.2, 0.5, 0.5);
    act(1.9, u => gd(25, x, y, R * 1.05, c[0], 1, c[1], { u, p0: n, sd }));
    act(0.6, u => gd(33, x, y, R * 1.25, '#5a4038', 1, '#dcbf98', { u, sd, add: 0 }));
    ring(x, y, R * 1.1, c, 0.4, { w: 0.15 });
    rocks(gold ? 15 : 7, x, y, R * 1.7, 4);
    smoke(7, x, y, 3, R * 1.2, 1.1, R * 0.2, { c: '#4a362f', c2: '#cbb091', a: 0.55 });
    sparks(14, x, y, 4, R * 2.6, c);
    glow(x, y, 8, R * 3, c[0], 1.7, 0.6);
    act(1.4, u => light(x, y, 3, R * 1.6, c[0], 0.5 * (1 - u)));
    flash(x, y, 8, R * 0.9, c, 0.16);
    wave(x, y, 4, R * 1.5, 0.8);
    if (near(x, y, 7)) bump(4.2);
  }
  function shatter(x, y, r, c) {
    const R = r * T;
    ring(x, y, R * 0.9, c, 0.4, { w: 0.15 });
    burst(26, 5, x, y, 14, 140, 0.9, 5, c[0], c[1], {
      g: 380,
      b: 0.4,
      v0: 40,
      v1: 210,
      add: 0.2,
      w: 9,
      r: 12,
    });
    flash(x, y, 14, R * 1.1, c, 0.2);
    motes(14, x, y, 16, c);
    glow(x, y, 14, R * 2.8, c[0], 1.5, 0.5);
    smoke(5, x, y, 6, 40, 0.9, 9, { c: '#33284a', c2: '#a99ac8', a: 0.5 });
    wave(x, y, 8, R * 1.3, 0.6);
  }
  function blink(f, knight) {
    const a = f.angle,
      ax = f.x * T,
      ay = f.y * T,
      bx = ax + Math.cos(a) * f.r * T,
      by = ay + Math.sin(a) * f.r * T,
      c = knight ? ['#e0542a', '#ffe0a0'] : ARC;
    act(0.45, u => ar(30, ax, ay, 12, 30 * (1 - u * 0.5), c[0], 1.2, c[1], { u, p0: 1 }));
    burst(18, 1, ax, ay, 14, 90, 0.55, 3.4, c[0], c[1], { v0: -10, v1: 60, r: 12, i: 2, d: 3 });
    const P = [];
    for (let i = 0; i <= 12; i++) P.push([lerp(ax, bx, i / 12), lerp(ay, by, i / 12) - 13]);
    act(0.36, u => {
      ribbon(3, P, 11 * (1 - u), c[0], c[1], 1.2 * (1 - u), { trail: 1 });
      light(bx, by, 14, 100, c[0], 1.5 * (1 - u));
    });
    flash(bx, by, 14, 34, c, 0.2);
    ring(bx, by, 34, c, 0.4, { w: 0.17 });
    if (!knight) glyph(bx, by, 26, 0, c, 0.6, { spin: 2 });
    else {
      sparks(16, bx, by, 8, 170, GOLDC, { dir: a, fan: 0.8 });
      act(0.5, u => gd(33, bx, by, 38, '#6a4a38', 1, '#e2c49a', { u, add: 0 }));
    }
    shade(ax, ay, 30, 0.4, 0.4);
  }
  function levelUp(x, y, c = GOLDC) {
    darken(0.1);
    shade(x, y, 46, 0.5, 1);
    glyph(x, y, 40, 1, c, 1.5, { spin: 0.5 });
    act(1.35, u => ar(28, x, y, 74, 26, c[0], 1.1, c[1], { u, sy: 74 }));
    act(1.2, (u, t) => {
      light(x, y, 24, 140, c[0], 1.7 * Math.sin(Math.PI * cl(u)));
      for (const s of [0, 2.09, 4.19]) {
        const q = [];
        for (let i = 0; i <= 16; i++) {
          const z = i / 16,
            b = z * 5 + t * 6 + s,
            w = 22 * (1 - z * 0.5);
          q.push([x + Math.cos(b) * w, y + Math.sin(b) * w * 0.42 - z * 62 * ez(u * 2)]);
        }
        ribbon(3, q, 2.6, c[0], c[1], Math.sin(Math.PI * cl(u)), { trail: 1 });
      }
    });
    ring(x, y, 52, c, 0.55, { w: 0.1 });
    ring(x, y, 70, c, 0.7, { w: 0.06, dl: 0.12 });
    motes(34, x, y, 24, c, { L: 1.5, v0: 40, v1: 130 });
    flare(x, y, 22, 90, c, 0.5);
  }
  // ---------------------------------------------------------------- legendary powers and ultimates
  const NIGHT = ['#6a1fc4', '#f0a0ff'],
    SUNC = ['#ff6a10', '#ffc93c'],
    DAWN = ['#2fbf7c', '#fff6b4'],
    HERO = [
      ['#2f8cff', '#e2f6ff'],
      ['#ff5a1e', '#ffd98a'],
      ['#2fbf7c', '#fff6b4'],
    ];
  const sun = (x, y, h, r, c, L, o = {}) => {
    const sd = rnd();
    act(
      L,
      u =>
        ar(
          35,
          x,
          y,
          h + (o.rise || 0) * ez(u * 1.4),
          r * (o.grow ? lerp(0.35, 1, ez(u * 3)) : 1),
          c[0],
          o.a ?? 1,
          c[1],
          { u, sd, p0: o.spin ?? 1.2 },
        ),
      o.dl || 0,
    );
  };
  const column = (x, y, h, w, c, L, a = 1, dl = 0) =>
    act(L, u => ar(28, x, y, h, w * (1 - u * 0.3), c[0], a, c[1], { u, sy: h, sd: 0.3 }), dl);
  const spikes = (n, x, y, R, s, c, o = {}) => {
    for (let i = 0; i < n; i++) {
      const a = (o.rot || 0) + (i * TAU) / n + (o.arc ? 0 : rr(-0.12, 0.12)),
        d = R * rr(o.in ?? 0.9, 1),
        X = x + Math.cos(a) * d,
        Y = y + Math.sin(a) * d,
        z = rnd(),
        q = Math.cos(a) * 0.34,
        S = s * rr(0.8, 1.2);
      act(
        o.L || 0.75,
        u => {
          const k = ez(u * 8) * (1 - sm((u - 0.6) / 0.4) * 0.8);
          ar(9, X, Y, S * k, S * 0.4, c[0], 1 - sm((u - 0.7) / 0.3), c[1], {
            sy: S * k,
            rot: q,
            sd: z,
            add: o.add ?? 0.25,
          });
        },
        (o.dl || 0) + rnd() * 0.05,
      );
    }
  };
  const rift = (x, y, R, c, n) => {
    const sd = rnd();
    shade(x, y, R * 1.1, 0.45, 0.6);
    act(1.9, u => gd(25, x, y, R * 1.05, c[0], 1, c[1], { u, p0: n, sd }));
  };
  const inward = (n, x, y, R, c, L = 0.5, dl = 0) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        d = R * rr(0.6, 1),
        v = d / L;
      pt(
        4,
        x + Math.cos(a) * d,
        y + Math.sin(a) * d,
        rr(2, 40),
        -Math.cos(a) * v,
        -Math.sin(a) * v,
        rr(-10, 20),
        L,
        2,
        c[0],
        c[1],
        { st: 0.05, d: 0, i: 2.4, dl: dl + rnd() * 0.12 },
      );
    }
  };
  const feathers = (n, x, y, h, c, o = {}) =>
    burst(n, 6, x, y, h, o.sp ?? 46, o.L ?? 2.2, o.s ?? 5.4, c[0], c[1], {
      g: 26,
      v0: 20,
      v1: 90,
      add: 0.25,
      w: rr(-3, 3),
      d: 1.5,
      sw: 1.6,
      r: o.r ?? 16,
      i: 1.2,
    });
  const wreath = (x, y, R, w, c, a, n = 40, sd = 0, kind = 1) => {
    const P = [];
    for (let i = 0; i <= n; i++) {
      const q = (i / n) * TAU;
      P.push([x + Math.cos(q) * R, y + Math.sin(q) * R]);
    }
    ribbon(kind, P, w, c[0], c[1], a, { sd });
  };
  const LEGEND = {
    'Second Dawn'(f, x, y, r) {
      const R = r * T;
      sun(x, y, 10, R * 0.62, SUNC, 0.55, { grow: 1, rise: 16 });
      ring(x, y, R * 1.08, SUNC, 0.42, { w: 0.15, a: 1.2 });
      ring(x, y, R * 0.8, ['#2f8cff', '#dff6ff'], 0.5, { w: 0.1, dl: 0.07 });
      flash(x, y, 14, R * 0.9, SUNC, 0.15);
      flare(x, y, 14, R * 1.9, SUNC, 0.3);
      sparks(18, x, y, 10, R * 4, GOLDC, { v1: 190 });
      motes(10, x, y, R * 0.5, ['#3aa6ff', '#e2f6ff'], { v0: 40, v1: 110 });
      glow(x, y, 14, R * 3.4, '#ffa040', 1.7, 0.45);
      wave(x, y, 8, R * 1.4, 0.5);
    },
    Cataclysm(f, x, y, r) {
      explosion(x, y, r, true, NIGHT, '#a42cff', '#ffc2f4');
      act(0.7, u => gd(30, x, y, r * T * 1.3, NIGHT[0], 1.2, NIGHT[1], { u, p0: -1 }));
      cracks(x, y, r * 0.95, NIGHT, 11, false);
      inward(14, x, y, r * T * 1.5, NIGHT, 0.25);
    },
    Worldbreaker(f, x, y, r) {
      const a = f.angle,
        L = r * T,
        dx = Math.cos(a),
        dy = Math.sin(a),
        n = Math.max(4, Math.round(r * 2)),
        sd = rnd();
      act(1.6, u => {
        const P = [];
        for (let i = 0; i <= 12; i++) {
          const q = (i / 12) * Math.min(1, u * 8),
            o = Math.sin(i * 2.7 + sd * 9) * 4;
          P.push([x + dx * L * q - dy * o, y + dy * L * q + dx * o]);
        }
        ribbon(4, P, 7 * (1 - u * 0.4), '#1a0a0c', '#1a0a0c', 0.75 * (1 - u));
        ribbon(2, P, 8 * (1 - u), FIRE[0], '#fff0b0', 1.5 * (1 - u) * (1 - u));
      });
      for (let i = 0; i < n; i++) {
        const q = (i + 1) / n,
          X = x + dx * L * q,
          Y = y + dy * L * q,
          dl = q * 0.24,
          s = 16 + 10 * q;
        for (const d of [-1, 1]) {
          const ox = -dy * d * s * 0.42,
            oy = dx * d * s * 0.42,
            z = rnd(),
            t2 = dx * 0.25 + ox * 0.012;
          act(
            0.72,
            u => {
              const k = ez(u * 7) * (1 - sm((u - 0.55) / 0.45) * 0.85);
              ar(9, X + ox, Y + oy, s * k, s * 0.42, '#a3401c', 1 - sm((u - 0.7) / 0.3), '#ffd98a', {
                sy: s * k,
                rot: t2,
                sd: z,
                add: 0.12,
              });
            },
            dl,
          );
        }
        act(
          0.4,
          u => {
            gd(33, X, Y, s * 1.9, '#5a4038', 0.9, '#dcbf98', { u, sd: q, add: 0 });
            light(X, Y, 10, 86, '#ff8a3a', 1.2 * (1 - u));
          },
          dl,
        );
        if (i % 2) act(0.02, () => {}, dl);
        burst(3, 8, X, Y, 2, 60, 0.9, 3.4, '#5b4034', '#c89a72', {
          g: 520,
          b: 0.35,
          v0: 90,
          v1: 210,
          add: 0,
          dl,
          w: 8,
        });
      }
      act(0.34, u => {
        const q = ez(u * 1.1);
        gd(21, x + dx * (L - 40) * q, y + dy * (L - 40) * q, 52, GOLDC[0], 1.3 * (1 - u * 0.4), GOLDC[1], {
          u: 0.62,
          p0: 1.1,
          p1: 0.34,
          rot: a,
          sd,
        });
      });
      ring(x, y, 34, GOLDC, 0.3, { half: 1.2, rot: a, w: 0.2 });
      flash(x + dx * 16, y + dy * 16, 10, 30, GOLDC, 0.16);
      wave(x + dx * L * 0.5, y + dy * L * 0.5, 4, L * 0.7, 0.6);
      if (near(x, y, 6)) bump(3.6);
    },
    Dawnpiercer(f, x, y, r) {
      const a = f.angle,
        L = r * T,
        dx = Math.cos(a),
        dy = Math.sin(a),
        P = [
          [x, y - 12],
          [x + dx * L, y + dy * L - 12],
        ],
        sd = rnd();
      act(0.34, u => {
        const k = 1 - u;
        ribbon(4, P, 13 * k, SUNC[0], SUNC[0], 0.35 * k);
        ribbon(
          3,
          [P[0], [x + dx * L * 0.5, y + dy * L * 0.5 - 12], P[1]],
          7 * k + 1,
          '#ffa020',
          '#fffbe0',
          1.5 * k,
          { trail: 1, sd },
        );
        for (const q of [0.3, 0.6, 0.92])
          ar(21, x + dx * L * q, y + dy * L * q, 12, 18, SUNC[0], k, SUNC[1], {
            u: 0.25 + u * 0.5,
            rot: a,
            sy: 18,
            p1: 0.2,
          });
      });
      flash(P[1][0], P[1][1] + 12, 12, 24, GOLDC, 0.18);
      sparks(9, P[1][0], P[1][1] + 12, 12, 150, GOLDC, { dir: a, fan: 0.6 });
      glow(x + dx * L * 0.6, y + dy * L * 0.6, 12, 70, '#ffb04a', 0.8, 0.25);
    },
    Thornheart(f, x, y, r) {
      const R = r * T;
      spikes(10, x, y, R * 0.85, 20, ['#12734a', '#c8ff9a'], { L: 0.95, add: 0.05, arc: 1 });
      act(0.95, u => {
        const R2 = R * 0.72 * ez(u * 4);
        wreath(x, y, R2, 5 * (1 - u), ['#1a8a58', '#b8ffb0'], 1.1 * (1 - u), 28, 0.3, 3);
        wreath(x, y, R2 * 0.6, 3.4 * (1 - u), ['#1a8a58', '#b8ffb0'], 0.9 * (1 - u), 24, 0.6, 3);
      });
      glyph(x, y, R * 0.75, 2, LEAF, 1, { spin: 0.6, a: 0.6 });
      ring(x, y, R * 1.05, LEAF, 0.45, { w: 0.09, a: 0.8 });
      leaves(16, x, y, 86, { r: R * 0.4 });
      motes(12, x, y, R * 0.5, DAWN, { k: 7, s: 3.2, v0: 30, v1: 80 });
      glow(x, y, 10, R * 2.6, '#40e09a', 0.7, 0.45);
    },
    'First Sun'(f, x, y, r) {
      const R = r * T;
      act(0.42, u =>
        ar(29, x, y, 16, R * (0.35 + 0.7 * ez(u * 1.5)), SUNC[0], 1.1 * (1 - u * u), '#fff6c0', {
          sy: R * (0.35 + 0.7 * ez(u * 1.5)),
        }),
      );
      sun(x, y, 18, R * 0.55, SUNC, 0.5, { grow: 1, spin: 3 });
      for (let i = 0; i < 3; i++)
        ring(x, y, R * (0.8 + 0.16 * i), i === 1 ? FIRE : GOLDC, 0.45, {
          w: 0.17 - 0.03 * i,
          dl: i * 0.06,
          a: 1.2,
        });
      glyph(x, y, R * 0.8, 1, GOLDC, 0.8, { spin: 1.2 });
      act(0.5, u => gd(33, x, y, R * 1.3, '#6a4a38', 1, '#e2c49a', { u, add: 0 }));
      sparks(30, x, y, 14, R * 3.6, GOLDC, { v1: 200 });
      flash(x, y, 16, R, GOLDC, 0.18);
      flare(x, y, 16, R * 2.2, GOLDC, 0.32);
      glow(x, y, 16, R * 3.4, '#ffa040', 2.1, 0.5);
      wave(x, y, 8, R * 1.5, 0.8);
      if (near(x, y, 6)) bump(3.5);
    },
    // --- ultimates
    Sunfall(f, x, y, r) {
      const R = r * T;
      explosion(x, y, r * 0.96, true, SUNC, '#ff9a24', '#fff0a0');
      rift(x, y, R, GOLDC, 11);
      sun(x, y, 8, R * 0.8, SUNC, 0.38, { spin: 3 });
      column(x, y, R * 2.4, R * 0.4, SUNC, 0.55, 0.55);
      if (near(x, y, 8)) bump(6);
      smother(x, y, R + 1.2 * T, 0.85);
    },
    'Judgement Leap'(f, x, y, r) {
      const a = f.angle,
        L = r * T,
        P = [];
      for (let i = 0; i <= 16; i++) {
        const q = i / 16;
        P.push([x + Math.cos(a) * L * q, y + Math.sin(a) * L * q - 13 - Math.sin(q * Math.PI) * 70]);
      }
      act(0.55, u => {
        ribbon(
          1,
          P,
          q => 4 + 12 * q,
          FIRE[0],
          FIRE[1],
          q => 1.3 * q * (1 - u),
        );
        ribbon(3, P, 7 * (1 - u), GOLDC[0], GOLDC[1], 1.2 * (1 - u), { trail: 1 });
      });
      cracks(x, y, 1, GOLDC, 8, false);
      act(0.6, u => gd(33, x, y, 60, '#6a4a38', 1, '#e2c49a', { u, add: 0 }));
    },
    Judgement(f, x, y, r) {
      const R = r * T,
        n = f.n | 0,
        sd = rnd();
      if (!n) {
        darken(0.3);
        act(1.35, u => {
          const k = ez(u * 16),
            h = 74 + (1 - k) * 150;
          ar(34, x, y, h - 6, 46, '#ff7a1a', 1.1, '#ffd668', { u: cl((u - 0.45) / 0.55), sy: 78, sd });
          light(x, y, 20, 190, '#ff9a3a', 1.1 * (1 - u));
        });
        column(x, y, 150, 26, GOLDC, 0.6, 0.5);
        flash(x, y, 10, 70, GOLDC, 0.2);
        flare(x, y, 12, 130, GOLDC, 0.4);
      }
      if (n) rift(x, y, R, n % 2 ? FIRE : GOLDC, 13 + n * 4);
      else cracks(x, y, r, GOLDC, 13, true);
      glow(x, y, 10, R * 1.6, '#ff7a2a', 0.9, 0.4);
      ring(x, y, R * 1.04, FIRE, 0.5, { w: n ? 0.09 : 0.18, a: 1.2 });
      ring(x, y, R * 0.9, GOLDC, 0.55, { w: 0.05, dl: 0.05 });
      for (let i = 0, m = n ? 5 + n * 3 : 0; i < m; i++) {
        const a = sd * 6 + (i * TAU) / m,
          X = x + Math.cos(a) * R * 0.84,
          Y = y + Math.sin(a) * R * 0.84,
          z = rnd();
        act(
          0.85,
          u => {
            const k = ez(u * 9);
            ar(34, X, Y, 27 + n * 3 + (1 - k) * 90, 15 + n * 2, '#ff7a1a', 1, '#ffd060', {
              u: cl((u - 0.45) / 0.55),
              sy: 29 + n * 4,
              sd: z,
              rot: Math.cos(a) * 0.14,
            });
          },
          i * 0.018,
        );
      }
      for (let i = 0; i < 6 + n * 3; i++) {
        const a = sd * 6 + (i * TAU) / (6 + n * 3),
          X = x + Math.cos(a) * R * 0.85,
          Y = y + Math.sin(a) * R * 0.85;
        if (i % 2) column(X, Y, 40 + n * 8, 8, GOLDC, 0.5, 0.55, 0.02 * i);
      }
      sparks(16 + n * 6, x, y, 8, R * 2.4, GOLDC, { r: R * 0.7, v1: 220 });
      if (near(x, y, 8)) bump(5 + n);
    },
    'Thousand Dawns'(f, x, y, r) {
      const R = Math.max(r, 3.4) * T,
        n = f.n | 0;
      if (!n) {
        darken(0.18);
        glyph(x, y, R * 0.6, 2, DAWN, 1.6, { spin: 0.7, a: 1.1 });
        sun(x, y, 62, 26, ['#2fa566', '#f4e88a'], 0.9, { grow: 1, rise: 10, spin: 2 });
        column(x, y, 120, 30, DAWN, 0.9, 0.45);
        feathers(14, x, y, 30, ['#5fd8a0', '#fffce0']);
        heal(x, y, 1.5, DAWN, false);
      }
      const o = n * 0.22;
      act(0.5, u => {
        const d = R * (0.18 + 0.82 * ez(u * 1.2));
        for (let i = 0; i < 14; i++) {
          const a = o + (i * TAU) / 14;
          ar(
            4,
            x + Math.cos(a) * d,
            y + Math.sin(a) * d,
            12,
            26 * (1 - u * 0.5),
            DAWN[0],
            1.3 * (1 - u),
            '#fffbe0',
            { rot: a, sy: 5 },
          );
        }
      });
      ring(x, y, R * 0.62, DAWN, 0.5, { w: 0.07 });
      ring(x, y, R * 0.98, GOLDC, 0.6, { w: 0.04 });
      flash(x, y, 16, 46, DAWN, 0.18);
      glow(x, y, 16, Math.min(240, R * 1.6), '#6fe0a0', 0.9, 0.4);
      leaves(10, x, y, 130);
      if (near(x, y, 7)) bump(2.4);
    },
    // --- class promotions: short, clear and smaller than a legendary power
    Archmage(f, x, y, r) {
      const R = r * T,
        fire = String(f.color).toLowerCase() === '#ff8a3c',
        c = fire ? ['#f2641a', '#ffd070'] : ICE,
        d = fire ? ICE : FIRE;
      glyph(x, y, R * 1.05, 0, c, 0.75, { spin: 2.2 });
      ring(x, y, R * 1.15, c, 0.38, { w: 0.16, a: 1.2 });
      ring(x, y, R * 0.7, d, 0.45, { w: 0.1, dl: 0.06 });
      if (fire) {
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          pt(
            3,
            x + Math.cos(a) * R * 0.6,
            y + Math.sin(a) * R * 0.6,
            6,
            Math.cos(a) * 30,
            Math.sin(a) * 22,
            rr(16, 34),
            0.55,
            11,
            c[0],
            c[1],
            { e: 2, rot: 0, sy: 1.4, add: 0.75, d: 3 },
          );
        }
      } else spikes(8, x, y, R * 0.7, 15, ICE, { L: 0.7, add: 0.15 });
      burst(12, 5, x, y, 12, 120, 0.6, 3.2, d[0], d[1], { g: 260, v0: 50, v1: 150, add: 0.3, w: 9 });
      flash(x, y, 14, R * 0.75, c, 0.15);
      glow(x, y, 12, R * 2.8, c[0], 1.4, 0.4);
    },
    Stormcaller(f, x, y) {
      lightning(f);
      act(0.32, u => {
        const h = 130;
        ar(28, x, y, h, 15 * (1 - u), '#7a4cf0', 0.9 * (1 - u), '#fff6b0', { u: u * 0.6, sy: h, sd: 0.3 });
      });
      flash(x, y, 14, 30, ['#8a5cff', '#fff6b0'], 0.16);
      sparks(8, x, y, 12, 120, ['#a070ff', '#fff2a0'], { L: 0.4 });
    },
    Crusader(f, x, y, r) {
      const R = r * T;
      column(x, y, 130, 24, ['#ffb84a', '#fffbe6'], 0.8, 0.8);
      glyph(x, y, R * 1.1, 1, GOLDC, 1.1, { spin: 0.7 });
      ring(x, y, R * 1.15, GOLDC, 0.5, { w: 0.14, a: 1.2 });
      act(0.75, u => {
        const k = ez(u * 5) * (1 - sm((u - 0.6) / 0.4));
        ar(1, x, y, 40, 40 * k, '#ffc050', 1.2 * k, '#ffffff');
        ar(29, x, y, 18, R * (0.5 + 0.35 * ez(u * 3)), '#ffb84a', 0.8 * (1 - u), '#fffbe6', {
          sy: R * (0.5 + 0.35 * ez(u * 3)),
        });
      });
      feathers(8, x, y, 40, ['#ffcf70', '#ffffff'], { L: 1.6, s: 4.6 });
      motes(12, x, y, R * 0.6, GOLDC, { L: 1.1 });
      glow(x, y, 20, R * 3.6, '#ffd070', 1.5, 0.7);
    },
    Warlord(f, x, y, r) {
      const n = f.n || 1,
        R = r * T;
      ring(x, y, R * 1.15, ['#e0301a', '#ffb070'], 0.34, { w: 0.14 });
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.6;
        pt(
          3,
          x + Math.cos(a) * R * 0.8,
          y + Math.sin(a) * R * 0.5 + 6,
          8,
          Math.cos(a) * 14,
          0,
          rr(26, 44),
          0.55,
          8 + n,
          '#e0301a',
          '#ffb060',
          { e: 2, rot: 0, sy: 1.5, add: 0.7 },
        );
      }
      if (n >= 5) {
        glyph(x, y, R * 1.2, 1, FIRE, 0.7, { spin: 1.4 });
        sparks(14, x, y, 10, 130, GOLDC, { v1: 150 });
      }
      glow(x, y, 12, R * 2.6, '#ff5a24', 0.5 + 0.15 * n, 0.3);
    },
    'Royal Light'(f, x, y, r) {
      const R = r * T;
      ring(x, y, R * 1.04, ['#ffb030', '#fff8d8'], 0.55, { w: 0.08, a: 1.2 });
      ring(x, y, R * 0.8, GOLDC, 0.45, { w: 0.16, dl: 0.05, a: 0.8 });
      glyph(x, y, R * 0.62, 1, ['#ffb030', '#fff8d8'], 0.9, { spin: 0.6, a: 0.7 });
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + 0.3;
        act(0.5, u => {
          const d = R * (0.2 + 0.75 * ez(u * 1.6));
          ar(
            4,
            x + Math.cos(a) * d,
            y + Math.sin(a) * d,
            10,
            20 * (1 - u * 0.5),
            '#ffb030',
            1.1 * (1 - u),
            '#fffbe0',
            { rot: a, sy: 4 },
          );
        });
      }
      column(x, y, 90, 18, ['#ffb84a', '#fffbe6'], 0.5, 0.6);
      motes(16, x, y, R * 0.8, GOLDC, { k: 7, s: 3.2, v0: 30, v1: 90 });
      glow(x, y, 14, R * 2.2, '#ffd070', 1.3, 0.5);
    },
    Pathfinder(f, x, y, r) {
      const R = r * T;
      ring(x, y, R * 1.05, DAWN, 0.36, { w: 0.13 });
      for (const d of [-1, 1])
        act(0.5, u =>
          ar(23, x + d * 6, y, 10 + 22 * u, 22, DAWN[0], 1 - u, DAWN[1], {
            u,
            rot: d < 0 ? Math.PI * 0.8 : Math.PI * 0.2,
            p0: 0.9,
            p1: d,
            add: 0.8,
          }),
        );
      leaves(14, x, y, 96, { r: R * 0.4 });
      feathers(5, x, y, 18, DAWN, { L: 1.2, s: 4.4, sp: 80 });
      motes(8, x, y, R * 0.5, DAWN, { k: 7, s: 3 });
      glow(x, y, 10, R * 2.6, '#6fe0a0', 0.8, 0.4);
    },
    Promotion(f, x, y, r) {
      const c =
          {
            archmage: ICE,
            stormcaller: ['#7a4cf0', '#fff2a0'],
            crusader: ['#ffb84a', '#ffffff'],
            warlord: ['#e0301a', '#ffb070'],
            royal: ['#ffb030', '#fff8d8'],
            pathfinder: DAWN,
          }[f.promotion] || GOLDC,
        g2 =
          f.promotion === 'archmage' || f.promotion === 'stormcaller'
            ? 0
            : f.promotion === 'royal' || f.promotion === 'pathfinder'
              ? 2
              : 1;
      darken(0.2);
      inward(22, x, y, 110, c, 0.35);
      glyph(x, y, 54, g2, c, 1.9, { spin: 0.6 });
      const D = 0.3;
      column(x, y, 150, 26, c, 1.3, 0.85, D);
      ring(x, y, 70, c, 0.6, { w: 0.12, dl: D, a: 1.1 });
      ring(x, y, 96, GOLDC, 0.7, { w: 0.06, dl: D + 0.1 });
      act(
        0.03,
        () => {
          flash(x, y, 18, 60, c, 0.22);
          flare(x, y, 22, 130, c, 0.45);
          feathers(12, x, y, 46, c, { L: 2.2 });
          motes(26, x, y, 34, c, { L: 1.6, v0: 40, v1: 130 });
          glow(x, y, 24, 190, c[0], 1.5, 0.9);
        },
        D,
      );
      act(1.5, u => light(x, y, 24, 130, c[0], 1.1 * Math.sin(Math.PI * cl(u))));
    },
    Ascension(f, x, y, r, s) {
      const o = s.players.find(o => Math.hypot(o.x - f.wx, o.y - f.wy) < 1.2 && o.ascended),
        c = HERO[o?.c ?? 1],
        k = f.n || 1;
      act(1.1, () => darken(0.5));
      inward(46, x, y, 190, GOLDC, 0.55);
      act(0.55, u => gd(30, x, y, 120, GOLDC[0], 1.3, GOLDC[1], { u: 0.2 + u * 0.3, p0: 1 }));
      glyph(x, y, 78, 1, GOLDC, 2.6, { spin: 0.5, a: 0.9 });
      glyph(x, y, 48, o?.c ?? 1, c, 2.4, { spin: -0.9, dl: 0.35 });
      const D = 0.5;
      column(x, y, 220, 38, GOLDC, 2, 0.8, D);
      column(x, y, 170, 16, c, 1.8, 0.6, D);
      sun(x, y, 60, 54, SUNC, 1.9, { grow: 1, rise: 46, dl: D, spin: 1.4 });
      for (let i = 0; i < 3; i++)
        ring(x, y, 62 + i * 24, i % 2 ? c : GOLDC, 0.7, { w: 0.11 - 0.02 * i, dl: D + i * 0.13, a: 0.7 });
      act(
        0.03,
        () => {
          cracks(x, y, 3, GOLDC, 15, true);
          flash(x, y, 20, 80, GOLDC, 0.26);
          flare(x, y, 30, 210, GOLDC, 0.6);
          glow(x, y, 30, 300, '#ffb850', 1.9, 1.3);
          feathers(
            26 + k * 6,
            x,
            y,
            60,
            o?.c === 1
              ? ['#ff7a1e', '#fff0b0']
              : o?.c === 0
                ? ['#3a9cff', '#f0ffff']
                : ['#5fd8a0', '#fffce0'],
            { sp: 120, L: 3, r: 30 },
          );
          motes(40, x, y, 60, GOLDC, { L: 2.4, v0: 50, v1: 170, s: 4 });
          wave(x, y, 10, 200, 0.6, 0.7);
          if (near(x, y, 14)) bump(7);
        },
        D,
      );
    },
    Godfall(f, x, y, r) {
      const c = HERO[f.c ?? 1];
      act(0.7, () => darken(0.55));
      inward(40, x, y, 170, c, 0.45);
      act(0.5, u => ar(35, x, y, 34, 40 * (1 + u * 0.4), '#5a0f14', 1, '#ff8a3a', { u: 0, p0: 6 * u }));
      act(0.45, u => gd(30, x, y, 110, '#7a1c2c', 1.3, '#ffb080', { u: 0.2 + u * 0.3, p0: 1.4 }));
      const D = 0.48;
      act(
        0.03,
        () => {
          explosion(x, y, 2.3, true, SUNC, '#ff8a24', '#fff0a0');
          rift(x, y, 3.4 * T, FIRE, 17);
          shatter(x, y, 2.4, c);
          feathers(36, x, y, 40, ['#8a5a3a', '#ffe6a0'], { sp: 150, L: 3.4, r: 24 });
          motes(60, x, y, 50, GOLDC, { L: 3, v0: 60, v1: 220, s: 4 });
          flare(x, y, 24, 340, GOLDC, 0.8);
          wave(x, y, 10, 260, 0.5, 0.7);
          if (near(x, y, 16)) bump(9);
        },
        D,
      );
      column(x, y, 270, 40, GOLDC, 2.4, 1, D);
      for (let i = 0; i < 3; i++)
        ring(x, y, 96 + i * 36, i ? GOLDC : c, 0.8, { w: 0.12, dl: D + i * 0.14, a: 0.95 });
    },
  };
  // ---------------------------------------------------------------- builds: new runes, and what every rune gains with a streak
  const VIOLET = ['#5a48e0', '#ddd6ff'],
    AQUA = ['#16a89c', '#d8fff6'],
    BLOOD = ['#d0101e', '#ffb09a'],
    POISON = ['#4a9a14', '#e2ff80'];
  Object.assign(LEGEND, {
    Chains(f, x, y, r) {
      const n = f.tier | 0;
      if (f.type === 'beam') {
        const L = r * T,
          a = f.angle || 0,
          ex = x + Math.cos(a) * L,
          ey = y + Math.sin(a) * L;
        act(0.22, u => {
          const q = ez(u * 2.4),
            P = [
              [x, y - 12],
              [lerp(x, ex, q), lerp(y, ey, q) - 12],
            ];
          ribbon(4, P, 13, VIOLET[0], VIOLET[0], 0.4 * (1 - u));
          ribbon(3, P, 5, VIOLET[0], VIOLET[1], 1.2 * (1 - u), { trail: 1 });
        });
        flash(x, y, 12, 18, VIOLET, 0.12);
        x = ex;
        y = ey;
        r = 1.1;
      }
      const R = Math.max(26, Math.min(r, 1.6) * T);
      inward(12 + 4 * n, x, y, R * 1.9, VIOLET, 0.22);
      ring(x, y, R, VIOLET, 0.4, { w: 0.16, dl: 0.1 });
      glyph(x, y, R * 0.95, 1, VIOLET, 0.8, { spin: 1.8, a: 0.8 });
      act(
        0.02,
        () => {
          flash(x, y, 12, 26, VIOLET, 0.16);
          sparks(10 + 4 * n, x, y, 8, 130, ['#a99cff', '#ffffff'], { L: 0.45 });
          rocks(3 + n, x, y, 60, 2.4, '#3a4070', '#c8d0f0');
        },
        0.16,
      );
      glow(x, y, 12, 80, VIOLET[0], 0.9, 0.35);
    },
    Decoy(f, x, y) {
      const n = f.tier | 0;
      smoke(9 + 2 * n, x, y, 8, 46, 0.9, 10, { c: '#0c3a3a', c2: '#8fe6da', a: 0.55, r: 12 });
      ring(x, y, 38, AQUA, 0.4, { w: 0.13 });
      act(0.5, u => gd(30, x, y, 40, AQUA[0], 1, AQUA[1], { u, p0: -1 }));
      flash(x, y, 16, 26, AQUA, 0.16);
      motes(12 + 4 * n, x, y, 16, AQUA, { L: 0.9 });
      glow(x, y, 14, 90, AQUA[0], 1, 0.4);
    },
    'Decoy Burst'(f, x, y, r) {
      const n = f.tier | 0,
        R = r * T;
      ring(x, y, R * 1.03, AQUA, 0.45, { w: 0.15, a: 1.2 });
      burst(18 + 4 * n, 5, x, y, 16, R * 3.2, 0.75, 4.6, AQUA[0], AQUA[1], {
        g: 320,
        b: 0.35,
        v0: 40,
        v1: 170,
        add: 0.25,
        w: 9,
        r: 10,
      });
      act(0.45, u => gd(30, x, y, R, AQUA[0], 1.1, AQUA[1], { u, p0: -1 }));
      flash(x, y, 16, R * 0.7, AQUA, 0.18);
      smoke(5, x, y, 6, 50, 0.9, 9, { c: '#0c3a3a', c2: '#8fe6da', a: 0.5 });
      glow(x, y, 14, R * 2.6, AQUA[0], 1.4, 0.42);
      wave(x, y, 8, R * 1.2, 0.5);
    },
    'Blood Pact'(f, x, y) {
      const n = f.tier | 0;
      inward(18 + 5 * n, x, y, 80 + 12 * n, BLOOD, 0.38);
      glyph(x, y, 34 + 3 * n, 1, BLOOD, 1.1, { spin: -1.2, a: 0.9 });
      ring(x, y, 40 + 6 * n, BLOOD, 0.5, { w: 0.13, dl: 0.16 });
      act(
        0.02,
        () => {
          flash(x, y, 16, 30, BLOOD, 0.18);
          burst(10 + 4 * n, 10, x, y, 12, 60, 0.9, 3.4, '#a00818', '#ff6a50', {
            g: 300,
            v0: 60,
            v1: 170,
            b: 0.2,
            add: 0.15,
            r: 8,
          });
        },
        0.2,
      );
      act(0.8, (u, t) => {
        for (const z of [0, Math.PI]) {
          const q = [];
          for (let i = 0; i <= 14; i++) {
            const j = i / 14,
              b = j * 5 + t * 7 + z,
              w = 20 * (1 - j * 0.4);
            q.push([x + Math.cos(b) * w, y + Math.sin(b) * w * 0.42 - j * 46 * ez(u * 2.4)]);
          }
          ribbon(3, q, 5, BLOOD[0], BLOOD[1], 1.3 * Math.sin(Math.PI * cl(u)), { trail: 1 });
        }
      });
      glow(x, y, 14, 110, BLOOD[0], 1.1, 0.5);
    },
    Radiance(f, x, y, r) {
      const n = f.tier | 0;
      if (f.type === 'beam') return gift(f, x, y, r, ['#ffc860', '#fffbe6'], n);
      const R = r * T;
      ring(x, y, R * 1.02, HOLY, 0.6, { w: 0.09, a: 1.2 });
      ring(x, y, R * 0.66, GOLDC, 0.45, { w: 0.13, dl: 0.05 });
      glyph(x, y, Math.min(R * 0.8, 96), 4, HOLY, 0.9, { spin: 0.7, a: 0.7 });
      sun(x, y, 44, 20 + 3 * n, SUNC, 0.7, { grow: 1, rise: 12 });
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + 0.3;
        act(0.5, u => {
          const d = R * (0.2 + 0.75 * ez(u * 1.6));
          ar(
            4,
            x + Math.cos(a) * d,
            y + Math.sin(a) * d,
            10,
            18 * (1 - u * 0.5),
            HOLY[0],
            1.1 * (1 - u),
            '#fffbe0',
            { rot: a, sy: 4 },
          );
        });
      }
      motes(12 + 4 * n, x, y, R * 0.7, HOLY, { k: 7, s: 3.2, v0: 30, v1: 90 });
      glow(x, y, 14, Math.min(300, R * 1.9), '#ffe2a0', 1, 0.45);
    },
    Lifelink(f, x, y, r) {
      const n = f.tier | 0;
      if (f.type === 'beam') return gift(f, x, y, r, LEAF, n);
      inward(14 + 4 * n, x, y, 76, LEAF, 0.35);
      glyph(x, y, 36 + 3 * n, 2, LEAF, 1.1, { spin: 1.1, a: 0.9 });
      ring(x, y, 42 + 5 * n, LEAF, 0.5, { w: 0.12, dl: 0.14 });
      act(0.8, (u, t) => {
        for (const z of [0, Math.PI]) {
          const q = [];
          for (let i = 0; i <= 14; i++) {
            const j = i / 14,
              b = j * 5 + t * 6 + z,
              w = 20 * (1 - j * 0.4);
            q.push([x + Math.cos(b) * w, y + Math.sin(b) * w * 0.42 - j * 46 * ez(u * 2.4)]);
          }
          ribbon(3, q, 5, LEAF[0], LEAF[1], 1.3 * Math.sin(Math.PI * cl(u)), { trail: 1 });
        }
      });
      leaves(5 + 2 * n, x, y, 60);
      glow(x, y, 14, 100, LEAF[0], 1, 0.5);
    },
    Mend(f, x, y, r) {
      if (f.type === 'beam') return gift(f, x, y, r, LEAF, 1);
      heal(x, y, r);
    },
    Shrine(f, x, y, r) {
      const R = r * T;
      ring(x, y, R, GOLDC, 0.9, { w: 0.08, a: 1.1 });
      glyph(x, y, R * 0.9, 1, GOLDC, 1.3, { spin: 0.4, a: 0.8 });
      column(x, y, 120, 20, GOLDC, 1.1, 0.7);
      motes(18, x, y, R * 0.7, GOLDC, { L: 1.4, v0: 30, v1: 110 });
      glow(x, y, 18, R * 2.6, '#ffd070', 1.1, 0.5);
    },
    'Shrine Taken'(f, x, y, r) {
      const R = r * T,
        c = f.team ? ['#ff5a4a', '#ffe0d0'] : ['#4a9cff', '#e6f6ff'];
      ring(x, y, R, c, 0.6, { w: 0.12, a: 1.2 });
      ring(x, y, R * 1.3, GOLDC, 0.6, { w: 0.06, dl: 0.08 });
      column(x, y, 150, 26, c, 1.1, 0.9);
      sun(x, y, 50, 30, SUNC, 1, { grow: 1, rise: 22 });
      flash(x, y, 16, 40, c, 0.2);
      motes(20, x, y, R * 0.7, c, { L: 1.4, v0: 40, v1: 130 });
      glow(x, y, 18, R * 3, c[0], 1.2, 0.5);
      if (near(x, y, 9)) bump(2);
    },
    Judged(f, x, y, r, s) {
      const n = f.tier | 0,
        k = Math.round(x) + '|' + Math.round(y);
      if (k !== judgeKey || now - judgeAt > 0.12) {
        judgeKey = k;
        judgeAt = now;
        column(x, y, 54 + 6 * n, 16 + 3 * n, HOLY, 0.55, 1.3);
        column(x, y, 54 + 6 * n, 5, ['#ffffff', '#ffffff'], 0.45, 0.8);
        cross(x, y, 20, 34 + 5 * n, 0.34, 1.15);
        ring(x, y, 34 + 7 * n, HOLY, 0.38, { w: 0.11, a: 1.15 });
        act(0.3, u =>
          ar(21, x, y, 46 - 26 * u, 16, HOLY[0], 1 - u, HOLY[1], { u: 0.35 + u * 0.4, sy: 6, p1: 0.2 }),
        );
        motes(9 + 3 * n, x, y, 14, HOLY, { k: 7, s: 3, L: 0.9, v0: 40, v1: 120 });
        glow(x, y, 16, 104 + 14 * n, '#ffe2a0', 1.25, 0.35);
      }
      if (f.to == null) return;
      const find = () => s.players.find(o => o.id === f.to && o.hp > 0),
        bow = (rnd() < 0.5 ? -1 : 1) * rr(16, 30);
      let last = find();
      if (!last) return;
      // the light leaves the enemy and flies home, also when the healed one keeps running
      act(0.46, u => {
        const o = find() || last;
        last = o;
        const tx = (o.x - o.z) * T,
          ty = (o.y - o.z) * T - 15,
          sx = x,
          sy = y - 22,
          dx = tx - sx,
          dy = ty - sy,
          l = Math.hypot(dx, dy) || 1,
          h = sm(u * 1.15),
          P = [];
        for (let i = 0; i <= 9; i++) {
          const q = lerp(Math.max(0, h - 0.42), h, i / 9),
            b = Math.sin(Math.PI * q) * bow;
          P.push([sx + dx * q - (dy / l) * b, sy + dy * q + (dx / l) * b - Math.sin(Math.PI * q) * 14]);
        }
        ribbon(4, P, 12, HOLY[0], HOLY[0], z => 0.3 * z);
        ribbon(3, P, 7 + n, HOLY[0], HOLY[1], 1.5, { trail: 1 });
        const e = P[9];
        ar(1, e[0], e[1], 0, 15, HOLY[0], 1.4, '#ffffff');
        light(e[0], e[1] + 14, 14, 54, '#ffe2a0', 0.7);
      });
      act(
        0.02,
        () => {
          const o = find() || last,
            tx = (o.x - o.z) * T,
            ty = (o.y - o.z) * T;
          ring(tx, ty, 26, HOLY, 0.34, { w: 0.13 });
          motes(8 + 2 * n, tx, ty, 13, HOLY, { k: 7, s: 2.8, L: 0.9, v0: 30, v1: 84 });
          flash(tx, ty, 16, 17, HOLY, 0.15, 0.8);
          glow(tx, ty, 16, 70, '#ffe2a0', 0.9, 0.3);
        },
        0.44,
      );
    },
    Mending(f, x, y, r) {
      const n = f.tier | 0;
      heal(x, y, r);
      if (n > 0) {
        burst(9, 8, x, y, 20, 74, 0.7, 3.4, '#2a1c34', '#6a5078', {
          g: 160,
          v0: 20,
          v1: 90,
          add: 0,
          e: 0.6,
          d: 2,
          r: 6,
        });
        ring(x, y, 30, AQUA, 0.4, { w: 0.1, dl: 0.1 });
      }
      if (n > 1)
        act(0.8, u => {
          const k = Math.sin(Math.PI * cl(u * 1.05));
          ar(29, x, y, 17, 19 + 3 * ez(u * 3), '#ffb84a', 1.1 * k, '#fffbe6', { sy: 30 + 3 * ez(u * 3) });
          light(x, y, 14, 76, '#ffcf70', 0.6 * k);
        });
      if (n > 2) {
        column(x, y, r > 1.3 ? 120 : 86, r > 1.3 ? 20 : 13, LEAF, 0.8, 0.9);
        if (r > 1.3) {
          ring(x, y, 48, GOLDC, 0.5, { w: 0.08 });
          motes(14, x, y, 20, GOLDC, { k: 7, s: 3.2, L: 1.2, v0: 40, v1: 110 });
        }
      }
    },
    // the reward for a kill: a quick golden gust from the feet, gone before the next fight starts
    'Kill Burst'(f, x, y) {
      const n = f.tier | 0,
        R = 42 + 9 * n;
      ring(x, y, R, GOLDC, 0.38, { w: 0.13, a: 1.15 });
      if (n > 1) ring(x, y, R * 1.3, FIRE, 0.42, { w: 0.07, dl: 0.06 });
      act(0.4, u => gd(33, x, y, R * 1.2, '#6a5040', 0.8, '#e6d0ac', { u, add: 0 }));
      const m = 10 + 3 * n;
      for (let i = 0; i < m; i++) {
        const a = (i * TAU) / m;
        act(0.3, u => {
          const d = R * (0.25 + 0.85 * ez(u * 1.3));
          ar(
            4,
            x + Math.cos(a) * d,
            y + Math.sin(a) * d * 0.8,
            8,
            (15 + 3 * n) * (1 - u * 0.6),
            GOLDC[0],
            1.2 * (1 - u),
            GOLDC[1],
            { rot: Math.atan2(Math.sin(a) * 0.8, Math.cos(a)), sy: 4 },
          );
        });
      }
      motes(7 + 2 * n, x, y, 14, LEAF, { k: 7, s: 3, v0: 40, v1: 100, L: 0.8 });
      motes(6 + 3 * n, x, y, 16, GOLDC, { v0: 50, v1: 130, L: 0.8 });
      flash(x, y, 12, 24 + 4 * n, GOLDC, 0.14);
      if (n > 2) column(x, y, 90, 16, GOLDC, 0.5, 0.6);
      glow(x, y, 12, 84 + 12 * n, '#ffb84a', 0.9, 0.3);
    },
    'Rune Up'(f, x, y, r, s) {
      const n = cl(f.tier | 0, 1, 3),
        o = s.players.find(o => Math.hypot(o.x - f.wx, o.y - f.wy) < 1),
        c = HERO[o?.c ?? 0];
      darken(0.08 * n);
      glyph(x, y, 36 + 8 * n, CIRCLE[o?.c ?? 0], c, 1.5, { spin: 0.8 });
      column(x, y, 70 + 26 * n, 14 + 3 * n, n > 2 ? GOLDC : c, 1.1, 0.8);
      for (let i = 0; i < n; i++)
        ring(x, y, 40 + 20 * i, i % 2 ? GOLDC : c, 0.55, { w: 0.12 - 0.02 * i, dl: i * 0.14, a: 1.1 });
      motes(12 + 7 * n, x, y, 22, GOLDC, { L: 1.3, v0: 40, v1: 120 });
      if (n > 1) flare(x, y, 20, 70 + 30 * n, GOLDC, 0.4);
      if (n > 2) {
        sun(x, y, 54, 24, SUNC, 1.1, { grow: 1, rise: 14 });
        feathers(8, x, y, 40, ['#ffcf70', '#ffffff'], { L: 1.8 });
      }
      glow(x, y, 16, 90 + 30 * n, c[0], 1.1, 0.6);
    },
    Phoenix(f, x, y) {
      darken(0.25);
      smother(x, y, 50, 0.7);
      act(1.1, u => {
        const fade = 1 - sm((u - 0.55) / 0.45);
        if (rnd() < 0.8) {
          const d = rnd() < 0.5 ? -1 : 1;
          pt(
            3,
            x + d * rr(14, 62),
            y,
            rr(18, 60),
            d * 14,
            0,
            rr(20, 50),
            rr(0.3, 0.6),
            rr(6, 11),
            FIRE[0],
            FIRE[1],
            { e: 1, rot: 0, sy: 1.4, add: 0.7 },
          );
        }
        light(x, y, 20, 190, '#ff7a24', 1.5 * fade);
      });
      column(x, y, 150, 26, SUNC, 1.1, 0.8);
      sun(x, y, 34, 26, SUNC, 0.9, { grow: 1, rise: 20, spin: 3 });
      for (let i = 0; i < 3; i++)
        ring(x, y, 60 + 22 * i, i % 2 ? GOLDC : FIRE, 0.55, { w: 0.14 - 0.03 * i, dl: i * 0.09, a: 1.1 });
      flash(x, y, 18, 64, GOLDC, 0.22);
      flare(x, y, 20, 170, GOLDC, 0.45);
      feathers(18, x, y, 34, ['#f0501a', '#ffe08a'], { sp: 90, L: 2.4, r: 20 });
      sparks(24, x, y, 12, 190, GOLDC, { v1: 240 });
      act(2.4, u => gd(26, x, y, 54, FIRE[0], 0.9, FIRE[1], { u, sd: 0.4 }));
      wave(x, y, 8, 90, 0.7);
      if (near(x, y, 8)) bump(4);
    },
    Relic(f, x, y) {
      const c = [f.color || '#ffcf62', '#ffffff'];
      glyph(x, y, 38, 1, c, 1.6, { spin: 0.7 });
      column(x, y, 110, 16, c, 1.5, 0.7);
      ring(x, y, 44, c, 0.55, { w: 0.12 });
      ring(x, y, 62, GOLDC, 0.6, { w: 0.06, dl: 0.1 });
      motes(20, x, y, 22, c, { L: 1.5, v0: 30, v1: 100 });
      glow(x, y, 20, 120, c[0], 1.1, 0.8);
    },
    Sprint(f, x, y) {
      const n = f.tier | 0;
      ring(x, y, 34 + 7 * n, AQUA, 0.34, { w: 0.13 });
      act(0.4, u => gd(33, x, y, 40 + 5 * n, '#4a5a50', 0.9, '#d0e8d8', { u, add: 0 }));
      const m = 8 + 3 * n;
      for (let i = 0; i < m; i++) {
        const a = (i * TAU) / m + 0.2;
        pt(
          4,
          x + Math.cos(a) * 9,
          y + Math.sin(a) * 7,
          rr(4, 22),
          Math.cos(a) * 110,
          Math.sin(a) * 80,
          rr(0, 30),
          0.35,
          2,
          AQUA[0],
          AQUA[1],
          { st: 0.06, i: 2.2 },
        );
      }
      if (n > 2)
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          pt(
            3,
            x + Math.cos(a) * 12,
            y + Math.sin(a) * 9,
            5,
            Math.cos(a) * 30,
            Math.sin(a) * 20,
            rr(20, 40),
            0.5,
            9,
            FIRE[0],
            FIRE[1],
            { e: 2, rot: 0, sy: 1.4, add: 0.75 },
          );
        }
      leaves(4 + 2 * n, x, y, 70);
      glow(x, y, 10, 70, AQUA[0], 0.8, 0.3);
    },
  });
  // Which spells have their own picture below; any other name falls back to the colour of the effect.
  const DRAWN = new Set([
    'Lightning',
    'Hook',
    'Vault',
    'Ricochet',
    'Meteor',
    'Embers',
    'Frost Nova',
    'Frost',
    'Sunder',
    'Snare',
    'Rupture',
    'Disintegrate',
    'Shield Bash',
    'Aegis',
    'War Cry',
    'Veil',
    'Cleanse',
  ]);
  // Family of a spell: colours, drawn circle and the thing that flies off.
  const kin = f => {
    const e = f.effect || '',
      c = String(f.color || '').toLowerCase();
    if (/^(Fireball|Embers|Meteor)/.test(e) || ['#ff9966', '#ff975d', '#ff965c'].includes(c))
      return [FIRE, 1, 'fire'];
    if (/^(Frost|Aegis)/.test(e) || ['#94e6ff', '#8be2ff', '#76e4ff'].includes(c)) return [ICE, 3, 'ice'];
    if (e === 'Lightning' || c === '#83deff') return [BOLT, 0, 'bolt'];
    if (e === 'Venom' || e === 'Poison Cloud' || c === '#b4ff59') return [POISON, 2, 'poison'];
    if (/^(Rupture|Blink|Disintegrate)/.test(e)) return [ARC, 0, 'ice'];
    if (
      /^(Pierce|Power Shot|Ricochet|Vault)/.test(e) ||
      ['#ffc95a', '#90ffc9', '#7effca', '#62efaf'].includes(c)
    )
      return [HOLY, 4, 'holy'];
    if (
      /^(Hook|Shield Bash|Sunder|War Cry|Intercept|Spear)/.test(e) ||
      ['#ffc075', '#ffb560', '#ffc05b', '#ffbc65', '#ff8559'].includes(c)
    )
      return [['#e8641c', '#ffe2a0'], 1, 'steel'];
    return [LEAF, 2, 'leaf'];
  };
  // Growth must be seen at a glance, but a crowded fight must stay readable: the more grown
  // spells burn at the same moment, the less each of them adds.
  let heat = 0,
    heatAt = 0,
    judgeKey = '',
    judgeAt = 0;
  function grow(f) {
    const n = cl(f.tier | 0, 0, 3);
    if (!n || f.type === 'hit' || f.type === 'progress' || NOGROW.has(f.effect)) return;
    heat = Math.max(0, heat - (now - heatAt) * 5);
    heatAt = now;
    const k = 1 / (1 + Math.max(0, heat - 3) * 0.3);
    heat += n * 0.6;
    const [c, cell, o] = kin(f),
      x = f.x * T,
      y = f.y * T;
    let R = (f.r || 1) * T;
    const calm = api.calm ? 0.65 : 1,
      A = k * calm;
    const fly = (X, Y, m, sp, r) => {
      m = Math.max(1, Math.round(m * k));
      if (o === 'fire')
        for (let i = 0; i < m; i++) {
          const a = (i * TAU) / m + rnd(),
            d = r * rr(0.7, 1);
          pt(
            3,
            X + Math.cos(a) * d,
            Y + Math.sin(a) * d,
            4,
            Math.cos(a) * 22,
            Math.sin(a) * 16,
            rr(16, 40),
            rr(0.4, 0.7),
            rr(8, 12),
            c[0],
            c[1],
            { e: 2, rot: 0, sy: 1.45, add: 0.75, d: 3 },
          );
        }
      else if (o === 'ice')
        burst(m, 5, X, Y, 10, sp, 0.7, 3.8, c[0], c[1], {
          g: 280,
          v0: 50,
          v1: 170,
          b: 0.35,
          add: 0.2,
          w: 9,
          r,
        });
      else if (o === 'poison')
        burst(m, 10, X, Y, 6, sp * 0.4, 1, 3.6, c[0], c[1], { v0: 16, v1: 60, d: 1.5, r, i: 1.2 });
      else if (o === 'leaf') leaves(m, X, Y, sp, { r });
      else if (o === 'holy') {
        motes(m, X, Y, r, HOLY, { k: 7, s: 3.2, L: 0.8, v0: 26, v1: 80, sp: sp * 0.4 });
        if (n > 2) feathers(3, X, Y, 10, HOLY, { L: 1, s: 4, sp: sp * 0.5 });
      } else sparks(m, X, Y, 8, sp, o === 'bolt' ? ['#5a8cff', '#eaf6ff'] : GOLDC, { L: 0.5, r });
    };
    if (f.type === 'beam') {
      const a = f.angle || 0,
        L = R,
        dx = Math.cos(a),
        dy = Math.sin(a),
        ax = x,
        ay = y - 12,
        bx = ax + dx * L,
        by = ay + dy * L,
        sd = rnd(),
        m = Math.max(4, Math.ceil(L / 14));
      act(0.26 + 0.07 * n, (u, t) => {
        const q = (1 - u) * A;
        ribbon(
          4,
          [
            [ax, ay],
            [bx, by],
          ],
          10 + 7 * n,
          c[0],
          c[0],
          0.22 * q,
        );
        if (n > 1)
          for (const z of [0, Math.PI]) {
            const P = [];
            for (let i = 0; i <= m; i++) {
              const j = i / m,
                w = Math.sin(j * L * 0.09 - t * 26 + z) * (6 + 2 * n) * Math.sin(Math.PI * cl(j * 1.02));
              P.push([ax + dx * L * j - dy * w, ay + dy * L * j + dx * w]);
            }
            ribbon(2, P, 3 + n * 0.7, n > 2 ? GOLDC[0] : c[0], n > 2 ? GOLDC[1] : c[1], 1.05 * q);
          }
      });
      ring(bx, by + 12, 16 + 9 * n, c, 0.34, { w: 0.17, a: A });
      fly(bx, by + 12, 4 + 4 * n, 90 + 20 * n, 6);
      if (n > 2) {
        flare(bx, by + 12, 12, 70, GOLDC, 0.3);
        ring(bx, by + 12, 40, GOLDC, 0.42, { w: 0.07, dl: 0.05, a: A });
      }
      return;
    }
    if (R > 210) R = 210;
    const big = R > 70;
    ring(x, y, R * 1.02, c, 0.4 + 0.05 * n, { w: 0.07 + 0.02 * n, dl: 0.05, a: A });
    fly(x, y, 5 + 5 * n, R * 2.2, R * 0.6);
    if (n > 1) {
      glyph(x, y, R * 0.94, cell, n > 2 ? GOLDC : c, 0.75 + 0.12 * n, { spin: 1.3, a: 0.85 * A });
      ring(x, y, R * 0.72, n > 2 ? GOLDC : c, 0.5, { w: 0.08, dl: 0.11, a: A });
      motes(Math.round(9 * k), x, y, R * 0.7, c, { L: 1.1, v0: 30, v1: 110 });
    }
    // Ascended: a golden sun edge exactly on the real reach, and short rays that never cover the middle
    if (n > 2) {
      ring(x, y, R, GOLDC, 0.62, { w: 0.055, dl: 0.09, a: 1.2 * A });
      const m = big ? 12 : 8;
      for (let i = 0; i < m; i++) {
        const a = (i * TAU) / m + 0.2;
        act(
          0.42,
          u => {
            const d = R * (0.72 + 0.26 * ez(u * 2));
            ar(
              4,
              x + Math.cos(a) * d,
              y + Math.sin(a) * d,
              6,
              (big ? 22 : 13) * (1 - u * 0.5),
              GOLDC[0],
              1.15 * (1 - u) * A,
              '#fffbe0',
              { rot: a, sy: big ? 5 : 3.4 },
            );
          },
          0.06,
        );
      }
      if (k > 0.6) {
        flare(x, y, 14, R * 1.7, GOLDC, 0.3);
        if (big) wave(x, y, 6, R * 1.4, 0.5);
      }
    }
    // a grown blast right on top of you: art.js paints your hero over it
    if (n > 1) smother(x, y, R + 0.7 * T, 0.5);
  }
  // Healing that travels: a soft arc of light from the healer to a friend.
  function gift(f, x, y, r, c, n) {
    const L = r * T,
      a = f.angle || 0,
      ex = x + Math.cos(a) * L,
      ey = y + Math.sin(a) * L,
      bow = Math.min(30, 8 + L * 0.14) * (rnd() < 0.5 ? -1 : 1),
      dx = ex - x,
      dy = ey - y,
      l = Math.hypot(dx, dy) || 1;
    act(0.38, u => {
      const h = sm(u * 1.25),
        P = [];
      for (let i = 0; i <= 9; i++) {
        const q = lerp(Math.max(0, h - 0.5), h, i / 9),
          b = Math.sin(Math.PI * q) * bow;
        P.push([x + dx * q - (dy / l) * b, y + dy * q + (dx / l) * b - 13 - Math.sin(Math.PI * q) * 12]);
      }
      ribbon(4, P, 10, c[0], c[0], z => 0.28 * z);
      ribbon(3, P, 5 + n, c[0], c[1], 1.35, { trail: 1 });
      const e = P[9];
      ar(1, e[0], e[1], 0, 12, c[0], 1.2, '#ffffff');
    });
    act(
      0.02,
      () => {
        ring(ex, ey, 24, c, 0.34, { w: 0.12 });
        motes(6 + n, ex, ey, 12, c, { k: 7, s: 2.8, L: 0.8, v0: 30, v1: 84 });
        glow(ex, ey, 14, 62, c[0], 0.8, 0.3);
      },
      0.3,
    );
  }
  const NOGROW = new Set([
    'Radiance',
    'Lifelink',
    'Mend',
    'Shrine',
    'Shrine Taken',
    'Judged',
    'Mending',
    'Chains',
    'Decoy',
    'Decoy Burst',
    'Blood Pact',
    'Kill Burst',
    'Rune Up',
    'Phoenix',
    'Relic',
    'Sprint',
    'Promotion',
    'Ascension',
    'Godfall',
    'Sunfall',
    'Judgement',
    'Judgement Leap',
    'Thousand Dawns',
  ]);
  api.chain = (o, b, pull) => {
    api.anchor(b);
    const x = (b.x - b.z) * T,
      y = (b.y - b.z) * T;
    light(x, y, 10, 46 + 16 * pull, '#8a78ff', 0.35 + 0.3 * pull);
    if (rnd() < api.dt * (6 + 26 * pull))
      pt(
        4,
        x + rr(-9, 9),
        y + rr(-3, 3),
        rr(2, 16),
        rr(-60, 60),
        rr(-60, 60),
        rr(10, 70),
        0.35,
        1.6,
        '#8f7dff',
        '#ffffff',
        { st: 0.05, g: 200, i: 2 },
      );
  };
  api.decoy = (q, al) => {
    api.anchor(q);
    const x = (q.x - q.z) * T,
      y = (q.y - q.z) * T;
    light(x, y, 14, 62, AQUA[0], 0.32 * al);
    if (rnd() < api.dt * 16)
      pt(1, x + rr(-10, 10), y, rr(4, 34), 0, 0, rr(6, 20), 0.6, 2.6, AQUA[0], AQUA[1], { i: 1.7 });
  };
  const same = (a, b) => a.toLowerCase() === b;
  function spawn(f, s, p) {
    const x = f.x * T,
      y = f.y * T,
      r = f.r || 1,
      e = DRAWN.has(f.effect) ? f.effect : undefined,
      c = String(f.color || '').toLowerCase();
    if (LEGEND[f.effect]) return LEGEND[f.effect](f, x, y, r, s, p);
    if (f.type === 'progress') return levelUp(x, y, c === '#ffbb77' ? ['#ff6a2a', '#ffd890'] : GOLDC);
    if (f.type === 'beam') {
      if (e === 'Lightning') return lightning(f);
      if (e === 'Hook') {
        sparks(14, x + Math.cos(f.angle) * r * T, y + Math.sin(f.angle) * r * T, 12, 120, GOLDC);
        flash(x + Math.cos(f.angle) * r * T, y + Math.sin(f.angle) * r * T, 12, 26, GOLDC, 0.18);
        return;
      }
      if (e === 'Vault') {
        feathers(10, x, y, 12, HOLY, { L: 1.1, s: 4.6, sp: 90, r: 14 });
        act(0.45, u => gd(33, x, y, 34, '#6a5a40', 1, '#efe2c0', { u, add: 0 }));
        const P = [];
        for (let i = 0; i <= 14; i++) {
          const q = i / 14;
          P.push([
            x + Math.cos(f.angle) * r * T * q,
            y + Math.sin(f.angle) * r * T * q - 12 - Math.sin(q * Math.PI) * 22,
          ]);
        }
        act(0.4, u => ribbon(3, P, 9 * (1 - u), HOLY[0], HOLY[1], 1.1 * (1 - u), { trail: 1 }));
        ring(x + Math.cos(f.angle) * r * T, y + Math.sin(f.angle) * r * T, 30, HOLY, 0.4);
        return;
      }
      if (e === 'Ricochet') {
        const P = [
          [x, y - 12],
          [x + Math.cos(f.angle) * r * T, y - 12 + Math.sin(f.angle) * r * T],
        ];
        act(0.26, u => ribbon(3, P, 6 * (1 - u * 0.6), '#f0a040', '#fff4c8', 1.2 * (1 - u), { trail: 1 }));
        flash(P[1][0], P[1][1] + 12, 12, 26, GOLDC, 0.18);
        sparks(12, P[1][0], P[1][1] + 12, 12, 150, GOLDC);
        return;
      }
      if (c === '#ff9966') return firestream(f);
      if (c === '#94e6ff') {
        const ax = x,
          ay = y - 12,
          bx = x + Math.cos(f.angle) * r * T,
          by = ay + Math.sin(f.angle) * r * T,
          P = [];
        for (let i = 0; i <= 10; i++) P.push([lerp(ax, bx, i / 10), lerp(ay, by, i / 10)]);
        act(0.36, u => {
          ribbon(3, P, 9 * (1 - u * 0.7), ICE[0], ICE[1], 1.35 * (1 - u), { trail: 1 });
          light(bx, by + 12, 10, 80, '#58baff', 1.1 * (1 - u));
          ar(5, lerp(ax, bx, cl(u * 5)), lerp(ay, by, cl(u * 5)), 0, 15, ICE[0], cl(2 - u * 6), ICE[1], {
            rot: f.angle,
            sy: 9,
            add: 0.2,
          });
        });
        for (let i = 0; i < 12; i++) {
          const q = rnd();
          pt(
            i % 3 ? 1 : 5,
            lerp(ax, bx, q),
            lerp(ay, by, q) + 12,
            12,
            rr(-24, 24),
            rr(-24, 24),
            rr(0, 40),
            rr(0.4, 0.8),
            rr(2, 3.6),
            ICE[0],
            ICE[1],
            { g: i % 3 ? 0 : 200, add: i % 3 ? 1 : 0.2, i: 1.6, w: 6 },
          );
        }
        return;
      }
      if (c === '#53cfff') return blink(f, false);
      if (c === '#ff8559') return blink(f, true);
      if (['#64ffd7', '#a3eaff', '#eea5ff'].includes(c)) return beam(f);
      if (c === '#b4ff59') {
        const L = r * T,
          P = [];
        for (let i = 0; i <= 8; i++) {
          const q = i / 8;
          P.push([
            x + Math.cos(f.angle) * L * q,
            y + Math.sin(f.angle) * L * q - 12 - Math.sin(q * Math.PI) * 16,
          ]);
        }
        act(0.4, u => ribbon(1, P, z => 3 + 7 * z, POISON[0], POISON[1], 1.1 * (1 - u)));
        return burst(10, 10, P[8][0], P[8][1] + 12, 10, 40, 0.9, 3.2, POISON[0], POISON[1], {
          v0: 16,
          v1: 60,
          r: 8,
        });
      }
      return beam({ ...f });
    }
    if (f.type === 'arc') return slash(f);
    if (f.type === 'wave') {
      const k = f.inward ? 1 : -1,
        q = f.inward ? ['#ff8a30', '#ffe2a0'] : ['#3aa8ff', '#e6faff'];
      act(0.6, u => gd(30, x, y, r * T * 1.1, q[0], 1.25, q[1], { u, p0: k }));
      ring(x, y, r * T * 1.05, q, 0.45, { w: 0.13 });
      for (let i = 0; i < 18; i++) {
        const a = rnd() * TAU,
          d = r * T * (f.inward ? rr(0.7, 1) : 0.3);
        pt(
          4,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          8,
          -Math.cos(a) * k * 150 - Math.sin(a) * 70,
          -Math.sin(a) * k * 150 + Math.cos(a) * 70,
          rr(0, 30),
          0.4,
          1.8,
          q[0],
          q[1],
          { st: 0.05, i: 2 },
        );
      }
      return;
    }
    if (f.plated) {
      const a = rnd() * TAU,
        G = ['#ffb45a', '#fffdf2'];
      sparks(9, x, y, 16, 150, G, { L: 0.35, v1: 130 });
      ar(1, x, y, 16, 1, G[0], 0, G[1]);
      act(0.2, u =>
        ar(
          1,
          x + Math.cos(a) * 9,
          y + Math.sin(a) * 5,
          16,
          19 * (1 - u * 0.5),
          G[0],
          1.3 * (1 - u),
          '#ffffff',
          { rot: a },
        ),
      );
      return ring(x, y, 25, G, 0.24, { w: 0.13, a: 0.9 });
    }
    if (f.type === 'hit') {
      const m = /^[−-](\d+)/.exec(String(f.text));
      if (m) {
        const n = +m[1],
          sp = c === '#a4eeff',
          q = sp ? ['#3f9cff', '#eafcff'] : c === '#ff9859' ? ['#ff5a24', '#ffe0a0'] : GOLDC,
          a = rnd() * TAU,
          big = cl(n / 50);
        act(0.17, u => {
          const k = 1 - u;
          ar(31, x, y, 15, (20 + 24 * big) * (1.1 - u * 0.3), q[0], 1.7 * k, '#ffffff', {
            rot: a,
            sy: 9 + 7 * big,
          });
          ar(1, x, y, 15, (13 + 12 * big) * (1 + u * 0.4), q[0], 1.3 * k, '#ffffff', { rot: a + 0.8 });
        });
        sparks(6 + 12 * big, x, y, 14, 90 + 130 * big, q, { L: 0.42, v1: 120 });
        glow(x, y, 14, 42 + 34 * big, q[0], 0.75 + 0.6 * big, 0.22);
        if (n >= 40) ring(x, y, 26, q, 0.3, { w: 0.2 });
      }
      // A combo lands. On you it is heavy: a gold and red burst and a short shake. On others it stays small.
      else if (/^(FLARE|CRIPPLE|TAILWIND)$/.test(f.text)) {
        const me = p && Math.hypot(f.x - p.x, f.y - p.y) < 0.7,
          k = me ? 1 : 0.55,
          a = rnd() * TAU,
          q = me ? ['#ff3a1e', '#ffe2a0'] : GOLDC;
        act(0.24, u => {
          for (let i = 0; i < 2; i++)
            ar(31, x, y, 15, 58 * k * (1.1 - u * 0.35), q[0], 1.8 * (1 - u), '#ffffff', {
              rot: a + i * 1.57,
              sy: 13 * k,
            });
        });
        flash(x, y, 15, 46 * k, q, 0.16);
        ring(x, y, me ? 44 : 30, q, 0.32, { w: 0.2 });
        sparks(me ? 26 : 9, x, y, 14, me ? 240 : 140, q, { L: 0.5, v1: 160 });
        if (me) {
          glow(x, y, 14, 110, q[0], 1.3, 0.3);
          bump(5);
        }
      } else if (String(f.text) === 'SHATTER') {
        shatter(x, y, 1.55, ICE);
        spikes(8, x, y, 24, 22, ICE, { L: 0.55, add: 0.2, arc: 1 });
        ring(x, y, 58, ICE, 0.4, { w: 0.1, dl: 0.05 });
      } else if (String(f.text) === 'FREEZE') {
        frost(x, y, 0.9, false);
      } else if (String(f.text) === 'ROOTED') {
        cracks(x, y, 0.7, GOLDC, 7, false);
      } else if (String(f.text)[0] !== '+') motes(8, x, y, 12, [f.color, '#ffffff']);
      return;
    }
    // rings
    if (f.effect === 'Power Shot') return explosion(x, y, r, false, SUNC, '#ffa030', '#fff0a0');
    if (c === '#8be2ff' && !e) return frost(x, y, r, false);
    if (e === 'Meteor') return (explosion(x, y, r, true), cracks(x, y, r * 1.1, FIRE, 11, true));
    if (e === 'Embers') {
      sparks(10, x, y, 4, 60, GOLDC, { v1: 120 });
      return ring(x, y, r * T, FIRE, 0.36, { a: 0.6 });
    }
    if (e === 'Frost Nova') {
      frost(x, y, r, true);
      const R = novaCore(f) * T;
      if (R) {
        // the inner ring: here everybody froze
        spikes(Math.round(9 + R / 9), x, y, R * 0.97, 27, ICE, { L: 1.05, add: 0.1, arc: 1 });
        ring(x, y, R, ['#8fdcff', '#ffffff'], 0.5, { w: 0.07, a: 1.3, dl: 0.03 });
        act(1, u => gd(24, x, y, R, ICE[0], 0.9, '#ffffff', { u, sd: 0.7, add: 0.6 }));
      }
      return;
    }
    if (e === 'Frost') return frost(x, y, r, false);
    if (e === 'Sunder') return cracks(x, y, r, GOLDC, 13, true);
    if (e === 'Snare') {
      ring(x, y, r * T * 1.2, LEAF, 0.4);
      leaves(16, x, y, 80);
      flash(x, y, 8, 34, LEAF, 0.18);
      glow(x, y, 8, 80, '#40ff9a', 1.3, 0.4);
      return sparks(10, x, y, 6, 110, LEAF);
    }
    if (e === 'Rupture') return (shatter(x, y, 1.8, ARC), cracks(x, y, r, ARC, 9, false));
    if (e === 'Disintegrate') return shatter(x, y, 1.3, ['#1fb0d8', '#dcfbff']);
    if (e === 'Shield Bash') {
      const a = f.angle || 0,
        R = r * T;
      for (let i = 0; i < 3; i++)
        ring(x, y, R * (0.7 + i * 0.2), GOLDC, 0.38, {
          half: 1.35,
          rot: a,
          w: 0.2 - i * 0.04,
          dl: i * 0.05,
          a: 1.2,
        });
      smoke(9, x + Math.cos(a) * 14, y + Math.sin(a) * 14, 3, 150, 0.8, 9, {
        c: '#5a4438',
        c2: '#e0c8a4',
        a: 0.6,
        dir: a,
        fan: 1,
      });
      sparks(22, x + Math.cos(a) * 16, y + Math.sin(a) * 16, 10, 230, GOLDC, { dir: a, fan: 1 });
      flash(x + Math.cos(a) * 18, y + Math.sin(a) * 18, 14, 42, GOLDC, 0.2);
      glow(x + Math.cos(a) * 22, y + Math.sin(a) * 22, 12, 110, '#ffa040', 1.6, 0.35);
      wave(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 8, R, 0.7);
      if (near(x, y, 4)) bump(3);
      return;
    }
    if (e === 'Aegis') {
      glyph(x, y, 34, 0, ['#2f9cff', '#e6fbff'], 1);
      flash(x, y, 16, 40, ICE, 0.22);
      ring(x, y, 36, ICE, 0.45);
      motes(16, x, y, 20, ICE);
      return glow(x, y, 16, 100, '#58baff', 1.4, 0.5);
    }
    if (e === 'War Cry') {
      for (let i = 0; i < 3; i++)
        ring(x, y, 40 + i * 17, ['#ff6a24', '#ffe2a0'], 0.5, { dl: i * 0.1, w: 0.12 });
      glyph(x, y, 42, 1, ['#ff7a2a', '#ffe6a8'], 1.1, { spin: 0.3 });
      act(0.8, u => ar(28, x, y, 48, 24, '#ff5a24', 0.8, '#ffd890', { u, sy: 48 }));
      motes(24, x, y, 22, GOLDC, { v0: 50, v1: 130 });
      glow(x, y, 16, 130, '#ff8a3a', 1.7, 0.6);
      wave(x, y, 10, 70, 0.8, 0.5);
      if (near(x, y, 3)) bump(2);
      return;
    }
    if (e === 'Veil') {
      const n = f.tier | 0;
      for (const d of [-1, 1])
        act(0.42, u =>
          ar(23, x + d * 20 * (1 - ez(u * 1.8)), y, 17, 27, AQUA[0], 1.25 * (1 - u * u), AQUA[1], {
            u: 0.12 + u * 0.5,
            rot: d > 0 ? 0 : Math.PI,
            p0: 1.35,
            p1: d,
            sy: 32,
            add: 0.4,
          }),
        );
      if (n > 1)
        for (let i = 0; i < 8 + 3 * n; i++) {
          const a = (i * TAU) / (8 + 3 * n);
          pt(
            4,
            x + Math.cos(a) * 10,
            y + Math.sin(a) * 7,
            3,
            Math.cos(a) * 120,
            Math.sin(a) * 84,
            rr(0, 14),
            0.4,
            2,
            AQUA[0],
            AQUA[1],
            { st: 0.06, i: 2 },
          );
        }
      if (n > 2) {
        cross(x, y, 20, 24, 0.4);
        ring(x, y, 40, HOLY, 0.45, { w: 0.08 });
      }
      smoke(16, x, y, 8, 50, 1.2, 11, { c: '#123a34', c2: '#7fd8b4', a: 0.6, r: 14 });
      leaves(18, x, y, 60, { sw: 5 });
      act(0.7, u => gd(30, x, y, 40, '#1c9a72', 1, '#d0ffe0', { u, p0: 1 }));
      return glow(x, y, 12, 90, '#4fe0a8', 1, 0.5);
    }
    if (e === 'Cleanse') {
      heal(x, y, 1.1, ['#1fc4b0', '#e4fff4'], false);
      return ring(x, y, 42, ['#38e0c0', '#ffffff'], 0.5);
    }
    if (e) return ring(x, y, r * T, [f.color, '#ffffff'], 0.4);
    if (c === '#ff9966') {
      if (r < 0.8) return (flash(x, y, 12, 20, GOLDC, 0.16), sparks(9, x, y, 10, 110, GOLDC));
      return explosion(x, y, r);
    }
    if (c === '#ffdf84') return;
    if (c === '#ff965c')
      return (
        act(0.5, u => ar(20, x, y, 8, r * T * 0.95, FIRE[0], 0.95, FIRE[1], { u, sd: rnd() * 0 + 0.3 })),
        ring(x, y, r * T, FIRE, 0.35),
        glow(x, y, 12, r * T * 2.2, '#ff7a30', 1.2, 0.35),
        sparks(14, x, y, 8, 160, GOLDC)
      );
    if (c === '#7fffc1') return heal(x, y, r);
    if (c === '#79ffc5') {
      const o = s.players.find(
        o =>
          o.hp > 0 &&
          o.z === f.z &&
          Math.hypot(o.x - f.wx, o.y - f.wy) < 0.6 &&
          o.c === 1 &&
          o.guard > s.time,
      );
      if (o) {
        flash(x, y, 16, 40, GOLDC, 0.2);
        ring(x, y, 38, GOLDC, 0.42);
        return glow(x, y, 14, 100, '#ffb04a', 1.3, 0.4);
      }
      return s.players.some(
        o => o.hp > 0 && o.c === 2 && o.z === f.z && Math.hypot(o.x - f.wx, o.y - f.wy) < 0.6,
      )
        ? holyHeal(x, y, r)
        : heal(x, y, r);
    }
    if (c === '#ffdc87' || c === '#ffe099')
      return (glyph(x, y, Math.max(30, r * T * 0.8), 1, GOLDC, 1), motes(18, x, y, 20, GOLDC));
    if (c === '#80fff1') {
      ring(x, y, r * T * 1.05, ['#28c8c0', '#f0ffff'], 0.45, { w: 0.16 });
      act(0.5, u => gd(30, x, y, r * T, '#28c8c0', 1, '#f0ffff', { u, p0: -1 }));
      return wave(x, y, 6, r * T * 1.2, 0.7);
    }
    if (['#53cfff', '#ff8559', '#62efaf', '#5af5d9', '#ffc462'].includes(c) && r > 0.6) {
      const q = c === '#62efaf' ? HOLY : [f.color, '#ffffff'];
      if (q === HOLY) feathers(4, x, y, 12, HOLY, { L: 0.9, s: 3.8, sp: 60 });
      ring(x, y, r * T * 1.1, q, 0.36, { w: 0.13 });
      act(0.45, u => gd(33, x, y, 36, '#6a5040', 0.8, '#e6d0ac', { u, add: 0 }));
      return motes(8, x, y, 12, q);
    }
    flash(x, y, 12, r * T * 0.9, [f.color, '#ffffff'], 0.18);
    sparks(9, x, y, 12, 110, [f.color, '#ffffff']);
    ring(x, y, r * T, [f.color, '#ffffff'], 0.28, { w: 0.2 });
    glow(x, y, 12, 60, f.color, 0.8, 0.22);
  }

  // ---------------------------------------------------------------- persistent things
  const seen = new Map(),
    heroes = new Map(),
    shots = new Map(),
    fields = new Map(),
    walls = new Map();
  const setMask = o => {
    let m = 0;
    for (const h of houses)
      if (C.inH(o, h.h) ? o.z < h.level : o.x < h.h.x + h.h.w && o.y < h.h.y + h.h.h) m |= 1 << h.i;
    return m;
  };
  api.anchor = o => {
    mask = setMask(o);
    return mask;
  };
  api.event = (f, s, p) => {
    const k = [
      f.type,
      f.effect,
      f.text,
      f.color,
      f.x.toFixed(4),
      f.y.toFixed(4),
      f.z,
      f.end.toFixed(4),
      f.r,
      f.angle,
    ].join('|');
    if (seen.has(k)) return;
    seen.set(k, now);
    if (s.time - (f.end - f.life) > 0.3) return;
    api.anchor(f);
    f = { ...f, wx: f.x, wy: f.y, x: f.x - f.z, y: f.y - f.z };
    const X = f.x * T * cam.k + cam.ox,
      Y = f.y * T * cam.k + cam.oy,
      m = 54;
    thin = X < m || Y < m || X > cam.w - m || Y > cam.h - m ? 0.4 : 1;
    try {
      spawn(f, s, p);
      if (f.tier && (thin === 1 || f.tier > 2)) grow(f);
    } finally {
      thin = 1;
    }
  };
  api.shot = (a, t) => {
    api.anchor(a);
    const x = (a.x - a.z) * T,
      y = (a.y - a.z) * T,
      k = a.id + '|' + a.angle.toFixed(4) + '|' + a.end.toFixed(3);
    let q = shots.get(k);
    if (!q) {
      q = { p: [], sd: rnd() };
      shots.set(k, q);
    }
    q.at = now;
    const l = q.p.at(-1);
    if (!l || Math.hypot(l[0] - x, l[1] - y + 12) > 3) q.p.push([x, y - 12]);
    const pow = a.spell === 'Power Shot',
      spear = a.spell === 'Spear Throw',
      ven = a.spell === 'Venom',
      dawn = a.spell === 'Thousand Dawns',
      arrow =
        dawn ||
        pow ||
        spear ||
        ven ||
        a.pierced ||
        a.spell === 'Ricochet' ||
        a.spell === 'Vault' ||
        a.color === C.classes[2].color,
      holy = arrow && !spear && !ven && !dawn;
    if (!q.from) q.from = [x, y - 12];
    if (q.p.length > (pow ? 16 : 11)) q.p.shift();
    q.m = mask;
    if (a.god && a.kind === 'basic' && !arrow) {
      q.god = [x, y - 12];
      godshot(x, y, q, t);
      return;
    }
    const keen = a.keen,
      c = pow
        ? ['#ffa02c', '#fffbe8']
        : spear
          ? ['#ff9a30', '#fff0c8']
          : ven
            ? ['#5ab81c', '#e6ff90']
            : dawn
              ? ['#38c880', '#fffbd0']
              : holy
                ? HOLY
                : a.color === '#ffcf68'
                  ? GOLDC
                  : ['#1f86f0', '#dcfaff'],
      dx = Math.cos(a.angle),
      dy = Math.sin(a.angle),
      P = [...q.p, [x + dx * 4, y - 12 + dy * 4]];
    if (keen) {
      ar(31, x, y, 12, 24, c[0], 1, c[1], { rot: a.angle, sy: 11 });
      if (rnd() < api.dt * 50)
        pt(6, x - dx * 8, y - dy * 8, 12, rr(-26, 26), rr(-26, 26), rr(0, 24), 0.5, 3, c[0], c[1], {
          w: 6,
          add: 0.4,
        });
    }
    ribbon(3, P, pow ? 12 : keen ? 9 : arrow ? 5.5 : 9, c[0], c[1], pow ? 1.4 : 1, { trail: 1, sd: q.sd });
    if (!arrow || pow) ribbon(4, P.slice(-6), pow ? 22 : 15, c[0], c[0], z => 0.25 * z);
    light(x, y, 12, pow ? 92 : arrow ? 46 : 68, c[0], pow ? 1.4 : arrow ? 0.5 : 1);
    q.to = [a.x - a.z, a.y - a.z];
    q.m = mask;
    q.holy = holy;
    if (a.spell === 'Pierce') {
      const n = a.pierced?.length || 0;
      q.line = 1;
      q.g = a.tier | 0;
      if (n > (q.pl || 0)) {
        cross(x, y, 12, 18 + (q.g > 1 ? 7 * n : 0), 0.3);
        if (q.g > 1) glow(x, y, 12, 50 + 16 * n, HOLY[0], 0.6 + 0.25 * n, 0.3);
      }
      q.pl = n;
    }
    if (a.tier && !dawn) {
      const n = a.tier | 0;
      q.n = n;
      q.spell = a.spell;
      q.col = a.color;
      ribbon(4, P, 8 + 4 * n, c[0], c[0], z => 0.3 * z);
      if (n > 1 && rnd() < api.dt * (30 + 20 * n))
        pt(
          1,
          x,
          y,
          12,
          rr(-34, 34),
          rr(-34, 34),
          rr(-6, 30),
          0.45,
          2.8,
          n > 2 ? GOLDC[0] : c[0],
          n > 2 ? GOLDC[1] : c[1],
          { i: 2 },
        );
      if (n > 2) ar(31, x, y, 12, 26, GOLDC[0], 1, GOLDC[1], { rot: a.angle, sy: 12 });
    }
    if (!arrow) {
      const w = 1 + 0.12 * Math.sin(now * 40 + q.sd * 9);
      ar(0, x, y, 12, 17 * w, c[0], 1.1, c[1]);
      ar(1, x, y, 12, 15 * w, c[0], 1.4, '#ffffff', { rot: now * 7 });
      ar(0, x, y, 12, 6.5, '#ffffff', 1.6, '#ffffff');
      if (rnd() < api.dt * 70)
        pt(
          1,
          x,
          y,
          12,
          rr(-30, 30) - dx * 30,
          rr(-30, 30) - dy * 30,
          rr(-10, 30),
          0.45,
          rr(1.8, 3.2),
          c[0],
          c[1],
          { i: 2 },
        );
    } else {
      if (holy) {
        // two short vanes of light make the trail a feather
        for (const d of [-1, 1])
          ar(4, x - dx * 13 - dy * d * 3.4, y - dy * 13 + dx * d * 3.4, 12, 9, HOLY[0], 0.75, HOLY[1], {
            rot: a.angle - d * 0.42,
            sy: 2.6,
          });
        ar(1, x + dx * 5, y + dy * 5, 12, 11, HOLY[0], 1.1, '#ffffff', { rot: a.angle });
        if (rnd() < api.dt * 13)
          pt(
            6,
            x - dx * 9,
            y - dy * 9,
            12,
            -dx * 16 + rr(-10, 10),
            -dy * 16 + rr(-10, 10),
            rr(-10, 8),
            0.6,
            2.6,
            HOLY[0],
            HOLY[1],
            { w: 5, add: 0.4, d: 2 },
          );
      }
      if (pow) ar(31, x + dx * 4, y + dy * 4, 12, 34, c[0], 1.1, c[1], { rot: a.angle, sy: 14 });
      if (rnd() < api.dt * (pow ? 90 : 26))
        pt(
          ven ? 10 : pow ? 4 : 1,
          x - dx * 8,
          y - dy * 8,
          12,
          rr(-20, 20),
          rr(-20, 20),
          ven ? -10 : rr(0, 24),
          ven ? 0.6 : 0.4,
          ven ? rr(1.5, 3) : 2.2,
          c[0],
          c[1],
          { i: 1.8, g: ven ? 120 : 0, st: pow ? 0.05 : 0 },
        );
    }
  };
  api.field = (o, t) => {
    api.anchor(o);
    const x = (o.x - o.z) * T,
      y = (o.y - o.z) * T,
      R = o.r * T,
      k =
        o.type === 'Thousand Dawns'
          ? o.type + o.id + '|' + o.start
          : o.type + o.x + '|' + o.y + '|' + o.start,
      dt = api.dt;
    let q = fields.get(k);
    if (!q) {
      q = { sd: rnd() };
      fields.set(k, q);
      if (o.type === 'Sunder') glyph(x, y, R * 0.8, 1, GOLDC, 0.6, { a: 0.7 });
      if (o.type === 'Snare') glyph(x, y, R * 1.1, 2, LEAF, 0.8);
      if (o.type === 'Helios Ring') {
        ring(x, y, R * 1.1, FIRE, 0.4);
        flash(x, y, 8, R * 0.8, GOLDC, 0.16);
      }
    }
    q.at = now;
    if (t < o.start) {
      if (warn(o, t, x, y, R, q, dt)) return;
      if (o.type === 'Meteor') {
        const z = cl((o.start - t) / 0.9),
          h = 230 * Math.pow(z, 1.25),
          mx = x - h * 0.45,
          u = 1 - z;
        darken(0.1 + 0.26 * u);
        gd(11, x, y, R * (0.35 + 0.6 * u), '#14070c', 0.75 * u, '#14070c', { add: 0 });
        light(x, y, 8, R * 2.6, '#ff6a24', 1.5 * u * u);
        const P = [];
        for (let i = 0; i <= 12; i++) {
          const j = i / 12;
          P.push([mx - (1 - j) * 92, y - h - 12 - (1 - j) * 150]);
        }
        ribbon(
          1,
          P,
          j => 4 + 21 * j,
          '#c83a14',
          FIRE[1],
          j => 1.25 * j,
          { sd: q.sd },
        );
        ribbon(
          4,
          P,
          j => 10 + 38 * j,
          '#ff5a1c',
          '#ff8a30',
          j => 0.2 * j,
        );
        ar(20, mx, y, h + 12, 30, '#ff5a1c', 1, '#ffd060', {
          u: 0.16 + 0.05 * Math.sin(now * 30),
          sd: q.sd + now * 0.35,
        });
        ar(1, mx + 4, y, h + 6, 46, '#ff9a40', 0.8, '#fff0c0', { rot: now });
        light(mx, y - h, 0, 150, '#ff7a30', 1.3);
        for (let i = 0; i < 3; i++)
          if (rnd() < dt * 55)
            pt(
              i ? 4 : 2,
              mx + rr(-9, 9),
              y,
              h + rr(6, 26),
              rr(-60, -10),
              rr(-14, 14),
              rr(30, 130),
              rr(0.4, 0.8),
              i ? 2 : rr(7, 12),
              i ? GOLDC[0] : '#2a1a26',
              i ? GOLDC[1] : '#94685a',
              i ? { st: 0.05, i: 2.4, g: 80 } : { e: 15, add: 0, a: 0.34, fi: 0.1 },
            );
      } else if (o.type === 'Sunder' && rnd() < dt * 40) {
        const a = rnd() * TAU,
          d = R * rnd();
        pt(
          8,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          0,
          0,
          0,
          rr(40, 90),
          0.5,
          rr(1.5, 3),
          '#5b4034',
          '#c89a72',
          { g: 240, add: 0 },
        );
      } else if (o.type === 'Embers' && rnd() < dt * 40) {
        const a = rnd() * TAU;
        pt(
          1,
          x + Math.cos(a) * R * 0.8,
          y + Math.sin(a) * R * 0.8,
          2,
          -Math.cos(a) * 50,
          -Math.sin(a) * 50,
          30,
          0.4,
          2.6,
          GOLDC[0],
          GOLDC[1],
          { i: 2 },
        );
      }
      return;
    }
    if (o.type === 'Embers') {
      gd(26, x, y, R, FIRE[0], 0.85, FIRE[1], { u: 0.12, sd: q.sd });
      let n = R * R * 0.018 * dt;
      while (rnd() < n--) {
        const a = rnd() * TAU,
          d = Math.sqrt(rnd()) * R * 0.88;
        pt(
          3,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          7,
          rr(-5, 5),
          rr(-3, 3),
          rr(12, 30),
          rr(0.45, 0.9),
          rr(8, 15) * (1 - (d / R) * 0.45),
          FIRE[0],
          FIRE[1],
          { e: 3, rot: 0, sy: 1.45, add: 0.7, d: 1, fi: 0.15 },
        );
      }
      if (rnd() < dt * 22) {
        const a = rnd() * TAU,
          d = R * rnd() * 0.8;
        pt(
          4,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          8,
          rr(-14, 14),
          rr(-8, 8),
          rr(60, 120),
          rr(0.7, 1.3),
          1.7,
          GOLDC[0],
          GOLDC[1],
          { st: 0.03, i: 3, d: 0.8 },
        );
      }
      if (rnd() < dt * 7) smoke(1, x, y, 22, 12, 1.6, 8, { r: R * 0.5, a: 0.4 });
      light(x, y, 10, R * 3.1, '#ff6a24', 1.05 + 0.16 * Math.sin(now * 17) + 0.1 * Math.sin(now * 29));
      warp(x, y, 24, R * 1.2, 0.5 + 0.08 * Math.sin(now * 9), 0.4, 0.1);
    } else if (o.type === 'Helios Ring') {
      wreath(x, y, R * 0.97, 9 + 2 * Math.sin(now * 11), FIRE, 1.05, 44, q.sd + now * 0.12);
      gd(26, x, y, R, FIRE[0], 0.6, FIRE[1], { u: 0.12, sd: q.sd });
      let n = R * 0.9 * dt;
      while (rnd() < n--) {
        const a = rnd() * TAU;
        pt(
          3,
          x + Math.cos(a) * R * 0.97,
          y + Math.sin(a) * R * 0.97,
          6,
          -Math.sin(a) * 40,
          Math.cos(a) * 40,
          rr(14, 34),
          rr(0.35, 0.7),
          rr(8, 13),
          FIRE[0],
          FIRE[1],
          { e: 2, rot: 0, sy: 1.45, add: 0.7, d: 1, fi: 0.15 },
        );
      }
      if (rnd() < dt * 16) {
        const a = rnd() * TAU;
        pt(4, x + Math.cos(a) * R, y + Math.sin(a) * R, 8, 0, 0, rr(50, 110), 0.8, 1.6, GOLDC[0], GOLDC[1], {
          st: 0.03,
          i: 2.8,
        });
      }
      light(x, y, 10, R * 2.6, '#ff7a24', 0.8 + 0.12 * Math.sin(now * 19));
    } else if (o.type === 'Venom') {
      light(x, y, 8, R * 2.2, '#7acb2c', 0.45 + 0.08 * Math.sin(now * 5));
      if (rnd() < dt * 16) {
        const a = rnd() * TAU,
          d = R * Math.sqrt(rnd()) * 0.85;
        pt(
          10,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          2,
          0,
          0,
          rr(14, 34),
          1,
          rr(1.8, 3.8),
          POISON[0],
          POISON[1],
          { i: 1.1 },
        );
      }
      if (rnd() < dt * 7)
        smoke(1, x, y, 4, 10, 1.5, R * 0.22, { c: '#2c4a10', c2: '#a8d850', a: 0.32, r: R * 0.6 });
    } else if (o.type === 'Snare') {
      light(x, y, 4, R * 2.2, '#38e08a', 0.4 + 0.1 * Math.sin(now * 4));
      if (rnd() < dt * 8) motes(1, x, y, R * 0.8, LEAF, { L: 1 });
    }
  };
  // Wind-up of an ultimate. The painted warning circle itself is drawn by ascend.js.
  function warn(o, t, x, y, R, q, dt) {
    const z = cl((o.start - t) / 0.9),
      u = 1 - z;
    if (o.type === 'Sunfall') {
      const h = 300 * Math.pow(z, 1.2),
        mx = x - h * 0.38;
      darken(0.12 + 0.22 * u);
      gd(11, x, y, R * (0.3 + 0.6 * u), '#14070c', 0.6 * u, '#14070c', { add: 0 });
      light(x, y, 8, R * 2.6, '#ffa040', 1.4 * u * u);
      if (z >= 1) return true;
      const P = [];
      for (let i = 0; i <= 12; i++) {
        const j = i / 12;
        P.push([mx - (1 - j) * 100, y - h - 10 - (1 - j) * 200]);
      }
      ribbon(
        1,
        P,
        j => 3 + 24 * j,
        '#ff7a14',
        '#ffe88a',
        j => 1.25 * j,
        { sd: q.sd },
      );
      ribbon(
        4,
        P,
        j => 8 + 36 * j,
        '#ff8a1c',
        '#ffb040',
        j => 0.2 * j,
      );
      ar(35, mx, y, h + 10, 40, '#ff6a10', 1, '#ffc030', { sd: q.sd, p0: 3 });
      light(mx, y - h, 0, 150, '#ffb050', 1.2);
      if (rnd() < dt * 60)
        pt(
          4,
          mx + rr(-9, 9),
          y,
          h + rr(6, 26),
          rr(-60, -10),
          rr(-14, 14),
          rr(30, 130),
          rr(0.4, 0.8),
          2,
          GOLDC[0],
          GOLDC[1],
          { st: 0.05, i: 2.4, g: 80 },
        );
      return true;
    }
    if (o.type === 'Judgement') {
      darken(0.1 + 0.25 * u);
      light(x, y, 8, R * 2, '#ff7a30', 0.9 * u);
      if (u > 0.5 && !q.sw) {
        q.sw = 1;
        inward(18, x, y, R * 1.4, GOLDC, 0.4);
      }
      if (rnd() < dt * 30) {
        const a = rnd() * TAU,
          d = R * rnd();
        pt(
          8,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          0,
          0,
          0,
          rr(40, 110),
          0.5,
          rr(1.5, 3),
          '#5b4034',
          '#c89a72',
          { g: 240, add: 0 },
        );
      }
      return true;
    }
    if (o.type === 'Thousand Dawns') {
      darken(0.08 + 0.16 * u);
      light(x, y, 20, 120 + 60 * u, '#8fe8a0', 1.1 * u);
      const d = lerp(56, 30, u);
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14 + t * 1.6 * (1 - u * 0.7),
          g = sm(u * 2.4 - i / 14);
        ar(4, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 18, 22 * g, DAWN[0], 1.15 * g, '#fffbe0', {
          rot: a,
          sy: 6,
        });
      }
      ar(0, x, y, 18, 40 * u, DAWN[0], 0.5 * u, DAWN[1]);
      if (rnd() < dt * 40) inward(1, x, y, 110, DAWN, 0.4);
      return true;
    }
    if (o.type === 'Cataclysm') {
      const k = cl((o.start - t) / 0.55);
      darken(0.14);
      gd(30, x, y, R * 1.1, NIGHT[0], 1.1 * (1 - k * 0.6), NIGHT[1], { u: 0.3, p0: 1.2 });
      gd(11, x, y, R * (1 - k * 0.5), '#0c0414', 0.7, '#0c0414', { add: 0 });
      ar(20, x, y, 10, R * 0.4 * (1.2 - k * 0.5), NIGHT[0], 1, NIGHT[1], { u: 0.16, sd: q.sd + now * 0.3 });
      light(x, y, 10, R * 2, '#8a3cff', 1.1 * (1 - k * 0.5));
      if (rnd() < dt * 60) inward(1, x, y, R * 1.3, NIGHT, 0.3);
      return true;
    }
    return false;
  }
  // The Ascended carries light with him: glow on the street, embers, burning footsteps.
  function godlight(a, h, x, y, moved, dt) {
    const k = cl(a.ascended.rank, 1, 5),
      c = HERO[a.c],
      calm = api.calm;
    darken(0.03 + 0.012 * k);
    light(x, y + 26, 0, 140 + 20 * k, c[0], 0.36 + 0.03 * k + 0.04 * Math.sin(now * 3));
    light(x, y - 30, 40, 80 + 12 * k, '#ffe2a0', 0.55);
    for (const d of [-1, 1])
      ar(
        0,
        x + d * (24 + 3 * k),
        y,
        34 + 3 * k,
        26 + 5 * k,
        c[0],
        (calm ? 0.1 : 0.17) + 0.03 * Math.sin(now * 4 + d),
        c[1],
      );
    if ((a.wrathAt || 0) > (h.wr ?? a.wrathAt ?? 0) + 0.2) {
      glyph(x, y, 70, CIRCLE[a.c], c, 1.2, { spin: 2.4, a: 1.2 });
      ring(x, y, 70, GOLDC, 0.5);
      flash(x, y, 20, 60, c, 0.22);
      flare(x, y, 24, 150, GOLDC, 0.4);
      column(x, y, 130, 24, c, 0.9);
      glow(x, y, 20, 200, c[0], 1.6, 0.8);
      inward(34, x, y, 150, GOLDC, 0.85);
      for (let i = 0; i < 3; i++)
        ring(x, y, 58 + 20 * i, i % 2 ? c : GOLDC, 0.45, { w: 0.12, dl: i * 0.2, a: 1.1 });
      if (near(x, y, 9)) bump(4);
    }
    h.wr = a.wrathAt || 0;
    const rate = (calm ? 0.5 : 1) * (7 + 3 * k) * dt,
      X = x + rr(-1, 1) * (26 + 6 * k),
      H = rr(14, 58);
    if (rnd() < rate)
      a.c === 1
        ? pt(3, X, y - 1, H, rr(-8, 8), 0, rr(16, 40), rr(0.4, 0.8), rr(5, 9), FIRE[0], FIRE[1], {
            e: 1,
            rot: 0,
            sy: 1.4,
            add: 0.8,
          })
        : a.c === 0
          ? pt(5, X, y - 1, H, rr(-6, 6), 0, rr(8, 26), 1, rr(2, 3.6), '#2f86e6', '#e6fbff', {
              e: 0.5,
              add: 0.4,
              w: 3,
              d: 0.5,
            })
          : pt(6, X, y - 1, H, rr(-14, 14), rr(-4, 4), rr(-20, 4), 1.7, rr(3.4, 5), '#4fce94', '#fffbe0', {
              add: 0.3,
              w: rr(-2, 2),
              d: 0.6,
              sw: 1,
            });
    if (rnd() < rate * 0.8)
      pt(1, x + rr(-18, 18), y, 2, 0, 0, rr(30, 70), 1.1, rr(2, 3.4), GOLDC[0], GOLDC[1], { i: 1.8, d: 0.5 });
    if (moved > 0.05 && Math.hypot(x - (h.fx ?? -99), y - (h.fy ?? -99)) > 17) {
      h.fx = x;
      h.fy = y;
      const sd = rnd(),
        sx = x + (h.ft = -(h.ft || 1)) * 5;
      act(2.4, u => {
        gd(26, sx, y + 2, 11, c[0], 0.8, c[1], { u, sd });
        gd(22, sx, y + 2, 11, GOLDC[0], 0.7 * (1 - u), GOLDC[1], { u: 0.25 + u * 0.5, p0: 1, sd });
      });
      if (k >= 3) smoke(1, sx, y, 2, 14, 0.8, 5, { a: 0.4 });
    }
  }
  function godwall(o, t) {
    api.anchor(o);
    const x = (o.x - o.z) * T,
      y = (o.y - o.z) * T,
      k = o.x + '|' + o.y + '|' + o.end.toFixed(2);
    if (!walls.has(k) && o.end - t > 3.5) {
      column(x, y, 120, 20, SUN, 0.7);
      ring(x, y, 34, SUN, 0.45, { w: 0.16 });
      flash(x, y, 18, 42, SUN, 0.2);
      sparks(12, x, y, 6, 120, GOLDC);
    }
    walls.set(k, now);
    light(x, y + 4, 14, 96, '#ffb648', 0.85);
    ar(28, x, y + 12, 34, 13, SUN[0], 0.5 + 0.1 * Math.sin(now * 5 + x), SUN[1], {
      u: 0.35,
      sy: 34,
      sd: 0.4,
    });
    if (rnd() < api.dt * 9)
      pt(1, x + rr(-15, 15), y + 8, rr(2, 30), 0, 0, rr(20, 50), 0.8, rr(1.8, 3.4), SUN[0], SUN[1], {
        i: 1.9,
      });
  }
  api.wall = (o, t) => {
    if (o.god) return godwall(o, t);
    api.anchor(o);
    const x = (o.x - o.z) * T,
      y = (o.y - o.z) * T,
      k = o.x + '|' + o.y + '|' + o.end.toFixed(2);
    if (!walls.has(k)) {
      if (o.end - t > 3.5) {
        glyph(x, y, 30, 0, ARC, 0.7, { spin: 1.5 });
        smoke(6, x, y + 6, 2, 60, 0.7, 8, { c: '#3a2c58', c2: '#c0b0e8', a: 0.55 });
        flash(x, y, 14, 30, ARC, 0.2);
        sparks(10, x, y, 4, 90, ARC);
      }
    }
    walls.set(k, now);
    light(x, y + 8, 10, 62, '#8a58ff', 0.55);
    if (rnd() < api.dt * 7)
      pt(1, x + rr(-15, 15), y + 8, rr(2, 26), 0, 0, rr(14, 34), 0.8, rr(1.6, 3), ARC[0], ARC[1], { i: 1.7 });
  };
  // Fighters: cast flourishes, wards, dashes and status effects. Returns a tiny hit jolt.
  api.actor = (a, t, p) => {
    api.anchor(a);
    const x = (a.x - a.z) * T,
      y = (a.y - a.z) * T,
      dt = api.dt,
      cc = [['#2f8cff', '#e2f6ff'], GOLDC, HOLY][a.c];
    let h = heroes.get(a.id);
    if (!h || h.life !== a.life) {
      h = { life: a.life, hp: a.hp, j: 0, cd: [...a.cd], bk: [], rn: [], tr: [], ph: 0 };
      heroes.set(a.id, h);
      h.fresh = 1;
    }
    h.at = now;
    h.c = a.c;
    h.lx = x;
    h.ly = y;
    h.m = mask;
    h.z = a.z;
    guardBody(x, y, a.ascended ? 1.12 + 0.035 * a.ascended.rank : 1, a.id === p.id ? 1.35 : 1);
    const moved = Math.hypot(x - (h.x ?? x), y - (h.y ?? y));
    h.x = x;
    h.y = y;
    if (a.hp < h.hp - 0.5) h.j = 1;
    h.hp = a.hp;
    h.j = Math.max(0, h.j - dt * 7);
    if (!h.fresh && a.lit && a.ascended && a.c === 0) {
      if ((a.cd[2] || 0) > (h.cd[2] || 0) + 0.2) godmend(x, y);
      if ((a.cd[3] || 0) > (h.cd[3] || 0) + 0.2) godhaste(x, y, a.angle);
    }
    let cast = 0;
    for (let i = 1; i < 4; i++) {
      if ((a.cd[i] || 0) > (h.cd[i] || 0) + 0.2) cast = 2;
    }
    if ((a.cd[0] || 0) > (h.cd[0] || 0) + 0.2) cast = Math.max(cast, 1);
    (a.bookCD || []).forEach((v, i) => {
      if (v > (h.bk[i] || 0) + 0.2) cast = 2;
      h.bk[i] = v;
    });
    (a.runeCD || []).forEach((v, i) => {
      if (v > (h.rn[i] || 0) + 0.2) cast = 2;
      h.rn[i] = v;
    });
    h.cd = [...a.cd];
    if (h.fresh) {
      h.fresh = 0;
      cast = 0;
    }
    if (a.ascended) godlight(a, h, x, y, moved, dt);
    if (a.lit && a.ascended && a.c === 0 && moved > 0.05) {
      h.gs = (h.gs || 0) + moved;
      if (h.gs > 20) {
        h.gs = 0;
        const sx = x + (h.gt = -(h.gt || 1)) * 6;
        ring(sx, y + 3, 13, SUN, 0.7, { w: 0.2, a: 0.8 });
        motes(api.calm ? 1 : 3, sx, y, 6, SUN, { L: 0.8, s: 2.6 });
      }
    }
    const hx = x + Math.cos(a.angle) * 13,
      hy = y + Math.sin(a.angle) * 8;
    if (cast === 2) {
      glyph(x, y, 27, CIRCLE[a.c], cc, 0.62, { spin: 1.6, a: 0.95 });
      flash(hx, hy, 16, 17, cc, 0.16);
      glow(x, y, 12, 64, cc[0], 0.7, 0.35);
    } else if (cast === 1 && a.c !== 1) flash(hx, hy, 14, 12, cc, 0.11, 0.9);
    if (a.guard > t) {
      ar(29, x, y, 17, 28, '#ff9c30', 0.95, '#fff2c0');
      light(x, y, 14, 74, '#ffb04a', 0.65);
    } else if (a.wardEnd > t && a.ward > 0) {
      ar(29, x, y, 17, 28, '#2f9cff', 0.85, '#eafcff');
      light(x, y, 14, 66, '#58baff', 0.5);
    }
    const fast = a.buff > t || a.sprint > t || a.runUntil > t || a.haste > t;
    h.tr.push([x, y - 13]);
    if (h.tr.length > 14) h.tr.shift();
    if (moved > 40) h.tr = [[x, y - 13]];
    if (fast && moved > 0.05) {
      const dash = a.buff > t && a.c === 1;
      ribbon(3, h.tr, dash ? 13 : 7, cc[0], cc[1], dash ? 1.1 : 0.6, { trail: 1 });
      if (rnd() < dt * (dash ? 80 : 26))
        pt(
          4,
          x + rr(-8, 8),
          y + rr(-4, 4),
          rr(4, 30),
          -Math.cos(a.angle) * 70,
          -Math.sin(a.angle) * 70,
          0,
          0.28,
          1.6,
          cc[0],
          cc[1],
          { st: 0.07, i: 1.8 },
        );
      if (rnd() < dt * (dash ? 50 : 15))
        pt(
          2,
          x,
          y + 2,
          1,
          -Math.cos(a.angle) * 24 + rr(-10, 10),
          -Math.sin(a.angle) * 24,
          rr(4, 14),
          0.6,
          4,
          '#6a5040',
          '#e6d0ac',
          { e: 11, add: 0, a: 0.55 },
        );
      if (dash) light(x, y, 12, 80, cc[0], 0.9);
    }
    h.ghost = fast && moved > 0.4;
    if (a.frozenUntil > t) {
      light(x, y, 12, 60, '#58baff', 0.7);
      if (rnd() < dt * 14) motes(1, x, y, 14, ICE, { h: rr(4, 34), v0: -14, v1: 8 });
    } else if (a.chill > t && rnd() < dt * 9)
      pt(1, x + rr(-11, 11), y, rr(10, 36), 0, 0, -16, 0.8, 2.6, ICE[0], ICE[1], { i: 1.6 });
    if (a.burn && rnd() < dt * 26)
      pt(3, x + rr(-9, 9), y, rr(4, 20), 0, 0, 34, 0.45, rr(4, 8), FIRE[0], FIRE[1], {
        e: 1,
        rot: 0,
        sy: 1.4,
        add: 0.75,
      });
    if (a.burn) light(x, y, 12, 58, '#ff6a24', 0.6);
    if (a.poison && rnd() < dt * 13)
      pt(10, x + rr(-10, 10), y, rr(4, 22), 0, 0, rr(16, 34), 0.8, rr(1.6, 3.4), '#4aa014', '#e2ff80', {
        i: 1.2,
      });
    if (a.wind && rnd() < dt * 14) motes(1, x, y, 13, HOLY, { k: 7, s: 2.4 });
    if (a.blessEnd > t && rnd() < dt * 5) motes(1, x, y, 14, a.blessing ? ICE : GOLDC);
    if (a.level >= 8 && rnd() < dt * 4) motes(1, x, y, 14, cc, { L: 1.1, s: 2.4 });
    if (a.veil > t && a.c === 2 && C.runeTier?.(a) > 1 && moved > 0.05 && rnd() < dt * 34)
      pt(
        4,
        x + rr(-9, 9),
        y + rr(-3, 3),
        rr(1, 6),
        -Math.cos(a.angle) * 90,
        -Math.sin(a.angle) * 90,
        rr(0, 16),
        0.32,
        1.7,
        AQUA[0],
        AQUA[1],
        { st: 0.07, i: 1.8 },
      );
    if (a.ambush > t) {
      ar(1, hx, hy, 14, 17 + 3 * Math.sin(now * 9), HOLY[0], 1.3, '#ffffff', { rot: now * 2 });
      light(hx, hy, 14, 44, '#ffe2a0', 0.6);
      if (rnd() < dt * 16) inward(1, hx, hy - 14, 34, HOLY, 0.28);
    }
    if (a.fury > t) {
      light(hx, hy, 14, 46, '#ff7a24', 0.7);
      if (rnd() < dt * 34)
        pt(3, hx + rr(-4, 4), hy, rr(10, 22), 0, 0, rr(20, 40), 0.4, rr(5, 8), FIRE[0], FIRE[1], {
          e: 1,
          rot: 0,
          sy: 1.4,
          add: 0.75,
        });
    }
    if (a.pact?.until > t) {
      const n = a.pact.tier | 0;
      light(x, y, 14, 64 + 8 * n, '#ff2030', 0.42 + 0.08 * Math.sin(now * 7));
      if (rnd() < dt * (12 + 6 * n))
        pt(10, x + rr(-14, 14), y, rr(2, 14), 0, 0, rr(24, 52), 0.8, rr(1.4, 2.8), BLOOD[0], BLOOD[1], {
          i: 1.2,
        });
      if (rnd() < dt * (3 + 2 * n)) inward(1, x, y, 60, BLOOD, 0.35);
    }
    if (a.beam)
      for (let i = 0; i < 2; i++)
        if (rnd() < dt * 70) {
          const q = rnd() * TAU;
          pt(
            4,
            hx + Math.cos(q) * 30,
            hy + Math.sin(q) * 30,
            14,
            -Math.cos(q) * 115,
            -Math.sin(q) * 115,
            0,
            0.25,
            1.8,
            cc[0],
            cc[1],
            { st: 0.05, d: 0, i: 2.4 },
          );
        }
    if (a.echo) {
      const e = a.echo;
      gd(22, (e.x - e.z) * T, (e.y - e.z) * T, 24, ARC[0], 0.8, ARC[1], { u: 0.4, p0: 0, p1: 3 });
    }
    return h.j > 0 && api.level === 'full' ? Math.sin(now * 95) * 1.7 * h.j : 0;
  };
  // While a great blast covers your own hero, art.js paints him once more on top of it.
  api.covered = a => (api.on ? cl((((a && heroes.get(a.id)?.veil) || (a ? 0 : veilT)) - now) / 0.25) : 0);
  // Everyone standing inside a blast: art.js repaints you, and more faintly your target.
  const smother = (x, y, R, L) => {
    for (const h of heroes.values())
      if (Math.hypot(h.lx - x, h.ly - y) < R) h.veil = Math.max(h.veil || 0, now + L);
  };
  api.ghost = a => {
    const h = heroes.get(a.id);
    return h?.ghost && !api.plain && api.level !== 'classic' ? h.tr : null;
  };
  // strongest nearby spell light, so fighters throw a shadow away from it
  let prevLights = [];
  api.shadow = (x, y) => {
    if (api.plain) return null;
    let b = null,
      k = 0.22;
    for (let j = 0; j < prevLights.length; j++) {
      const L = prevLights[j],
        r = L[2],
        i = L[4],
        dx = x - L[0],
        dy = y - L[1],
        q = dx * dx + dy * dy;
      if (q > r * r) continue;
      const d = Math.sqrt(q);
      if (d < 9 || d > r) continue;
      const v = i * (1 - d / r);
      if (v > k) {
        k = v;
        b = [Math.atan2(dy, dx), Math.min(0.55, v * 0.6)];
      }
    }
    return b;
  };

  function ambient(s, p) {
    if (p.z || api.plain) return;
    const dt = api.dt;
    const X = cam.w / 2 / cam.k / T + 8,
      Y = cam.h / 2 / cam.k / T + 8;
    for (const a of C.temples)
      if (Math.hypot(a.x - p.x, a.y - p.y) < 19 && Math.abs(a.x - p.x) < X && Math.abs(a.y - p.y) < Y) {
        mask = setMask({ ...a, z: 0 });
        for (const i of [-34, 34])
          for (const j of [-35, 35]) {
            const x = a.x * T + i,
              y = a.y * T + j;
            if (rnd() < dt * 9)
              pt(
                3,
                x + rr(-2, 2),
                y,
                8,
                rr(-3, 3),
                0,
                rr(14, 26),
                rr(0.5, 0.8),
                rr(7, 11),
                FIRE[0],
                FIRE[1],
                { e: 2, rot: 0, sy: 1.5, add: 0.7, fi: 0.2 },
              );
            if (rnd() < dt * 1.6)
              pt(4, x, y, 18, rr(-8, 12), 0, rr(30, 60), 1.5, 1.3, GOLDC[0], GOLDC[1], {
                st: 0.03,
                i: 2.6,
                d: 0.5,
              });
            light(
              x,
              y,
              14,
              72,
              '#ff8a3a',
              0.32 + 0.05 * Math.sin(now * 13 + i + j) + 0.03 * Math.sin(now * 29 + j),
            );
          }
      }
  }

  // ---------------------------------------------------------------- frame
  api.begin = (s, p, k, ox, oy, w, h) => {
    if (!api.on) return false;
    const t = performance.now() / 1000,
      dt = api.fixed ?? cl(t - last, 0.001, 0.05);
    if (last && !navigator.webdriver && window.QUALITY?.mode !== 'auto') {
      const ms = (t - last) * 1000,
        late = api.light ? 42 : 24,
        good = api.light ? 35.5 : 18.6;
      slowN = ms > late && ms < 200 ? slowN + 1 : Math.max(0, slowN - 2);
      fastN = ms < good ? fastN + 1 : 0;
      if (slowN > 16 && resc > 0.5) {
        resc *= 0.85;
        slowN = 0;
      } else if (slowN > 90) api.lean = true;
      if (fastN > 600 && (resc < 1 || api.lean)) {
        if (api.lean) api.lean = false;
        else resc = Math.min(1, resc * 1.15);
        fastN = 0;
      }
    }
    last = t;
    api.dt = dt;
    now += dt;
    G.copyWithin(0, gMark * ST, gN * ST);
    gN = Math.max(0, gN - gMark);
    gMark = 0;
    aN = lN = rN = 0;
    prevLights = lightList;
    lightList = [];
    plates.length = 0;
    dimT = 0;
    cam = { k, ox, oy, w, h, px: (p.x - p.z) * T, py: (p.y - p.z) * T };
    houses = C.homes.map((h, i) => ({ h, i, level: p.z < 0 ? 0 : C.top(p, h) }));
    const z = p.z < 0 ? -1 : 1;
    if (z !== zNow || api.world !== s) {
      if (z !== zNow || api.world) {
        parts = [];
        acts = [];
        shots.clear();
        heroes.clear();
        fields.clear();
        seen.clear();
      }
      zNow = z;
      api.world = s;
    }
    for (const [m, L] of [
      [seen, 3],
      [shots, 0.5],
      [fields, 1],
      [walls, 1],
    ])
      for (const [k, v] of m) if (now - (v.at ?? v) > L) m.delete(k);
    for (const [id, h] of heroes)
      if (now - h.at > 0.12) {
        heroes.delete(id);
        const a = s.players.find(q => q.id === id);
        if ((!a || a.hp <= 0 || a.life !== h.life) && h.z < 0 === p.z < 0) {
          mask = h.m;
          const c = [['#2f8cff', '#e2f6ff'], GOLDC, LEAF][h.c];
          flash(h.lx, h.ly, 16, 44, c, 0.25);
          ring(h.lx, h.ly, 44, c, 0.5, { w: 0.12 });
          motes(26, h.lx, h.ly, 12, c, { L: 1.6, v0: 30, v1: 100, h: 10 });
          smoke(8, h.lx, h.ly, 6, 40, 1.1, 9, { a: 0.6 });
          glow(h.lx, h.ly, 14, 110, c[0], 1.5, 0.6);
        }
      }
    // a grown arrow bursts where it stopped
    for (const q of shots.values())
      if (q.god && !q.split && now - q.at > 0.02) {
        q.split = 1;
        mask = q.m;
        if (near(q.god[0], q.god[1], 12)) godsplit(q.god[0], q.god[1]);
      }
    for (const q of shots.values())
      if ((q.n || q.holy) && !q.hit && now - q.at > 0.02) {
        q.hit = 1;
        mask = q.m;
        const x = q.to[0],
          y = q.to[1];
        if (!near(x * T, y * T, 11)) continue;
        if (q.line) {
          const P = [q.from, [x * T, y * T - 12]],
            w = 5 + 3 * Math.min(3, q.pl || 0);
          act(0.55, u => {
            const k = (1 - u) * (1 - u);
            ribbon(4, P, w * 1.8, HOLY[0], HOLY[0], 0.4 * k);
            ribbon(3, [P[1], P[0]], w * (1 - u * 0.6), HOLY[0], '#ffffff', 1.2 * k);
          });
        }
        if (q.holy) {
          for (const h of heroes.values())
            if (Math.hypot(h.lx - x * T, h.ly - y * T) < 34) {
              cross(x * T, y * T, 14, 17 + 4 * (q.n || 0));
              break;
            }
        }
        if (q.n) {
          const c = kin({ effect: q.spell, color: q.col })[0];
          grow({ type: 'ring', effect: q.spell, color: q.col, x, y, r: 0.75 + 0.22 * q.n, tier: q.n });
          flash(x * T, y * T, 12, 14 + 6 * q.n, c, 0.16);
        }
      }
    ambient(s, p);
    inFrame = true;
    return true;
  };
  // Ground decals are painted between the street and the fighters.
  api.ground = ctx => {
    if (!api.on) return;
    tick(api.dt);
    size();
    gMark = gN;
    if (!gN) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fx.f);
    gl.viewport(0, 0, rt.fx.w, rt.fx.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    maskPass();
    inst(P.fx, G, gN, rt.fx);
    const [x, y, w, h] = decalBox();
    if (w < 1 || h < 1) return;
    const fw = rt.fx.w,
      fh = rt.fx.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, H - fh, fw, fh);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x - 4, H - y - h - 4, w + 8, h + 8);
    full(P.cpy, { t: rt.fx.t[0] });
    gl.disable(gl.SCISSOR_TEST);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    {
      const X = c.width / fw,
        Y = c.height / fh;
      ctx.drawImage(view, x, y, w, h, x * X, y * Y, w * X, h * Y);
    }
    ctx.restore();
  };
  // The copy above clears 4 pixels more than it draws: smooth scaling also reads the neighbours.
  // The box around all ground decals, in whole pixels of the effect picture, with a small empty border.
  function decalBox() {
    const fw = rt.fx.w,
      fh = rt.fx.h,
      a = fw / cam.w,
      b = fh / cam.h;
    let l = 1e9,
      t = 1e9,
      r = -1e9,
      d = -1e9;
    for (let i = 0; i < gN * ST; i += ST) {
      const q = Math.hypot(G[i + 4], G[i + 5]),
        x = G[i],
        y = G[i + 1] - G[i + 2];
      if (x - q < l) l = x - q;
      if (x + q > r) r = x + q;
      if (y - q < t) t = y - q;
      if (y + q > d) d = y + q;
    }
    const x = cl(Math.floor((l * cam.k + cam.ox) * a) - 3, 0, fw),
      y = cl(Math.floor((t * cam.k + cam.oy) * b) - 3, 0, fh);
    return [
      x,
      y,
      cl(Math.ceil((r * cam.k + cam.ox) * a) + 3, 0, fw) - x,
      cl(Math.ceil((d * cam.k + cam.oy) * b) + 3, 0, fh) - y,
    ];
  }
  let maskDone = -1;
  function viewU(u) {
    gl.uniform4f(
      u,
      cam.w / 2 / cam.k - cam.ox / cam.k,
      cam.h / 2 / cam.k - cam.oy / cam.k,
      (2 * cam.k) / cam.w,
      (-2 * cam.k) / cam.h,
    );
  }
  function maskPass() {
    if (maskDone === now) return;
    maskDone = now;
    const v = [];
    for (const { h, i, level: l } of houses) {
      if (l < 1) continue;
      const x = h.x * T,
        y = h.y * T,
        X = x + h.w * T,
        Y = y + h.h * T,
        d = l * T,
        q = [
          [x - d, y - d],
          [X - d, y - d],
          [X, y],
          [X, Y],
          [x, Y],
          [x - d, Y - d],
        ];
      for (let j = 1; j < 5; j++) for (const c of [q[0], q[j], q[j + 1]]) v.push(c[0], c[1], i + 1);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.mask.f);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (v.length) {
      gl.useProgram(P.mask.p);
      viewU(P.mask.u.uV);
      gl.bindVertexArray(mvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, mbuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, v.length / 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fx.f);
    gl.viewport(0, 0, rt.fx.w, rt.fx.h);
  }
  const bind = (i, t) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };
  function common(p, r) {
    gl.useProgram(p.p);
    viewU(p.u.uV);
    bind(0, tex.noise);
    gl.uniform1i(p.u.uN, 0);
    bind(1, rt.mask.t[0]);
    gl.uniform1i(p.u.uM, 1);
    if (p.u.uG) {
      bind(2, tex.glyph);
      gl.uniform1i(p.u.uG, 2);
    }
    gl.uniform1f(p.u.uT, now % 600);
    if (p.u.uH) {
      const q = r.w / cam.w,
        z = cam.k * q;
      gl.uniform4f(
        p.u.uH,
        (cam.px * cam.k + cam.ox) * q,
        r.h - ((cam.py - 17) * cam.k + cam.oy) * q,
        27 * z,
        0.38,
      );
    }
    gl.uniform2f(p.u.uR, W / r.w, H / r.h);
  }
  function inst(p, B, n, r, mode) {
    if (!n) return;
    common(p, r);
    gl.enable(gl.BLEND);
    if (mode) gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, B, 0, n * ST);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  function full(p, t, u = {}) {
    gl.useProgram(p.p);
    let i = 0;
    for (const k in t) {
      bind(i, t[k]);
      gl.uniform1i(p.u[k], i++);
    }
    for (const k in u) {
      const v = u[k];
      if (Array.isArray(v)) gl.uniform2f(p.u[k], ...v);
      else gl.uniform1f(p.u[k], v);
    }
    gl.bindVertexArray(vao.q);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  let shown = null;
  function size() {
    const over = api.over,
      cw = c.width,
      ch = c.height,
      q = Math.max(
        over ? 0.3 : 0.4,
        (api.light ? Math.min(api.scale, 0.6) : api.scale) * (api.q.fx || 1) * resc,
      ),
      a = Math.round(cw * q),
      b = Math.round(ch * q),
      w = over ? a : cw,
      h = over ? b : ch;
    if (shown !== over) {
      shown = over;
      blank = false;
      c.style.opacity = api.on && !over ? '0' : '';
      if (over && tex.sw) {
        bind(0, tex.scene);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        tex.sw = 0;
      }
    }
    if (view.width !== w || view.height !== h) {
      view.width = w;
      view.height = h;
      W = w;
      H = h;
      drop(rt.mask);
      rt.mask = target(w, h, 1, gl.NEAREST, gl.RGBA8, gl.UNSIGNED_BYTE);
      drop(rt.li);
      rt.li = target(Math.max(2, w >> 2), Math.max(2, h >> 2), 2);
    }
    if (!rt.fx || rt.fx.w !== a || rt.fx.h !== b) {
      drop(rt.fx);
      rt.fx = target(a, b);
      rt.bl?.forEach(drop);
      rt.bl = [];
      let x = a,
        y = b;
      for (let i = 0; i < 5; i++) {
        x = Math.max(2, x >> 1);
        y = Math.max(2, y >> 1);
        rt.bl.push(target(x, y));
      }
    }
  }
  let blank = false;
  api.finish = () => {
    if (!api.on) return;
    inFrame = false;
    size();
    const r = rt.fx;
    // Nothing to show: the empty picture of last time is still right.
    if (shown && !aN && !rN && !gN && !lightList.length && dim < 0.004 && dimT < 0.004) {
      dim = 0;
      if (!blank) {
        blank = true;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      labels();
      return;
    }
    blank = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.f);
    gl.viewport(0, 0, r.w, r.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const some = aN || rN || gN;
    if (some) maskPass();
    if (rN) {
      common(P.rib, r);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(rvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, rbuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, Rb, 0, rN * RV);
      gl.drawArrays(gl.TRIANGLES, 0, rN);
    }
    inst(P.fx, A, aN, r);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.li.f);
    gl.viewport(0, 0, rt.li.w, rt.li.h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (lN) {
      gl.useProgram(P.li.p);
      viewU(P.li.u.uV);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, Lb, 0, lN * ST);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lN);
    }
    gl.disable(gl.BLEND);
    let src = r;
    const B = api.q.bloom ? rt.bl.slice(0, api.q.bloom) : api.lean || api.light ? rt.bl.slice(0, 4) : rt.bl;
    // Nothing burns anywhere: the glow is black, so its nine passes are one clear.
    if (!some) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, B[0].f);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    } else {
      B.forEach((t, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
        gl.viewport(0, 0, t.w, t.h);
        full(P.down, { t: src.t[0] }, { px: [1 / src.w, 1 / src.h], f: i ? 0 : 1 });
        if (!i && gN) {
          gl.blendColor(0.3, 0.3, 0.3, 1);
          inst(P.fx, G, gN, t, true);
          gl.disable(gl.BLEND);
        }
        src = t;
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = B.length - 1; i > 0; i--) {
        const t = B[i - 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
        gl.viewport(0, 0, t.w, t.h);
        full(P.up, { t: B[i].t[0] }, { px: [1 / B[i].w, 1 / B[i].h], f: 0.8 });
      }
      gl.disable(gl.BLEND);
    }
    if (shown) {
      const calm = api.calm;
      dim = lerp(dim, calm ? dimT * 0.4 : dimT, 1 - Math.exp(-api.dt * 9));
      shake = 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      full(
        P.lay,
        { uF: r.t[0], uB: B[0].t[0], uL: rt.li.t[0] },
        { dim, lit: calm ? 0.6 : 0.85, glow: calm ? 0.14 : 0.24 },
      );
      labels();
      return;
    }
    bind(0, tex.scene);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (tex.sw !== c.width || tex.sh !== c.height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
      tex.sw = c.width;
      tex.sh = c.height;
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
    const calm = api.calm;
    dim = lerp(dim, calm ? dimT * 0.4 : dimT, 1 - Math.exp(-api.dt * 9));
    shake *= Math.exp(-api.dt * 9);
    const s = (shake * cam.k) / 2.2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    full(
      P.fin,
      { uS: tex.scene, uF: r.t[0], uB: B[0].t[0], uL: rt.li.t[0], uD: rt.li.t[1] },
      {
        px: [1 / W, 1 / H],
        sh: [(Math.sin(now * 71) * s) / W, (Math.cos(now * 83) * s) / H],
        dim,
        lit: calm ? 0.6 : 0.85,
        glow: calm ? 0.14 : 0.24,
      },
    );
    labels();
  };
  // Names, health bars and numbers stay crisp above the glow.
  api.later = f => {
    if (!api.on || !inFrame || g !== main2d) return false;
    plates.push([g.getTransform(), g.globalAlpha, f, mask]);
    return true;
  };
  let main2d;
  api.plateMask = m => {
    mask = m;
  };
  // In Light the street has fewer pixels, but names, health bars and marks keep all of theirs.
  function labels() {
    const q =
        api.light || api.q.text
          ? Math.max(
              1,
              (Math.min(devicePixelRatio || 1, 2, Math.sqrt((api.q.text || 1500000) / (cam.w * cam.h))) *
                cam.w) /
                c.width,
            )
          : 1,
      lw = Math.round(c.width * q),
      lh = Math.round(c.height * q);
    if (lab.width !== lw || lab.height !== lh) {
      lab.width = lw;
      lab.height = lh;
    }
    lx.setTransform(1, 0, 0, 1, 0, 0);
    lx.clearRect(0, 0, lab.width, lab.height);
    const old = g,
      kk = (c.width / cam.w) * cam.k;
    g = lx;
    try {
      for (const [m, a, f, ms] of plates) {
        if (ms) {
          const X = (m.e / (c.width / cam.w) - cam.ox) / cam.k,
            Y = (m.f / (c.height / cam.h) - cam.oy) / cam.k - 20;
          let hid = false;
          for (const { h, i, level: l } of houses)
            if (l && (ms >> i) & 1) {
              for (let z = 0; z <= l; z += 0.25)
                if (
                  X > (h.x - z) * T &&
                  X < (h.x + h.w - z) * T &&
                  Y > (h.y - z) * T &&
                  Y < (h.y + h.h - z) * T
                ) {
                  hid = true;
                  break;
                }
            }
          if (hid) continue;
        }
        if (q === 1) lx.setTransform(m);
        else lx.setTransform(m.a * q, m.b * q, m.c * q, m.d * q, m.e * q, m.f * q);
        lx.globalAlpha = a;
        f();
      }
    } finally {
      g = old;
      lx.globalAlpha = 1;
    }
  }

  function init() {
    view = document.createElement('canvas');
    lab = document.createElement('canvas');
    for (const e of [view, lab]) {
      e.className = 'fxlayer';
      e.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    }
    c.after(view, lab);
    lx = lab.getContext('2d');
    main2d = g;
    gl = view.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw Error('WebGL2 not available');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
      throw Error('no float targets');
    gl.getExtension('OES_texture_float_linear');
    P = {
      fx: prog(VS, FS),
      rib: prog(RVS, RFS),
      li: prog(VS, LFS),
      down: prog(QVS, DOWN),
      up: prog(QVS, UP),
      fin: prog(QVS, FIN),
      lay: prog(QVS, LAY),
      cpy: prog(QVS, CPY),
      mask: prog(MVS, MFS),
    };
    tex.noise = noise();
    tex.glyph = glyphs();
    for (const k in P) P[k] = linked(P[k]);
    tex.scene = gl.createTexture();
    bind(0, tex.scene);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const q = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, qb);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    };
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    q();
    ibuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ARRAY_BUFFER, A.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, ST * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    vao.q = gl.createVertexArray();
    gl.bindVertexArray(vao.q);
    q();
    rvao = gl.createVertexArray();
    gl.bindVertexArray(rvao);
    rbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rbuf);
    gl.bufferData(gl.ARRAY_BUFFER, Rb.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, RV * 4, i * 16);
    }
    mvao = gl.createVertexArray();
    gl.bindVertexArray(mvao);
    mbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, mbuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    view.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      if (e.target === view) {
        api.ready = api.on = false;
        api.away = true;
        c.style.opacity = '';
        for (const x of [view, lab]) x.style.display = 'none';
      }
    });
    view.addEventListener('webglcontextrestored', e => {
      if (e.target === view) api.revive();
    });
    api.ready = true;
    api.set(api.level);
  }
  api.set = l => {
    api.level = l;
    save('level', l);
    const on = api.ready && l !== 'classic';
    api.on = on;
    shown = null;
    c.style.opacity = on && !api.over ? '0' : '';
    for (const e of [view, lab]) if (e) e.style.display = on ? 'block' : 'none';
  };
  api.fail = e => {
    console.error('SUNFALL effects stopped, using the classic effects:', e);
    api.ready = false;
    api.on = false;
    c.style.opacity = '';
    for (const x of [view, lab]) if (x) x.style.display = 'none';
  };
  api.init = () => {
    try {
      init();
    } catch (e) {
      api.fail(e);
    }
  };
  api.revive = () => {
    if (!api.away) return;
    api.away = false;
    view.remove();
    lab.remove();
    tex = {};
    rt = {};
    P = {};
    W = H = 0;
    api.init();
  };
  api.stats = () => ({ parts: parts.length, sprites: aN, ground: gN, lights: lN, ribbon: rN, resc });
  return api;
})();
