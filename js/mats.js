// 高畫質材質：PBR 材質陣列、真實窗戶（室內視差）、三層陰影、雨雪、螢幕空間反射
import*as T from'./three.module.min.js';
export const uNight={value:0},uTime={value:0},uWx={value:new T.Vector4()}; // 濕、雪、閃電、室內
export const LAY=['plaster','concrete','brick','asphalt','paving','grass','dirt','sand','rock','snow','wood','metal','roof','bark','fabric','stone','gravel','corru','paint','marble','litter','skin','leather','carpet'];
export const ML=Object.fromEntries(LAY.map((k,i)=>[k,i]));
const TS=[2.5,4,2,4,4,2,2.5,4,8,8,2,2,4,1,.25,5,2,2.5,2,4,2.5,.05,.5,2];
const blank=(c)=>{const t=new T.DataArrayTexture(new Uint8Array(24*4).map((_,i)=>c[i&3]),1,1,24);t.needsUpdate=true;return t};
export const uC={value:blank([128,128,128,255])},uN={value:blank([128,128,200,255])};
export const uPrev={value:null},uPrevD={value:null},uSSR={value:0},uProj={value:new T.Matrix4()},uProjI={value:new T.Matrix4()};
export async function loadTex(size,R,pr=()=>{}){const an=Math.min(size>600?16:4,R.capabilities.getMaxAnisotropy());let k=0;for(const[u,f,srgb]of[[uC,'tc',0],[uN,'tn',0]]){const b=await(await fetch(`data/${f}${Math.max(512,size)}.webp`)).blob(),im=await createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}),c=document.createElement('canvas');c.width=c.height=size;const W=Math.max(512,size),x=c.getContext('2d',{willReadFrequently:true}),d=new Uint8Array(size*size*4*24);for(let i=0;i<24;i++){x.drawImage(im,(i%4)*W,Math.floor(i/4)*W,W,W,0,0,size,size);d.set(x.getImageData(0,0,size,size).data,i*size*size*4)}im.close();
  const t=new T.DataArrayTexture(d,size,size,24);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=an;t.needsUpdate=true;t.onUpdate=()=>{t.image.data=null;t.onUpdate=null};u.value.dispose();u.value=t;pr(++k/2)}}
