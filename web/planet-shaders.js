export const planetVertex = `#version 300 es
layout(location=0) in vec2 a_pos;
layout(location=1) in float a_size;
layout(location=2) in vec3 a_color;
layout(location=3) in vec2 a_kind;
layout(location=4) in vec4 a_style;
layout(location=5) in vec3 a_light;
layout(location=6) in float a_heat;
layout(location=7) in vec3 a_glow;
layout(location=8) in float a_life;
layout(location=9) in float a_ring;
layout(location=10) in vec2 a_shadow;
uniform vec2 u_resolution,u_center;
uniform float u_zoom,u_tilt,u_dpr;
out vec3 v_color,v_light;
out vec2 v_kind,v_uv;
out float v_pixels;
out vec4 v_style;
out float v_heat;
out vec3 v_glow;
out float v_life;
out float v_ring;
out vec2 v_shadow;
void main(){
 vec2 p=a_pos-u_center;
 const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),vec2(-1,1),vec2(1,-1),vec2(1,1));
 vec2 corner=corners[gl_VertexID];v_uv=vec2(corner.x,-corner.y)*max(a_size,6.)/max(a_size,.000001);v_pixels=a_size*u_dpr;
 vec2 center=vec2(p.x/u_zoom*u_resolution.y/u_resolution.x,p.y/u_zoom*u_tilt);
 gl_Position=vec4(center+corner*max(a_size,6.)*u_dpr/u_resolution,0,1);
 v_color=a_color;v_kind=a_kind;v_style=a_style;v_light=a_light;v_heat=a_heat;v_glow=a_glow;v_life=a_life;v_ring=a_ring;v_shadow=a_shadow;
}`;
// Loose fragments: a swarm holds thousands, and some graphics processors run every branch
// of the shader below for each of them. These are single points with nothing else in them.
export const dustVertex = `#version 300 es
layout(location=0) in vec2 a_pos;
layout(location=1) in float a_size;
layout(location=2) in vec3 a_color;
uniform vec2 u_resolution,u_center;
uniform float u_zoom,u_tilt,u_dpr;
out vec3 v_color;
flat out float v_scale;
void main(){
 vec2 p=(a_pos-u_center)/u_zoom;
 gl_Position=vec4(p.x*u_resolution.y/u_resolution.x,p.y*u_tilt,0,1);
 gl_PointSize=max(a_size,6.)*u_dpr;v_scale=max(a_size,6.)/max(a_size,.000001);v_color=a_color;
}`;
export const dustFragment = `#version 300 es
precision mediump float;
in vec3 v_color;
flat in float v_scale;
out vec4 outColor;
void main(){
 vec2 uv=(gl_PointCoord*2.-1.)*v_scale;
 outColor=vec4(v_color*(.55+.45*(1.-uv.x)),1.-smoothstep(.42,.67,length(uv*vec2(1.,1.3))));
}`;
export const planetFragment = `#version 300 es
precision highp float;
in vec3 v_color,v_light;
in vec2 v_kind,v_uv;
in float v_pixels;
in vec4 v_style;
in float v_heat;
in vec3 v_glow;
in float v_life;
in float v_ring;
in vec2 v_shadow;
uniform float u_time,u_dark;
out vec4 outColor;
float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Sparse round pits: shaded rims where a cell's crater edge passes.
float craters(vec3 p){vec3 i=floor(p),f=fract(p);float d=1.;for(int k=0;k<8;k++){vec3 g=vec3(k&1,(k>>1)&1,(k>>2)&1);float h=hash(i+g);d=min(d,length(g+(vec3(h,fract(h*57.),fract(h*113.))-.5)*.6-f)/(.22+.3*fract(h*31.)));}return smoothstep(1.,.86,d)*(d<.86?-smoothstep(.2,.86,1.-d*.6)*.7:.55);}
float fbm(vec3 p){return .55*noise(p)+.27*noise(p*2.03)+.13*noise(p*4.11)+.05*noise(p*8.3);}
// A squeezed moon breaks open: volcanoes at three places that turn with it, or fountains of
// water around the south pole of an icy one. The heat of such a moon is given below zero.
vec3 vent(int k,mat2 turn){
 float id=float(k),high=.55*sin(id*2.3+v_style.x*9.),a=id*2.2+v_style.x*20.;
 vec3 at=vec3(cos(high)*cos(a),sin(high),cos(high)*sin(a));at.xz=at.xz*turn;return at;
}
vec4 plumes(vec2 uv,float r,mat2 turn){
 float power=max(0.,-v_heat)*smoothstep(40.,80.,v_pixels),h=max(0.,r-.6);if(power<.01)return vec4(0.);
 if(v_kind.x>1.5){
  float way=atan(uv.x,uv.y),jets=0.;if(abs(way)>1.2)return vec4(0.);
  for(int k=0;k<6;k++){
   float at=(float(k)-2.5)*.15+.05*sin(float(k)*7.+v_style.x*30.),wide=.011+.16*h,off=(way-at*(1.+h*1.6))*r;
   jets+=exp(-off*off/(wide*wide))*(.45+.8*noise(vec3(h*24.-u_time*1.7,float(k)*9.,u_time*.2)));
  }
  return vec4(vec3(.76,.9,1.),min(1.,jets*power*exp(-h*4.5)*1.1)*(1.-smoothstep(.88,.99,r)));
 }
 vec4 sum=vec4(0.);
 for(int k=0;k<3;k++){
  vec3 at=vent(k,turn);vec2 foot=vec2(at.x,-at.y)*.61,away=normalize(foot+1e-4);
  float near=smoothstep(.85,.4,abs(at.z));if(near<=0.)continue;
  vec2 q=uv-foot;float up=dot(q,away),side=dot(q,vec2(-away.y,away.x));
  // Thrown up in a narrow stream, it opens and falls back all around like an umbrella.
  float R=.13+.05*power+.02*sin(float(k)*5.),d=length(vec2(side,up*.92));
  float dome=(.8*exp(-pow((d-R)/.03,2.))+.55*(1.-smoothstep(R*.6,R,d)))*step(-.01,up)*(.6+.7*noise(vec3(q*42.,u_time*.7)));
  float stream=exp(-side*side*7e3)*smoothstep(R,0.,up)*step(-.01,up)*1.6;
  float body=min(1.,(dome+stream)*near*power);
  sum=mix(sum,vec4(mix(vec3(1.,.42,.14),vec3(.95,.90,1.),clamp(up/R*1.3,0.,1.)),1.),body);
 }
 return sum;
}
void main(){
 vec2 uv=v_uv;float r=length(uv);if(r>1.)discard;
 if(v_kind.x<.5){
  float core=1.-smoothstep(.28,.34,r),glow=exp(-r*5.)*.75;
  float turbulence=fbm(vec3(uv*9.,u_time*.12));
  // Companion stars (kind below zero) are cool enough to keep their color to the core.
  float white=v_kind.x<-.5?.02+core*.2*smoothstep(.3,.0,r):mix(.22+core*.48,.02+.2*smoothstep(.26,.0,r),v_style.z);
  vec3 col=mix(v_color,vec3(1.),white)*(1.12-.34*smoothstep(.08,.34,r))+turbulence*.14;
  // A red giant boils in a few vast cells and darkens toward its edge.
  if(v_kind.x>-.5&&v_style.z>0.){
   float cells=fbm(vec3(uv*13.,u_time*.05)),deep=smoothstep(.22,.72,cells);
   vec3 skin=mix(v_color*vec3(.86,.62,.5),mix(v_color,vec3(1.,.78,.42),.62),deep)*(1.12-.42*smoothstep(.1,.33,r));
   col=mix(col,skin,v_style.z*.85*smoothstep(30.,90.,v_pixels));
  }
 if(v_kind.x<-.5)glow=.62*exp(-max(0.,r-.3)*6.5);
 glow*=.68+noise(vec3(uv/max(r,.001)*12.,u_time*.08))*(v_kind.x<-.5?.35:1.);
 float near=smoothstep(110.,260.,v_pixels);
 col+=.14*(noise(vec3(uv*83.,u_time*.23))-.5)*smoothstep(60.,110.,v_pixels)*(1.-near);
 // Up close an ordinary star is a globe that simmers: bright grains with darker lanes
 // between them, a few spots near its middle, and flames that lean out from the edge.
 if(v_kind.x>-.5&&near>0.){
  // Everything cooler than the grains is redder on most stars, and a deeper blue on a blue one.
  float quiet=near*(1.-v_style.z)*(1.-v_life),blue=smoothstep(-.05,.1,v_color.b-v_color.r);
  float edge=1.-smoothstep(.318,.324,r);
  if(r<.325){
   vec2 xy=uv/.325;vec3 n=vec3(xy.x,-xy.y,sqrt(max(0.,1.-dot(xy,xy)))),q=n;float a=u_time*.015;
   q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;
   float boil=u_time*.09,grains=noise(q*34.+vec3(0.,boil,fbm(q*9.)*3.))*.6+noise(q*71.-boil)*.4,broad=fbm(q*4.5+vec3(boil*.12));
   // Spots keep to two bands on either side of the equator, dark at heart with a paler rim.
   float belt=exp(-pow((abs(q.y)-.32)/.17,2.)),spot=noise(q*vec3(7.5,11.,7.5)+4.+v_style.x*31.)*belt+.13*(grains-.5);
   float shade=smoothstep(.66,.74,spot)*.5+smoothstep(.75,.80,spot)*.38;
   vec3 bright=mix(v_color,vec3(1.),.72)*1.12,lane=mix(v_color,vec3(1.),.12)*mix(vec3(1.05,.92,.78),vec3(.74,.88,1.04),blue);
   vec3 skin=mix(lane,bright,smoothstep(.15,.72,grains*.7+broad*.42));
   skin*=1.-shade*mix(vec3(.55,.72,.85),vec3(.88,.76,.52),blue);
   skin=mix(v_color*mix(vec3(1.,.62,.36),vec3(.50,.72,1.05),blue),skin,pow(max(0.,n.z),.42));
   col=mix(col,skin,quiet*edge);core=mix(core,1.,quiet*edge);
  }
  if(r>.316&&r<.46){
   float way=atan(uv.y,uv.x),h=(r-.32)/.1;
   float tongue=noise(vec3(cos(way)*4.,sin(way)*4.,u_time*.04))*(.35+.65*noise(vec3(uv*46.*(1.+.2*h),h*1.2-u_time*.16)));
   float flame=(smoothstep(.40,.72,tongue)*exp(-max(0.,h)*3.4)+.5*exp(-max(0.,h)*26.))*quiet*(1.-edge);
   col=mix(col,v_color*mix(vec3(1.08,.56,.32),vec3(.52,.74,1.1),blue),min(1.,flame*1.4));glow+=flame*.7;
  }
 }
  // Up close a companion is a globe of banded, simmering cloud.
  if(v_kind.x<-.5&&v_pixels>70.&&r<.36){
   vec2 xy=uv/.33;vec3 n=vec3(xy.x,-xy.y,sqrt(max(0.,1.-dot(xy,xy))));float rot=v_style.w+u_time*.02;
   vec3 q=n;q.xz=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*q.xz;
   float swirl=fbm(q*vec3(4.,8.,4.)+v_style.x*31.)-.5,belt=noise(vec3(v_style.x*41.,(n.y+.12*swirl)*9.,2.));
   float banded=1.-smoothstep(.88,.98,v_color.r);
   float gap=mix(.45+.55*smoothstep(.2,.8,fbm(q*7.)),smoothstep(.22,.7,belt+.5*swirl),banded);
   vec3 cloud=mix(v_color*vec3(.42,.3,.42),mix(v_color,vec3(1.,.72,.5),.45)*1.15,gap);
   cloud+=v_color*.35*smoothstep(.62,.8,noise(q*19.+u_time*.05));
   col=mix(col,cloud*(.55+.55*n.z),smoothstep(70.,150.,v_pixels)*(1.-smoothstep(.29,.34,r)));
  }
  outColor=vec4(col,max(core,glow)*(1.-smoothstep(.8,1.,r)));return;
 }
 if(v_kind.x>3.5){
  vec4 speck=vec4(v_color*(.55+.45*(1.-uv.x)),1.-smoothstep(.42,.67,length(uv*vec2(1.,1.3))));
  float near=smoothstep(14.,30.,v_pixels),icy=v_style.z;if(near<=0.&&icy<.5){outColor=speck;return;}
  // Up close a fragment is a tumbling, battered rock: no two have the same outline.
  float salt=v_style.x*37.,a=u_time*(.10+.14*fract(salt))+salt;mat2 roll=mat2(cos(a),-sin(a),sin(a),cos(a));
  vec2 q=roll*uv*vec2(1.,1.28),w=q/max(length(q),1e-4);
  float shape=.60+.17*(noise(vec3(w*1.3,salt))-.5)+.13*(noise(vec3(w*3.1,salt+5.))-.5)+.05*(noise(vec3(w*8.,salt+9.))-.5),d=length(q)/shape;
  vec3 n=vec3(q/shape,sqrt(max(0.,1.-d*d))),at=n*1.7+salt;
  float bumps=fbm(at*2.2),pits=craters(at*1.5)+.5*craters(at*3.7+3.);
  vec3 tilt=vec3(fbm(at*2.2+vec3(.12,0.,0.))-bumps,fbm(at*2.2+vec3(0.,.12,0.))-bumps,0.)*3.4;
  n=normalize(n-tilt);n.xy=n.xy*roll;n.y=-n.y;
  float lit=max(0.,dot(n,normalize(v_light)));
  vec3 stone=mix(vec3(.34,.30,.27),vec3(.62,.57,.52),smoothstep(.25,.7,bumps))*mix(vec3(1.),v_color*1.35,.45);
  stone=mix(stone,mix(vec3(.15,.16,.19),vec3(.72,.86,.94),smoothstep(.42,.62,bumps)),icy);
  stone*=1.+.55*pits;
  vec3 seen=stone*(.09+1.15*lit)*(1.-.72*u_dark)+vec3(1.,.35,.07)*max(0.,v_heat)*.8;
  float edge=max(.01,3./v_pixels),selection=v_kind.y*exp(-pow(abs(r-.91)*90.,2.))*.9;
  vec4 rock=vec4(seen,1.-smoothstep(1.-edge,1.+edge,d));
  // Gas streams off a comet and lights up around it.
  float glow=icy*v_life*exp(-max(0.,d-1.)*3.2)*(1.-smoothstep(.8,1.,r));
  rock=vec4(mix(vec3(.62,.86,1.),rock.rgb+vec3(.12,.20,.24)*glow,rock.a),max(rock.a,glow*.8));
  if(rock.a<selection)rock=vec4(.44,.6,1.,selection);
  outColor=mix(speck,rock,near);return;
 }
 if(v_pixels<12.){float shade=.65+.35*max(0.,dot(normalize(vec3(uv.x,-uv.y,.6)),normalize(v_light)));outColor=vec4(v_color*shade,1.-smoothstep(.62-1./v_pixels,.62+1./v_pixels,r));return;}
 float sphere=.62;
 // Ring planes extend around giants; the back half is occluded by the globe.
 float ringRadius=length(vec2(uv.x+uv.y*.32,uv.y*2.8));
 // Some giants keep only a slim outer ring once there are pixels to show it.
 // A fallen moon fills any ring out again, and gives other worlds one of their own.
 float slim=smoothstep(.62,.63,v_style.x)*smoothstep(60.,90.,v_pixels)*(1.-v_ring);
 float ringBand=smoothstep(.71+.15*slim,.76+.13*slim,ringRadius)*(1.-smoothstep(.95-.02*slim,.99-.03*slim,ringRadius));
 float rings=ringBand*max(slim*.7,smoothstep(.009,.024,abs(ringRadius-.885)))*(.56+.17*sin(ringRadius*170.))*max(float(v_kind.x>2.5)*v_style.y,v_ring)*(1.+.45*v_ring);
 vec3 ringColor=mix(vec3(.62,.39,.23),vec3(.89,.79,.60),.5+.5*sin(ringRadius*80.));
 if(fract(v_style.x*3.7)>.56)ringColor=mix(ringColor,vec3(.55,.66,.80),.6);
 rings*=1.-.72*smoothstep(.0,.55,-dot(uv,vec2(v_light.x,-v_light.y)))*(1.-smoothstep(.32,.48,abs(dot(uv,vec2(v_light.y,v_light.x)))));
 float rot=v_style.w+v_style.x*6.28;mat2 turn=mat2(cos(rot),-sin(rot),sin(rot),cos(rot));
 if(r>sphere){
  // Small globes carry a wider haze so a world reads as a lit body, not a speck.
  float small=1.-smoothstep(26.,90.,v_pixels);
  float atmosphere=exp(-(r-sphere)*mix(33.,9.,small))*mix(.36,.58,small)*(.38+.62*max(0.,dot(uv,vec2(v_light.x,-v_light.y))))*(1.-smoothstep(.84,.95,r));
  float selection=v_kind.y*exp(-pow(abs(r-.91)*90.,2.))*.9;
  vec3 halo=mix(mix(vec3(.35,.60,1.),v_color,.7*small),vec3(.44,.91,.77),v_style.z);
  float alpha=max(rings,max(atmosphere,selection));
  // Starfarers: a few bright ships on tilted paths just above the air.
  float ships=0.;
  if(v_life>3.99&&v_pixels>60.)for(int k=0;k<4;k++){float a=u_time*(.35+.07*float(k))+float(k)*2.4,t=float(k)*.9+v_style.x*6.;vec2 q=vec2(cos(a)*.74,sin(a)*.52);q=mat2(cos(t),-sin(t),sin(t),cos(t))*q;ships+=1.-smoothstep(.8,2.2,length(uv-q)*v_pixels*.5);}
  if(ships>.01){outColor=vec4(mix(mix(halo,ringColor,rings/max(alpha,.001)),vec3(1.,.95,.82),min(1.,ships)),max(alpha,min(1.,ships)));return;}
  vec4 spray=plumes(uv,r,turn);
  outColor=mix(vec4(mix(halo,ringColor,rings/max(alpha,.001)),alpha),vec4(spray.rgb*(1.-.5*u_dark),max(alpha,spray.a)),spray.a);return;
 }
 vec2 xy=uv/sphere;vec3 n=vec3(xy.x,-xy.y,sqrt(max(0.,1.-dot(xy,xy))));
 vec3 p=n;p.xz=turn*p.xz;p+=vec3(v_style.x*13.,v_style.x*7.,v_style.x*19.);
 vec3 light=normalize(v_light);float facing=dot(n,light),diffuse=.5*(facing+sqrt(facing*facing+.014));
 // Broad continents on some worlds, broken ground on others.
 float grain=fract(v_style.x*29.7),terrain=fbm(p*(v_kind.x>2.5?4.:mix(2.7,5.2,grain)));vec3 surface=v_color;
 if(v_kind.x>2.5){
  // Belts are a function of latitude alone, sheared a little by turbulence, so they
  // run clean around the globe with ragged edges. Each giant has its own four tones.
  vec3 q=n;q.xz=turn*q.xz;float seed=v_style.x*41.;
  float swirl=fbm(q*vec3(3.4,9.,3.4)+seed)-.5,wisp=fbm(q*vec3(9.,34.,9.)+seed)-.5;
  float latitude=n.y*(1.+.1*swirl)+.05*swirl+.018*wisp;
  float belt=.62*noise(vec3(seed,latitude*6.5,1.))+.38*noise(vec3(seed,latitude*17.,7.));
  float hue=fract(v_style.x*3.7);
  vec3 deep,light1,accent;
  if(hue<.34){deep=vec3(.50,.27,.15);light1=vec3(.93,.80,.61);accent=vec3(.79,.47,.27);}
  else if(hue<.56){deep=vec3(.60,.46,.28);light1=vec3(.97,.89,.70);accent=vec3(.84,.69,.46);}
  else if(hue<.8){deep=vec3(.10,.23,.49);light1=vec3(.56,.79,.92);accent=vec3(.22,.45,.75);}
  else{deep=vec3(.30,.16,.33);light1=vec3(.90,.72,.70);accent=vec3(.62,.34,.44);}
  surface=mix(deep,accent,smoothstep(.27,.46,belt));
  surface=mix(surface,light1,smoothstep(.47,.66,belt));
  surface*=.93+.34*wisp+.12*swirl;
  surface=mix(surface,deep*1.05,.45*smoothstep(.72,1.,abs(n.y)));
  vec3 vortex=n;vortex.xz=turn*vortex.xz;
  vec2 delta=(vortex.xy-vec2(.25,-.24))*vec2(5.,11.);
  float storm=exp(-dot(delta,delta))*smoothstep(.0,.32,vortex.z);
  surface=mix(surface,mix(accent*vec3(1.,.72,.62),light1,smoothstep(.62,1.,storm)),smoothstep(.25,.6,storm)*.85);
 }else{
  // The kinds of ground in faces.js: rust, ochre, basalt, rose, iron, bone and cloud.
  float dry=1.-clamp(v_style.y,0.,1.),kind=fract(v_style.x*6.);
  vec3 earth=kind<.2?v_color:kind<.36?vec3(.80,.62,.38):kind<.5?vec3(.52,.50,.50):kind<.62?vec3(.78,.52,.47):kind<.74?vec3(.36,.42,.52):kind<.86?vec3(.82,.77,.68):vec3(.84,.66,.40);
  // Ice comes blue, white, amber with haze, or faintly violet.
  vec3 frozen=v_kind.x<1.5||kind<.36?v_color:kind<.62?vec3(.82,.88,.92):kind<.8?vec3(.80,.63,.38):vec3(.64,.62,.86);
  vec3 tone=mix(frozen,earth,dry*.85);
  vec3 rock=mix(tone*mix(vec3(.17,.14,.13),vec3(.52,.48,.46),grain*(1.-v_style.z)),tone*1.1,smoothstep(.22,.73,terrain));
  if(v_pixels>46.){
   float fine=smoothstep(46.,130.,v_pixels);
   rock*=1.+fine*(.55*(noise(p*23.)-.5)+.45*(noise(p*61.)-.5));
   rock*=1.+fine*dry*(1.-v_style.z)*.42*(craters(p*3.1)+.7*craters(p*7.3+5.));
   float crack=1.-smoothstep(.0,.034,abs(fbm(p*2.6+9.)-.5));
   rock=mix(rock,vec3(.42,.24,.17),fine*crack*.6*(1.-dry));
  }
  rock+=vec3(.19,.13,.08)*smoothstep(.55,.72,terrain)*noise(p*37.);
  // Life fills the seas, then greens the land; see life.js for the stages.
  float wet=min(1.,v_life),green=smoothstep(1.,2.5,v_life),shore=.49-.09*(1.-wet);
  float ocean=(1.-smoothstep(shore-.05,shore,terrain))*v_style.z;
  surface=mix(rock,mix(vec3(.018,.10,.20),vec3(.04,.46,.48),smoothstep(.31,.49,terrain)),ocean);
  surface=mix(surface,vec3(.19,.38,.20),smoothstep(.48,.56,terrain)*(1.-smoothstep(.62+.05*green,.72+.08*green,terrain))*v_style.z*green);
  surface=mix(surface,vec3(.83,.68,.41),v_style.z*mix(.6,.4,smoothstep(120.,300.,v_pixels))*(1.-smoothstep(.002,mix(.016,.010,smoothstep(120.,300.,v_pixels)),abs(terrain-shore))));
  float frost=max(smoothstep(mix(.70,.93,grain),.98,abs(n.y)+.21*(terrain-.5))*(1.+min(0.,v_style.y)),smoothstep(.52,.76,terrain)*max(0.,v_style.y));
  surface=mix(surface,mix(v_kind.x<1.5?vec3(.41,.68,.76):frozen*.9+.05,vec3(.92,.97,1.),terrain),frost);
  vec3 drift=p*vec3(5.,8.,5.)+vec3(0.,u_time*.012,0.);drift+=1.1*(noise(p*4.)-.5);
  float clouds=smoothstep(.50,.70,fbm(drift))*(.55*v_style.z*(.4+.6*wet)+.18*max(0.,v_style.y));
  clouds+=.21*v_style.z*smoothstep(.52,.70,fbm(p*13.+u_time*.015));
  surface=mix(surface,vec3(.97,.98,1.),clouds);
  // One kind of world hides under yellow cloud, streaked back from its equator.
  float shroud=step(.86,kind)*(1.-v_style.z)*dry*(1.-smoothstep(.15,.5,-v_style.y));
  if(shroud>0.){
   vec3 q=n;q.xz=turn*q.xz;q.y*=3.2;q.y+=.55*abs(n.y)*sin(atan(q.z,q.x)*2.+v_style.x*30.);
   float streak=fbm(q*vec3(1.5,2.6,1.5)+vec3(u_time*.01,v_style.x*17.,0.))+.12*(terrain-.5);
   surface=mix(surface,mix(vec3(.66,.42,.19),vec3(.98,.88,.66),smoothstep(.3,.66,streak)),shroud*.96);
  }
  vec3 h=normalize(light+vec3(0.,0.,1.));surface+=vec3(.7,.84,1.)*pow(max(0.,dot(n,h)),48.)*ocean*.6;
 }
 float heat=max(0.,v_heat),pressed=max(0.,-v_heat);
 // Sulfur settles on a moon of volcanoes; fresh snow whitens one of fountains.
 if(pressed>0.)surface=mix(surface,v_kind.x>1.5?vec3(.90,.95,1.):mix(vec3(.62,.40,.16),vec3(.96,.86,.52),smoothstep(.3,.62,terrain)),pressed*(v_kind.x>1.5?.4*smoothstep(.3,-.8,n.y):.62));
 float rim=pow(1.-n.z,3.);float small=1.-smoothstep(26.,90.,v_pixels);surface=mix(surface,max(surface,v_color*.85),small*.55);vec3 color=surface*(mix(.10,.34,small)+diffuse*mix(.98,1.05,small))+vec3(.22,.40,.67)*rim*max(.1,diffuse)*.65;
 // A moon crossing in front of the star drops a dark spot here, and a planet hides it
 // altogether, but for the red of every sunset around its edge.
 if(v_shadow.y>0.){
  vec3 across=normalize(vec3(-light.y,light.x,0.));
  float gap=length(n-light*facing-across*v_shadow.x),shade=1.-smoothstep(v_shadow.y-.14,v_shadow.y+.05,gap);
  shade*=smoothstep(-.05,.12,facing);
  color*=mix(vec3(1.),mix(vec3(.13,.13,.17),vec3(.34,.10,.05),smoothstep(1.,1.8,v_shadow.y)),shade);
 }
 // A companion star warms the side that faces it.
 color+=(surface*.8+.08)*vec3(1.,.36,.16)*v_glow.z*max(0.,dot(n,normalize(vec3(v_glow.xy,.25))));
 // Beside a black hole there is only starlight, and the glow of what falls in.
 color*=1.-.72*u_dark;ringColor*=1.-.6*u_dark;
 color=mix(color,vec3(1.,.35,.07)*(1.+terrain),heat*.7);
 // Worlds too near their star glow through the cracks, brightest at night.
 if(v_kind.x<2.5&&v_style.y<0.){float seam=1.-smoothstep(.0,.05,abs(terrain-.47));color+=vec3(1.,.27,.05)*-v_style.y*(seam*(1.15-.6*diffuse)+.12*smoothstep(.5,.3,terrain));}
 // City lights gather along the lowlands once night falls on them.
 if(v_kind.x<2.5&&v_life>2.5){
  float night=smoothstep(.10,-.16,facing),land=smoothstep(.475,.495,terrain)*(1.-smoothstep(.60,.70,terrain));
  float busy=smoothstep(2.6,3.8,v_life),region=smoothstep(.62-.2*busy,.8-.12*busy,noise(p*7.+3.));
  float street=smoothstep(.62,.86,noise(p*mix(22.,58.,smoothstep(60.,220.,v_pixels))));
  color+=vec3(1.,.66,.28)*night*land*region*(.22+2.*street)*(.55+.45*busy);
 }
 color+=vec3(.15,.051,.018)*exp(-abs(dot(n,light))*11.)*v_style.z;
 color+=vec3(.8,.19,.04)*heat*(1.-smoothstep(.0,.042,abs(terrain-.52)));
 if(pressed>0.){
  if(v_kind.x>1.5)color+=vec3(.24,.55,.78)*pressed*smoothstep(-.45,-.8,n.y)*(1.-smoothstep(.0,.07,abs(fract(p.x*1.7+.8*terrain)-.5)));
  else for(int k=0;k<3;k++){vec3 at=vent(k,turn);float d=length(n-at);color+=pressed*(vec3(1.,.36,.07)*exp(-d*d*130.)*1.5+vec3(1.,.8,.5)*exp(-d*d*900.));}
  vec4 spray=plumes(uv,r,turn);color=mix(color,spray.rgb,spray.a*smoothstep(.5,.62,r));
 }
 if(uv.y>0.)color=mix(color,ringColor,rings);
 outColor=vec4(color,1.-smoothstep(sphere-.015,sphere,r));
}`;
