// 多人：房主開房，最多 6 人。一起闖關時怪由房主計算；對戰時每個人自己判定有沒有被打中
import{G,SP,UPS,cfg,save,clamp,lerp,rnd,pick}from'./core.js';import*as Gm from'./game.js';import*as W from'./world.js';import*as FX from'./fx.js';import*as Net from'./net.js';import{snd}from'./snd.js';
const P=G.P,ui=(k,e)=>Gm.hook.ui(k,e),r2=v=>Math.round(v*100)/100;
export const COL=[0x2f6a8a,0x8a2f3a,0x3a7a3f,0x9a6a1e,0x6a3f9a,0x1f8a80],MAX=6,MAXCO=4,TIME=180;
export const R={on:0,host:0,me:'h',code:'',mode:'ffa',ch:0,diff:1,lv:1,st:'lobby',pl:[]};export const cb={};
export const me=()=>R.pl.find(p=>p.id===R.me),of=id=>R.pl.find(p=>p.id===id);const bot=id=>id?.[0]==='b';
// ── 房間 ──
const clean=n=>String(n||'').replace(/\s+/g,' ').trim().slice(0,8)||'訪客',upd=()=>{if(R.host)Net.all({t:'room',R:pub()});cb.room?.()},pub=()=>({code:R.code,mode:R.mode,ch:R.ch,diff:R.diff,lv:R.lv,st:R.st,pl:R.pl.map(({id,n,tm,b,rd,c,i})=>({id,n,tm,b,rd,c,i}))});
export const goal=(mode,n)=>mode==='tm'?Math.max(5,n*2+2):n>2?n+4:5;const free=()=>{for(let i=0;i<MAX;i++)if(!R.pl.some(p=>p.i===i))return i};const lessTeam=()=>R.pl.filter(p=>p.tm===0).length<=R.pl.filter(p=>p.tm===1).length?0:1;
export async function host(){const c=String(Math.floor(1000+Math.random()*9000));await Net.host(c);Object.assign(R,{on:1,host:1,me:'h',code:c,st:'lobby',ch:Math.min(R.ch,cfg.un-1),diff:cfg.diff,pl:[{id:'h',n:clean(cfg.name||'房主'),tm:0,rd:0,c:0,i:0}]});cb.room?.()}
export async function join(c){await Net.join(c);Object.assign(R,{on:1,host:0,me:'',code:c,st:'lobby',pl:[]});Net.up({t:'hi',n:clean(cfg.name)})}
export function leave(){R.on=0;R.pl=[];S=null;if(G.mp)G.mp=null;Net.close()}
export const set=o=>{if(!R.host)return;Object.assign(R,o);if(R.mode==='co')while(R.pl.length>MAXCO&&R.pl.some(p=>p.b))R.pl.splice(R.pl.findLastIndex(p=>p.b),1);upd()};
const BN=['阿火','小雷','冰棒','山風','石頭','大龍'];export function addBot(){if(!R.host||R.pl.length>=(R.mode==='co'?MAXCO:MAX))return;const u=new Set(R.pl.map(p=>p.n)),i=free();R.pl.push({id:'b'+i+Math.random().toString(36).slice(2,5),n:BN.find(n=>!u.has(n))||'電腦',tm:lessTeam(),b:1,rd:1,c:0,i});upd()}
export function delBot(id){if(R.host){const k=R.pl.findIndex(p=>p.id===id&&p.b);if(k>=0){R.pl.splice(k,1);upd()}}}
export function team(id){if(R.host){const p=of(id);if(p){p.tm^=1;upd()}}else if(id===R.me)Net.up({t:'tm'})}
export function ready(v,c){if(R.host){Object.assign(me(),{rd:v,c});upd()}else Net.up({t:'rdy',v,c})}
export const why=()=>{if(R.mode==='co'&&R.pl.length>MAXCO)return'一起闖關最多 4 人';if(R.mode!=='co'&&R.pl.length<2)return'對戰至少要 2 人，可以加電腦';if(R.mode==='tm'&&new Set(R.pl.map(p=>p.tm)).size<2)return'兩隊都要有人，點隊伍標籤可以換隊';const w=R.pl.filter(p=>!p.rd);return w.length?'等 '+w.map(p=>p.n).join('、')+' 準備':''};
export function begin(){if(!R.host||why())return;const m={t:'go',mode:R.mode,ch:R.ch,diff:R.diff,lv:R.lv,pl:pub().pl};R.st='play';upd();Net.all(m);start(m)}
export function lobby(){if(R.host){R.st='lobby';for(const p of R.pl)if(!p.b)p.rd=0;upd()}else{Net.up({t:'rdy',v:0,c:0})}G.mp=null;S=null;cb.room?.()}
// ── 傳訊：m.f 是誰做的（房主會蓋章，不能冒名）、m.to 只給一個人 ──
const send=m=>{if(!R.on)return;m.f??=R.me;if(!R.host)return Net.up(m);if(!m.to)Net.all(m);else if(m.to==='h'||bot(m.to))recv(m);else Net.to(m.to,m)};const both=m=>{send(m);recv(m)};
Net.cb.join=()=>{};
Net.cb.data=(m,id)=>{if(!m||typeof m!=='object')return;
 if(R.host){if(m.t==='hi'){if(of(id))return;if(R.pl.length>=MAX){const k=R.st==='lobby'?R.pl.findLastIndex(p=>p.b):-1;if(k<0){Net.to(id,{t:'full'});return}R.pl.splice(k,1)}R.pl.push({id,n:clean(m.n),tm:lessTeam(),rd:0,c:0,i:free()});Net.to(id,{t:'wel',id});upd();return}
  const p=of(id);if(!p)return;if(m.t==='rdy'){p.rd=m.v?1:0;p.c=m.c?1:0;return upd()}if(m.t==='tm'){p.tm^=1;return upd()}if(HO.has(m.t)||!S)return;m.f=id;if(m.to&&m.to!=='h'&&!bot(m.to))return Net.to(m.to,m);if(!m.to&&RL.has(m.t))Net.all(m,id);recv(m)}
 else if(m.t==='wel'){R.me=m.id;cb.room?.()}else if(m.t==='room'){Object.assign(R,m.R);cb.room?.()}else if(m.t==='full'){leave();cb.quit?.('房間滿了')}else if(m.t==='go'){if(m.pl.some(p=>p.id===R.me))start(m)}else if(S)recv(m)};
