import * as THREE from 'three';
import {GLTFLoader} from '../lib/three/jsm/loaders/GLTFLoader.js';
(async()=>{
const D=await (await fetch('data.json')).json();
const NAMES=['ADRESSE','HAUT','AVANT IMPACT','FINITION'];
const $=id=>document.getElementById(id);
let cur=3,spd=0.25,cmp=true,ph=0,rotY=0;
const v=$('v'),ov=$('ov'),octx=ov.getContext('2d');
function prep(d){const q=d.phq[0],P=d.pose[q];const hip=[(P[7][0]+P[8][0])/2,(P[7][1]+P[8][1])/2,(P[7][2]+P[8][2])/2];const gy=(P[11][1]+P[12][1])/2;d.o={hip,gy,s:100/d.H};
 d.W=d.pose3.map(F=>F.map(p=>[(p[0]-hip[0])*d.o.s,(gy-p[1])*d.o.s,-(p[2]-hip[2])*d.o.s*0.12]));
 d.hand=d.W.map(F=>[(F[5][0]+F[6][0])/2,(F[5][1]+F[6][1])/2,(F[5][2]+F[6][2])/2]);}
Object.values(D).forEach(prep);
// UI
const sw=$('swings');function chip(n,label){const b=document.createElement('button');b.className='pill'+(n===cur?' on':'');b.dataset.n=n;b.textContent=label||'Swing '+n;b.onclick=()=>load(n);sw.appendChild(b)}for(let n=1;n<=8;n++)chip(n);
const pr=$('phases');NAMES.forEach((nm,i)=>{const b=document.createElement('button');b.className='pill';b.textContent=nm;b.onclick=()=>goPhase(i);pr.appendChild(b)});
const cards=$('cards');['INCLINAISON BUSTE','TÊTE : HAUTEUR','MAINS - GENOUX'].forEach((t,i)=>{const c=document.createElement('div');c.className='card';c.id='cd'+i;c.innerHTML=`<div class="l">${t}</div><div class="a">–</div><div class="s" style="color:#d73232">toi</div><div class="b">–</div><div class="s" style="color:#1ea046">meilleur (3)</div>`;cards.appendChild(c)});
// 3D
const c3=$('c3');const R=new THREE.WebGLRenderer({canvas:c3,antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(30,480/810,1,3000);cam.position.set(0,52,290);cam.lookAt(0,52,0);
scene.add(new THREE.HemisphereLight(0xffffff,0xc9d0da,0.95));const dl=new THREE.DirectionalLight(0xffffff,0.85);dl.position.set(70,200,150);dl.castShadow=true;dl.shadow.mapSize.set(1024,1024);const sc_=dl.shadow.camera;sc_.left=-100;sc_.right=100;sc_.top=130;sc_.bottom=-50;sc_.near=10;sc_.far=600;dl.shadow.radius=5;scene.add(dl);
const G=new THREE.Group();scene.add(G);
const floor=new THREE.Mesh(new THREE.CircleGeometry(110,64),new THREE.MeshStandardMaterial({color:0xf3f4f6,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-0.5;floor.receiveShadow=true;G.add(floor);
const grid=new THREE.GridHelper(220,22,0xd5d9e0,0xe3e6eb);grid.position.y=-0.3;G.add(grid);
const sph=new THREE.SphereGeometry(1,24,18);
const ball=new THREE.Mesh(sph,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.4}));ball.scale.setScalar(2.1);ball.castShadow=true;G.add(ball);
const dot=new THREE.Mesh(new THREE.SphereGeometry(2.6,14,10),new THREE.MeshBasicMaterial({color:0xffb400}));G.add(dot);
let trailA=null,trailB=null;
function tube(path,color){const pts=path.map(p=>new THREE.Vector3(...p));const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),120,0.55,6,false);const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color}));G.add(m);return m}
function rebuildTrails(){if(trailA)G.remove(trailA);if(trailB)G.remove(trailB);const d=D[cur];trailA=tube(d.hand,0xffb400);trailB=null;if(cmp&&cur!==3)trailB=tube(D[3].hand,0x1ea046)}
function interp(d,t){const pt=d.pt;let i=0;while(i<pt.length-2&&pt[i+1]<t)i++;const f=Math.min(1,Math.max(0,(t-pt[i])/(pt[i+1]-pt[i]||1)));return[i,f]}
function pose3(d,t){const[i,f]=interp(d,t);const A=d.W[i],B=d.W[i+1];return A.map((p,k)=>[p[0]+(B[k][0]-p[0])*f,p[1]+(B[k][1]-p[1])*f,p[2]+(B[k][2]-p[2])*f])}
function relAt(d,t){const[i,f]=interp(d,t);const a=d.rel[i],b=d.rel[i+1];const o={};for(const k in a)o[k]=a[k]+(b[k]-a[k])*f;return o}
function resize(){const w=c3.clientWidth,h=c3.clientHeight;if(w&&h){R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();ov.width=v.clientWidth*2||480;ov.height=v.clientHeight*2||810}}
// ---- corps humain (mannequin Mixamo) animé par les points mesurés
const rig=new THREE.Group();G.add(rig);let B={},restQ={},restP={},ready=false,mscale=1;
const V=a=>new THREE.Vector3(...a);
new GLTFLoader().load('xbot.glb',g=>{const m=g.scene;rig.add(m);m.traverse(o=>{if(o.name==='Beta_Joints')o.visible=false});
 m.updateMatrixWorld(true);let skin=null;m.traverse(o=>{if(o.isBone)B[o.name.replace(/^mixamorig:?/,'')]=o;if(o.isSkinnedMesh&&o.name==='Beta_Surface')skin=o});
 for(const k in B){restQ[k]=B[k].getWorldQuaternion(new THREE.Quaternion());restP[k]=B[k].getWorldPosition(new THREE.Vector3())}
 const leg=restP.LeftUpLeg.distanceTo(restP.LeftLeg)+restP.LeftLeg.distanceTo(restP.LeftFoot);
 const dl_=D[cur];const q0=dl_.W[dl_.phq[0]];const dataLeg=(V(q0[7]).distanceTo(V(q0[9]))+V(q0[9]).distanceTo(V(q0[11])));mscale=dataLeg/leg;rig.scale.setScalar(mscale);
 // couleurs par région du corps (veste, pantalon, bonnet, peau, chaussures)
 const geo=skin.geometry,si=geo.attributes.skinIndex,sw=geo.attributes.skinWeight,pos=geo.attributes.position,bones=skin.skeleton.bones;
 
 let hy0=1e9,hy1=-1e9;for(let i=0;i<pos.count;i++){let bi=0,bw=-1;for(let j=0;j<4;j++){const w=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)][j];if(w>bw){bw=w;bi=[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)][j]}}if(/Head$/.test(bones[bi].name)){hy0=Math.min(hy0,pos.getY(i));hy1=Math.max(hy1,pos.getY(i))}}const thr=hy0+(hy1-hy0)*0.6;const col=new Float32Array(pos.count*3);const C=h=>new THREE.Color(h);
 const cJ=C(0x62604a),cS=C(0x57553f),cP=C(0x24272f),cK=C(0xdcae92),cH=C(0x4d5260),cW=C(0xf2f2f2);
 for(let i=0;i<pos.count;i++){let bi=0,bw=-1;for(let j=0;j<4;j++){const w=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)][j];if(w>bw){bw=w;bi=[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)][j]}}
  const n=bones[bi].name.replace(/^mixamorig:?/,'');let c=cJ;
  if(/Hand/.test(n))c=cK;else if(/Neck/.test(n))c=cK;else if(n==='Head')c=pos.getY(i)>thr?cH:cK;else if(/Shoulder|Arm|ForeArm/.test(n))c=cS;else if(/Toe|Foot/.test(n))c=cW;else if(/Leg|Hips/.test(n))c=cP;
  col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}

 geo.setAttribute('color',new THREE.BufferAttribute(col,3));skin.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:0});skin.castShadow=true;skin.frustumCulled=false;ready=true;resize()});
