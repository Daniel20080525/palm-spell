// 天空：大氣散射、體積雲、星空月亮、影像式環境光、三層太陽陰影
import*as T from'./three.module.min.js';import{uC,uTime,CAS}from'./mats.js';
const NU=24,NV=40,RE=6360e3,RA=6440e3;const dat=new Uint16Array(NU*NV*4),fl=new Float32Array(NU*NV*3);export const lut=new T.DataTexture(dat,NU,NV,T.RGBAFormat,T.HalfFloatType);lut.minFilter=lut.magFilter=T.LinearFilter;lut.needsUpdate=true;
const BR=[5.8e-6,13.5e-6,33.1e-6],BO=[.65e-6,1.88e-6,.085e-6];
const vT=v=>{const e=Math.sinh?0:0;const k=v*2-1;return k<0?-Math.pow(-k,2)*.35:Math.pow(k,2)}; // sin(仰角)
export function scatter(dx,dy,dz,sx,sy,sz,h0,mie,out){let L=raySph(0,RE+h0,dx,dy,dz,RA);const g=ground(RE+h0,dy);if(g>0)L=Math.min(L,g);const N=14,mu=dx*sx+dy*sy+dz*sz,pr=.0597*(1+mu*mu),G=.78,pm=.1194*(1-G*G)*(1+mu*mu)/((2+G*G)*Math.pow(1+G*G-2*G*mu,1.5));let oR=0,oM=0,r=0,gg=0,b=0,mr=0,mg=0,mb=0,t0=0;
 for(let i=0;i<N;i++){const t1=L*Math.pow((i+1)/N,2),ds=t1-t0,t=(t0+t1)/2;t0=t1;const x=dx*t,y=RE+h0+dy*t,z=dz*t,R=Math.hypot(x,y,z),h=Math.max(0,R-RE),hr=Math.exp(-h/8000)*ds,hm=Math.exp(-h/1200)*ds;oR+=hr;oM+=hm;const c=(x*sx+y*sy+z*sz)/R;const sh=c<0&&R*Math.sqrt(1-c*c)<RE?0:1;if(!sh)continue;
  // 太陽方向光學厚度：Chapman 近似
  const X=R/8000,f=1/(Math.max(0,c)+.15*Math.pow(Math.max(.1,93.885-Math.acos(Math.max(-.03,Math.min(1,c)))*57.2958),-1.253)),lr=Math.exp(-h/8000)*8000*f,lm=Math.exp(-h/1200)*1200*f,lo=lr;
  const a=j=>Math.exp(-(BR[j]*(oR+lr)+BO[j]*lo*1.2+mie*1.1*(oM+lm)));const A=a(0),B=a(1),C=a(2);r+=A*hr;gg+=B*hr;b+=C*hr;mr+=A*hm;mg+=B*hm;mb+=C*hm}
 out[0]=20*(r*BR[0]*pr+mr*mie*pm);out[1]=20*(gg*BR[1]*pr+mg*mie*pm);out[2]=20*(b*BR[2]*pr+mb*mie*pm);return out}
