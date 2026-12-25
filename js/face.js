// 臉部跟隨：偵測臉的位置、遠近和轉向，讓視角跟著動。只在這台裝置上辨識
import{H,open,close}from'./hand.js';
const V='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',MODEL='https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
// x 右為正、y 上為正（單位：臉寬），z 靠近為正，yaw 右轉為正，pit 抬頭為正（弧度）
export const F={on:0,seen:0,raw:null,x:0,y:0,z:0,yaw:0,pit:0};let fd=null,nx=0,lastV=-1,tL=0,base=null,bN=0,want={x:0,y:0,z:0,yaw:0,pit:0},sm=null,tp=0;const cl=(v,m)=>Math.max(-m,Math.min(m,v)),KS=['x','y','z','yaw','pit'];
export async function start(say=()=>{}){if(F.on)return;await open(say);H.keep=1;if(!fd){say('下載臉部模型');try{const m=await import(V+'/vision_bundle.mjs'),fs=await m.FilesetResolver.forVisionTasks(V+'/wasm'),o=d=>({baseOptions:{modelAssetPath:MODEL,delegate:d},runningMode:'VIDEO',minDetectionConfidence:.55});try{fd=await m.FaceDetector.createFromOptions(fs,o('GPU'))}catch{fd=await m.FaceDetector.createFromOptions(fs,o('CPU'))}try{fd.detectForVideo(H.video,performance.now())}catch{}}catch(e){fd=null;stop();throw Error('臉部模型下載失敗，檢查網路後再試一次')}}F.on=1;lastV=-1;center()}
export function stop(){F.on=0;F.seen=0;F.raw=null;H.keep=0;for(const k of KS)want[k]=0;if(!H.on)close()}
export function center(){base=null;bN=0;sm=null}
// 盡量和手勢錯開，但等超過 45 毫秒就一定做；每秒最多約 18 次
export function step(now,busy){if(!F.on||!fd||now<nx||busy&&now<nx+45)return;const v=H.video;if(v.readyState<2||v.currentTime===lastV)return;lastV=v.currentTime;const t=performance.now();let r;try{r=fd.detectForVideo(v,now)}catch{return}nx=now+Math.max(50,Math.min(140,(performance.now()-t)*3));const w=v.videoWidth,h=v.videoHeight;feed(r.detections.map(d=>({w:d.boundingBox.width/h,k:d.keypoints.map(p=>[(1-p.x)*w/h,p.y])})),now/1000)}
// L：每張臉 {w 臉寬, k 六點[右眼 左眼 鼻 嘴 右耳 左耳]}，座標已鏡像、以畫面高為 1
export function measure(d){const[e1,e2,n]=d.k,mx=(e1[0]+e2[0])/2,my=(e1[1]+e2[1])/2,ex=e2[0]-e1[0],ey=e2[1]-e1[1],s=ex<0?-1:1,L=Math.hypot(ex,ey)||.01,c=s*ex/L,q=s*ey/L,nx=n[0]-mx,ny=n[1]-my;return{x:mx,y:my,w:d.w,yaw:Math.atan((nx*c+ny*q)/d.w*3.4),pit:-(ny*c-nx*q)/d.w*2.2}}
export function feed(L,t){const dt=Math.min(.25,Math.max(.01,t-tL));tL=t;if(!L.length){F.seen+=0;F.lost=(F.lost||0)+dt;if(F.lost>.5){F.raw=null;for(const k of KS)want[k]=0}return}
 const M=L.map(measure);let m=M[0];if(M.length>1){const f=F.raw&&sm?q=>-Math.hypot(q.x-sm.x,q.y-sm.y):q=>q.w;m=M.reduce((a,b)=>f(b)>f(a)?b:a)}F.raw=L[M.indexOf(m)];const back=(F.lost||0)>1;F.lost=0;
 if(!sm||back)sm={...m};else for(const k of['x','y','w','yaw','pit']){const g=k==='yaw'||k==='pit',e=Math.abs(m[k]-sm[k])/(g?1:m.w),a=1-Math.exp(-dt*(g?4.5+Math.max(0,e-.05)*110:5+e/dt*16));sm[k]+=(m[k]-sm[k])*a}
 if(!base)base={...sm};bN+=dt;const r=1-Math.exp(-dt/(bN<.8?.25:30));for(const k in base)base[k]+=(sm[k]-base[k])*r;F.seen=1;
 const dz=(v,d)=>Math.abs(v)<d?0:v-Math.sign(v)*d;want.x=cl(dz((sm.x-base.x)/base.w,.03),1.5);want.y=cl(dz((base.y-sm.y)/base.w,.03),1);want.z=cl(dz(sm.w/base.w-1,.04),.6);want.yaw=cl(dz(sm.yaw-base.yaw,.04),.7);want.pit=cl(dz(sm.pit-base.pit,.04),.5)}
// 每格平滑；k 是強度
export function ease(k){const n=performance.now(),dt=Math.min(.1,(n-tp)/1000);tp=n;const a=1-Math.exp(-dt*(F.raw?13:3));for(const q of KS)F[q]+=(want[q]*k-F[q])*a;return F}