const tmpQ=new THREE.Quaternion(),tmpM=new THREE.Matrix4();
function basisQ(x,y){x=x.clone().normalize();const z=new THREE.Vector3().crossVectors(x,y).normalize();const yy=new THREE.Vector3().crossVectors(z,x).normalize();return new THREE.Quaternion().setFromRotationMatrix(tmpM.makeBasis(x,yy,z))}
function setWorldQ(b,q){const pq=b.parent.getWorldQuaternion(new THREE.Quaternion());b.quaternion.copy(pq.invert().multiply(q));b.updateMatrixWorld(true)}
function frameBone(b,tq,rq,restBone){ // oriente l'os selon un repère cible
 const d=new THREE.Quaternion().copy(tq).multiply(rq.clone().invert());setWorldQ(b,d.multiply(restQ[restBone]))}
function aim(name,child,target){const b=B[name],c=B[child];const bp=b.getWorldPosition(new THREE.Vector3()),cp=c.getWorldPosition(new THREE.Vector3());const cur=cp.sub(bp).normalize();const q=new THREE.Quaternion().setFromUnitVectors(cur,target.clone().normalize());setWorldQ(b,q.multiply(b.getWorldQuaternion(new THREE.Quaternion())))}
function dirTo(name,target){return target.clone().sub(B[name].getWorldPosition(new THREE.Vector3()))}
function drawBody(P){if(!ready)return;const hm=V(P[7]).add(V(P[8])).multiplyScalar(.5),sm=V(P[1]).add(V(P[2])).multiplyScalar(.5);
 const spine=sm.clone().sub(hm);{const h=Math.hypot(spine.x,spine.z),m=Math.max(h*1.4,Math.abs(spine.y));spine.y=Math.max(spine.y,m);spine.x*=.7;spine.z*=.7}const flat=v=>{v.y*=.15;if(Math.hypot(v.x,v.z)<1e-3)v.set(1,0,0);v.x=Math.max(v.x,Math.abs(v.x)*.2);return v};const hipX=flat(V(P[7]).sub(V(P[8]))),shX=flat(V(P[1]).sub(V(P[2])));
 // Hips
 const rHipX=restP.LeftUpLeg.clone().sub(restP.RightUpLeg),rUp=restP.Neck.clone().sub(restP.Hips);
 const hq=basisQ(hipX,spine),hr=basisQ(rHipX,rUp);const hips=B.Hips;
 hips.quaternion.identity();hips.parent.updateMatrixWorld(true);
 const hd=hq.clone().multiply(hr.clone().invert());setWorldQ(hips,hd.multiply(restQ.Hips));
 hips.position.copy(hips.parent.worldToLocal(hm.clone()));hips.updateMatrixWorld(true);
 // colonne : du bassin vers les épaules
 const rShX=restP.LeftArm.clone().sub(restP.RightArm);const cq=basisQ(shX,spine),cr=basisQ(rShX,rUp);
 const chest=cq.clone().multiply(cr.clone().invert()).multiply(restQ.Spine2);const hipW=hd.clone().multiply(restQ.Spine2);
 [['Spine',1/3],['Spine1',2/3],['Spine2',1]].forEach(([n,f])=>{const q=hipW.clone().slerp(chest,f);setWorldQ(B[n],q)});
 // tête / cou
 const head=V(P[0]).add(new THREE.Vector3(0,2.4,-1)),hup=head.clone().sub(sm);hup.y=Math.max(hup.y,Math.hypot(hup.x,hup.z)*1.2);
 const hq2=basisQ(shX,hup).multiply(cr.clone().invert()).multiply(restQ.Head);setWorldQ(B.Neck,chest.clone().slerp(hq2,.5));setWorldQ(B.Head,hq2);
 // bras et jambes
 [['Left',1,3,5,7,9,11],['Right',2,4,6,8,10,12]].forEach(([s,sh,el,wr,hp,kn,an])=>{
  aim(s+'Shoulder',s+'Arm',dirTo(s+'Shoulder',V(P[sh])));
  aim(s+'Arm',s+'ForeArm',dirTo(s+'Arm',V(P[el])));aim(s+'ForeArm',s+'Hand',dirTo(s+'ForeArm',V(P[wr])));
  aim(s+'Hand',s+'HandMiddle1',V(P[wr]).sub(V(P[el])));
  aim(s+'UpLeg',s+'Leg',dirTo(s+'UpLeg',V(P[kn])));aim(s+'Leg',s+'Foot',dirTo(s+'Leg',V(P[an])));
  aim(s+'Foot',s+'ToeBase',new THREE.Vector3(0,-.25,1))});
}
function draw3(t){const d=D[cur];const P=pose3(d,t);drawBody(P);
 const q0=d.W[d.phq[0]];ball.position.set((q0[11][0]+q0[12][0])/2+2,2.1,(q0[11][2]+q0[12][2])/2+20);
 dot.position.set((P[5][0]+P[6][0])/2,(P[5][1]+P[6][1])/2,(P[5][2]+P[6][2])/2);
 dl.target.position.set(0,40,0);G.rotation.y=rotY;R.render(scene,cam)}
