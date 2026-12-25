// The sky and the ground as seen by someone standing on a world. Directions are unit
// vectors with x east, y up and z toward the south, where the planets pass.
export const SKY_BODIES = 12;
export const surfaceFragment = `#version 300 es
precision highp float;
uniform vec2 u_resolution,u_look;
uniform float u_time,u_lens,u_seed,u_life,u_air,u_heat,u_frost,u_deck,u_shade,u_turn,u_red,u_flash,u_wind,u_hole;
uniform vec4 u_sun;
uniform vec3 u_sunColor,u_airTint,u_rock;
uniform vec2 u_shell;
// A strike: where along the horizon, seconds since, and how hard, 0 to 1.
uniform vec3 u_blast;
// The world's own ring: how bright, and how icy.
uniform vec2 u_ring;
uniform int u_count;
uniform vec4 u_body[${SKY_BODIES}],u_tint[${SKY_BODIES}];
uniform vec3 u_toSun[${SKY_BODIES}];
uniform float u_tail[${SKY_BODIES}];
// The rings of the neighbors: how bright, and how icy.
uniform vec2 u_hoop[${SKY_BODIES}];
out vec4 outColor;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float hash3(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float ridge(float a,float f,float s){return fbm(vec2(a*f+s*13.,s*7.));}
vec3 stars(vec3 d){
 // The sky turns with the day, about an axis tipped toward the north.
 float c=cos(u_turn),s=sin(u_turn);vec3 e=vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x);
 vec3 col=vec3(0.);
 for(int k=0;k<2;k++){
  float size=k==0?46.:19.;vec3 g=e*size,i=floor(g),f=fract(g)-.5;
  float pick=hash3(i+float(k)*31.);
  if(pick>.8){vec3 o=(vec3(hash3(i+3.),hash3(i+5.),hash3(i+9.))-.5)*.6;float r=length(f-o)*u_resolution.y/(size*2.*u_lens);
   col+=mix(vec3(.6,.78,1.),vec3(1.,.82,.6),hash3(i+7.))*exp(-r*r*(k==0?1.1:.55))*(k==0?.55:1.1)*(.4+hash3(i+13.));}
 }
 float band=exp(-pow(dot(e,normalize(vec3(.5,.62,-.3)))*3.2,2.));
 float cloud=fbm(e.xy*3.+e.z*2.+u_seed*9.);
 col+=band*(vec3(.16,.2,.36)+vec3(.34,.2,.26)*cloud)*(.2+2.2*cloud*cloud);
 return col;
}
// Standing at middle latitude and looking toward the equator, the ring is an arch across
// the sky. Follow the view to the ring's plane, in units of the world's radius.
const vec3 AXIS=vec3(0.,.7385,-.6743);
vec4 arch(vec3 d){
 float slope=dot(d,AXIS);if(slope>-1e-3)return vec4(0.);
 vec3 hit=vec3(0.,1.,0.)-d*AXIS.y/slope;float r=length(hit);
 if(r<1.25||r>2.6)return vec4(0.);
 // How much of the ring one pixel covers. Derivatives are undefined beside a horizon.
 vec3 u=hit/r;float wide=max(.004,length(u-AXIS*dot(u,d)/slope)*abs(AXIS.y/slope)*2.*u_lens/u_resolution.y);
 float band=smoothstep(1.3,1.36,r)*(1.-smoothstep(2.35,2.42,r));
 float grain=.5*noise(vec2(r*36.,u_seed*9.))+.3*noise(vec2(r*110.,3.))+.2;
 band*=mix(grain,.55,min(1.,wide*20.))*(1.-.85*smoothstep(.03,.012,abs(r-1.98)))*(.55+.45*smoothstep(1.3,1.6,r));
 // The world's own shadow falls across it at night.
 float along=dot(hit,u_sun.xyz),off=length(hit-u_sun.xyz*along);
 float lit=1.-(1.-smoothstep(.94,1.04,off))*step(along,0.);
 vec3 tone=mix(mix(vec3(.92,.74,.52),vec3(.75,.58,.44),noise(vec2(r*14.,8.))),mix(vec3(.93,.96,1.),vec3(.7,.8,.92),noise(vec2(r*14.,8.))),u_ring.y);
 return vec4(tone*mix(u_sunColor,vec3(1.),.6)*(.03+1.15*lit*(1.-.8*u_shade)),band*u_ring.x);
}
// A neighbor's ring in units of its own radius, a little tipped toward us. The part behind
// the globe has a negative depth.
vec4 hoop(vec2 q,float px,vec2 ring,out float depth){
 const vec3 N=vec3(.28,.93,.24);depth=-dot(N.xy,q)/N.z;
 float r=length(vec3(q,depth));if(r<1.25||r>2.5)return vec4(0.);
 float wide=max(.01,length(q-N.xy*depth/N.z)/r*px);
 float band=smoothstep(1.3,1.3+wide,r)*(1.-smoothstep(2.4-wide,2.4,r));
 band*=mix(.45+.75*noise(vec2(r*22.,5.)),.8,min(1.,wide*8.))*(1.-.8*smoothstep(.05+wide,.02,abs(r-1.98)));
 return vec4(mix(vec3(.92,.76,.56),vec3(.86,.92,1.),ring.y),band*min(1.,ring.x*1.2));
}
float day(){return smoothstep(-.12,.22,u_sun.y)*(1.-.93*u_shade)*(1.-.985*step(.1,u_hole));}
vec3 air(vec3 d){
 float up=max(d.y,0.),thick=exp(-up*3.4),mu=dot(d,u_sun.xyz),low=exp(-abs(u_sun.y)*5.);
 float side=pow(max(dot(normalize(d.xz+1e-5),normalize(u_sun.xz+1e-5)),0.),2.);
 vec3 col=mix(u_airTint*.8,mix(u_airTint,vec3(.8,.9,1.),.42)*1.15,thick)*day();
 vec3 dusk=mix(u_sunColor,vec3(1.,.34,.13),.7)*1.35;
 col=mix(col,dusk*(.35+.65*side),min(1.,low*thick*(.45+.8*side))*(1.-.9*u_shade)*smoothstep(-.25,-.02,u_sun.y));
 col+=u_sunColor*(.16*pow(max(mu,0.),6.)+.5*pow(max(mu,0.),90.))*smoothstep(-.12,.04,u_sun.y)*(1.-u_shade);
 return col*u_air+vec3(.006,.009,.018)*u_air;
}
// Curtains of light where the wind of the star meets the air, only in the dark.
vec3 aurora(vec3 d){
 float e=d.y,az=atan(d.x,d.z);if(e<.04||e>.95)return vec3(0.);
 vec3 col=vec3(0.);
 for(int k=0;k<2;k++){
  float id=float(k),slow=u_time*.018*(1.+id*.6);
  float fold=az*(1.6+id*.7)+1.5*noise(vec2(az*1.3+slow,id*7.+u_seed*11.));
  float foot=.13+id*.12+.10*noise(vec2(fold*1.4-slow,3.+id))+.025*sin(fold*9.+slow*5.);
  float up=(e-foot)/(.16+.24*noise(vec2(fold*2.,9.+slow)));if(up<-.12)continue;
  float rays=.35+.65*noise(vec2(fold*26.+slow*3.,slow*2.))*(.5+noise(vec2(fold*70.,slow)));
  float patchy=smoothstep(.35,.75,noise(vec2(fold*.9+u_seed*5.,slow*.7+id*4.)));
  float body=smoothstep(-.12,.04,up)*exp(-max(0.,up)*2.1)*rays*patchy;
  // The bearing jumps from one half turn to the other due north, so nothing hangs there.
  body*=smoothstep(3.14,2.6,abs(az));
  col+=mix(vec3(.10,.95,.48),vec3(.50,.20,.85),smoothstep(.25,1.5,up))*body*(1.-.4*id);
 }
 return col;
}
// Now and then a grain of dust burns up overhead.
vec3 meteor(vec3 d){
 vec3 col=vec3(0.);
 for(int k=0;k<2;k++){
  float beat=u_time/(7.+4.*float(k))+float(k)*.37,turn=floor(beat),t=fract(beat)*(7.+4.*float(k));
  if(t>1.1||u_time<=0.)continue;
  float a=u_look.x+(hash(vec2(turn,float(k)))-.5)*1.7,e=.25+.55*hash(vec2(turn,float(k)+4.)),way=hash(vec2(turn,9.))<.5?-1.:1.;
  vec2 q=vec2((atan(sin(atan(d.x,d.z)-a),cos(atan(d.x,d.z)-a)))*cos(e),asin(clamp(d.y,-1.,1.))-e),dir=normalize(vec2(way,-.3-.5*hash(vec2(turn,6.))));
  float along=dot(q,dir)-t*.34,off=abs(q.x*dir.y-q.y*dir.x);
  col+=vec3(.85,.95,1.)*exp(-off*off*9e5)*smoothstep(-.17,0.,along)*step(along,0.)*smoothstep(1.1,.5,t)*1.5;
 }
 return col;
}
// Beyond the horizon a squeezed moon breaks open: white fountains of water, or umbrellas of
// glowing sulfur. They stand in the thinnest air, so nothing bends them.
uniform vec2 u_jets;
// Cloud that never clears: the sun is a bright patch, and there are no stars.
uniform float u_veil;
vec4 fountains(vec3 d){
 float az=atan(d.x,d.z),e=asin(clamp(d.y,-1.,1.)),sum=0.,fire=0.;if(e>.75)return vec4(0.);
 for(int k=0;k<4;k++){
  float id=float(k),at=.55+id*1.571+.7*hash(vec2(id,u_seed*50.)),tall=(.22+.2*hash(vec2(id,3.)))*(.6+.4*u_jets.x),a=atan(sin(az-at),cos(az-at))*cos(e),up=e/tall;
  if(abs(a)>.5)continue;
  float rise=noise(vec2(a*50.,e*24.-u_time*.55))*.6+noise(vec2(a*130.,e*60.-u_time*1.1))*.4;
  if(u_jets.y>.5)for(int j=0;j<3;j++){
   float lean=(float(j)-1.)*(.13+.05*id),wide=.006+.11*max(0.,e),off=a-lean*max(0.,e)-(float(j)-1.)*.02;
   sum+=exp(-off*off/(wide*wide))*exp(-max(0.,up)*2.2)*(.5+rise)*.85;
  }else{
   float r=length(vec2(a,max(0.,e)*.9))/tall,stream=exp(-a*a/(6e-5+.0012*max(0.,e)))*smoothstep(1.,.1,up);
   sum+=(.55*exp(-pow((r-.86)/.13,2.))+.34*(1.-smoothstep(.5,.95,r)))*(.35+rise)*.8+stream*.8;
   fire+=stream*exp(-max(0.,up)*2.4)*1.6+exp(-r*5.)*.5;
  }
 }
 float lit=.22+1.15*day()*(1.-u_shade)+.35*smoothstep(-.4,.0,u_sun.y)*(1.-u_shade);
 vec3 tone=u_jets.y>.5?vec3(.80,.91,1.)*mix(u_sunColor,vec3(1.),.7)*lit:vec3(.74,.66,.52)*u_sunColor*lit*.8+vec3(1.9,.62,.14)*fire;
 return vec4(tone,min(.92,sum)*u_jets.x);
}
// What is left where the star was: a dark disk inside a thread of bent light, and the ring
// of falling matter, seen from its own plane.
vec3 hole(vec3 d,vec3 col,float ang){
 float R=u_sun.w*2.2,px=2.*u_lens/u_resolution.y/R,r=ang/R;if(r>9.)return col;
 vec3 side=normalize(cross(u_sun.xyz,vec3(0,1,0))),top=cross(side,u_sun.xyz);
 vec2 q=vec2(dot(d,side),dot(d,top))/R;q=mat2(.96,.28,-.28,.96)*q;
 col*=smoothstep(1.-px,1.+px,r);
 float beam=1.+.55*q.x/max(r,1.),x=abs(q.x);
 float arc=exp(-abs(r-1.09)/(.03+px))*1.3+.55*smoothstep(1.02,1.2,r)*exp(-max(0.,r-1.2)*2.6)*(.6+.4*noise(vec2(atan(q.y,q.x)*3.-u_time*.2,r*9.)));
 float plate=exp(-pow(q.y/(.09+px+.03*x),2.))*smoothstep(4.6,1.4,x)*(.7+.5*noise(vec2(x*7.-u_time*.5,1.)));
 col+=mix(vec3(1.,.42,.12),vec3(1.2,.95,.7),exp(-max(0.,r-1.)*.9))*(arc*beam+1.7*plate*beam*beam);
 return col+vec3(.6,.25,.08)*exp(-r*.75)*.25*step(1.,r);
}
vec3 sky(vec3 d){
 float dark=1.-min(1.,day()*u_air*1.25);
 vec3 col=stars(d)*dark*dark*(u_air<.05?mix(1.,.55,day()):1.)*(1.-u_veil);
 // Inside the shell of a dead star, the whole sky glows.
 if(u_shell.y>0.){float w=fbm(d.xy*3.+d.z*2.);col+=u_shell.y*(vec3(.04,.23,.24)*w*w*2.2+vec3(.34,.07,.11)*pow(fbm(d.zx*4.+3.),3.)*3.);}
 if(u_air>.9&&u_deck<.5&&dark>.1)col+=aurora(d)*dark*dark*.8*u_wind;
 if(u_air>.05&&dark>.1)col+=meteor(d)*dark;
 col+=air(d);
 float ang=acos(clamp(dot(d,u_sun.xyz),-1.,1.)),px=2.*u_lens/u_resolution.y,R=u_sun.w;
 float disk=u_hole>.75?0.:1.-smoothstep(R-px,R+px,ang);
 if(u_hole>.75)col=hole(d,col,ang);
 else if(u_hole>.1){
  float sweep=pow(.5+.5*cos(u_time*3.4),10.);
  col+=vec3(.55,.72,1.)*(exp(-ang*ang/(9.*px*px+1e-6))*2.4+exp(-ang/.035)*(.25+1.3*sweep)+exp(-ang/.3)*.12*sweep);disk=0.;
 }
 else if(u_veil>.5){col+=u_sunColor*(exp(-ang/max(.10,R*2.6))*.75+exp(-ang/.7)*.16)*(1.-u_shade);disk=0.;}
 // A light too small to resolve still dazzles.
 else col+=u_sunColor*(exp(-max(0.,ang-R)/max(.012,R*.4))*1.1+exp(-ang/max(.06,R*2.4))*.34)*(1.-u_shade)*(1.-disk);
 if(disk>0.){
  float limb=sqrt(max(0.,1.-pow(ang/R,2.)));
  vec3 side=normalize(cross(u_sun.xyz,vec3(0,1,0))),top=cross(side,u_sun.xyz);
  vec2 q=vec2(dot(d,side),dot(d,top))/R;
  float cells=(.62*fbm(q*9.+u_time*.012)+.38*fbm(q*3.+5.));
  vec3 plain=mix(u_sunColor,vec3(1.),.8)*(2.6+.9*limb);
  vec3 giant=mix(u_sunColor*vec3(.8,.42,.3),mix(u_sunColor,vec3(1.,.8,.45),.6)*1.5,smoothstep(.3,.74,cells))*(.3+.62*limb);
  col=mix(col,mix(plain,giant,u_red),disk);
 }
 if(u_ring.x>0.){vec4 ring=arch(d);float veil=u_air*day();col=mix(col,ring.rgb*(1.-.3*veil)+air(d)*.75,ring.a*(1.-.35*veil));}
 for(int i=0;i<u_count;i++){
  vec4 b=u_body[i],t=u_tint[i];float a=acos(clamp(dot(d,b.xyz),-1.,1.));
  if(u_tail[i]>0.){
   // A comet: ice boiling off, blown straight away from the star.
   vec3 away=-u_toSun[i]+b.xyz*dot(u_toSun[i],b.xyz),q=d-b.xyz;float bend=length(away);
   vec3 along=away/max(bend,1e-4);float len=(.12+.5*u_tail[i])*(.35+.65*bend),x=dot(q,along),y=length(q-along*x),w=.006+max(0.,x)*.13;
   float hair=.75+.5*fbm(vec2(y/w*3.,x*9.-u_time*.12)+u_seed);
   float glow=exp(-y*y/(w*w))*smoothstep(-.012,.004,x)*exp(-max(0.,x)/len*2.6)*hair;
   col+=(vec3(.62,.82,1.)*glow+vec3(.85,.95,1.)*exp(-a*a/4e-4)*2.2)*u_tail[i]*(1.+.9*day()*u_air);
  }
  if(b.w<px*1.3){
   // Too small for a disk: a steady light, brighter for bigger and nearer worlds.
   float s=a/px;col+=(t.w>=6.?vec3(.66,.86,1.):t.rgb)*(exp(-s*s*.32)*1.5+exp(-s*.55)*.35)*min(1.6,.25+b.w/px)*(1.-.75*day()*u_air);
   continue;
  }
  // During an eclipse the hidden sun lights the rim of whatever covers it.
  if(t.w>=1.&&u_shade>.2)col+=mix(vec3(1.,.45,.2),u_sunColor,.4)*u_shade*(floor(t.w)==3.?1.2:.7)*exp(-abs(a-b.w)/(px*2.5+.004))*step(length(cross(b.xyz,u_sun.xyz)),b.w+u_sun.w)*exp(-ang*1.6);
  vec4 band=vec4(0.);float front=-1.;
  if(u_hoop[i].x>0.&&a<b.w*2.6&&a<1.5){
   vec3 s1=normalize(cross(b.xyz,vec3(0,1,0)));
   band=hoop(vec2(dot(d,s1),dot(d,cross(s1,b.xyz)))/sin(b.w),2.*u_lens/u_resolution.y/sin(b.w),u_hoop[i],front);
   band.a*=1.-.5*u_air*day();band.rgb*=.25+.75*smoothstep(-.6,.6,dot(b.xyz,-u_toSun[i]));
  }
  if(a>b.w+px||front<0.)col=mix(col,band.rgb,band.a);
  if(a>b.w+px)continue;
  float cover=1.-smoothstep(b.w-px,b.w+px,a);
  vec3 side=normalize(cross(b.xyz,vec3(0,1,0))),top=cross(side,b.xyz);
  vec2 q=vec2(dot(d,side),dot(d,top))/sin(b.w);
  vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
  vec3 L=vec3(dot(u_toSun[i],side),dot(u_toSun[i],top),dot(u_toSun[i],-b.xyz));
  float lit=smoothstep(-.06,.5,dot(n,L)),id=t.w;
  vec3 face=t.rgb;
  float kind=floor(id),salt=fract(id)*40.;
  if(kind==3.){float y=n.y*(1.+.05*fbm(n.xy*7.+salt))+.03*fbm(vec2(n.x*5.+u_time*.01,n.y*18.)+salt);
   float belt=.6*noise(vec2(salt,y*8.))+.4*noise(vec2(salt,y*21.));face*=.55+.85*belt;}
  else if(kind==6.){
   // A world with seas: water, land that greens, white cloud and a thin blue edge.
   vec2 at=n.xy*2.1/(.55+n.z)+salt;float live=t.r,wet=min(1.,live),land=smoothstep(.0,.05,fbm(at)-mix(.38,.5,wet));
   face=mix(vec3(.03,.13,.29)*(.8+.5*fbm(at*2.)),mix(vec3(.60,.45,.30),mix(vec3(.13,.24,.10),vec3(.46,.40,.24),smoothstep(.45,.62,fbm(at*1.7+4.))),smoothstep(1.,2.5,live))*(.65+.7*fbm(at*7.)),land);
   face=mix(face,vec3(.95,.97,1.),smoothstep(.72,.9,abs(n.y)));
   face=mix(face,vec3(.95,.97,1.),smoothstep(.44,.68,fbm(n.xy*vec2(2.6,5.4)/(.55+n.z)+salt*.7+u_time*.004))*(.35+.5*wet));
   face+=vec3(.16,.38,.8)*pow(1.-n.z,3.);
  }
  else if(kind<5.)face*=.55+.8*fbm(n.xy*4./(.5+n.z)+salt);
  else{face*=1.1;lit=.55+.45*n.z;}
  vec3 shown=face*lit*1.15;
  if(kind==6.)shown+=vec3(1.,.66,.28)*smoothstep(2.6,3.6,t.r)*pow(1.-lit,3.)*smoothstep(.45,.62,fbm(n.xy*9./(.55+n.z)+salt))*(.12+1.6*smoothstep(.66,.86,noise(n.xy*88./(.55+n.z))))*smoothstep(-.02,.06,fbm(n.xy*2.1/(.55+n.z)+salt)-.5);
  // The unlit part keeps the color of the sky in front of it, but hides the stars.
  float veil=u_air*day();
  col=mix(col,shown*(1.-.35*veil)+air(d)*mix(.9,.8,lit),cover);
  if(front>=0.)col=mix(col,band.rgb,band.a*cover);
 }
 if(u_jets.x>0.){vec4 jet=fountains(d);col=mix(col,jet.rgb,jet.a);}
 if(u_life>.9||u_deck>.5){
  float up=max(d.y,.0);vec2 p=d.xz/(up+.16);
  float c=fbm(p*1.1+vec2(u_time*.012,u_seed*20.)),body=smoothstep(.52,.78,c)*smoothstep(.0,.12,up)*.72;
  vec3 lit=mix(vec3(1.),u_sunColor,.45)*(.12+.95*day());
  lit=mix(lit,vec3(1.,.5,.3)*.8,exp(-abs(u_sun.y)*7.)*.7*(1.-u_shade));
  col=mix(col,lit*(.55+.6*smoothstep(.8,.5,c)),body*(.15+.85*max(day(),.12)));
 }
 return col;
}
// Light from a strike beyond the horizon: a rising dome of fire, then falling rock.
vec3 blast(float az,float e){
 float t=u_blast.y,a=atan(sin(az-u_blast.x),cos(az-u_blast.x)),grown=1.-exp(-t*.8);
 float R=(.16+.62*u_blast.z)*grown,r=length(vec2(a,e)),w=fbm(vec2(a,e-t*.03)*(5./(.12+R))+u_seed*7.);
 float fire=smoothstep(R*1.05,R*.35,r+R*.75*(w-.45))*exp(-t*.26);
 vec3 col=mix(vec3(1.6,.30,.05),vec3(4.6,3.1,1.7),fire*exp(-t*.3))*fire*2.4;
 col+=vec3(2.,.62,.16)*exp(-r/(.10+R*.8))*exp(-t*.2)*1.2;
 if(e>-.02)for(int k=0;k<18;k++){
  float id=float(k),late=t-.25-.9*hash(vec2(id,1.));if(late<0.)continue;
  vec2 v=vec2((hash(vec2(id,2.))-.5)*.62,.20+.30*hash(vec2(id,3.)))*(.6+.7*u_blast.z);
  vec2 at=v*late-vec2(0.,.030*late*late);if(at.y<-.02)continue;
  vec2 dir=normalize(v-vec2(0.,.06*late)),q=vec2(a,e)-at;
  float along=dot(q,dir),off=abs(q.x*dir.y-q.y*dir.x),len=.06+.09*hash(vec2(id,4.));
  float body=exp(-off*off*2.4e5)*smoothstep(-len,0.,along)*step(along,.0015);
  col+=vec3(2.8,1.15,.38)*(body+.5*exp(-dot(q,q)*6e4))*exp(-late*.13);
 }
 return col;
}
vec3 glare(){return (1.-.93*step(.1,u_hole))*mix(u_sunColor,vec3(1.),.62*(1.-u_red))*1.45*max(0.,min(1.,u_sun.y*2.2+.06))*(1.-.95*u_shade);}
void main(){
 vec2 uv=(gl_FragCoord.xy*2.-u_resolution)/u_resolution.y*u_lens;
 // Stereographic, so a sun near the edge of the view stays round.
 vec2 s=uv*.5;vec3 d=vec3(2.*s,1.-dot(s,s))/(1.+dot(s,s));
 float cp=cos(u_look.y),sp=sin(u_look.y),cy=cos(u_look.x),sy=sin(u_look.x);
 d=vec3(d.x,cp*d.y+sp*d.z,cp*d.z-sp*d.y);d=vec3(cy*d.x+sy*d.z,d.y,cy*d.z-sy*d.x);
 float az=atan(d.x,d.z),e=asin(clamp(d.y,-1.,1.)),D=day(),px=2.*u_lens/u_resolution.y;
 vec3 haze=air(normalize(vec3(d.x,.03,d.z)))+vec3(.004,.006,.012),col=vec3(0.);
 vec3 light=glare()+u_airTint*u_air*D*.42+vec3(.11,.15,.25);
 float ground=0.,green=smoothstep(1.2,2.4,u_life),town=smoothstep(2.4,3.2,u_life),night=1.-smoothstep(.0,.55,D);
 if(u_deck>.5){
  // No ground on a giant: a sea of cloud, far below and always moving.
  float roll=.05*ridge(az,2.2,u_seed+1.)-.03;
  if(e>roll)col=sky(d);else{
   float far=1.3/max(.02,-(d.y)+.05);vec2 p=d.xz*far;
   float c=fbm(p*.55+vec2(u_time*.03,u_seed*9.)),f=fbm(p*1.7-vec2(u_time*.05,0.)+c*2.);
   float shade=.32+1.1*smoothstep(.25,.8,.6*c+.4*f);
   col=mix(u_rock*shade*(light*1.15),haze,1.-exp(-far*.055));
  }
 }else{
  float rough=mix(1.,.6,green);
  float h2=.012+.13*rough*pow(ridge(az,2.6,u_seed+2.),1.5),h1=-.004+.075*rough*ridge(az,5.,u_seed+5.)-.012,h0=-.075+.06*ridge(az,3.4,u_seed+8.);
  // Forests roughen the near slopes; cities raise a skyline.
  h1+=green*.0075*(.4+noise(vec2(az*230.,3.)))*step(.2,green);
  h0+=green*.013*(.3+noise(vec2(az*120.,8.)));
  float cell=az*85.,id=floor(cell),district=smoothstep(.42,.62,noise(vec2(az*2.6+u_seed*5.,4.)));
  float tower=town*district*step(.32,hash(vec2(id,2.)))*(.012+.05*pow(hash(vec2(id,5.)),2.6));
  float city=max(h1,-.002)+tower*step(.08,fract(cell))*step(fract(cell),.92);
  bool wet=u_life>.35;
  float shore=-.05-.05*noise(vec2(az*1.7+u_seed*3.,1.))-.012*noise(vec2(az*14.,2.));
  if(e>h2&&e>city&&e>h1)col=sky(d);
  else if(e>h0){
   if(e>city&&e>h1){
    // Far mountains, mostly the color of the air.
    float s=fbm(vec2(az*30.,e*60.)+u_seed*5.);vec3 stone=mix(u_rock,vec3(.85,.9,1.),max(u_frost,smoothstep(.07,.11,e+.03*s)*u_air*.8));
    col=mix(stone*(.35+.5*s)*light,haze,.25+.5*u_air);
   }else if(e<=h1&&wet&&e<max(-.004,shore*.1)&&e>shore){
    // Open water, wrinkled so that low light runs across it.
    float far=.05/max(.004,-e);vec2 p=vec2(az*far*30.,far*40.);
    float w=noise(p*1.4+vec2(0.,u_time*.7))-.5+.5*(noise(p*3.7-vec2(u_time*.5,0.))-.5);
    vec3 m=normalize(vec3(d.x+w*.07,-d.y+.02+abs(w)*.14,d.z));
    vec3 look=air(m)+stars(m)*.25*night;
    float glint=pow(max(0.,dot(normalize(vec3(d.x+w*.10,-d.y+w*.09,d.z)),u_sun.xyz)),260.);
    col=look*mix(.62,.8,smoothstep(-.06,0.,e))+vec3(.0,.035,.05)*D+u_sunColor*glint*2.2*(1.-u_shade)*step(-.05,u_sun.y);
    // City light trembles on the water below it.
    col+=vec3(1.,.72,.38)*town*district*night*.12*(.5+w)*exp(e*30.);
   }else if(e>h1&&e<=city){
    vec2 room=vec2(fract(cell)*5.,e*620.);float on=step(.5,hash(floor(room)+id*7.))*step(.25,fract(room.x))*step(.3,fract(room.y));
    col=mix(vec3(.10,.12,.15)*(light+.03)*2.2,haze,.35*u_air*D)+vec3(1.,.77,.44)*on*(night*1.05+.03);
   }else{
    float s=fbm(vec2(az*55.,e*190.)+u_seed*3.);vec3 slope=mix(u_rock,vec3(.10,.21,.09),green);
    slope=mix(slope,vec3(.86,.92,1.),u_frost*.8);
    col=mix(slope*(.3+.9*s)*light,haze,.42*u_air);
    col+=vec3(1.,.74,.4)*town*night*step(.93,hash(floor(vec2(az*420.,e*420.))))*district*.8;
   }
  }else{
   // The ground at your feet.
   float far=.32/max(.03,-(e)+.02);vec2 p=d.xz*far*2.4+u_seed*11.;
   float s=fbm(p*2.),grain=fbm(p*9.);
   vec3 soil=mix(u_rock,mix(vec3(.09,.17,.06),vec3(.20,.25,.09),grain),green);
   soil=mix(soil,vec3(.88,.93,1.),u_frost*(.55+.45*s));
   col=soil*(.22+.62*s+.5*grain)*light;
   if(u_air<.3){vec2 i=floor(p*.8),f=fract(p*.8)-.5;float r=length(f-(vec2(hash(i),hash(i+9.))-.5)*.5)/(.12+.24*hash(i+3.));col*=1.-.45*smoothstep(1.,.75,r)+.4*smoothstep(.2,.0,abs(r-1.));}
   col+=vec3(1.,.26,.05)*u_heat*(1.-smoothstep(.0,.045,abs(fbm(p*1.3+4.)-.5)))*(.8+.2*sin(u_time+s*9.));
   col=mix(col,haze,.18*u_air*smoothstep(-.3,-.05,e));
  }
  // Ships climb from the city on their own light.
  if(u_life>3.6)for(int k=0;k<3;k++){
   float t=fract(u_time/17.+float(k)*.37),turn=floor(u_time/17.+float(k)*.37);
   float a0=-.9+1.8*hash(vec2(turn,float(k))),lift=t*t*1.5;
   vec2 at=vec2(a0+.25*t*t,.01+lift),q=vec2((az-at.x)*cos(at.y),e-at.y);
   float glow=exp(-length(q)*260.)+.35*exp(-abs(q.x+q.y*.12)*420.)*smoothstep(-.12*t-.01,0.,q.y)*step(q.y,0.);
   if(e>h1)col+=vec3(1.,.86,.66)*glow*1.4*(1.-t)*smoothstep(0.,.04,t);
  }
  ground=e>max(h1,max(h2,city))?0.:1.;
 }
 if(u_blast.z>0.){
  // Dust climbs over the whole sky and settles slowly.
  float dust=u_blast.z*smoothstep(0.,5.,u_blast.y)*exp(-u_blast.y*.05);
  col=mix(col,dot(col,vec3(.33))*vec3(1.1,.46,.2)*.8,min(1.,1.3*dust)*(1.-.4*ground));
  if(ground<.5)col+=blast(az,e);else{
   // The ground only catches the light, most of it toward the fire.
   float a=atan(sin(az-u_blast.x),cos(az-u_blast.x));
   col+=u_rock*vec3(1.7,.6,.18)*u_blast.z*exp(-u_blast.y*.22)*exp(-a*a*1.6)*(.25+.9*fbm(d.xz*(.32/max(.03,-e+.02))*2.4+u_seed*11.));
  }
 }
 col=mix(col,vec3(1.,.9,.75)*2.,u_flash);
 col=1.-exp(-col*1.25);
 vec2 v=gl_FragCoord.xy/u_resolution-.5;col*=1.-.32*dot(v,v)*1.6;
 col+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))))-.5)/255.;
 outColor=vec4(col,1.);
}`;
