(async()=>{
const D=await (await fetch('data.json')).json();
const NAMES=['ADRESSE','HAUT','AVANT IMPACT','FINITION'];
const $=id=>document.getElementById(id);
let cur=3,spd=0.25,cmp=true,ph=0,rotY=0;
const v=$('v'),ov=$('ov'),octx=ov.getContext('2d');
function prep(d){const q=d.phq[0],P=d.pose[q];const hip=[(P[7][0]+P[8][0])/2,(P[7][1]+P[8][1])/2,(P[7][2]+P[8][2])/2];const gy=(P[11][1]+P[12][1])/2;d.o={hip,gy,s:100/d.H};
 d.W=d.pose.map(F=>F.map(p=>[(p[0]-hip[0])*d.o.s,(gy-p[1])*d.o.s,-(p[2]-hip[2])*d.o.s]));
 d.hand=d.W.map(F=>[(F[5][0]+F[6][0])/2,(F[5][1]+F[6][1])/2,(F[5][2]+F[6][2])/2]);}
Object.values(D).forEach(prep);
// UI
const sw=$('swings');for(let n=1;n<=8;n++){const b=document.createElement('button');b.className='pill'+(n===cur?' on':'');b.textContent='Swing '+n;b.onclick=()=>load(n);sw.appendChild(b)}
const pr=$('phases');NAMES.forEach((nm,i)=>{const b=document.createElement('button');b.className='pill';b.textContent=nm;b.onclick=()=>goPhase(i);pr.appendChild(b)});
const cards=$('cards');['INCLINAISON BUSTE','TÊTE : HAUTEUR','MAINS - GENOUX'].forEach((t,i)=>{const c=document.createElement('div');c.className='card';c.id='cd'+i;c.innerHTML=`<div class="l">${t}</div><div class="a">–</div><div class="s" style="color:#d73232">toi</div><div class="b">–</div><div class="s" style="color:#1ea046">meilleur (3)</div>`;cards.appendChild(c)});
// 3D
const c3=$('c3');const R=new THREE.WebGLRenderer({canvas:c3,antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(32,480/810,1,2000);cam.position.set(0,50,215);cam.lookAt(0,50,0);
scene.add(new THREE.HemisphereLight(0xffffff,0x9aa3b0,0.95));const dl=new THREE.DirectionalLight(0xffffff,0.8);dl.position.set(80,200,160);scene.add(dl);
const G=new THREE.Group();scene.add(G);
const floor=new THREE.Mesh(new THREE.CircleGeometry(70,48),new THREE.MeshBasicMaterial({color:0x4e8f4a,transparent:true,opacity:.5}));floor.rotation.x=-Math.PI/2;floor.position.y=-1;G.add(floor);
const grid=new THREE.GridHelper(140,14,0xc4c9d2,0xd5d9e0);grid.position.y=-0.5;G.add(grid);
const mat=c=>new THREE.MeshPhongMaterial({color:c,shininess:25});
const COL={jacket:0x5d5c47,pants:0x20232a,skin:0xe0b79a,shoe:0xf4f4f4,hat:0x5d6270};
const unit=new THREE.CylinderGeometry(1,1,1,14);
function limb(color){const m=new THREE.Mesh(unit,mat(color));G.add(m);return m}
function place(m,a,b,ra,rb){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b);const dir=B.clone().sub(A);const len=Math.max(dir.length(),0.001);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());m.scale.set((ra+rb)/2,len,(ra+rb)/2)}
const LB=[['uaL',1,3,COL.jacket,4],['faL',3,5,COL.jacket,2.6],['uaR',2,4,COL.jacket,3.2],['faR',4,6,COL.jacket,2.6],['thL',7,9,COL.pants,5],['shL',9,11,COL.pants,3.6],['thR',8,10,COL.pants,5],['shR',10,12,COL.pants,3.6]];
const LM={};LB.forEach(([k,,,c])=>LM[k]=limb(c));
const torso=limb(COL.jacket);const head=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),mat(COL.skin));const hat=new THREE.Mesh(new THREE.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/1.7),mat(COL.hat));G.add(head,hat);
const hands=[0,1].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),mat(COL.skin));G.add(m);return m});
const feet=[0,1].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),mat(COL.shoe));m.scale.set(1,.55,1.8);G.add(m);return m});
const ball=new THREE.Mesh(new THREE.SphereGeometry(2,16,12),new THREE.MeshPhongMaterial({color:0xffffff}));G.add(ball);
const dot=new THREE.Mesh(new THREE.SphereGeometry(2.6,14,10),new THREE.MeshBasicMaterial({color:0xffb400}));G.add(dot);
let trailA=null,trailB=null;
function tube(path,color){const pts=path.map(p=>new THREE.Vector3(...p));const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),120,0.9,6,false);const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color}));G.add(m);return m}
function rebuildTrails(){if(trailA)G.remove(trailA);if(trailB)G.remove(trailB);const d=D[cur];trailA=tube(d.hand,0xffb400);trailB=null;if(cmp&&cur!==3)trailB=tube(D[3].hand,0x1ea046)}
function interp(d,t){const pt=d.pt;let i=0;while(i<pt.length-2&&pt[i+1]<t)i++;const f=Math.min(1,Math.max(0,(t-pt[i])/(pt[i+1]-pt[i]||1)));return[i,f]}
function pose3(d,t){const[i,f]=interp(d,t);const A=d.W[i],B=d.W[i+1];return A.map((p,k)=>[p[0]+(B[k][0]-p[0])*f,p[1]+(B[k][1]-p[1])*f,p[2]+(B[k][2]-p[2])*f])}
function relAt(d,t){const[i,f]=interp(d,t);const a=d.rel[i],b=d.rel[i+1];const o={};for(const k in a)o[k]=a[k]+(b[k]-a[k])*f;return o}
function resize(){const w=c3.clientWidth,h=c3.clientHeight;if(w&&h){R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();ov.width=v.clientWidth*2||480;ov.height=v.clientHeight*2||810}}
function draw3(t){const d=D[cur];const P=pose3(d,t);const L=(i)=>P[i];
 LB.forEach(([k,a,b,,r])=>place(LM[k],L(a),L(b),r,r*.85));
 const sm=[(P[1][0]+P[2][0])/2,(P[1][1]+P[2][1])/2,(P[1][2]+P[2][2])/2],hm=[(P[7][0]+P[8][0])/2,(P[7][1]+P[8][1])/2,(P[7][2]+P[8][2])/2];
 place(torso,sm,hm,11.5,9.5);torso.scale.z=torso.scale.x*.62;
 head.position.set(P[0][0],P[0][1]+3,P[0][2]);head.scale.set(6.2,7.6,6.2);hat.position.set(P[0][0],P[0][1]+4.5,P[0][2]);hat.scale.set(6.7,6.2,6.7);
 hands[0].position.set(...P[5]);hands[1].position.set(...P[6]);hands.forEach(h=>h.scale.setScalar(2.6));
 feet[0].position.set(P[11][0],P[11][1]-2,P[11][2]+2);feet[1].position.set(P[12][0],P[12][1]-2,P[12][2]+2);feet.forEach(f=>f.scale.set(3.2,2,6.5));
 const q0=d.W[d.phq[0]];ball.position.set(-(q0[11][0]+q0[12][0])/2*0+ (q0[11][0]+q0[12][0])/2 -4,2,((q0[11][2]+q0[12][2])/2)+18);
 const hd=(P[5][0]+P[6][0])/2,hy=(P[5][1]+P[6][1])/2,hz=(P[5][2]+P[6][2])/2;dot.position.set(hd,hy,hz);
 G.rotation.y=rotY;R.render(scene,cam)}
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