// 2D overlay : trajectoire des mains sur la vidéo
const BONES=[[1,2],[1,3],[3,5],[2,4],[4,6],[1,7],[2,8],[7,8],[7,9],[9,11],[8,10],[10,12]];
function drawOv(t){const d=D[cur];octx.clearRect(0,0,ov.width,ov.height);const k=ov.width/480;octx.lineJoin='round';
 {const[i0,f0]=interp(d,t);const A=d.pose[i0],Bn=d.pose[i0+1]||A;const Pp=A.map((p,q)=>[p[0]+(Bn[q][0]-p[0])*f0,p[1]+(Bn[q][1]-p[1])*f0]);octx.strokeStyle='rgba(255,255,255,.75)';octx.lineWidth=2.2*k;BONES.forEach(([a,b])=>{octx.beginPath();octx.moveTo(Pp[a][0]*k,Pp[a][1]*k);octx.lineTo(Pp[b][0]*k,Pp[b][1]*k);octx.stroke()});octx.fillStyle='#fff';Pp.forEach(p=>{octx.beginPath();octx.arc(p[0]*k,p[1]*k,3.6*k,0,7);octx.fill()})}
 octx.lineWidth=4*k;
 const[i]=interp(d,t);function path(arr,col,upto){octx.strokeStyle=col;octx.beginPath();for(let q=0;q<=upto;q++){const F=arr.pose[q];const x=(F[5][0]+F[6][0])/2*k,y=(F[5][1]+F[6][1])/2*k;q?octx.lineTo(x,y):octx.moveTo(x,y)}octx.stroke()}
 path(d,'#ffb400',Math.min(i+1,d.pose.length-1));const F=d.pose[Math.min(i+1,d.pose.length-1)];octx.fillStyle='#ffb400';octx.beginPath();octx.arc((F[5][0]+F[6][0])/2*k,(F[5][1]+F[6][1])/2*k,8*k,0,7);octx.fill();octx.strokeStyle='#fff';octx.lineWidth=2*k;octx.stroke()}