const RL=new Set(['c','h','w','d','p','ko','rs','dn','up']),HO=new Set(['room','go','wel','s','n','fs','sl','st','sc','end','lv','bt','m','full']);
Net.cb.left=id=>{const p=of(id);if(!p)return;R.pl.splice(R.pl.indexOf(p),1);Net.all({t:'lv',id});gone(id,p.n);upd()};Net.cb.lost=()=>{leave();cb.quit?.('和房主的連線斷了')};
function gone(id,n){if(!S)return;ui('banner',[n+' 離線了','',1]);const q=S.by[id];if(!q)return;q.off=1;if(q.f){q.f.dead=1;q.f.g.visible=false;q.f.gone=1}S.pk?.delete(id);if(R.host&&S.mode!=='co'&&!S.end){const l=act();if(l.length<2||S.mode==='tm'&&new Set(l.map(q=>q.tm)).size<2)finish()}else if(R.host&&S.mode==='co')wipe()}
// ── 開打 ──
let S=null;export const state=()=>S;const act=()=>S.L.filter(q=>!q.off),fig=id=>S?.by[id]?.f;
function start(m){Gm.clear();const co=m.mode==='co',ix=m.pl.findIndex(p=>p.id===R.me),n=m.pl.length;S={mode:m.mode,by:{},L:m.pl.map((p,k)=>({...p,k,s:0,d:0,hp:100,hx:co?(k-(n-1)/2)*2.3:0,dn:0})),t:TIME,end:0,pT:0,sT:0,idn:1,fo:{},hush:0};for(const q of S.L)S.by[q.id]=q;S.me=S.by[R.me];S.goal=goal(m.mode,n);
 const o=G.mp={on:0,co,diff:m.diff,n,cl:co&&!R.host,say,num,rep,step,fig:figure,picked:()=>{ui('banner',['選好了','等隊友',1]);if(R.host)picked('h');else Net.up({t:'pk'})}};G.D=null;G.R=null;
 if(co)Object.assign(o,{hm:B=>B?1+1.15*(n-1):1+.5*(n-1),bq:.22*(n-1),born,tgt,orb,tell:(f,a,T)=>Net.all({t:'bt',fi:f.id,a,T}),slam:(f,d)=>{Net.all({t:'sl',fi:f.id,d});for(const q of act())if(q.b)botHurt(q,d,f)},melee,follow,hit:(f,d,k,o)=>Net.up({t:'dg',fi:f.id,d,k,o:o||undefined})});
 const go=()=>{Gm.reset(S.me.hx);G.mode=co?'co':'vs';const ch=co?m.ch:5;W.build(ch,cb.sc());FX.theme(ch);Gm.place(ch,0);G.phase='play';G.wv=-1;G.stage='';seats();S.cT=3.6;S.lv=m.lv;if(co)ui('chapter',W.TH[ch]);ui('mpgo',S)};cb.start(go)}
