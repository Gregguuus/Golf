// Analyse d'une vidéo de swing 100 % dans le navigateur (MediaPipe Pose) -> même format que data.json
import {PoseLandmarker,FilesetResolver} from '../lib/mp/vision_bundle.mjs';
const IDX=[0,11,12,13,14,15,16,23,24,25,26,27,28];
let LM=null;
async function getLM(){if(LM)return LM;const fs=await FilesetResolver.forVisionTasks('../lib/mp/wasm');
 const mk=d=>PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:'../lib/mp/pose_landmarker_full.task',delegate:d},runningMode:'VIDEO',numPoses:1});
 try{LM=await mk('GPU')}catch(e){LM=await mk('CPU')}return LM}
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
const once=(el,ev)=>new Promise(r=>el.addEventListener(ev,r,{once:true}));
const nrm=v=>{const l=Math.hypot(...v)+1e-9;return v.map(x=>x/l)};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k);
const dist=(a,b)=>Math.hypot(...sub(a,b));
function gauss(arr){ // arr [T][J][3], sigma 1
 const K=[.0044,.054,.242,.399,.242,.054,.0044],T=arr.length;return arr.map((_,t)=>arr[t].map((_,j)=>[0,1,2].map(c=>{let s=0,w=0;for(let k=-3;k<=3;k++){const q=Math.min(T-1,Math.max(0,t+k));s+=arr[q][j][c]*K[k+3];w+=K[k+3]}return s/w})))}