function raySph(x,y,dx,dy,dz,R){const b=y*dy,c=y*y-R*R;return-b+Math.sqrt(Math.max(0,b*b-c))}function ground(y,dy){const b=y*dy,c=y*y-RE*RE,d=b*b-c;return d<0||b>0?-1:-b-Math.sqrt(d)}
export const sunT=(sy,mie,h=0)=>{const z=Math.acos(Math.max(-.05,Math.min(1,sy)))*57.2958,f=1/(Math.max(0,sy)+.15*Math.pow(Math.max(.4,93.885-z),-1.253));return[0,1,2].map(j=>Math.exp(-(BR[j]*8000*Math.exp(-h/8000)+BO[j]*8000+mie*1200*Math.exp(-h/1200))*f))};
const U={uS:{value:new T.Vector3(0,1,0)},uL:{value:lut},uN2:{value:0},uCl:{value:new T.Vector4(.4,0,0,0)},uSun:{value:new T.Color()},uAmb:{value:new T.Color()},uH:{value:0},uNt:{value:new T.Color()},uG:{value:new T.Color()},uEnv:{value:0},uTime,uC,uOff:{value:new T.Vector2()},uMode:{value:0},uFlat:{value:new T.Color()}};
const FS=(steps)=>`precision highp sampler2DArray;varying vec3 v;uniform vec3 uS,uSun,uAmb,uNt,uG,uFlat;uniform sampler2D uL;uniform sampler2DArray uC;uniform vec4 uCl;uniform float uN2,uH,uEnv,uTime,uMode;uniform vec2 uOff;
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 sk(vec3 d){float az=acos(clamp(dot(normalize(d.xz+1e-5),normalize(uS.xz+1e-5)),-1.,1.))/3.14159,k=d.y<0.?.5-.5*sqrt(min(1.,-d.y/.35)):.5+.5*sqrt(d.y);return texture2D(uL,vec2((az*${NU-1}.+.5)/${NU}.,(k*${NV-1}.+.5)/${NV}.)).rgb;}
float cn(vec2 p){return texture(uC,vec3(p,0.),2.5).r;}
float den(vec3 p,float lo){float h=(p.y-1400.)/1500.;if(h<0.||h>1.)return 0.;vec2 q=(p.xz+uOff)/9000.;float b=cn(q)*1.55-.27+ (cn(q*3.7+.3)-.5)*.75;float cv=uCl.x;float c=b-(1.-cv)*.82;c-=pow(abs(h-.28)*1.25,2.)*.62;if(lo<.5){c-=(1.-texture(uC,vec3(p.xz/1400.+vec2(p.y/1700.,uTime*.0006),6.)).r*1.55)*.17;c-=(texture(uC,vec3(p.xz/420.+p.y/600.,6.)).r-.4)*.09;}return clamp(c*5.5,0.,1.)*smoothstep(0.,.12,h);}
void main(){vec3 d=normalize(v);if(uMode>.5){vec3 c=uFlat*(.7+.5*max(0.,d.y));if(uMode>1.5){vec3 g=floor(d*260.);c=vec3(step(.9975,h1(g)))*(.3+h1(g+7.));c+=smoothstep(.9994,.9997,dot(d,uS))*vec3(60.);}gl_FragColor=vec4(c,1.);return;}
 vec3 c=sk(uEnv>.5?d:vec3(d.x,max(d.y,.0015),d.z));float ov=uCl.y;float mu=dot(d,uS);
 c+=uNt*(.25+.75*exp(-max(0.,d.y)*3.));
 if(uN2>.01&&d.y>-.02){vec3 q=vec3(d.x*cos(uTime*.0008)-d.y*sin(uTime*.0008),d.x*sin(uTime*.0008)+d.y*cos(uTime*.0008),d.z);vec3 g=q*230.,i=floor(g);float s=h1(i);vec3 f=fract(g)-.5;float tw=.7+.3*sin(uTime*3.+s*90.);c+=uN2*step(.985,s)*exp(-dot(f,f)*28.)*pow(fract(s*571.),4.)*3.2*tw*mix(vec3(1.,.8,.65),vec3(.7,.85,1.),fract(s*91.))*smoothstep(0.,.2,d.y);
  float mw=exp(-pow(dot(q,normalize(vec3(.4,.35,.85)))*3.2,2.));c+=uN2*mw*vec3(.03,.034,.05)*(.3+cn(q.xz*2.))*smoothstep(0.,.3,d.y);
  float mm=dot(d,normalize(vec3(-uS.x,max(.25,-uS.y),-uS.z)));if(mm>.9995){float cr=cn(d.xz*60.);c=mix(c,vec3(1.5,1.45,1.3)*(.65+.7*cr),smoothstep(.99955,.9997,mm)*uN2);}c+=uN2*vec3(.05,.06,.08)*pow(max(mm,0.),180.);}
 vec3 tr=vec3(1.);
 if(uEnv<.5){float disc=smoothstep(.99992,.99996,mu);c+=uSun*disc*28.*(1.-ov);c+=uSun*pow(max(mu,0.),900.)*.5*(1.-ov*.8);}
 // 雲
 float cov=uCl.x;if(cov>.02){float ro=uH;float t0,t1;if(abs(d.y)<.004)d.y=.004;float ta=(1400.-ro)/d.y,tb=(2900.-ro)/d.y;t0=max(0.,min(ta,tb));t1=max(ta,tb);
  if(t1>0.&&t0<70000.&&(d.y>0.||ro>1400.)){t1=min(t1,t0+9000.);
  ${steps?`float n=float(${steps}),dt=(t1-t0)/n,T_=1.;vec3 S=vec3(0.);float t=t0+dt*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));float hg=.06*(1.-.6)/pow(1.36-1.2*mu,1.5)*3.+.35;
   for(int i=0;i<${steps};i++){vec3 p=vec3(0.,ro,0.)+d*t;float q=den(p,0.);if(q>.01){float l=den(p+uS*150.,1.)+den(p+uS*380.,1.)*1.6+den(p+uS*800.,1.)*2.2;float sh=exp(-l*1.7)*.85+exp(-l*.35)*.15;float h=clamp((p.y-1400.)/1500.,0.,1.);vec3 li=uSun*sh*hg*1.5+uAmb*(.45+.75*h);float a=1.-exp(-q*dt*.0045);S+=T_*a*li;T_*=1.-a;if(T_<.02)break;}t+=dt;}
   float fd=exp(-t0/26000.);S=mix(c*(1.-T_),S,fd);c=c*T_+S;`
  :`vec3 p=vec3(0.,ro,0.)+d*(t0+(t1-t0)*.25);vec2 cq=(p.xz+uOff)/9000.;float cb=cn(cq)*1.3+(texture(uC,vec3(cq*3.1+.3,0.),2.5).r-.5)*.9+(texture(uC,vec3(cq*9.,6.),2.).r-.5)*.35;float q=clamp((cb-.15-(1.-uCl.x)*.72)*3.2,0.,1.),l=q*.6;float a=smoothstep(0.,.75,q)*exp(-t0/26000.);c=mix(c,uSun*(.2+.8*exp(-l*2.))*.5+uAmb*.8,a);`}
 }}
 c=mix(c,(uSun*.10+uAmb*.75)*(.75+.35*d.y),ov*.92);
 if(uEnv>.5&&d.y<.0)c=mix(c,uG,smoothstep(0.,-.06,d.y));
 gl_FragColor=vec4(c,1.);}`;