function ui(t){const d=D[cur];const r=relAt(d,t),b=relAt(D[3],t*(D[3].phases[3]-D[3].phases[0])/(d.phases[3]-d.phases[0]||1)+0);
 // meilleur : même temps de phase
 let p=0;for(let i=0;i<4;i++)if(t>=d.phases[i]-0.04)p=i;
 const u=(()=>{const P=d.phases;let j=Math.min(3,p);if(j==3)return P[3]===P[3]?1+2:3;const f=(t-P[j])/(P[j+1]-P[j]);return j+Math.max(0,Math.min(1,f))})();
 const Pb=D[3].phases;const jb=Math.min(2,Math.floor(u));const tb=Pb[jb]+(u-jb)*(Pb[jb+1]-Pb[jb]);const rb=relAt(D[3],Math.min(tb,D[3].pt[D[3].pt.length-1]));
 const vals=[[r.lean.toFixed(0)+'°',rb.lean.toFixed(0)+'°'],[(r.hy>=0?'+':'')+r.hy.toFixed(1)+' %',(rb.hy>=0?'+':'')+rb.hy.toFixed(1)+' %'],[(r.gap>=0?'+':'')+r.gap.toFixed(0),(rb.gap>=0?'+':'')+rb.gap.toFixed(0)]];
 vals.forEach((x,i)=>{const c=$('cd'+i);c.querySelector('.a').textContent=x[0];c.querySelector('.b').textContent=x[1]});
 [...pr.children].forEach((b,i)=>b.classList.toggle('on',i===p));
 const HI=[null,null,2,0];[0,1,2].forEach(i=>$('cd'+i).classList.toggle('hl',HI[p]===i&&Math.abs(t-d.phases[p])<0.12));
 $('tip').textContent=d.tips[p];
 {const hy=handY(d,t);const all0=d.hand.map(x=>x[1]);const lo=Math.min(...all0),hi=Math.max(...all0);const hp=Math.round((hy-lo)/(hi-lo||1)*100);
 $('m0').textContent=hp+' %';$('b0').style.width=hp+'%';$('m1').textContent=r.lean.toFixed(0)+'°';$('b1').style.width=Math.min(100,Math.abs(r.lean)*3)+'%';$('m2').textContent=(r.gap>=0?'+':'')+r.gap.toFixed(0);$('b2').style.width=Math.min(100,Math.abs(r.gap)*1.2)+'%';
 const tp=d.tips[p],cut=tp.search(/[.!] /);$('hl').textContent=cut>0?tp.slice(0,cut+1):tp;$('sub').textContent=cut>0?tp.slice(cut+2):'Phase : '+NAMES[p];
 $('tm').textContent=t.toFixed(2)+' s';[...$('pb').children].forEach((b,i)=>b.classList.toggle('on',i===p));
 // vignette « au sommet » reliée à la main
 const near=Math.abs(t-d.phases[p])<0.3&&p>0;const ins=$('ins');ins.style.opacity=(guided&&(near||v.paused&&p>0&&Math.abs(t-d.phases[p])<0.3))?1:0;
 if(ins.style.opacity==='1'){const ph='lab/ph-'+cur+'-'+p+'.jpg',im=$('insi');if(D[cur].thumbs)im.src=D[cur].thumbs[p];else if(im.dataset.ph!==ph){im.dataset.ph=ph;vault.url(ph).then(u=>{if(im.dataset.ph===ph)im.src=u}).catch(()=>{})}$('inst').textContent=['Adresse','Au sommet','Avant impact','Finition'][p];
  const hp3=new THREE.Vector3(...pose3(d,t)[5]).add(new THREE.Vector3(...pose3(d,t)[6])).multiplyScalar(.5);hp3.applyMatrix4(G.matrixWorld).project(cam);const bw=c3.clientWidth,bh=c3.clientHeight;const hx=(hp3.x+1)/2*bw,hyy=(1-hp3.y)/2*bh;const ix=hx<bw/2?bw-84:12,iy=12;ins.style.left=ix+'px';ins.style.top=iy+'px';
  const L=$('lnk');L.setAttribute('viewBox','0 0 '+bw+' '+bh);L.innerHTML='<path d="M'+(ix+(hx<bw/2?0:72))+' '+(iy+60)+' L'+hx+' '+hyy+'" stroke="#222" stroke-width="1.5" fill="none"/><circle cx="'+hx+'" cy="'+hyy+'" r="4" fill="#222"/>'}else $('lnk').innerHTML='';}
 }