// ── 全域著色器修改 ──
const C=T.ShaderChunk;
C.project_vertex=C.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;',`if(projectionMatrix[2][3]!=0.){vec3 cvU=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;vec3 cvH=mvPosition.xyz-cvU*dot(mvPosition.xyz,cvU);mvPosition.xyz-=cvU*dot(cvH,cvH)*${(1/64000).toFixed(10)};}gl_Position = projectionMatrix * mvPosition;`);
// 三層串接陰影：柔邊取樣數藏在 shadowRadius，16 以上加遮擋距離搜尋（越遠越柔）
export const CAS=[26,120,620];const F1=v=>v.toFixed(2);
C.shadowmap_pars_fragment+=`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
float csmT(sampler2D m,vec3 c,vec2 sz,float q,float soft){if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))||c.z>1.)return 1.;float n=q<6.?5.:q<12.?9.:16.,a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+fract(q)*2.),s=0.,r=soft;q=floor(q);
 if(q>12.){float bd=0.,bn=0.;for(float i=0.;i<8.;i++){float t=i*2.4+a,l=sqrt((i+.5)/8.)*9.;float z=unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*l/sz));if(z<c.z){bd+=c.z-z;bn+=1.;}}if(bn<.5)return 1.;r=clamp(bd/bn*soft*900.,1.1,9.);}
 for(float i=0.;i<n;i++){float t=i*2.4+a,l=sqrt((i+.5)/n)*r;s+=step(c.z,unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*l/sz)));}return s/n;}
#endif`;
{const s=C.lights_fragment_begin,a=s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'),b=s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');if(a<0||b<0)console.warn('lights chunk');
C.lights_fragment_begin=s.slice(0,a)+`#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 {DirectionalLight dL=directionalLights[0];getDirectionalLightInfo(dL,directLight);
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
 if(receiveShadow){float dd=length(vViewPosition),sh=1.;
  #define CSM(i,sf) csmT(directionalShadowMap[i],vDirectionalShadowCoord[i].xyz/vDirectionalShadowCoord[i].w+vec3(0.,0.,directionalLightShadows[i].shadowBias),directionalLightShadows[i].shadowMapSize,directionalLightShadows[i].shadowRadius,sf)
  if(dd<${F1(CAS[0])})sh=CSM(0,2.2);
  #if NUM_DIR_LIGHT_SHADOWS>1
  if(dd>${F1(CAS[0]*.8)}&&dd<${F1(CAS[1])}){float s1=CSM(1,1.6);sh=mix(sh,s1,smoothstep(${F1(CAS[0]*.8)},${F1(CAS[0])},dd));}
  #endif
  #if NUM_DIR_LIGHT_SHADOWS>2
  if(dd>${F1(CAS[1]*.8)}&&dd<${F1(CAS[2])}){float s1=CSM(2,1.3);sh=mix(sh,s1,smoothstep(${F1(CAS[1]*.8)},${F1(CAS[1])},dd));}
  #endif
  sh=mix(sh,1.,smoothstep(NUM_DIR_LIGHT_SHADOWS>2?${F1(CAS[2]*.8)}:NUM_DIR_LIGHT_SHADOWS>1?${F1(CAS[1]*.8)}:${F1(CAS[0]*.8)},NUM_DIR_LIGHT_SHADOWS>2?${F1(CAS[2])}:NUM_DIR_LIGHT_SHADOWS>1?${F1(CAS[1])}:${F1(CAS[0])},dd));directLight.color*=sh;}
 #endif
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
`+s.slice(b)}
// 大氣透視：遠方融進天空，靠太陽方向偏暖
export const fogS={value:new T.Vector4(0,1,0,0)},fogSC={value:new T.Color(0,0,0)};
C.fog_fragment=`#ifdef USE_FOG
 float fD=max(0.,vFogDepth-fogNear)/max(1.,fogFar-fogNear);float fogFactor=1.-exp(-2.6*pow(fD,1.25));
 #ifdef FOG_EXP2
 fogFactor=0.;
 #endif
 vec3 fgC=fogColor;
 #if defined(STANDARD) && NUM_DIR_LIGHTS>0
 float fgs=max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction));fgC+=directionalLights[0].color*(.012*fgs*fgs+.05*pow(fgs,12.));
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fgC,clamp(fogFactor,0.,1.));
#endif`;
export const SSRF=`uniform sampler2D uPrev,uPrevD;uniform float uSSR;uniform mat4 uProj,uProjI;
vec4 ssr(vec3 P,vec3 Rd,float jit){if(uSSR<.5||Rd.z>.3)return vec4(0.);float st=.35+length(P)*.02,t=st*(.3+jit);int N=uSSR>1.5?36:20;for(int i=0;i<N;i++){vec3 q=P+Rd*t;vec4 c=uProj*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(c.w<0.||u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=texture2D(uPrevD,u).x*2.-1.;float vz=uProj[3][2]/(z+uProj[2][2]);float d=-q.z-vz;if(d>0.&&d<st*1.8+.4&&vz<9000.){vec2 e=smoothstep(vec2(0.),vec2(.12),u)*(1.-smoothstep(vec2(.88),vec2(1.),u));return vec4(min(texture2D(uPrev,u).rgb,vec3(20.)),e.x*e.y*(1.-float(i)/float(N)*.5));}st*=1.16;t+=st;}return vec4(0.);}
`;
const bind=s=>{Object.assign(s.uniforms,{uNight,uTime,uWx,uC,uN,uPrev,uPrevD,uSSR,uProj,uProjI})};
const HEAD=`precision highp sampler2DArray;uniform sampler2DArray uC,uN;uniform float uNight,uTime;uniform vec4 uWx;uniform mat3 normalMatrix;varying vec3 vON,vOP;
const float TS[24]=float[24](${TS.map(v=>v.toFixed(3)).join(',')});
float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float bx(vec2 f,vec2 a,vec2 b,vec2 w){vec2 q=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));return q.x*q.y;}
vec3 gE=vec3(0.),gN;float gR=.8,gM=0.,gSS=0.;
void prj(vec3 n,out vec2 uv,out vec3 t,out vec3 b){vec3 a=abs(n);if(a.y>.7){uv=vOP.xz;t=vec3(1.,0.,0.);b=vec3(0.,0.,1.);}else if(a.x>a.z){uv=vOP.zy;t=vec3(0.,0.,1.);b=vec3(0.,1.,0.);}else{uv=vOP.xy;t=vec3(1.,0.,0.);b=vec3(0.,1.,0.);}}
void wet(vec3 n,inout vec3 col){float up=smoothstep(.55,.9,n.y);if(uWx.x>.02){float pd=smoothstep(.5,.62,texture(uC,vec3(vOP.xz/27.,0.)).r+.06*texture(uC,vec3(vOP.xz/7.,1.)).r)*up*uWx.x;col*=mix(1.,.55,uWx.x*(.45+.55*up));gR=mix(gR,mix(gR*.55,.04,pd),uWx.x);gN=normalize(mix(gN,n,pd));gSS=max(gSS,pd);
  if(pd>.1){vec2 q=vOP.xz*3.,c=floor(q);vec2 f=fract(q)-.5;float r=hh(c),tt=fract(uTime*(.7+r)+r*7.),d=length(f)-tt*.5;gN=normalize(gN+vec3(f.x,0.,f.y)*sin(d*60.)*exp(-abs(d)*22.)*(1.-tt)*1.4*uWx.x);}}
 if(uWx.y>.02){float s=smoothstep(.35,.75,n.y)*uWx.y;s=clamp(s*1.7-texture(uC,vec3(vOP.xz/5.,8.)).r*.9*(1.-s*.6),0.,1.);vec3 sc=texture(uC,vec3(vOP.xz/6.,9.)).rgb*1.72;col=mix(col,sc,s);gR=mix(gR,.6,s);gM*=1.-s;gN=normalize(mix(gN,n+(texture(uN,vec3(vOP.xz/6.,9.)).xzy*2.-1.)*vec3(1.,0.,1.)*.4,s));}}
`;
const SOFT=`vec3 sat(vec3 c,float k){float l=dot(c,vec3(.3,.59,.11));return mix(vec3(l),c,k);}\n`;
function patch(m,o){m.onBeforeCompile=s=>{bind(s);s.vertexShader=(o.va||'')+'varying vec3 vON,vOP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvON=normal;vOP=position;'+(o.vb||''));
  s.fragmentShader=(o.fa||'')+s.fragmentShader.replace('#include <common>','#include <common>\n'+HEAD+SOFT+SSRF+(o.fc||'')).replace('#include <color_fragment>','#include <color_fragment>\n'+o.col).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(gR,.03,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=gM;').replace('#include <normal_fragment_maps>','normal=normalize(normalMatrix*gN)*(gl_FrontFacing?1.:FF);'.replace('FF',m.side===T.DoubleSide?'-1.':'1.')).replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gE;')
  .replace('#include <opaque_fragment>',`if(gSS>.05&&uSSR>9.){vec3 vP=-vViewPosition,vR=reflect(normalize(vP),normal);vec4 q=ssr(vP,vR,hh(gl_FragCoord.xy));float F=.04+.96*pow(1.-max(0.,dot(normalize(vViewPosition),normal)),5.);outgoingLight=mix(outgoingLight,outgoingLight*.35+q.rgb*max(F,gM*.5),q.a*gSS*clamp(F*5.+.25,0.,1.));}\n#include <opaque_fragment>`)};m.customProgramCacheKey=()=>o.key;return m}
