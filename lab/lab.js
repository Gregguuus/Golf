(async()=>{
const D=await (await fetch('data.json')).json();
const NAMES=['ADRESSE','HAUT','AVANT IMPACT','FINITION'];
const $=id=>document.getElementById(id);
let cur=3,spd=0.25,cmp=true,ph=0,rotY=0;
const v=$('v'),ov=$('ov'),octx=ov.getContext('2d');
function prep(d){const q=d.phq[0],P=d.pose[q];const hip=[(P[7][0]+P[8][0])/2,(P[7][1]+P[8][1])/2,(P[7][2]+P[8][2])/2];const gy=(P[11][1]+P[12][1])/2;d.o={hip,gy,s:100/d.H};
 d.W=d.pose3.map(F=>F.map(p=>[(p[0]-hip[0])*d.o.s,(gy-p[1])*d.o.s,-(p[2]-hip[2])*d.o.s]));
 d.hand=d.W.map(F=>[(F[5][0]+F[6][0])/2,(F[5][1]+F[6][1])/2,(F[5][2]+F[6][2])/2]);}
Object.values(D).forEach(prep);
// UI
const sw=$('swings');for(let n=1;n<=8;n++){const b=document.createElement('button');b.className='pill'+(n===cur?' on':'');b.textContent='Swing '+n;b.onclick=()=>load(n);sw.appendChild(b)}
const pr=$('phases');NAMES.forEach((nm,i)=>{const b=document.createElement('button');b.className='pill';b.textContent=nm;b.onclick=()=>goPhase(i);pr.appendChild(b)});
const cards=$('cards');['INCLINAISON BUSTE','TÊTE : HAUTEUR','MAINS - GENOUX'].forEach((t,i)=>{const c=document.createElement('div');c.className='card';c.id='cd'+i;c.innerHTML=`<div class="l">${t}</div><div class="a">–</div><div class="s" style="color:#d73232">toi</div><div class="b">–</div><div class="s" style="color:#1ea046">meilleur (3)</div>`;cards.appendChild(c)});
// 3D
const c3=$('c3');const R=new THREE.WebGLRenderer({canvas:c3,antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(30,480/810,1,2000);cam.position.set(0,50,300);cam.lookAt(0,52,0);
scene.add(new THREE.HemisphereLight(0xffffff,0xb8c2d0,0.8));const dl=new THREE.DirectionalLight(0xffffff,0.9);dl.position.set(60,190,140);dl.castShadow=true;dl.shadow.mapSize.set(1024,1024);const sc_=dl.shadow.camera;sc_.left=-90;sc_.right=90;sc_.top=120;sc_.bottom=-40;sc_.near=10;sc_.far=500;dl.shadow.radius=4;scene.add(dl);
const G=new THREE.Group();scene.add(G);
const floor=new THREE.Mesh(new THREE.CircleGeometry(95,64),new THREE.MeshStandardMaterial({color:0x3f7d45,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=-1;floor.receiveShadow=true;G.add(floor);
const ring=new THREE.Mesh(new THREE.RingGeometry(93,95,64),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7}));ring.rotation.x=-Math.PI/2;ring.position.y=-0.9;G.add(ring);
const std=(c,r=.75)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:0});
const COL={jacket:0x62604a,sleeve:0x57553f,pants:0x23262e,skin:0xdcae92,shoe:0xf3f3f3,sole:0x8a6a4a,hat:0x4a4f5c,hat2:0xd9dbe0};
const Y=new THREE.Vector3(0,1,0),mk=(g,m)=>{const o=new THREE.Mesh(g,m);o.castShadow=true;G.add(o);return o};
const cyl=new THREE.CylinderGeometry(1,1,1,20),sph=new THREE.SphereGeometry(1,24,18);
function bone(m,a,b,ra,rb){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dr=B.clone().sub(A),len=Math.max(dr.length(),.001);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(Y,dr.normalize());m.scale.set(1,len,1);m.geometry.dispose();m.geometry=new THREE.CylinderGeometry(rb,ra,1,20)}
const mats={jk:std(COL.jacket),sl:std(COL.sleeve),pa:std(COL.pants),sk:std(COL.skin,.6),sh:std(COL.shoe,.5)};
const B_={};['uaL','uaR','faL','faR','thL','thR','shL','shR','neck'].forEach(k=>{B_[k]=mk(cyl,k.startsWith('ua')||k.startsWith('fa')?mats.sl:k=='neck'?mats.sk:mats.pa)});
const J_={};['shL','shR','elL','elR','knL','knR','hipL','hipR'].forEach(k=>{J_[k]=mk(sph,k.startsWith('sh')||k.startsWith('el')?mats.sl:mats.pa)});
const torso=mk(sph,mats.jk),pelvis=mk(sph,mats.pa),head=mk(sph,mats.sk),beanie=mk(new THREE.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI/1.75),std(COL.hat,.9)),band=mk(new THREE.TorusGeometry(1,.16,10,28),std(COL.hat2,.9)),pom=mk(sph,std(COL.hat2,.9));
const hands=[0,1].map(()=>mk(sph,mats.sk)),shoes=[0,1].map(()=>mk(sph,mats.sh));
const ball=mk(sph,std(0xffffff,.4));ball.scale.setScalar(2.1);
const dot=new THREE.Mesh(new THREE.SphereGeometry(2.6,14,10),new THREE.MeshBasicMaterial({color:0xffb400}));G.add(dot);
let trailA=null,trailB=null;
function tube(path,color){const pts=path.map(p=>new THREE.Vector3(...p));const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),120,0.55,6,false);const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color}));G.add(m);return m}
function rebuildTrails(){if(trailA)G.remove(trailA);if(trailB)G.remove(trailB);const d=D[cur];trailA=tube(d.hand,0xffb400);trailB=null;if(cmp&&cur!==3)trailB=tube(D[3].hand,0x1ea046)}
function interp(d,t){const pt=d.pt;let i=0;while(i<pt.length-2&&pt[i+1]<t)i++;const f=Math.min(1,Math.max(0,(t-pt[i])/(pt[i+1]-pt[i]||1)));return[i,f]}
function pose3(d,t){const[i,f]=interp(d,t);const A=d.W[i],B=d.W[i+1];return A.map((p,k)=>[p[0]+(B[k][0]-p[0])*f,p[1]+(B[k][1]-p[1])*f,p[2]+(B[k][2]-p[2])*f])}
function relAt(d,t){const[i,f]=interp(d,t);const a=d.rel[i],b=d.rel[i+1];const o={};for(const k in a)o[k]=a[k]+(b[k]-a[k])*f;return o}
function resize(){const w=c3.clientWidth,h=c3.clientHeight;if(w&&h){R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();ov.width=v.clientWidth*2||480;ov.height=v.clientHeight*2||810}}
const V=a=>new THREE.Vector3(...a),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
function ell(m,c,xa,ya,rx,ry,rz){const x=xa.clone().normalize(),y=ya.clone().normalize(),z=new THREE.Vector3().crossVectors(x,y).normalize();x.crossVectors(y,z).normalize();m.position.copy(c);m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));m.scale.set(rx,ry,rz)}
function draw3(t){const d=D[cur];const P=pose3(d,t);
 const sL=P[1],sR=P[2],hL=P[7],hR=P[8],sm=mid(sL,sR),hm=mid(hL,hR);
 const ws=V(sR).sub(V(sL)),spine=V(sm).sub(V(hm));
 ell(torso,V(hm).lerp(V(sm),.55),ws,spine,ws.length()*.54,spine.length()*.58,7.2);
 const wh=V(hR).sub(V(hL));ell(pelvis,V(hm).lerp(V(sm),.06),wh,spine,wh.length()*.56,8,7.2);
 bone(B_.uaL,sL,P[3],4.3,3.7);bone(B_.faL,P[3],P[5],3.6,2.7);bone(B_.uaR,sR,P[4],4.3,3.7);bone(B_.faR,P[4],P[6],3.6,2.7);
 bone(B_.thL,hL,P[9],6.4,4.8);bone(B_.shL,P[9],P[11],4.7,3.4);bone(B_.thR,hR,P[10],6.4,4.8);bone(B_.shR,P[10],P[12],4.7,3.4);
 J_.shL.position.set(...sL);J_.shR.position.set(...sR);J_.elL.position.set(...P[3]);J_.elR.position.set(...P[4]);J_.knL.position.set(...P[9]);J_.knR.position.set(...P[10]);J_.hipL.position.set(...hL);J_.hipR.position.set(...hR);
 [['shL',4.6],['shR',4.6],['elL',3.7],['elR',3.7],['knL',4.8],['knR',4.8],['hipL',6.2],['hipR',6.2]].forEach(([k,r])=>J_[k].scale.setScalar(r));
 const nb=V(sm).add(spine.clone().normalize().multiplyScalar(4));const hc=V(P[0]).add(new THREE.Vector3(0,2.4,-1));
 bone(B_.neck,nb.toArray(),hc.clone().add(new THREE.Vector3(0,-4,0)).toArray(),2.9,2.6);
 head.position.copy(hc);head.scale.set(5.6,7.4,6.2);
 beanie.position.copy(hc).add(new THREE.Vector3(0,1.6,0));beanie.scale.set(6.2,6.6,6.8);band.position.copy(hc).add(new THREE.Vector3(0,2.2,0));band.rotation.x=Math.PI/2;band.scale.set(6.3,6.5,6.3);pom.position.copy(hc).add(new THREE.Vector3(0,9.3,0));pom.scale.setScalar(2.4);
 hands[0].position.set(...P[5]);hands[1].position.set(...P[6]);hands.forEach(h=>h.scale.set(3,3.4,3));
 [11,12].forEach((j,i)=>{shoes[i].position.set(P[j][0],P[j][1]-2,P[j][2]+3.5);shoes[i].scale.set(3.6,2.6,7.6)});
 const q0=d.W[d.phq[0]];ball.position.set((q0[11][0]+q0[12][0])/2+2,2.1,(q0[11][2]+q0[12][2])/2+20);
 const hd=mid(P[5],P[6]);dot.position.set(...hd);
 dl.target.position.set(0,40,0);G.rotation.y=rotY;R.render(scene,cam)}