let scrDrag=false;
const tl=$('tl'),tx=tl.getContext('2d');
function handY(d,t){const[i,f]=interp(d,t);return d.hand[i][1]+(d.hand[i+1][1]-d.hand[i][1])*f}
function warp(t){const d=D[cur],P=d.phases,Pb=D[3].phases;let j=0;while(j<2&&t>P[j+1])j++;const f=Math.max(0,Math.min(1,(t-P[j])/(P[j+1]-P[j]||1)));return Pb[j]+f*(Pb[j+1]-Pb[j])}
function leanAt(d,t){return relAt(d,t).lean}
function drawTL(t){const W=tl.clientWidth*2,H=tl.clientHeight*2;if(tl.width!==W){tl.width=W;tl.height=H}const d=D[cur],k=2,pad=10*k,w=W-2*pad,x=tt=>pad+tt/d.dur*w;
 tx.clearRect(0,0,W,H);const N=140;
 const A=[],Bq=[],Cq=[];for(let i=0;i<=N;i++){const tt=Math.min(i/N*d.dur,d.pt[d.pt.length-1]);A.push(handY(d,tt));Bq.push(leanAt(d,tt));Cq.push(handY(D[3],Math.min(warp(i/N*d.dur),D[3].pt[D[3].pt.length-1])))}
 const nm=a=>{const lo=Math.min(...a),hi=Math.max(...a);return a.map(v=>(v-lo)/(hi-lo||1))};const nA=nm(A.concat(Cq));const a1=nA.slice(0,N+1),c1=nA.slice(N+1),b1=nm(Bq);
 const yy=v=>H-14*k-v*(H-34*k);
 // bande de phase : haut -> impact
 tx.fillStyle='rgba(255,255,255,.07)';tx.fillRect(x(d.phases[1]),6*k,x(d.phases[2])-x(d.phases[1]),H-20*k);
 tx.lineWidth=2.4*k;tx.lineJoin='round';
 const ci=Math.max(0,Math.min(N,Math.round(t/d.dur*N)));
 [[c1,'rgba(111,209,184,.9)',[6*k,5*k]],[b1,'#c9b6ff',[]],[a1,'#9fc3ff',[]]].forEach(([a,c,dash])=>{tx.setLineDash(dash);
  tx.globalAlpha=.22;tx.strokeStyle=c;tx.beginPath();a.forEach((v,i)=>{const X=x(i/N*d.dur),Y=yy(v);i?tx.lineTo(X,Y):tx.moveTo(X,Y)});tx.stroke();
  tx.globalAlpha=1;tx.lineWidth=3.2*k;tx.beginPath();for(let i=0;i<=ci;i++){const X=x(i/N*d.dur),Y=yy(a[i]);i?tx.lineTo(X,Y):tx.moveTo(X,Y)}tx.stroke();tx.lineWidth=2.4*k;
  tx.setLineDash([]);tx.fillStyle=c;tx.strokeStyle='#fff';tx.lineWidth=2*k;tx.beginPath();tx.arc(x(ci/N*d.dur),yy(a[ci]),6*k,0,7);tx.fill();tx.stroke();tx.lineWidth=2.4*k});tx.setLineDash([]);
 d.phases.forEach((p,i)=>{const X=x(p);tx.strokeStyle='rgba(255,207,107,.7)';tx.lineWidth=1.4*k;tx.setLineDash([3*k,4*k]);tx.beginPath();tx.moveTo(X,6*k);tx.lineTo(X,H-8*k);tx.stroke();tx.setLineDash([]);tx.fillStyle='#ffcf6b';tx.beginPath();tx.arc(X,yy(a1[Math.round(p/d.dur*N)]),5*k,0,7);tx.fill()});
 const X=x(Math.min(t,d.dur));tx.strokeStyle='#fff';tx.lineWidth=2.5*k;tx.beginPath();tx.moveTo(X,4*k);tx.lineTo(X,H-6*k);tx.stroke();tx.fillStyle='#fff';tx.beginPath();tx.arc(X,5*k,6*k,0,7);tx.fill()}