const VS='varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.9999999;}';
const mk=(st)=>new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:true,fog:false,uniforms:U,vertexShader:VS,fragmentShader:FS(st)});
export class Sky{constructor(R,rs){this.R=R;this.rs=rs;this.ms={0:mk(0)};this.m=new T.Mesh(new T.SphereGeometry(1,32,20),this.ms[0]);this.m.frustumCulled=false;this.m.renderOrder=5;this.m.matrixAutoUpdate=false;rs.add(this.m);
  const em=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{...U,uEnv:{value:1}},vertexShader:'varying vec3 v;void main(){v=(modelMatrix*vec4(position,0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:FS(0)});this.es=new T.Scene();this.es.add(new T.Mesh(new T.SphereGeometry(50,24,16),em));this.pm=new T.PMREMGenerator(R);this.last=new T.Vector3();this.et=0;
  // 室內環境光
  const r=new T.Scene(),bm=(c,x,y,z,w,h,d)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:c}));m.position.set(x,y,z);r.add(m)};bm(new T.Color(.42,.38,.33),0,-3,0,12,.2,12);bm(new T.Color(.62,.6,.56),0,3,0,12,.2,12);for(const s of[-1,1]){bm(new T.Color(.55,.52,.48),s*6,0,0,.2,6,12);bm(new T.Color(.5,.5,.5),0,0,s*6,12,6,.2)}for(const x of[-3,0,3])bm(new T.Color(9,8.3,7.2),x,2.85,0,1.1,.1,7);this.inEnv=this.pm.fromScene(r,.02).texture;
  const s=new T.Scene();const sp=new T.Mesh(new T.SphereGeometry(5,8,6),new T.MeshBasicMaterial({color:new T.Color(.05,.05,.055),side:T.BackSide}));s.add(sp);this.moonEnv=this.pm.fromScene(s,0).texture;
  this.L=CAS.map((r,i)=>{const l=new T.DirectionalLight(0xffffff,i?0.0001:4);l.shadow.camera.left=l.shadow.camera.bottom=-r*1.02;l.shadow.camera.right=l.shadow.camera.top=r*1.02;l.shadow.camera.near=1;l.shadow.camera.far=r*4+700;rs.add(l,l.target);return l})}
 setQ(q){const n=q.casc;this.q=q;this.L.forEach((l,i)=>{const on=i<n;l.castShadow=on;l.visible=i===0||on;l.shadow.mapSize.set(q.smap,q.smap);l.shadow.radius=q.ssamp;if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}l.shadow.autoUpdate=i<1;l.shadow.bias=-[.00012,.0004,.0008][i];l.shadow.normalBias=[.03,.2,.6][i]});this.f=0;const s=q.cloud;this.m.material=this.ms[s]??=mk(s)}
 // sd：太陽方向；st：{cl 雲量,ov 陰天,mie,h 高度,inside,moon,day}
 update(sd,st,cam,off,dt){const u=U;this.f=(this.f||0)+1;const night=st.night;u.uS.value.copy(sd);u.uH.value=Math.max(2,st.h);u.uCl.value.set(st.cl,st.ov,0,0);u.uN2.value=st.stars;u.uOff.value.set(off.x+uTime.value*9,off.z);u.uMode.value=st.moon?2:st.inside?1:0;
  this.et-=dt;const moved=this.last.distanceTo(sd)>.012||Math.abs((this.lh||0)-st.h)>400||Math.abs((this.lm||0)-st.mie)>2e-6;
  if(moved||!this.ok){this.ok=1;this.last.copy(sd);this.lh=st.h;this.lm=st.mie;const o=[0,0,0],hx=Math.hypot(sd.x,sd.z)||1e-4;let A=[0,0,0],w=0;for(let j=0;j<NV;j++){const sy=vT(j/(NV-1)),c=Math.sqrt(1-sy*sy);for(let i=0;i<NU;i++){const a=i/(NU-1)*Math.PI;scatter(Math.cos(a)*c,sy,Math.sin(a)*c,hx,sd.y,0,Math.max(2,st.h),st.mie,o);const k=(j*NU+i);for(let q=0;q<3;q++){fl[k*3+q]=o[q];dat[k*4+q]=T.DataUtils.toHalfFloat(Math.min(1000,o[q]))}dat[k*4+3]=15360;if(sy>0){const W=sy*c;w+=W;for(let q=0;q<3;q++)A[q]+=o[q]*W}}}lut.needsUpdate=true;this.A=A.map(v=>v/w);const g=q=>{let s=0,n=0;const j=Math.round(NV*.52);for(let i=4;i<NU;i++){s+=fl[(j*NU+i)*3+q];n++}return s/n};this.Hz=[g(0),g(1),g(2)];this.et=Math.min(this.et,0)}
  const ts=sunT(sd.y,st.mie,st.h),up=T.MathUtils.smoothstep(sd.y,-.04,.06),ov=st.ov;const S=this.S??=new T.Color();S.setRGB(ts[0],ts[1],ts[2]).multiplyScalar(5.2*up);const nt=u.uNt.value.setRGB(.012,.019,.038).multiplyScalar(st.stars*(1-ov*.4));u.uSun.value.copy(S).multiplyScalar(1).add(new T.Color(.05,.07,.11).multiplyScalar(st.stars));u.uAmb.value.setRGB(this.A[0]*1.25,this.A[1]*1.2,this.A[2]*1.1).add(nt);u.uAmb.value.multiplyScalar(1+0*ov);
  const L=this.L[0];if(st.inside){L.color.setRGB(1,.95,.88);L.intensity=st.moon?6:.0001}else if(up>.02){L.color.copy(S);L.intensity=1-ov*.93}else{L.color.setRGB(.45,.6,1);L.intensity=.26*st.stars*(1-ov*.7)}
  const fA=this.fogC??=new T.Color();fA.setRGB(this.Hz[0]*.9,this.Hz[1]*.9,this.Hz[2]*.9).add(nt);const g2=(u.uSun.value.r*.1+u.uAmb.value.r*.75)*.78,g3=(u.uSun.value.g*.1+u.uAmb.value.g*.75)*.78,g4=(u.uSun.value.b*.1+u.uAmb.value.b*.75)*.78;fA.lerp(new T.Color(g2,g3,g4),ov*.92);if(st.dust>.05)fA.lerp(new T.Color(.55,.36,.17).multiplyScalar(.15+up*.9),st.dust*.9);
  u.uFlat.value.setRGB(.05,.055,.06);u.uG.value.copy(L.color).multiplyScalar(L.intensity*Math.max(.05,Math.abs(sd.y))*.075).add(u.uAmb.value.clone().multiplyScalar(.22));
  const key=st.moon?'m':st.inside?'i':'o';if(key!==this.key||(key==='o'&&this.et<=0)){this.key=key;if(key==='o'){this.et=st.fast?3:9;const o=this.rt;u.uMode.value=0;const h=u.uH.value;u.uH.value=2;this.rt=this.pm.fromScene(this.es,0,.1,100);u.uH.value=h;this.rs.environment=this.rt.texture;o?.dispose()}else this.rs.environment=key==='m'?this.moonEnv:this.inEnv}
  this.rs.environmentIntensity=st.moon?1:st.inside?.75:1.3;
  // 陰影相機：以鏡頭為中心，對齊貼圖像素避免閃爍
  const dir=this.dir??=new T.Vector3();dir.copy(sd);if(up<=.02||st.inside&&!st.moon){dir.set(-sd.x,Math.max(.3,-sd.y),-sd.z)}dir.y=Math.max(dir.y,.06);dir.normalize();
  this.L.forEach((l,i)=>{if(!l.visible)return;if(this.q?.taa)l.shadow.radius=this.q.ssamp+(this.f%8)/16;const r=CAS[i],px=r*2.04/l.shadow.mapSize.x;if(i&&!st.force){const per=i===1?3:11;if(this.f%per!==i&&this.f>4)return;l.shadow.needsUpdate=true}const c=cam;const ax=new T.Vector3().crossVectors(new T.Vector3(0,1,0),dir).normalize(),ay=new T.Vector3().crossVectors(dir,ax);let a=c.dot(ax),b=c.dot(ay);const e=c.dot(dir);a=Math.round(a/px)*px;b=Math.round(b/px)*px;l.target.position.set(0,0,0).addScaledVector(ax,a).addScaledVector(ay,b).addScaledVector(dir,e);l.position.copy(l.target.position).addScaledVector(dir,r*2+350);l.target.updateMatrixWorld();l.updateMatrixWorld()});if(st.force)this.L.forEach(l=>l.shadow.needsUpdate=true);
  this.L[1].color.copy(L.color);this.lum=u.uAmb.value.g+L.color.g*L.intensity*Math.max(.08,Math.abs(sd.y))*.32;return{up,night}}}