// 每個人都看到自己在前面：對手排在對面，隊友在旁邊稍前方
function seats(){const as=innerWidth/innerHeight,tan=Math.tan((as<1?76:56)*Math.PI/360)*as,A=[],E=[];const L=S.L.slice(S.me.k+1).concat(S.L.slice(0,S.me.k));for(const q of L)(S.mode==='co'||S.mode==='tm'&&q.tm===S.me.tm?A:E).push(q);
 E.forEach((q,i)=>{const n=E.length,w=Math.min(3.6,n>1?Math.min(12,tan*21)/(n-1):0);mk(q,(i-(n-1)/2)*w,-11.5-(n>2&&i%2?2.6:0),0,n>1?.5:2.2)});
 A.forEach((q,i)=>{if(S.mode==='co'){const dx=q.hx-S.me.hx;mk(q,q.hx,-clamp(Math.abs(dx)/(tan*.7),3.8,10),1,.25);return}const s=i%2?1:-1,x=as<1?2+(i>>1)*.7:3.2+(i>>1)*1.4;mk(q,s*x,-clamp(x/(tan*.62),4,9),1,.25)})}
function mk(q,x,z,ally,sw){const f=Gm.spawn('mage',x,P.z+z,{col:COL[q.i],rival:1,ally,hx:x,sw,pid:q.id,nm:q.n,dz_:z});f.hp=f.mx=100;f.R={mana:100,ult:0,ward:0,wT:9,stun:0,frost:0,cd:rnd(1,2.4),cs:'',ct:0,sl:0,dome:0,wall:0,dz:0};q.f=f}
const mates=(a,b)=>S.mode==='co'||S.mode==='tm'&&S.by[a]?.tm===S.by[b]?.tm;
// 我放了招（game.js 會呼叫）
const ids=l=>(l||[]).map(f=>S.mode==='co'?f.id:f.pid).filter(Boolean);
function say(m){if(!S)return;if(m.tg)m.tg=ids(m.tg);if(m.p)m.p=r2(m.p);if(m.x!==undefined){m.x=r2(m.x);m.z=r2(m.z)}send(m);if(m.t==='c'&&R.host){m.f='h';forBots(m)}}
// ── 收到別人的動作 ──
function recv(m){if(!S)return;const q=S.by[m.f],f=q?.f,co=S.mode==='co';switch(m.t){
 case'c':if(!q||!f||!SP[m.k]&&m.k!=='fire')return;S.hush=1;spell(q,f,m);if(R.host&&!bot(m.f))forBots(m);return;
 case'w':if(f)f.R.ward=m.on;return;case'd':if(f)f.off=(m.d||1)*2;return;
 case'h':if(q)took(q,m);return;
 case'p':if(q&&f){f.nl=m.l;if(Math.abs(q.hp-m.hp)>.5&&m.hp>q.hp||co){q.hp=f.hp=m.hp}f.mx=m.mx||100;f.R.ward=m.w;if(R.host&&co&&!!m.dn!==!!q.dn){q.dn=m.dn?1:0;f.dead=0;wipe()}}return;
 case'ko':if(R.host)score(m.f,m.by);if(f)fall(f);return;case'rs':if(f)rise(q);return;
 case'dn':if(q){q.dn=1;ui('banner',[q.n+' 倒下了','用回春救他',1]);if(R.host)wipe()}return;case'up':if(q){q.dn=0;q.hp=m.hp}return;
 case'sc':for(const[id,s,d]of m.s){const x=S.by[id];if(x){x.s=s;x.d=d}}S.t=m.T;return;
 case'end':S.end=1;G.over=1;for(const[id,s,d]of m.s){const x=S.by[id];if(x){x.s=s;x.d=d}}snd('gong');Gm.at(.1,()=>0);setTimeout(()=>S&&ui('mpend',S),1500);return;
 case'lv':{const p=of(m.id);gone(m.id,p?.n||S.by[m.id]?.n||'有人');return}
 // 合作：房主 → 隊員
 case's':snap(m);return;case'st':stage(m);return;
 case'n':{const e=S.fo[m.fi];if(e&&!e.dead){ui('num',{f:e,d:m.d,w:m.w,z:m.z});if(typeof m.d==='number')e.hit=.15}if(m.by===R.me)gain(m);return}
 case'fs':{const e=S.fo[m.fi];if(!e)return;if(m.to===R.me)Gm.orbAt(e,m.o);else if(fig(m.to))Gm.orbAt(e,m.o,0,fig(m.to));return}
 case'bt':{const e=S.fo[m.fi];if(e){e.brk=0;Gm.tell(e,m.a,m.T)}return}
 case'sl':{const e=S.fo[m.fi];if(e){const r=Gm.slam(e,m.d);rep(r);if(r==='parry')Net.up({t:'mr',fi:m.fi,r,s:1})}return}
 case'm':{const e=S.fo[m.fi];const r=Gm.hurt(m.d,{melee:1});rep(r);Net.up({t:'mr',fi:m.fi,r});if(e&&r==='hit')FX.puff(P.x,P.y+1,P.z-2,16,0xff5040,3,.25,4);return}
 // 合作：隊員 → 房主
 case'dg':{const e=R.host&&co&&S.fo[m.fi];if(e&&!e.dead){S.cur=m.f;Gm.dmg(e,clamp(+m.d||0,0,400),m.k,m.o);S.cur=null}return}
 case'mr':{const e=R.host&&S.fo[m.fi];if(e&&!e.dead){S.cur=m.f;if(m.s)Gm.parried(e,1);else Gm.melee(e,m.r);S.cur=null}return}
 case'pk':if(R.host)picked(m.f);return}}