let tdrag=false;function seekTL(e){const r=tl.getBoundingClientRect();const f=Math.max(0,Math.min(1,((e.clientX-r.left)-10)/(r.width-20)));v.pause();$('play').textContent='▶';v.currentTime=f*D[cur].dur}
tl.addEventListener('pointerdown',e=>{tdrag=true;tl.setPointerCapture(e.pointerId);seekTL(e)});tl.addEventListener('pointermove',e=>{if(tdrag)seekTL(e)});tl.addEventListener('pointerup',()=>tdrag=false);
function frame(){const t=v.currentTime;draw3(t);drawOv(t);ui(t);drawTL(t);requestAnimationFrame(frame)}
function load(n){cur=n;try{renderData()}catch(e){}[...sw.children].forEach(b=>{if(b.dataset.n)b.classList.toggle('on',+b.dataset.n===n)});if(D[n].url){v.src=D[n].url;const c=D[n].crop;Object.assign(v.style,{inset:'auto',left:c.l+'%',top:c.t+'%',width:c.w+'%',height:c.h+'%',maxWidth:'none'})}else{v.removeAttribute('src');v.style.cssText='';vault.url('lab/swing-'+n+'.mp4').then(u=>{if(cur===n){v.src=u;v.playbackRate=spd;v.load()}}).catch(()=>{})};v.playbackRate=spd;v.load();rebuildTrails();v.onloadedmetadata=()=>{v.currentTime=D[n].phases[0];resize()};$('play').textContent='▶'}
function goPhase(i){v.pause();$('play').textContent='▶';v.currentTime=D[cur].phases[i]}
$('play').onclick=()=>{if(v.paused){if(v.currentTime>=D[cur].dur-0.05)v.currentTime=0;v.playbackRate=spd;v.play();$('play').textContent='❚❚'}else{v.pause();$('play').textContent='▶'}};
v.onended=()=>{$('play').textContent='▶'};
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{spd=+b.dataset.sp;v.playbackRate=spd;document.querySelectorAll('[data-sp]').forEach(x=>x.classList.toggle('on',x===b))});
document.querySelectorAll('[data-vm]').forEach(b=>b.onclick=()=>{const m=b.dataset.vm;document.querySelectorAll('[data-vm]').forEach(x=>x.classList.toggle('on',x===b));$('stage').className='stage '+(m==='both'?'both':'one');$('vbox').style.display=m==='3d'?'none':'';$('tbox').style.display=m==='video'?'none':'';setTimeout(resize,50)});