// 建築與街道
const FACADE=`
 vec3 N0=normalize(vON);vec2 uv;vec3 tt,bb;prj(N0,uv,tt,bb);int L=int(vM.x+.5);float ts=TS[L];
 vec3 base=sat(diffuseColor.rgb,.82)*.86;vec3 tc=texture(uC,vec3(uv/ts,float(L))).rgb*2.,tn=texture(uN,vec3(uv/ts,float(L))).rgb;float mc=texture(uC,vec3(uv/31.,1.)).r*2.;
 if(L==5)base=sat(base,.7)*vec3(.72,.62,.72);if(L==3)base*=1.35;diffuseColor.rgb=base*tc*mix(1.,mc,.35);gR=tn.z;vec2 nn=(tn.xy*2.-1.);gN=normalize(N0+tt*nn.x+bb*nn.y);gM=(L==11||L==17)?.75:0.;if(L==18)gR=.38;
 float st=floor(vw.z+.5);
 if(st>.5&&st<3.5){vec2 sz=st<1.5?vec2(3.2,3.4):st<2.5?vec2(2.2,3.6):vec2(4.4,3.2),p=vw.xy/sz,f=fract(p),c=floor(p),w=min(fwidth(p),vec2(.5));float far=smoothstep(.3,.7,max(w.x,w.y)),sd=floor(vw.w*64.+.5)*3.;
  vec2 a=st<1.5?vec2(.2,.2):st<2.5?vec2(.03,.1):vec2(.24,.26),b=st<1.5?vec2(.8,.84):st<2.5?vec2(.97,.95):vec2(.76,.8);float m=mix(bx(f,a,b,w*.5),(b.x-a.x)*(b.y-a.y),far),r=hh(c+sd),r2=hh(c*1.7+sd+3.1);
  float fo=bx(f,a-vec2(.035,.03),b+vec2(.035,.03),w*.5)*(1.-far),fr=max(0.,fo-m);
  // 樓板線腳、窗台、窗框陰影
  float led=(1.-smoothstep(.0,.05+w.y,abs(f.y-.035)))*(1.-far);if(st<1.5||st>2.5){diffuseColor.rgb*=1.+.10*led;gN=normalize(gN+vec3(0.,1.,0.)*(smoothstep(.03,.07,f.y)*(1.-smoothstep(.07,.11,f.y)))*.8*(1.-far));diffuseColor.rgb*=1.-.28*(1.-smoothstep(0.,.05,a.y-.03-f.y))*step(f.y,a.y-.03)*bx(f,vec2(a.x-.05,0.),vec2(b.x+.05,1.),w)*(1.-far);}
  float mull=st<1.5?1.-smoothstep(.006,.012+w.x*.5,abs(f.x-.5)):st<2.5?1.-smoothstep(.008,.014+w.y*.5,abs(f.y-.3)):max(1.-smoothstep(.006,.012+w.x*.5,abs(f.x-.5)),1.-smoothstep(.008,.014+w.y*.5,abs(f.y-.53)));mull*=(1.-far)*step(.001,m);
  vec3 vd=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz);vec3 Tf=cross(vec3(0.,1.,0.),N0);vec3 rd=vec3(dot(vd,Tf),vd.y,max(.02,-dot(vd,N0)));vec3 ro=vec3(f*sz,0.);
  // 玻璃內縮
  float rc=.14;ro.xy+=rd.xy/rd.z*rc;vec2 q0=ro.xy/sz;float inw=mix(bx(q0,a,b,w*.5),1.,far);
  float D=3.2+2.5*r2;vec3 lim=vec3(rd.x>0.?sz.x:0.,rd.y>0.?sz.y:0.,D);vec3 tq=(lim-ro)/rd;float t=min(min(tq.x,tq.y),tq.z);vec3 h=ro+rd*t;vec3 wl=mix(vec3(.78,.73,.64),vec3(.6,.68,.72),r2);vec3 ic;
  if(t==tq.z){ic=wl*(.9+.1*step(.5,fract(h.x*1.3)));float px=bx(h.xy/sz,vec2(.3,.42),vec2(.62,.72),vec2(.004));ic=mix(ic,mix(vec3(.5,.25,.15),vec3(.15,.3,.45),r),px);float dr=bx(h.xy/sz,vec2(.72,0.),vec2(.92,.62),vec2(.004));ic=mix(ic,vec3(.32,.22,.15),dr);}
  else if(t==tq.y)ic=rd.y>0.?mix(vec3(.85),vec3(3.),bx(vec2(h.x/sz.x,h.z/D),vec2(.35,.3),vec2(.65,.7),vec2(.02))*step(.3,uNight)):mix(vec3(.42,.3,.2),vec3(.5,.48,.45),step(.5,r));else ic=wl*.82;
  float tk=(1.5+r)/rd.z;vec3 k=ro+rd*tk;if(tk<t&&k.y<.95&&abs(k.x-sz.x*(.3+.4*r2))<sz.x*.22)ic=mix(vec3(.35,.22,.13),vec3(.2,.22,.26),r)*(.6+.5*k.y);
  float cu=step(.62,r2)*(1.-far);float cx=abs(f.x-.5)/(b.x-.5);float cur=cu*smoothstep(.45+.35*r,.5+.35*r,cx);float bl=step(.8,r)*(1.-far)*step(1.-(.35+.5*r2)*(b.y-a.y)-.18,f.y);
  vec3 cc=mix(vec3(.75,.7,.62),vec3(.5,.3,.25),step(.85,r2))*(.72+.28*sin(f.x*120.*(st>2.5?1.4:1.)));ic=mix(ic,cc,cur);ic=mix(ic,vec3(.8,.79,.74)*(.7+.3*step(.4,fract(f.y*sz.y*14.))),bl);
  ic=mix(ic,vec3(.45,.42,.38),far*.7);float lit=step(st>2.5?.42:.55,hh(c+sd+9.))*uNight;vec3 lc=mix(vec3(1.,.72,.42),vec3(.82,.92,1.),step(.8,r));
  vec3 inn=ic*(.10*(1.-uNight)*exp(-h.z*.18)+lit*lc*.55*exp(-h.z*.06));
  float gm=m*inw*(1.-mull);vec3 gc=st<2.5&&st>1.5?mix(vec3(.10,.15,.18),base*.5,.4):vec3(.05,.06,.065);
  vec3 fcol=mix(vec3(.82,.8,.76),vec3(.16,.17,.18),step(.5,hh(vec2(sd,1.)))*step(st,2.5));
  diffuseColor.rgb=mix(diffuseColor.rgb,fcol,clamp(fr+m*max(1.-inw,mull),0.,1.)*.95);diffuseColor.rgb=mix(diffuseColor.rgb,gc,gm);gR=mix(gR,.04+.05*r,gm);gR=mix(gR,.45,clamp(fr,0.,1.));gM=mix(gM,st<2.5&&st>1.5?.72:.35,gm);
  vec2 wv=(vec2(hh(c+sd+5.),hh(c+sd+6.))-.5)*.012;gN=normalize(mix(gN,N0+tt*wv.x+bb*wv.y,gm));gE=inn*gm;gSS=gm*(1.-far)*.7;diffuseColor.rgb*=1.-.45*m*(1.-inw);}
 else if(st>3.5&&st<4.5){gE=base*(.9+uNight*2.6);diffuseColor.rgb*=.4;gR=.4;}
 else if(st>4.5&&st<5.5){gE=base*(.5+.5*sin(uTime*3.+vw.x*1.3+vw.y))*(1.4+uNight*4.);diffuseColor.rgb*=.4;}
 if(st<.5||st>3.5||N0.y>.5)wet(N0,diffuseColor.rgb);else if(uWx.x>.02){diffuseColor.rgb*=1.-.3*uWx.x;gR*=1.-.3*uWx.x;}
`;
export const mat=patch(new T.MeshStandardMaterial({vertexColors:true}),{key:'world',va:'attribute vec4 aw;attribute float mi;varying vec4 vw;varying vec2 vM;\n',vb:'vw=aw;vM=vec2(mi,0.);',fa:'varying vec4 vw;varying vec2 vM;\n',col:FACADE});
// 近處地形：草、岩、沙、雪、土依坡度與氣候混合
const GR=`
 vec3 N0=normalize(vON);vec4 w=vG;float rest=max(0.,1.-dot(w,vec4(1.)));vec2 p=vOP.xz;vec3 col=vec3(0.);vec3 n=vec3(0.);float r=0.;vec3 tint=sat(diffuseColor.rgb,.62);float mc=1.+(texture(uC,vec3(p/37.,14.)).r*2.-1.)*1.6;
 #define LY(W,l,s,k) if(W>.01){vec3 c=texture(uC,vec3(p/s,l)).rgb*2.,c2=texture(uC,vec3(p.yx/(s*5.3),l)).rgb*2.,m=texture(uN,vec3(p/s,l)).rgb;col+=W*k*mix(c,c*c2,.55);n.xz+=W*(m.xy*2.-1.);r+=W*m.z;}
 LY(w.x,5.,2.,tint*vec3(.62,.52,.62))LY(w.z,7.,4.,tint*.78)LY(w.w,9.,8.,vec3(.86,.89,.93))LY(rest,float(vL),2.5,tint*.72)
 if(w.y>.01){vec2 uv;vec3 t,b;prj(N0,uv,t,b);vec3 c=texture(uC,vec3(uv/8.,8.)).rgb*2.,c2=texture(uC,vec3(uv/29.,8.)).rgb*2.,m=texture(uN,vec3(uv/8.,8.)).rgb;vec2 q=m.xy*2.-1.;col+=w.y*tint*.75*c*mix(vec3(1.),c2,.6);n+=w.y*(t*q.x+b*q.y)*1.5;r+=w.y*m.z;}
 diffuseColor.rgb=col*mix(1.,mc,.5);gR=r;gN=normalize(N0+n);wet(N0,diffuseColor.rgb);
`;
export const ground=patch(new T.MeshStandardMaterial({vertexColors:true}),{key:'ground',va:'attribute vec4 gw;attribute float gl2;varying vec4 vG;varying float vL;\n',vb:'vG=gw;vL=gl2;',fa:'varying vec4 vG;varying float vL;\n',col:GR});
export const farMat=patch(new T.MeshStandardMaterial({vertexColors:true}),{key:'far',col:`vec3 N0=normalize(vON);float a=texture(uC,vec3(vOP.xz/260.,1.)).r*2.,b=texture(uC,vec3(vOP.xz/61.,8.)).g*2.,sl=smoothstep(.25,.6,1.-N0.y);diffuseColor.rgb=sat(diffuseColor.rgb,.6)*.55*a*mix(1.,b,.35+.5*sl);gR=.95;vec3 m=texture(uN,vec3(vOP.xz/140.,8.)).xyz;gN=normalize(N0+vec3(m.x-.5,0.,m.y-.5)*(.6+2.*sl));wet(N0,diffuseColor.rgb);`});
// 通用零件（道具、特效、怪物）
export const prop=patch(new T.MeshStandardMaterial({vertexColors:true}),{key:'prop',vb:'\n#ifdef USE_INSTANCING\nvOP=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));\n#endif\n',col:`vec3 N0=normalize(vON);vec2 uv;vec3 t,b;prj(N0,uv,t,b);float g=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));float L=g<.06?11.:14.;vec3 m=texture(uN,vec3(uv/.6,L)).rgb;diffuseColor.rgb=sat(diffuseColor.rgb,.85)*.85*mix(vec3(1.),texture(uC,vec3(uv/.6,L)).rgb*2.,.6);gR=g<.06?.42:.6;gM=g<.06?.35:0.;vec2 q=m.xy*2.-1.;gN=normalize(N0+(t*q.x+b*q.y)*.6);`});
// 玩具感零件：依頂點上的材質編號取布料、木頭、金屬、烤漆、皮膚…；30 拋光金屬 31 亮面烤漆 32 皮膚 33 發光
export const toy=patch(new T.MeshStandardMaterial({vertexColors:true}),{key:'toy',va:'attribute float mi;varying float vMi;\n',fa:'varying float vMi;\n',vb:`vMi=mi;
#ifdef USE_INSTANCING
vON=normalize(mat3(instanceMatrix)*normal);vOP=mat3(instanceMatrix)*position;
#endif
`,col:`vec3 N0=normalize(vON);vec2 uv;vec3 t,b;prj(N0,uv,t,b);int c=int(vMi+.5),L=c==30?11:c==31?18:c==32?21:c==33?18:c;float ts=c==32?.35:c==14?.4:c==5?1.3:TS[L]*.7;
vec3 tc=texture(uC,vec3(uv/ts,float(L))).rgb*2.,m=texture(uN,vec3(uv/ts,float(L))).rgb;float k=c==30?.25:c==31||c==33?.3:c==32?.35:.75;diffuseColor.rgb*=mix(vec3(1.),tc,k)*mix(1.,texture(uC,vec3(uv/9.,1.)).r*2.,.22)*.92;gR=m.z;gM=0.;
if(c==30){gR=.2+.25*m.z;gM=1.;diffuseColor.rgb*=1.25;}else if(c==31)gR=.2+.2*m.z;else if(c==32)gR=.45+.2*m.z;else if(c==11){gM=.8;gR=.25+.4*m.z;}else if(c==18)gR=.3+.3*m.z;else if(c==33)gE=diffuseColor.rgb*3.;
vec2 q=m.xy*2.-1.;gN=normalize(N0+(t*q.x+b*q.y)*(c==32||c==31?.35:.85));
#ifdef TERR_WET
wet(N0,diffuseColor.rgb);
#else
if(uWx.x>.02){diffuseColor.rgb*=1.-.25*uWx.x*(1.-gM);gR=mix(gR,gR*.5,uWx.x);}
#endif
`});
export const glow=new T.MeshBasicMaterial({vertexColors:true});glow.color.setScalar(2.2);
// ── 水 ──
export const uHm={value:null},uSl={value:0};export function waterMat(){const m=new T.MeshStandardMaterial({color:0x0b3a4c,transparent:true,roughness:.05,metalness:0});const uO={value:new T.Vector2()};m.userData.uO=uO;
 m.onBeforeCompile=s=>{bind(s);s.uniforms.uO=uO;s.uniforms.uHm=uHm;s.uniforms.uSl=uSl;s.vertexShader='varying vec2 vq;uniform vec2 uO;uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vq=position.xz+uO;float dd=length(position.xz),am=(1.-smoothstep(60.,420.,dd));transformed.y+=am*(.16*sin(vq.x*.21+uTime*1.1)+.12*sin(vq.y*.27-uTime*1.3+vq.x*.09)+.07*sin((vq.x+vq.y)*.6+uTime*2.));`);
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
precision highp sampler2DArray;uniform sampler2DArray uN,uC;uniform sampler2D uHm;uniform float uSl;uniform float uTime;uniform vec4 uWx;uniform mat3 normalMatrix;varying vec2 vq;float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}\n`+SSRF+`vec3 wn(vec2 p,float l){return texture(uN,vec3(p,l)).xyz*2.-1.;}float gF=0.;`)
 .replace('#include <color_fragment>',`#include <color_fragment>
 float dv=length(vViewPosition);vec3 a=wn(vq/23.+uTime*vec2(.016,.011),9.),b=wn(vq/9.-uTime*vec2(.02,-.023),0.),c=wn(vq/3.1+uTime*vec2(.05,.03),9.),d=wn(vq/97.+uTime*.004,8.);float k=1./(1.+dv*.0035);
 vec3 gN=normalize(vec3((a.x*1.7+b.x*.55*k+c.x*.9*k+d.x*.5)*.5,1.,(a.y*1.7+b.y*.55*k+c.y*.9*k+d.y*.5)*.5)*vec3(.7+.6*uWx.x,1.,.7+.6*uWx.x));
 vec2 su=gl_FragCoord.xy/vec2(textureSize(uPrevD,0));float dep=max(abs(vq.x),abs(vq.y))>178.?12.:uSl-(texture2D(uHm,(vq+180.)/360.).r*20.-10.);if(false){float z=texture2D(uPrevD,su).x*2.-1.;float vz=uProj[3][2]/(z+uProj[2][2]);dep=max(0.,vz+(-vViewPosition).z*1.);dep=vz-vViewPosition.z;if(dep<.0)dep=30.;}
 float fm=texture(uC,vec3(vq/6.+uTime*.02,16.)).r*texture(uC,vec3(vq/14.-uTime*.01,8.)).r*4.;gF=0.;float cr=smoothstep(.92,1.,sin(vq.x*.21+uTime*1.1)*.5+sin(vq.y*.27-uTime*1.3+vq.x*.09)*.5+fm*.18-.1)*(.25+uWx.x)*k;gF=max(gF,cr*.5);
 gF=max(gF,smoothstep(1.1,.05,dep+sin(uTime*1.2+fm*5.)*.3)*smoothstep(.25,.9,fm+.35)*.9);diffuseColor.rgb=mix(vec3(.07,.36,.36),vec3(.006,.07,.12),smoothstep(0.,7.,dep));diffuseColor.a=.93;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85),gF);`)
 .replace('#include <envmap_physical_pars_fragment>',T.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );','reflectVec = inverseTransformDirection( reflectVec, viewMatrix );reflectVec.y=abs(reflectVec.y)+.015;'))
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.05+min(.22,dv*.00012),.8,gF);').replace('#include <normal_fragment_maps>','normal=normalize(normalMatrix*gN);{vec3 V_=normalize(vViewPosition);float nv=dot(normal,V_),lo=.1;if(nv<lo*2.){float t=max(nv+lo,0.);float w=lo+t*t/(12.*lo);normal=normalize(normal+V_*(max(w,nv)-nv));}}')
 .replace('#include <opaque_fragment>',`float F=.02+.98*pow(1.-max(0.,dot(normalize(vViewPosition),normal)),5.);if(uSSR>.5){vec3 vP=-vViewPosition;vec3 rn=normalize(normalMatrix*normalize(gN*vec3(.45,1.,.45)));vec4 q=ssr(vP,reflect(normalize(vP),rn),hh(gl_FragCoord.xy));outgoingLight=mix(outgoingLight,outgoingLight*(1.-F)*.7+q.rgb*F,q.a*(1.-gF));}diffuseColor.a=mix(.72,1.,clamp(F*2.+gF+smoothstep(0.,6.,dep)*.9,0.,1.));\n#include <opaque_fragment>`)};m.customProgramCacheKey=()=>'water';return m}