// 對手的招式：打我就真的飛過來，打別人就只放畫面
function spell(q,f,m){const k=m.k,co=S.mode==='co',i=(m.tg||[]).indexOf(R.me);f.R.cs='x';Gm.at(.4,()=>f.R.cs='');if(!co)FX.seal(f,SP[k].c,.4);
 if(k==='heal'){Gm.rShoot(f,k,0);if(m.hp)q.hp=f.hp=Math.max(q.hp,m.hp);if(mates(m.f,R.me)&&G.phase==='play'){if(P.dn){if(co){P.dn=0;P.hp=45;ui('banner',['站起來了',q.n+' 救了你']);send({t:'up',hp:45})}}else{P.hp=Math.min(P.mx,P.hp+14);ui('num2',q.n+' 幫你補血')}FX.heal(P.x,P.y+1.6,P.z)}return}
 if(k==='wall'||k==='dome'){Gm.rShoot(f,k,0);return}
 if(co){if(k==='slow')G.slow=4;const T=(m.tg||[]).map(i=>S.fo[i]).filter(e=>e&&!e.dead);viz(f,k,T,m);return}
 if(i>=0){if(k==='slow'&&P.dn)return;Gm.rShoot(f,k,m.p||0,m.r,m.k==='fire'&&P.dn,m.v?.[i])}const o=(m.tg||[]).filter(t=>t!==R.me).map(fig).filter(e=>e&&!e.dead);if(o.length)viz(f,k,o,m)}
function viz(f,k,T,m){const c=Gm.core(f),h=[c[0]-.4,c[1]+.3,c[2]+(f.ally?-.8:.8)],t=T[0];const S_=(e,o)=>Gm.shot({m:FX.orb(o.c,o.r),k:o.k||'orb',viz:1,me:1,p:[...h],f:e,to:e?null:[f.x,f.y+2,P.z-28],T:o.T||.7,sd:o.sd||0,arc:o.a||0});
 if(k==='fire')S_(t,{c:0xff7a24,r:.16+.1*(m.p||0)});else if(k==='bolt'&&t)FX.bolt(h,Gm.core(t));else if(k==='ice'&&t)FX.ice(t.x,t.z,2.6,2);else if(k==='press'&&t)FX.press(t.x,t.z,4);else if(k==='wind')FX.wind(f.x,f.y+1.2,f.z,1);else if(k==='triple'||k==='beast')for(let i=0;i<5;i++)Gm.at(i*(k==='beast'?.7:.1),()=>{const l=T.filter(e=>!e.dead);S_(l[i%(l.length||1)],{c:k==='beast'?0xffc84a:0xff9ad0,r:.12,k:'dart',T:.55,sd:(i-2)*1.4,a:.8})});else if(k==='ult')T.slice(0,4).forEach((e,i)=>Gm.at(.4+i*.2,()=>FX.meteor(e.x,e.y+1,e.z,()=>{snd('boom');FX.boom(e.x,e.y+1,e.z,2.4,0xff5a24)})))}