// ===== Mes données =====
const ST=await (await fetch('stats.json')).json();
const MET=[
 ['tempo','Rythme montée ↔ descente','',2.8,3.2,1,'Monte lentement, descends plus vite : vise 3 pour 1.'],
 ['epaules','Rotation des épaules','°',80,100,0,'Tourne le dos vers la cible en haut de montée.'],
 ['hanches','Rotation des hanches','°',35,50,0,'Laisse les hanches tourner plus en montée (sans les bloquer).'],
 ['xfactor','Écart épaules – hanches','°',35,50,0,'Les épaules tournent plus que les hanches : c’est ta réserve de puissance.'],
 ['bras_haut','Bras gauche en haut','°',150,180,0,'Garde le bras gauche long, pas plié, au sommet.'],
 ['bras_impact','Bras gauche à l’impact','°',165,180,0,'Bras gauche bien tendu au moment de toucher la balle.'],
 ['tete','Tête : bouge de côté','%',0,4,1,'Garde la tête immobile jusqu’à l’impact.'],
 ['glisse_impact','Hanches vers la cible','%',3,9,1,'Les hanches avancent un peu vers la cible en descente.'],
 ['genou_a','Genoux fléchis (adresse)','°',145,160,0,'Plie un peu plus les genoux au départ (angle plus petit = plus fléchi).'],
 ['ecart','Mains–genoux à l’impact','',-5,8,0,'Plus c’est grand, plus tu te redresses : reste penché jusqu’à la balle.'],
 ['vmax','Vitesse des mains','×taille/s',null,null,1,'À comparer d’un swing à l’autre (plus haut = plus rapide).']
];
function renderData(){const el=$('data');const keys=Object.keys(ST);const cu=ST[cur];
 const avg=k=>{const a=keys.map(x=>ST[x][k]).filter(x=>x!=null);return a.reduce((p,c)=>p+c,0)/a.length};
 const rows=MET.map(([k,l,u,lo,hi,dec,adv])=>{const val=cu[k];const vals=keys.map(x=>ST[x][k]).filter(x=>x!=null);
  let st='mid',dist=0;if(lo!=null&&val!=null){if(val<lo){st='ko';dist=(lo-val)/(hi-lo)}else if(val>hi){st='ko';dist=(val-hi)/(hi-lo)}else st='ok'}
  return {k,l,u,lo,hi,dec,adv,val,vals,st,dist,avg:avg(k)}});
 const pr=rows.filter(r=>r.st==='ko').sort((a,b)=>b.dist-a.dist).slice(0,3);
 let h='<h2>📊 Mes données · '+(cur>8?'Mon swing '+(cur-8):'Swing '+cur)+'</h2><div class="s">Chaque ligne compare ce swing (point rouge) à tes autres swings (points gris), à ton meilleur le 3 (vert) et à la zone visée (bande verte). Mesures estimées sur vidéo de face : à utiliser pour comparer, pas comme valeurs exactes.</div>';
 h+=pr.length?'<h2 style="font-size:15px">À travailler en priorité</h2><div class="prio">'+pr.map((r,i)=>'<div><b class="n">'+(i+1)+'</b><span><div class="t">'+r.l+' : '+r.val.toFixed(r.dec)+r.u+' <span class="mid">(visé '+r.lo+'–'+r.hi+')</span></div><div class="d">'+r.adv+'</div></span></div>').join('')+'</div>':'<div class="s ok">Tout est dans la zone visée sur ce swing 👌</div>';
 h+='<div class="lgd"><span><i style="background:#ff5d5d"></i>Ce swing</span><span><i style="background:#6c7d99"></i>Les autres</span><span><i style="background:#1ea046"></i>Meilleur (3)</span><span><i style="background:rgba(111,209,184,.5)"></i>Zone visée</span></div>';
 rows.forEach(r=>{if(r.val==null){h+='<div class="mr"><div class="top"><span class="lb">'+r.l+'</span><span class="vl mid">mesure incertaine</span></div></div>';return}
  const all=r.vals.concat(r.lo!=null?[r.lo,r.hi]:[]);const mn=Math.min(...all),mx=Math.max(...all),pad=(mx-mn)*.08||1,a=mn-pad,b=mx+pad,X=v=>((v-a)/(b-a)*100).toFixed(1)+'%';
  h+='<div class="mr"><div class="top"><span class="lb">'+r.l+'</span><span class="vl '+r.st+'">'+r.val.toFixed(r.dec)+'<small>'+r.u+'</small></span></div><div class="trk"><div class="ln"></div>'+(r.lo!=null?'<div class="bd" style="left:'+X(r.lo)+';width:calc('+X(r.hi)+' - '+X(r.lo)+')"></div>':'')
  +keys.map(x=>{const v=ST[x][r.k];return v==null||+x===cur?'':'<div class="dt'+(+x===3?' bs':'')+'" style="left:'+X(v)+'"></div>'}).join('')+'<div class="dt cu" style="left:'+X(r.val)+'"></div></div><div class="ad">'+(r.st==='ko'?'<span class="ko">Hors zone · </span>':r.st==='ok'?'<span class="ok">Dans la zone · </span>':'')+r.adv+' <span style="color:#6c7d99">Moyenne : '+r.avg.toFixed(r.dec)+r.u+'</span></div></div>'});
 el.innerHTML=h}
