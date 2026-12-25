// Scene shaders below the worlds: the painted sky, the live backdrop and guide lines.
// The sky is rendered once per seed and size into a texture, so its cost per frame is
// one lookup and its detail can be as rich as a single slow draw allows.
export const fullscreenVertex = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0,1);}`;

// Shared by both sky passes: where the Milky Way band runs for this seed.
const skyBand = `
precision highp float;
uniform vec2 u_resolution;
uniform vec4 u_seed;
out vec4 outColor;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float turn(){return (u_seed.x-.5)*1.7+.45;}
float lane(vec2 sky){float across=dot(sky,vec2(-sin(turn()),cos(turn())))-.16*(u_seed.y-.5);return exp(-across*across*13.);}`;

// Clouds are soft, so they are painted small and stretched. Square roots keep the
// darkest tones apart in eight bits.
export const nebulaFragment = `#version 300 es${skyBand}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return v;}
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
void main(){
 vec2 sky=(gl_FragCoord.xy/u_resolution-.5)*vec2(u_resolution.x/u_resolution.y,1.);
 float t=turn(),band=lane(sky);
 vec2 q=mat2(cos(t),-sin(t),sin(t),cos(t))*sky+u_seed.yz*40.;
 vec2 warp=vec2(fbm(q*1.7),fbm(q*1.7+19.));
 float cloud=fbm(q*2.1+warp*1.9),wisps=fbm(q*4.3-warp*2.6+5.);
 vec3 first=mix(vec3(.16,.13,.36),hue(u_seed.w)*vec3(.42,.20,.50),.62);
 vec3 second=mix(vec3(.04,.19,.28),hue(u_seed.w+.36)*vec3(.22,.28,.46),.55);
 vec3 color=mix(vec3(.007,.011,.029),vec3(.014,.026,.052),smoothstep(.9,.1,length(sky-vec2(-.3,.2))));
 color+=first*smoothstep(.38,.86,cloud)*(.20+1.15*band);
 color+=second*smoothstep(.45,.85,wisps)*(.22+.85*band);
 color+=mix(first,vec3(.13,.09,.08),.6)*band*band*(.3+cloud);
 // Dust in front of the band.
 color*=1.-.68*band*smoothstep(.47,.66,fbm(q*3.1+warp*1.2+31.));
 outColor=vec4(sqrt(color),1.);
}`;
export const skyFragment = `#version 300 es${skyBand}
uniform sampler2D u_nebula;
void main(){
 vec2 uv=gl_FragCoord.xy/u_resolution;
 vec2 sky=(uv-.5)*vec2(u_resolution.x/u_resolution.y,1.);
 float band=lane(sky);
 vec3 color=texture(u_nebula,uv).rgb;color*=color;
 // Two fields of distant stars, denser along the band.
 for(int layer=0;layer<2;layer++){
  float size=layer==0?7.:17.;
  vec2 grid=gl_FragCoord.xy*(900./max(u_resolution.y,900.))/size,cell=floor(grid),f=fract(grid);
  float pick=hash(cell+float(layer)*71.+u_seed.yz*97.);
  float chance=layer==0?.16+.34*band:.17;
  vec2 at=.2+.6*vec2(hash(cell+11.),hash(cell+43.));
  float d=length(f-at)*size;
  float bright=pow(hash(cell+83.),layer==0?3.:2.);
  vec3 tint=mix(vec3(.62,.78,1.),vec3(1.,.83,.64),hash(cell+7.));
  color+=tint*step(pick,chance)*(layer==0?.34:.62)*(.18+bright)*exp(-d*d*(layer==0?2.4:1.5));
 }
 color*=1.-.42*smoothstep(.35,1.05,length(sky));
 color+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))))-.5)/255.;
 outColor=vec4(color,1.);
}`;

export const backdropFragment = `#version 300 es
precision highp float;
uniform vec2 u_resolution,u_zone,u_star,u_center;
uniform float u_zoom,u_tilt,u_time,u_grid,u_dpr,u_starRadius,u_flare,u_hole,u_fed,u_pulsar;
uniform vec3 u_starColor;
uniform vec2 u_shell;
uniform sampler2D u_sky;
out vec4 outColor;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float mist(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float grain(vec2 p){return .6*mist(p)+.4*mist(p*2.7+5.);}
// Light near a black hole, followed step by step from the eye along its bent path. Lengths
// are in units of the horizon; the dark disk it leaves on the sky is 2.6 of them wide.
// Returns the light of the disk of falling matter, how much gets through, and the way out.
vec4 fall(vec2 at,out vec2 bent){
 float s=sqrt(max(0.,1.-u_tilt*u_tilt));vec3 up=vec3(0.,s,u_tilt),p=vec3(at,14.),v=vec3(0.,0.,-1.),light=vec3(0.);
 vec3 turn=cross(p,v);float h=dot(turn,turn),through=1.,side=dot(p,up);
 for(int i=0;i<90;i++){
  float r=length(p),dt=clamp(.16*(r-.7),.05,1.4);
  v-=1.5*h*p/(r*r*r*r*r)*dt;vec3 q=p+v*dt;float now=dot(q,up);
  if(side*now<0.){
   vec3 hit=mix(p,q,side/(side-now));float d=length(hit);
   if(d>2.4&&d<10.){
    // Inner rings race ahead of outer ones, and the side coming toward us is brighter.
    vec3 way=cross(up,hit)/d;float angle=atan(dot(hit,vec3(0.,u_tilt,-s)),hit.x),spin=u_time*2.6/(d*sqrt(d));
    float a=angle-spin,streak=grain(vec2(d*3.4,2.+sin(a)*1.6+cos(a)))*.65+.55*mist(vec2(d*9.,cos(a+d*.4)*2.));
    float dense=smoothstep(2.4,3.1,d)*smoothstep(10.,4.5,d)*streak,near=clamp((d-2.4)/6.,0.,1.);
    vec3 heat=mix(vec3(1.35,1.12,.86),mix(vec3(1.25,.52,.16),vec3(.7,.14,.05),near),smoothstep(0.,.42,near));
    float beam=1.+.62*dot(way,-normalize(v))*inversesqrt(d*.4);beam*=beam*beam;
    light+=through*heat*dense*beam*(1.5+1.3*u_fed)/(.5+near*2.4);through*=1.-.72*dense;
   }
  }
  side=now;p=q;
  if(r<1.02){through=0.;break;}
  if(p.z<-14.||r>34.)break;
 }
 bent=p.xy-at+v.xy/max(.2,-v.z)*5.;
 return vec4(light,through);
}
void main(){
 vec2 uv=gl_FragCoord.xy/u_resolution;
 vec2 plane=(uv*2.-1.)*u_zoom*vec2(u_resolution.x/u_resolution.y,1.);
 vec2 pos=plane*vec2(1.,1./u_tilt)+u_center;
 float r=length(pos-u_star);
 vec2 away=(plane-(u_star-u_center)*vec2(1.,u_tilt))*u_resolution.y/(2.*u_zoom*u_dpr);
 vec4 hole=vec4(0.,0.,0.,1.);vec2 shift=vec2(0.);
 if(u_hole>0.){
  float unit=max(u_starRadius,5.)/2.6,far=length(away)/unit;
  if(far<15.){
   hole=fall(away/unit,shift);float edge=smoothstep(15.,9.,far);hole.rgb*=edge;
   shift*=edge*unit*u_dpr/u_resolution;
  }
 }
 // The sky sits far behind the plane: it barely moves when the camera pans.
 vec3 color=texture(u_sky,uv+shift+atan(u_center*.22)*.05).rgb;
 // A few near stars stay live so they can twinkle.
 vec2 grid=gl_FragCoord.xy/u_dpr/92.,cell=floor(grid),f=(fract(grid)-(.14+.72*vec2(hash(cell),hash(cell+32.))))*92.;
 float pick=hash(cell+7.);
 if(pick>.62){
  float d2=dot(f,f),size=.35+1.2*(pick-.62);
  float pulse=.82+.18*sin(u_time*(.4+hash(cell+3.))+hash(cell)*6.28);
  float star=exp(-d2/size)+.16*exp(-sqrt(d2)*.55)*step(.87,pick);
  star+=.22*step(.93,pick)*(exp(-abs(f.x)*2.6-abs(f.y)*.34)+exp(-abs(f.y)*2.6-abs(f.x)*.34));
  color+=mix(vec3(.55,.76,1.),vec3(1.,.80,.56),hash(cell+5.))*star*pulse*.9;
 }
 float pixel=max(fwidth(r),.000001);
 float band=smoothstep(u_zone.x-pixel,u_zone.x+pixel,r)*(1.-smoothstep(u_zone.y-pixel,u_zone.y+pixel,r));
 float across=clamp((r-u_zone.x)/(u_zone.y-u_zone.x),0.,1.);
 color+=vec3(.014,.095,.064)*band*(.62+.76*sin(across*3.1416));
 color+=vec3(.19,.16,.07)*exp(-abs(r-u_zone.x)/pixel)+vec3(.04,.19,.21)*exp(-abs(r-u_zone.y)/pixel);
 float ring=1.-smoothstep(0.,max(fwidth(r)*1.1,.002),abs(r-floor(r+.5)));
 color+=vec3(.05,.075,.105)*ring*u_grid;
 float axis=exp(-abs(pos.x)/fwidth(pos.x))+exp(-abs(pos.y)/fwidth(pos.y));
 color+=vec3(.018,.026,.038)*axis*u_grid;
 // Light around the star, in CSS pixels so it reads at every magnification.
 float d=length(away),angle=atan(away.y,away.x),reach=1.+u_flare*1.6;
 float rays=.80+.13*sin(angle*7.+u_time*.21)+.10*sin(angle*13.-u_time*.33+1.7);
 // A resolved star keeps a dark gap outside its limb: the bright disk is the impact radius.
 float resolved=smoothstep(6.,13.,u_starRadius);
 float near=exp(-max(0.,d-u_starRadius)/(mix(4.+u_starRadius*.42,3.+u_starRadius*.09,resolved))/reach);
 float far=exp(-d/((20.+u_starRadius*1.7)*reach))*rays;
 float wide=exp(-d/((95.+u_starRadius*2.2)*reach));
 // The layers an old star has shed: a hollow teal shell inside a ragged rose one.
 if(u_shell.y>0.){
  vec2 q=(plane-(u_star-u_center)*vec2(1.,u_tilt))/u_shell.x;
  q=mat2(.86,-.5,.5,.86)*q*vec2(1.,1.22);
  float wisps=.5*mist(q*5.+3.)+.3*mist(q*13.-u_time*.03)+.2*mist(q*31.);
  float s=length(q)+(wisps-.5)*.2;
  float turn=atan(q.y,q.x);
  float threads=.4+.7*pow(mist(vec2(turn*7.,s*2.5)),2.)+.6*pow(mist(vec2(turn*23.,s*6.)),2.);
  float teal=exp(-pow((s-.6)/.19,2.))+.2*smoothstep(.75,.0,s),rose=exp(-pow((s-.9)/.12,2.));
  // An explosion leaves torn threads of hot gas, amber outside and blue within.
  if(u_pulsar>0.){
   float torn=.5*pow(1.-abs(2.*mist(q*7.+wisps*2.)-1.),9.)+.6*pow(1.-abs(2.*mist(q*19.+wisps)-1.),8.)*mist(q*5.+7.)*1.6+.5*pow(1.-abs(2.*mist(q*47.)-1.),6.)*mist(q*11.),inside=smoothstep(1.12,.8,s);
   color+=u_shell.y*(vec3(.95,.34,.1)*torn*inside*smoothstep(.1,.75,s)*1.1+vec3(.07,.18,.4)*exp(-s*2.6)*(.2+wisps)+vec3(1.,.5,.26)*exp(-pow((s-1.)/.05,2.))*(.25+.75*threads)*.7);
  }else color+=u_shell.y*(vec3(.05,.34,.33)*teal*(.5+wisps)+vec3(.52,.13,.17)*rose*threads+vec3(.3,.17,.06)*exp(-pow((s-.75)/.09,2.))*wisps);
 }
 if(u_hole>0.){color=color*hole.a+hole.rgb+vec3(.9,.42,.16)*(.05+.3*u_fed+.5*u_flare)*exp(-d/(26.+u_starRadius*2.4))*hole.a;}
 else if(u_pulsar>0.){
  // A lighthouse: two beams from a leaning axis, brightest as one sweeps past the eye.
  float lean=sqrt(max(0.,1.-u_tilt*u_tilt)),spin=u_time*1.7,size=max(2.2,u_starRadius*.5);
  vec3 axis=vec3(.88*cos(spin),.88*sin(spin)*u_tilt+.47*lean,-.88*sin(spin)*lean+.47*u_tilt);
  float reach2=length(axis.xy);vec2 way=axis.xy/max(reach2,.001);float along=dot(away,way),off=dot(away,vec2(-way.y,way.x));
  float width=1.2+abs(along)*.075,beam=exp(-off*off/(width*width))*exp(-abs(along)/(150.*reach2+8.))*smoothstep(0.,5.,abs(along));
  color+=vec3(.42,.62,1.)*beam*.85+vec3(.9,.96,1.)*exp(-d*d/(size*size))*2.2;
  color+=vec3(.4,.58,1.)*exp(-d/(7.+u_starRadius))*(.55+1.1*pow(abs(axis.z),6.))*(1.+u_flare*3.);
 }
 else color+=u_starColor*(near*mix(.85,.05,resolved)+far*mix(.46,.16,resolved)+wide*mix(.13,.1,resolved))*(1.+u_flare*1.2)+vec3(1.,.95,.86)*near*near*mix(.55,.1,resolved);
 // Compress highlights so the glow never clips to a flat disk.
 color=1.-exp(-color*1.12);
 outColor=vec4(color,1.);
}`;

// Each instance is one segment with a colour at both ends. Width follows opacity, so
// fading trails also taper. An alpha below zero is the width of a soft ribbon instead.
export const lineVertex = `#version 300 es
layout(location=0) in vec2 a_from;
layout(location=1) in vec4 a_fromColor;
layout(location=2) in vec2 a_to;
layout(location=3) in vec4 a_toColor;
uniform vec2 u_resolution,u_center;
uniform float u_zoom,u_tilt,u_dpr;
out vec4 v_color;
out float v_side,v_half;
out vec2 v_band;
vec2 pixels(vec2 p){return (p-u_center)*vec2(1.,u_tilt)*u_resolution.y/(2.*u_zoom);}
void main(){
 const vec2 corners[6]=vec2[6](vec2(0,-1),vec2(1,-1),vec2(0,1),vec2(0,1),vec2(1,-1),vec2(1,1));
 vec2 corner=corners[gl_VertexID],a=pixels(a_from),b=pixels(a_to),along=b-a;
 float len=length(along);
 along=len>1e-4?along/len:vec2(1,0);
 v_color=mix(a_fromColor,a_toColor,corner.x);
 v_half=u_dpr*mix(.45,1.15,clamp(v_color.a,0.,1.));
 v_side=corner.y*(v_half+1.);
 vec2 at=mix(a,b,corner.x)+vec2(-along.y,along.x)*v_side;
 v_band=vec2(0);
 if(a_fromColor.a<0.){
  float scale=u_resolution.y/(2.*u_zoom);
  vec2 axis=normalize(a_toColor.xy*vec2(1.,u_tilt)),wide=max(vec2(1.5*u_dpr),-scale*vec2(a_fromColor.a,a_toColor.a));
  v_side=corner.y*mix(wide.x,wide.y,corner.x);
  at=mix(a,b,corner.x)+vec2(-axis.y,axis.x)*v_side;
  v_band=wide;
  // Brightness and the place along this piece, measured by the fragment.
  v_color=vec4(a_fromColor.rgb*mix(1.,a_toColor.z,corner.x),-1.);
  v_half=corner.x;
 }
 gl_Position=vec4(at*2./u_resolution,0,1);
}`;
export const lineFragment = `#version 300 es
precision highp float;
in vec4 v_color;
in float v_side,v_half;
in vec2 v_band;
uniform float u_dpr;
out vec4 outColor;
void main(){
 if(v_color.a<0.){
  // Fine streamers run the length of a tail, and its edges melt away.
  float x=v_side/mix(v_band.x,v_band.y,v_half),wide=mix(v_band.x,v_band.y,v_half),fine=mix(1.,.8+.12*sin(x*23.+1.)+.08*sin(x*41.+2.),smoothstep(6.,16.,wide));
  // From inside a tail its light is spread thin.
  float thin=min(1.,90.*u_dpr/wide);
  outColor=vec4(v_color.rgb*exp(-4.5*x*x)*(1.-x*x)*fine*thin,1.);
  return;
 }
 outColor=vec4(v_color.rgb,v_color.a*clamp(v_half+.5-abs(v_side),0.,1.));}`;