// 有人回報自己被打的結果
function took(q,m){const f=q.f,d=q.hp-m.hp;q.hp=m.hp;if(!f)return;f.hp=m.hp;if(m.r==='hit'){f.hit=.18;if(m.by===R.me&&d>0){ui('num',{f,d:Math.round(d)});snd('hit');P.ult=Math.min(100,P.ult+d*.9)}}else if(m.r==='parry'){snd('parry');FX.puff(...Gm.core(f),40,0xffc860,6,.4,7)}else if(m.r==='block'){FX.puff(...Gm.core(f),20,0xffc860,5,.3,5);if(m.by===R.me)snd('block')}else if(m.r==='miss'&&m.by===R.me)ui('num',{f,d:'閃過',z:1})}
function rep(r,f){if(!S||!r)return;const by=f?.pid;send({t:'h',hp:r2(Math.max(0,P.hp)),r,by});if(S.mode==='vs'||S.mode==='ffa'||S.mode==='tm'){if(P.hp<=0&&!P.dn){P.hp=0;P.dn=1;S.rT=4;G.shake=1;snd('lose');FX.drop();P.dome=0;G.wall=G.dragon=null;G.q.length=0;ui('banner',['倒下了',f?.nm?'被 '+f.nm+' 打敗':'']);both({t:'ko',by})}}else if(P.hp<=0&&!P.dn){P.hp=0;P.dn=1;G.shake=1;snd('lose');G.q.length=0;S.me.dn=1;ui('banner',['倒下了','隊友用回春可以救你']);send({t:'dn'});if(R.host)wipe()}}
const fall=f=>{f.dead=1;f.dT=0;f.R.ward=0;FX.boom(...Gm.core(f),2.2,0xffd060);snd('die')},rise=q=>{const f=q.f;q.hp=100;f.hp=100;f.dead=0;f.dT=0;f.t=0;f.g.visible=true;f.g.rotation.z=0;f.R.dome=2;FX.puff(f.x,f.y+1,f.z,40,[0xffc860,0xffffff],3,.3,4)};
function score(id,by){if(S.end)return;const q=S.by[id],k=S.by[by];if(q)q.d++;if(k&&k!==q&&!mates(id,by))k.s++;tally();const top=S.mode==='tm'?Math.max(...[0,1].map(tmS)):Math.max(...S.L.map(q=>q.s));if(top>=S.goal)Gm.at(.8,finish)}
export const tmS=t=>S.L.filter(q=>q.tm===t).reduce((a,q)=>a+q.s,0);const pack=()=>S.L.map(q=>[q.id,q.s,q.d]),tally=()=>send({t:'sc',s:pack(),T:Math.ceil(S.t)});
function finish(){if(!S||S.end)return;const m={t:'end',s:pack()};send(m);recv(m)}
// ── 電腦玩家（房主算）──
function forBots(m){if(!S)return;if(S.mode==='co'){if(m.k==='heal')for(const q of act())if(q.b&&q.id!==m.f){if(q.dn){q.dn=0;q.hp=45;q.f.dead=0;both({t:'up',f:q.id,hp:45})}else q.hp=Math.min(100,q.hp+14)}return}
 if(m.k==='heal'&&S.mode==='tm')for(const q of act())if(q.b&&q.id!==m.f&&mates(q.id,m.f)&&!q.dn)bh(q,Math.min(100,q.hp+14),'heal');
 const t={fire:.9,bolt:.45,ice:.1,wind:.2,press:.32,ult:1.4,triple:.9,beast:1.8,slow:0}[m.k];if(t===undefined)return;(m.tg||[]).forEach((id,i)=>{const q=S.by[id];if(!q?.b)return;const p=m.p||0,v=m.v?.[i]||1,D={fire:9+12*p,bolt:12+5*p,ice:8,wind:8,press:11,ult:36*v,triple:5,beast:7,slow:0}[m.k];const n=m.k==='triple'||m.k==='beast'?v:1;for(let j=0;j<n;j++)Gm.at(t+j*(m.k==='beast'?.9:.13),()=>botHit(q,m.k,D,m.f,p))})}
const bh=(q,hp,r,by)=>both({t:'h',f:q.id,hp:r2(Math.max(0,hp)),r,by});
function botHit(q,k,d,by,p){if(!S||S.end||q.dn||q.off)return;const r=q.f.R,L=S.lv;if(k==='slow'){r.sl=4;return}if(r.dome>0)return bh(q,q.hp,'block',by);if(r.wall>0&&k!=='ult'&&k!=='press'){r.wall--;return bh(q,q.hp,'block',by)}
 if(r.stun<=0&&Math.random()<[.18,.32,.48][L]){if((k==='fire'||k==='triple'||k==='beast')&&Math.random()<.35){both({t:'d',f:q.id,d:Math.random()<.5?1:-1});return bh(q,q.hp,'miss',by)}if(r.mana>8){r.mana-=d*.5;both({t:'w',f:q.id,on:1});Gm.at(.5,()=>S&&both({t:'w',f:q.id,on:0}));if(k==='fire'&&Math.random()<[.1,.2,.35][L]){bh(q,q.hp,'parry',by);const m={t:'c',f:q.id,k:'fire',p:1,r:1,tg:[by]};both(m);forBots(m);return}if(k!=='ult')return bh(q,q.hp,'block',by);d*=.45}}
 if(k==='bolt'||k==='press')r.stun=.7;if(k==='ice')r.frost=3;const hp=q.hp-d;bh(q,hp,'hit',by);if(hp<=0){q.dn=4;both({t:'ko',f:q.id,by})}}