function ang(a,b,c){const u=sub(a,b),v=sub(c,b);return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(Math.hypot(u[0],u[1])*Math.hypot(v[0],v[1])+1e-9))))*180/Math.PI}
export async function analyze(file,ref,onP){
 const lm=await getLM();const url=URL.createObjectURL(file);
 const vid=document.createElement('video');vid.muted=true;vid.playsInline=true;vid.preload='auto';vid.src=url;await once(vid,'loadeddata');
 const W=vid.videoWidth,Hh=vid.videoHeight,dur=vid.duration,FPS=30,N=Math.min(Math.floor(dur*FPS),360);
 const T=[],XY=[],WD=[];let ts=1;
 for(let k=0;k<N;k++){const t=k/FPS;vid.currentTime=t;await once(vid,'seeked');
  const r=lm.detectForVideo(vid,(ts+=40));if(r.landmarks&&r.landmarks[0]){T.push(t);XY.push(IDX.map(i=>[r.landmarks[0][i].x*W,r.landmarks[0][i].y*Hh]));WD.push(IDX.map(i=>[r.worldLandmarks[0][i].x,r.worldLandmarks[0][i].y,r.worldLandmarks[0][i].z]))}
  if(k%5==0)onP&&onP(k/N)}
 if(T.length<25)throw new Error('Je ne vois pas bien une personne en entier dans cette vidéo. Filme-toi de face, en pied.');
 const n=T.length;
 const hx=med(XY.map(P=>(P[7][0]+P[8][0])/2)),top=med(XY.map(P=>P[0][1])),ank=med(XY.map(P=>(P[11][1]+P[12][1])/2)),H=ank-top;
 const ch=H*1.75,cw=ch*480/810,cy=(top+ank)/2,x0=hx-cw/2,y0=cy-ch/2,sx=480/cw,sy=810/ch,Hc=H*sy;
 const wH=med(WD.map(P=>Math.abs((P[11][1]+P[12][1])/2-P[0][1])));const pxm=Hc/(wH||1.6);
 const ZS=+(localStorage.getItem('zs')||1);
 const pose=XY.map((P,q)=>P.map((p,j)=>[+((p[0]-x0)*sx).toFixed(1),+((p[1]-y0)*sy).toFixed(1),+(WD[q][j][2]*pxm*ZS).toFixed(1)]));
 // événements
 const hy=pose.map(P=>(P[5][1]+P[6][1])/2),hxp=pose.map(P=>(P[5][0]+P[6][0])/2);
 let sp=hy.map((_,q)=>q?Math.hypot(hy[q]-hy[q-1],hxp[q]-hxp[q-1])/(T[q]-T[q-1]):0);sp=sp.map((_,q)=>(sp[Math.max(0,q-1)]+sp[q]+sp[Math.min(n-1,q+1)])/3);
 const smax=Math.max(...sp),qp=sp.indexOf(smax);let on=0;while(on<n-1&&sp[on]<0.12*smax)on++;on=Math.max(0,on-2);
 let qt=on;for(let q=on;q<=qp;q++)if(hy[q]<hy[qt])qt=q;
 const hya=med(hy.slice(0,Math.max(3,on)));let qi=qt+1;while(qi<n-1&&hy[qi]<hya-0.04*Hc)qi++;if(qi>=n-1||qi<=qt)qi=Math.min(n-1,qp+1);
 const A=T[on],Tt=T[qt],I=T[qi],last=T[n-1];
 const ph=[A,Tt,I-0.06,Math.min(I+0.5,last-0.03)];const nearest=x=>{let b=0;T.forEach((t,q)=>{if(Math.abs(t-x)<Math.abs(T[b]-x))b=q});return b};const phq=ph.map(nearest);
 // pose3 (lissée + longueurs d'os constantes)
 const A_=gauss(pose.map(P=>P.map(p=>[...p])));A_.forEach(F=>F.forEach(p=>p[2]*=.8));
 const L=(a,b)=>med(A_.map(F=>dist(F[a],F[b])));const hm=A_.map(F=>mul(add(F[7],F[8]),.5)),sm=A_.map(F=>mul(add(F[1],F[2]),.5));
 const Lt=med(sm.map((s,q)=>dist(s,hm[q]))),Ws=L(1,2),Wh=L(7,8),Ln=med(A_.map((F,q)=>dist(F[0],sm[q])));
 const lens=[[1,3],[2,4],[3,5],[4,6],[7,9],[8,10],[9,11],[10,12]].map(([a,b])=>[a,b,L(a,b)]);
 const pose3=A_.map((F,q)=>{const Q=Array(13).fill(0).map(()=>[0,0,0]);const e=nrm(sub(F[8],F[7]));Q[7]=sub(hm[q],mul(e,Wh/2));Q[8]=add(hm[q],mul(e,Wh/2));
  const smn=add(hm[q],mul(nrm(sub(sm[q],hm[q])),Lt));const e2=nrm(sub(F[2],F[1]));Q[1]=sub(smn,mul(e2,Ws/2));Q[2]=add(smn,mul(e2,Ws/2));Q[0]=add(smn,mul(nrm(sub(F[0],sm[q])),Ln));
  lens.forEach(([a,b,l])=>{Q[b]=add(Q[a],mul(nrm(sub(F[b],F[a])),l))});return Q.map(p=>p.map(v=>+v.toFixed(1)))});
 // métriques par image
 const met=q=>{const P=XY[q],nose=P[0],sh=mul(add(P[1],P[2]),.5),hip=mul(add(P[7],P[8]),.5),wr=mul(add(P[5],P[6]),.5),kn=mul(add(P[9],P[10]),.5);return{lean:Math.atan2(sh[0]-hip[0],hip[1]-sh[1])*180/Math.PI,hy:nose[1]/H*100,hx:nose[0]/H*100,gap:dist(wr,kn)/H*100}};
 const M=XY.map((_,q)=>met(q));const m0=M[phq[0]];const r1=x=>+x.toFixed(1);
 const rel=M.map(m=>({lean:r1(m.lean),hy:r1(-(m.hy-m0.hy)),hx:r1(m.hx-m0.hx),gap:r1(m.gap-m0.gap)}));
 const d={n:0,fps:FPS,dur:+dur.toFixed(3),pose,pose3,pt:T.map(t=>+t.toFixed(4)),rel,phases:ph.map(x=>+x.toFixed(3)),H:+Hc.toFixed(1),phq,url,
  crop:{l:-x0/cw*100,t:-y0/ch*100,w:W/cw*100,h:Hh/ch*100}};
 d.tips=tips(d,ref);
 // vignettes
 const cv=document.createElement('canvas');cv.width=160;cv.height=270;const cx=cv.getContext('2d');d.thumbs=[];
 for(const t of ph){vid.currentTime=Math.min(t,dur-.02);await once(vid,'seeked');cx.drawImage(vid,x0,y0,cw,ch,0,0,160,270);d.thumbs.push(cv.toDataURL('image/jpeg',.7))}
 // stats
 const P=pose,[a,t,i,f]=phq,mid=(F,x,y)=>mul(add(F[x],F[y]),.5);
 const rot=(q0,q1,x,y)=>{const g=q=>Math.atan2(WD[q][x][2]-WD[q][y][2],WD[q][x][0]-WD[q][y][0]);let dd=(g(q1)-g(q0))*180/Math.PI;while(dd>180)dd-=360;while(dd<-180)dd+=360;return Math.abs(dd)};
 const bi=[i-1,i].map(k=>ang(P[k][1],P[k][3],P[k][5])).filter(x=>x>100);
 let vmax=0;for(let q=1;q<n;q++)vmax=Math.max(vmax,Math.hypot(...sub(mid(P[q],5,6),mid(P[q-1],5,6)).slice(0,2))/(T[q]-T[q-1])/Hc);
 let tete=0;for(let q=a;q<=i;q++)tete=Math.max(tete,Math.abs(P[q][0][0]-P[a][0][0])/Hc*100);
 const up=Tt-A,dn=(I)-Tt;
 const st={tempo:up/dn,montee:up,descente:dn,epaules:rot(a,t,1,2),hanches:rot(a,t,7,8),bras_haut:ang(P[t][1],P[t][3],P[t][5]),bras_impact:bi.length?med(bi):null,tete,
  glisse_impact:(mid(P[i],7,8)[0]-mid(P[a],7,8)[0])/Hc*100,genou_a:ang(P[a][7],P[a][9],P[a][11]),ecart:rel[i].gap,vmax};
 st.xfactor=st.epaules-st.hanches;Object.keys(st).forEach(k=>{if(st[k]!=null)st[k]=+st[k].toFixed(2)});
 return {d,st}}