// 2D overlay : trajectoire des mains sur la vidéo
function drawOv(t){const d=D[cur];octx.clearRect(0,0,ov.width,ov.height);const k=ov.width/480;octx.lineWidth=4*k;octx.lineJoin='round';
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
 if(!scrDrag)$('scr').value=Math.round(t/d.dur*1000)}
let scrDrag=false;
function frame(){const t=v.currentTime;draw3(t);drawOv(t);ui(t);requestAnimationFrame(frame)}
function load(n){cur=n;[...sw.children].forEach((b,i)=>b.classList.toggle('on',i+1===n));v.src='swing-'+n+'.mp4';v.playbackRate=spd;v.load();rebuildTrails();v.onloadedmetadata=()=>{v.currentTime=D[n].phases[0];resize()};$('play').textContent='▶ Lecture'}
function goPhase(i){v.pause();$('play').textContent='▶ Lecture';v.currentTime=D[cur].phases[i]}
$('play').onclick=()=>{if(v.paused){if(v.currentTime>=D[cur].dur-0.05)v.currentTime=0;v.playbackRate=spd;v.play();$('play').textContent='❚❚ Pause'}else{v.pause();$('play').textContent='▶ Lecture'}};
v.onended=()=>{$('play').textContent='▶ Lecture'};
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{spd=+b.dataset.sp;v.playbackRate=spd;document.querySelectorAll('[data-sp]').forEach(x=>x.classList.toggle('on',x===b))});
document.querySelectorAll('[data-vm]').forEach(b=>b.onclick=()=>{const m=b.dataset.vm;document.querySelectorAll('[data-vm]').forEach(x=>x.classList.toggle('on',x===b));$('stage').className='stage '+(m==='both'?'both':'one');$('vbox').style.display=m==='3d'?'none':'';$('tbox').style.display=m==='video'?'none':'';setTimeout(resize,50)});
$('face').onclick=()=>{rotY=0};$('cmp').onclick=()=>{cmp=!cmp;$('cmp').classList.toggle('on',cmp);rebuildTrails()};
const sc=$('scr');sc.oninput=()=>{scrDrag=true;v.pause();v.currentTime=sc.value/1000*D[cur].dur};sc.onchange=()=>{scrDrag=false};
let dr=null;c3.addEventListener('pointerdown',e=>{dr=e.clientX;c3.setPointerCapture(e.pointerId)});c3.addEventListener('pointermove',e=>{if(dr!=null){rotY+=(e.clientX-dr)*0.012;dr=e.clientX}});c3.addEventListener('pointerup',()=>dr=null);
addEventListener('resize',resize);
load(3);frame();
})();