function brain(q,dt){const f=q.f,r=f.R,z=[.62,.95,1.35][S.lv];if(q.dn){if(S.mode!=='co'&&(q.dn-=dt)<=0){q.dn=0;Object.assign(r,{mana:100,cd:1,dome:2});both({t:'rs',f:q.id})}return}
 r.mana=Math.min(100,r.mana+dt*(r.frost>0?4:12)*z);for(const k of['frost','stun','dome','sl'])r[k]-=dt;r.ult=Math.min(100,r.ult+dt*1.6*z);if(r.stun>0)return;if((r.cd-=dt*(r.sl>0?.4:1))>0)return;
 if(S.mode==='co'){r.cd=rnd(1.3,2.4)/z;const dn=act().some(x=>x.dn),low=act().filter(x=>x.hp<50).length;if((dn||low>1||q.hp<45)&&r.mana>42){r.mana-=40;q.hp=Math.min(100,q.hp+28);const m={t:'c',f:q.id,k:'heal',hp:q.hp};both(m);forBots(m);return}const l=Gm.alive();if(!l.length||r.mana<16)return;const c=l.find(e=>e.at==='big'||e.cs>0),e=c||l.reduce((a,b)=>Math.abs(a.z-P.z)<Math.abs(b.z-P.z)?a:b),k=c?'bolt':e.inv||(e.arm||Math.random()<.35?'bolt':'fire');r.mana-=SP[k].m;const p=r2(rnd(.2,.8));both({t:'c',f:q.id,k,p,tg:[e.id]});Gm.at(k==='fire'?.7:.05,()=>{if(S&&!e.dead){S.cur=q.id;Gm.dmg(e,k==='ice'?12:(20+14*p)*.8,k,k==='ice'?{fz:e.d.B?1.2:3}:null);S.cur=null}});return}
 r.cd=rnd(1,2.3)/z;const T=act().filter(x=>x!==q&&!x.dn&&!x.f?.dead&&!mates(x.id,q.id)&&!(x===S.me&&P.dn));if(!T.length)return;if(!T.includes(q.tg)||Math.random()<.18)q.tg=pick(T);const c=[],L=S.lv;if(r.ult>=100)c.push('ult','ult','ult');if(r.mana>16)c.push('fire','fire','fire');if(r.mana>20)c.push('bolt');if(r.mana>34)c.push('ice');if(r.mana>44&&q.hp<55)c.push('heal','heal');if(L>0){if(r.mana>28)c.push('triple');if(r.mana>32)c.push('press','wind');if(r.mana>30&&!(r.wall>0))c.push('wall');if(L>1&&r.mana>58)c.push('beast','dome')}if(!c.length)return;
 const k=pick(c),t=q.tg.id;if(k==='ult')r.ult=0;else r.mana-=SP[k].m;const m={t:'c',f:q.id,k,p:r2(rnd(.2,1)),tg:[t]};if(k==='wall')r.wall=3;if(k==='dome')r.dome=3.2;if(k==='wall'||k==='dome'||k==='heal')m.tg=[];if(k==='heal')m.hp=q.hp=Math.min(100,q.hp+18);if(k==='triple'||k==='beast')m.v=[k==='beast'?4:5];both(m);forBots(m)}