function tips(d,ref){const at=(D_,t)=>{const pt=D_.pt;let i=0;while(i<pt.length-2&&pt[i+1]<t)i++;const f=Math.min(1,Math.max(0,(t-pt[i])/((pt[i+1]-pt[i])||1)));const a=D_.rel[i],b=D_.rel[i+1];const o={};for(const k in a)o[k]=a[k]+(b[k]-a[k])*f;return o};
 const r=d.phases.map(t=>at(d,t)),b=ref.phases.map(t=>at(ref,t));const c=x=>String(x).replace('.',',');const T=[];
 T.push(`Posture : buste incliné de ${r[0].lean.toFixed(0)}°. Garde-la jusqu'à la balle.`);
 const sw=Math.abs(r[1].hx),sb=Math.abs(b[1].hx);T.push(sw<=sb+.5?`Ta tête reste presque immobile (${c(sw.toFixed(1))} %). Continue.`:`Ta tête bouge de ${c(sw.toFixed(1))} % (ton meilleur : ${c(sb.toFixed(1))} %). Reste au-dessus de la balle.`);
 const g=r[2].gap,gb=b[2].gap;T.push(g<=gb+8?`Tu restes dans ta posture : mains-genoux ${g>=0?'+':''}${g.toFixed(0)}. C'est ce qu'il faut garder.`:`Garde la distance avec la balle : tes mains s'éloignent des genoux de ${g>=0?'+':''}${g.toFixed(0)} (ton meilleur : ${gb>=0?'+':''}${gb.toFixed(0)}). Reste dans ta posture.`);
 const l=r[3].lean,lb=b[3].lean;T.push(l>=lb-6?`Fini équilibré : ton buste garde ${l.toFixed(0)}° d'inclinaison.`:`Finis équilibré : ton buste est presque vertical (${l.toFixed(0)}°), ton meilleur garde ${lb.toFixed(0)}°.`);return T}