// ── 顏色 → 材質 ──
const MM={asphalt:[0x45464c,0x4a4b50,0x3a3c42,0x50525a],paving:[0xa8a49c],concrete:[0xc8c4bc,0x9a9a94,0x8a8a86,0x9a9c98,0x8a8e88,0xa8a49c,0x6a6e74,0x7a7a78,0xb8b2a4,0xc8c4bc],grass:[0x6aa850,0x8fae6a,0x5aa84a],wood:[0x9a6a3a,0x7a5434,0x8a5a2a,0xb07840,0x7a4a2a,0x6a4a30,0x8a5a34,0x5a3a22,0x6a3a22,0xb08050,0x8a6a4a,0xc8a070,0x7a4a2a,0xa8703a],metal:[0x4a5058,0x8a9098,0xd0d4d8,0x3a3e44,0xc8ccd0,0x9aa0a4,0x8a8e94,0x4a4e54,0x6a7078,0xb8bcc0,0x9ab0b8],stone:[0xc8c0b0,0xb0a890,0xc8bca8,0xd8ccb0,0xe8dcc0,0xd8d0c0,0xf0e8d8,0xe8d8b8,0x9a948a,0xd8d4c8],roof:[0xa84a34,0x5a4a42,0x7a5a3a,0x4a5a64,0x8a3a2a,0x4a5a54,0x4a6a5a,0x7a4a2a,0x6a4a3a],sand:[0xc8b890],gravel:[0x8a8680,0x5a5a5a],rock:[0xc09060],corru:[0x7a7e80],paint:[0xe8b830,0xe8e8e4,0xf0f0ec],dirt:[0x7a5434]};
const M0=new Map();for(const k in MM)for(const c of MM[k])if(!M0.has(c))M0.set(c,ML[k]);
export function mid(c,kind,st){if(st>3.5)return ML.paint;if(kind==='gable'||kind==='pyr')return M0.get(c)??ML.roof;if(kind==='rock')return ML.rock;if(kind==='beam')return M0.get(c)??ML.metal;const m=M0.get(c);if(st>.5){if(m===ML.stone)return m;const r=c>>16,g=c>>8&255,b=c&255,mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(r>g*1.35&&r>b*1.5&&mx-mn>50)return ML.brick;return mx-mn<26?ML.concrete:ML.plaster}if(m!==undefined)return m;const r=c>>16,g=c>>8&255,b=c&255,d=Math.max(r,g,b)-Math.min(r,g,b);return d>110?ML.paint:d<14&&r<70?ML.metal:ML.plaster}