const botHurt=(q,d,f)=>{if(!S||q.dn||q.off)return;if(Math.random()<.45)return;bh(q,q.hp-d*.8,'hit');if(q.hp<=0){q.dn=1;both({t:'dn',f:q.id})}};
// ── 合作：怪 ──
const born=f=>{if(f.rival||!S)return;if(R.host){f.id=S.idn++;S.fo[f.id]=f;f.tp=aim()}};const up_=()=>act().filter(q=>!(q===S.me?P.dn:q.dn)),aim=()=>pick(up_().length?up_():act())?.id;
const spot={};function tgt(f){if(f.rival||f.k==='dummy')return P;if(R.host){const q=S.by[f.tp];if(!q||q.off||(q===S.me?P.dn:q.dn))f.tp=aim()}if(f.tp===R.me)return P;const q=S.by[f.tp];if(!q)return P;const s=spot[q.id]??={};s.id=q.id;s.x=q.hx;s.z=P.z;return s}
function orb(f,o){let id=f.tp;if(f.d.B)id=f.tp=aim();o.d=r2(o.d);Net.all({t:'fs',fi:f.id,to:id,o});if(id===R.me)return Gm.orbAt(f,o);const q=S.by[id];Gm.orbAt(f,o,0,q?.f);if(q?.b)Gm.at(o.T||1.6,()=>botHurt(q,o.d,f))}
function melee(f,p,d){const q=S.by[p.id];if(q?.b)botHurt(q,d,f);else if(q)Net.to(q.id,{t:'m',to:q.id,fi:f.id,d:r2(d)})}
function num(o){if(S?.mode!=='co'||!R.host||!o.f?.id)return;const by=S.cur||'h',m={t:'n',fi:o.f.id,d:o.d,w:o.w?1:0,z:o.z?1:0,u:o.u?1:0,by};Net.all(m);if(by==='h')gain(m)}const gain=m=>{if(typeof m.d==='number'&&!m.u)P.ult=Math.min(100,P.ult+m.d*.16*G.M.ult)};
const fT={slam:'s',big:'b',vol:'v',sum:'m'};
function snap(m){S.sn=performance.now();const s=new Set;for(const[id,k,x,z,hp,mx,at,fl,inv,vn,tp]of m.F){s.add(id);let f=S.fo[id];if(!f){f=Gm.spawn(k,x,z);f.id=id;S.fo[id]=f;if(f.d.B){G.B=f;snd('gong');G.shake=.7;ui('boss',f)}}f.nx=x;f.nz=z;f.hp=hp;f.mx=mx;f.at=at;f.cs=fl&1?1:0;f.fz=fl&2?.4:0;f.stun=fl&4?.3:0;f.arm=fl&8?1:0;if(!at&&!f.cs)f.brk=1;if(inv&&!f.inv)f.inv=inv,f.invN=vn,ui('inv',f);else if(!inv&&f.inv)ui('banner',['護體破了','趁現在全力打']);f.inv=inv;f.invN=vn;f.tp=m.L[tp]}
 for(const id in S.fo){const f=S.fo[id];if(!s.has(+id)){delete S.fo[id];if(!f.dead){f.dead=1;f.dT=0;G.kills++;snd('die');FX.boom(...Gm.core(f),f.d.B?6:1.6,f.d.B?0xffd060:0xb8442e);if(f.d.B){G.shake=1;snd('gong')}}}}}
function follow(f,dt){const k=Math.min(1,dt*9),x=lerp(f.x,f.nx??f.x,k),z=lerp(f.z,f.nz??f.z,k),v=Math.hypot(x-f.x,z-f.z)/Math.max(dt,.001);f.x=x;f.z=z;return v>.5?v:0}
const cast_=()=>{const L=S.L.map(q=>q.id);Net.all({t:'s',L,F:G.foes.filter(f=>f.id&&!f.dead).map(f=>[f.id,f.k,r2(f.x),r2(f.z),Math.round(f.hp),Math.round(f.mx),f.at||0,(f.cs>0?1:0)|(f.fz>0?2:0)|(f.stun>0?4:0)|(f.arm?8:0),f.inv||0,f.invN||0,L.indexOf(f.tp)])})};
// ── 合作：關卡流程（房主決定，隊員照做）──
const set_=m=>{m.t='st';send(m);stage(m)};
function stage(m){const L=Gm.LV[G.ch];if(m.s==='wave'){G.wv=m.w;G.stage='fight';if(m.w<3)ui('wave',m.w);else if(R.host){const f=Gm.spawn(L.b,0,P.z-22);G.B=f;snd('gong');G.shake=.7;ui('boss',f)}if(R.host){G.pend=1;if(m.w<3){const l=[...L.w[m.w]],n=G.mp.n;for(let i=1;i<n;i++)l.push(L.w[m.w][i%L.w[m.w].length]);l.forEach((k,i)=>Gm.at(i*.7,()=>{if(S)Gm.spawn(k,(i&1?1:-1)*rnd(1.5,8),P.z-rnd(17,23))}));G.pend=l.length*.7+.4}}}
 else if(m.s==='pick'){G.stage='pick';if(R.host){S.pk=new Set(act().filter(q=>!q.b).map(q=>q.id));S.pT2=25}Gm.at(.9,()=>S&&G.stage==='pick'&&ui('pick',[...UPS].sort(()=>Math.random()-.5).slice(0,3)))}
 else if(m.s==='walk'){ui('mpshut');G.wv=m.w;G.stage='walk';if(P.dn){P.dn=0;P.hp=50;send({t:'up',hp:50})}for(const q of S.L){if(q.dn||q.hp<=0){q.dn=0;q.hp=50}}}
 else if(m.s==='win'){G.over=1;S.end=1;snd('win');cfg.un=Math.max(cfg.un,Math.min(5,G.ch+2));save();setTimeout(()=>S&&ui('mpco',{win:1,ch:G.ch,tm:Math.round(G.T)}),1900)}
 else if(m.s==='lose'){G.over=1;S.end=1;snd('lose');setTimeout(()=>S&&ui('mpco',{win:0,ch:G.ch,tm:Math.round(G.T)}),1300)}}