renderData();
// ===== Analyser ma propre vidéo =====
$('upf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const bx=$('upm');bx.style.display='flex';$('upt').textContent='Chargement du modèle d’analyse (une seule fois)…';
 try{const {analyze}=await import('./analyze.js');const {d,st}=await analyze(f,D[3],p=>{$('upt').textContent='Analyse de ton swing… '+Math.round(p*100)+' %'});
  const n=9+Object.keys(D).filter(k=>+k>=9).length;d.n=n;prep(d);D[n]=d;ST[n]=st;chip(n,'Mon swing '+(n-8));load(n);setTimeout(()=>{document.querySelector('.app').scrollIntoView({behavior:'smooth'})},200);bx.style.display='none'}
 catch(err){$('upt').innerHTML='⚠️ '+(err.message||err)+'<br><button class="pill" onclick="this.parentNode.parentNode.style.display=\'none\'">OK</button>'}
 e.target.value=''};
let guided=true;
$('mG').onclick=()=>{guided=true;$('mG').classList.add('on');$('mF').classList.remove('on');$('stage').className='stage both';$('vbox').style.display='';setTimeout(resize,50)};
$('mF').onclick=()=>{guided=false;$('mF').classList.add('on');$('mG').classList.remove('on');$('stage').className='stage one';$('vbox').style.display='none';setTimeout(resize,50);v.playbackRate=spd;if(v.paused){v.currentTime=0;v.play();$('play').textContent='❚❚'}};
$('rep').onclick=()=>{v.currentTime=D[cur].phases[0];v.playbackRate=spd;v.play();$('play').textContent='❚❚'};
[...$('pb').children].forEach((b,i)=>b.onclick=()=>goPhase(i));
$('face').onclick=()=>{rotY=0};$('cmp').onclick=()=>{cmp=!cmp;$('cmp').classList.toggle('on',cmp);rebuildTrails()};

let dr=null;c3.addEventListener('pointerdown',e=>{dr=e.clientX;c3.setPointerCapture(e.pointerId)});c3.addEventListener('pointermove',e=>{if(dr!=null){rotY+=(e.clientX-dr)*0.012;dr=e.clientX}});c3.addEventListener('pointerup',()=>dr=null);
addEventListener('resize',resize);
load(3);frame();
})();