function picked(id){if(!S?.pk)return;S.pk.delete(id);if(G.stage==='pick'&&!S.pk.size)set_({s:'walk',w:G.wv})}
const wipe=()=>{if(R.host&&S?.mode==='co'&&!S.end&&G.stage==='fight'&&act().every(q=>q===S.me?P.dn:q.dn))set_({s:'lose'})};
// ── 每格 ──
function figure(f,dt){f.R.wT+=dt;const q=S?.by[f.pid];if(!q)return;if(S.mode==='co'){f.z=P.z+f.dz_;f.g.rotation.x=lerp(f.g.rotation.x,q.dn?-1.35:0,Math.min(1,dt*6));f.hp=q.hp}}
function step(dt,H){if(!S)return;const co=S.mode==='co';if(S.cT>0){const a=Math.ceil(S.cT);S.cT-=dt;const b=Math.ceil(S.cT);if(b!==a&&b<=3)ui('count',b);if(S.cT<=0){G.mp.on=1;snd('gong');if(co&&R.host){G.stage='go';G.sT=.4}}}
 S.me.hp=P.hp;if(P.hp<=0&&!P.dn&&!S.end)rep('hit');if((S.pT-=dt)<=0){S.pT=S.L.length>3?.2:.12;const q=v=>Math.round(v*100)/100;send({t:'p',hp:r2(P.hp),mx:P.mx,w:P.ward?1:0,dn:P.dn?1:0,l:H.hands.slice(0,2).map(h=>[h.k,h.lm.map(p=>[q(p[0]),q(p[1])])])});if(R.host)for(const b of act())if(b.b)Net.all({t:'p',f:b.id,hp:b.hp,w:b.f?.R.ward?1:0,dn:b.dn&&co?1:0})}
 if(S.end)return;if(R.host&&G.mp.on)for(const q of act())if(q.b&&q.f)brain(q,dt);if(!co){P.ult=Math.min(100,P.ult+dt*1.6);if(P.dn&&(S.rT-=dt)<=0){P.dn=0;Object.assign(P,{hp:100,mana:100,ward:0,stun:0,frost:0,sl:0,dome:2});FX.domeOn(1);send({t:'rs'});ui('banner',['回來了','金身 2 秒',1])}if(G.mp.on){S.t=Math.max(0,S.t-dt);if(R.host){if((S.sT-=dt)<=0){S.sT=1;tally()}if(S.t<=0)finish()}}return}
 if(P.dn)P.hp=0;if(G.stage==='walk'){const z1=W.STOP[Math.min(3,G.wv+1)];P.z=Math.max(z1,P.z-dt*9);P.tx=P.hx;P.y=lerp(P.y,W.hAt(0,P.z),Math.min(1,dt*6));G.wk=(G.wk||0)+dt*9;if(P.z<=z1){G.stage=R.host?'go':'wait';G.sT=.7}}
 if(!R.host){if(S.sn&&performance.now()-S.sn>2500&&!S.wn){S.wn=1;ui('banner',['房主暫停中','等他切回遊戲',1])}else if(performance.now()-S.sn<500)S.wn=0;return}
 if((S.sT-=dt)<=0){S.sT=.1;cast_()}if(G.stage==='go'&&(G.sT-=dt)<=0)set_({s:'wave',w:G.wv+1});else if(G.stage==='fight'&&(G.pend-=dt)<0&&!Gm.alive().length)set_(G.wv>=3?{s:'win'}:{s:'pick'});else if(G.stage==='pick'&&(S.pT2-=dt)<0){S.pk.clear();set_({s:'walk',w:G.wv})}for(const id in S.fo)if(S.fo[id].dead)delete S.fo[id]}
