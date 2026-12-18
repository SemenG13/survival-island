import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $=id=>document.getElementById(id);
const isMobile=matchMedia('(max-width: 760px), (pointer: coarse)').matches;
let audioCtx=null,masterGain=null,ambienceGain=null,oceanGain=null,windGain=null,audioReady=false,audioMuted=false,audioVolume=.55;
let oceanSource=null,windSource=null,lastStepAt=0,lastBirdAt=0,lastNightAt=0;
function makeNoiseBuffer(ctx,seconds=3){const b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*seconds),ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
function startAudio(){
 if(audioReady)return;
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC){toast('Браузер не поддерживает Web Audio');return}
 audioCtx=new AC();masterGain=audioCtx.createGain();masterGain.gain.value=audioVolume;masterGain.connect(audioCtx.destination);
 ambienceGain=audioCtx.createGain();ambienceGain.gain.value=1;ambienceGain.connect(masterGain);
 const noise=makeNoiseBuffer(audioCtx,4);
 oceanSource=audioCtx.createBufferSource();oceanSource.buffer=noise;oceanSource.loop=true;
 const oceanFilter=audioCtx.createBiquadFilter();oceanFilter.type='lowpass';oceanFilter.frequency.value=520;
 oceanGain=audioCtx.createGain();oceanGain.gain.value=.12;oceanSource.connect(oceanFilter);oceanFilter.connect(oceanGain);oceanGain.connect(ambienceGain);oceanSource.start();
 windSource=audioCtx.createBufferSource();windSource.buffer=noise;windSource.loop=true;
 const windFilter=audioCtx.createBiquadFilter();windFilter.type='lowpass';windFilter.frequency.value=850;
 windGain=audioCtx.createGain();windGain.gain.value=.055;windSource.connect(windFilter);windFilter.connect(windGain);windGain.connect(ambienceGain);windSource.start();
 audioReady=true;audioCtx.resume();toast('Звуковое окружение включено');
}
function tone(freq,duration,type='sine',volume=.06,slide=0){
 if(!audioReady||audioMuted)return;const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),t+duration);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+duration);
}
function soundNoise(duration=.18,volume=.045,filter=1200){
 if(!audioReady||audioMuted)return;const src=audioCtx.createBufferSource(),f=audioCtx.createBiquadFilter(),g=audioCtx.createGain(),t=audioCtx.currentTime;src.buffer=makeNoiseBuffer(audioCtx,duration);f.type='lowpass';f.frequency.value=filter;g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);src.connect(f);f.connect(g);g.connect(masterGain);src.start();src.stop(t+duration);
}
function soundStep(){soundNoise(.11,.055,650);tone(95,.07,'triangle',.025,-25)}
function soundFire(){if(audioReady&&!audioMuted){soundNoise(.12,.025,2400);if(Math.random()<.25)tone(700+Math.random()*500,.035,'sine',.012)}}
function setAudioVolume(v){audioVolume=v;if(masterGain)masterGain.gain.setTargetAtTime(audioMuted?0:v,audioCtx.currentTime,.08)}

const scene=new THREE.Scene();scene.background=new THREE.Color(0x9ab8b2);scene.fog=new THREE.Fog(0x9ab8b2,24,85);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,180);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.5:2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.outputColorSpace=THREE.SRGBColorSpace;$('game').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd9edff,0x40513b,2.0));
const sun=new THREE.DirectionalLight(0xffe4bd,2.3);sun.position.set(-25,38,18);sun.castShadow=true;sun.shadow.mapSize.set(isMobile?1024:2048,isMobile?1024:2048);sun.shadow.camera.left=-38;sun.shadow.camera.right=38;sun.shadow.camera.top=38;sun.shadow.camera.bottom=-38;scene.add(sun);
function canvasTexture(canvas,repeat=1){const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());return t}
function makeSurfaceTexture(kind,size=1024){
 const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');
 const palettes={sand:['#b9a078','#d8c49b','#8e7958'],grass:['#263f27','#53733a','#78934d'],bark:['#30251d','#725039','#a17b51'],rock:['#414744','#777d78','#b1b2a7']};
 const pal=palettes[kind];x.fillStyle=pal[0];x.fillRect(0,0,size,size);
 let seed=kind==='sand'?192:kind==='grass'?472:kind==='bark'?836:119;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 // Multi-scale mineral/soil mottling, not a flat colour with sparse dots.
 for(let layer=0;layer<5;layer++){const count=[900,2200,5200,11000,21000][layer],radius=[22,13,7,3,1][layer];for(let i=0;i<count;i++){const px=rnd()*size,py=rnd()*size,r=radius*(.25+rnd()*1.8);x.globalAlpha=.035+rnd()*.16;x.fillStyle=pal[Math.floor(rnd()*3)];x.beginPath();x.ellipse(px,py,r*(.6+rnd()*1.8),r*(.5+rnd()),rnd()*Math.PI,0,Math.PI*2);x.fill()}}
 x.globalAlpha=1;
 if(kind==='sand'){for(let i=0;i<18000;i++){const px=rnd()*size,py=rnd()*size;x.globalAlpha=.12+rnd()*.25;x.strokeStyle=rnd()>.5?'#f0dfb8':'#67563e';x.lineWidth=.4+rnd()*.8;x.beginPath();x.moveTo(px,py);x.lineTo(px+1+rnd()*5,py+(rnd()-.5)*1.5);x.stroke()}}
 if(kind==='grass'){for(let i=0;i<9000;i++){const px=rnd()*size,py=rnd()*size;x.globalAlpha=.12+rnd()*.24;x.strokeStyle=rnd()>.5?'#a0b86a':'#172f20';x.lineWidth=.5+rnd()*1.2;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px-2,py-5,px+(rnd()-.5)*7,py-9-rnd()*12);x.stroke()}}
 if(kind==='bark'){for(let i=0;i<1500;i++){const px=rnd()*size,py=rnd()*size;x.globalAlpha=.08+rnd()*.2;x.strokeStyle=rnd()>.5?'#c19a6c':'#17130f';x.lineWidth=1+rnd()*3;x.beginPath();x.moveTo(px,py);x.bezierCurveTo(px-8,py+20,px+9,py+38,px+(rnd()-.5)*8,py+70);x.stroke()}}
 if(kind==='rock'){for(let i=0;i<1100;i++){const px=rnd()*size,py=rnd()*size,r=2+rnd()*20;x.globalAlpha=.08+rnd()*.22;x.strokeStyle=rnd()>.5?'#d2d3c8':'#252b28';x.lineWidth=.6+rnd()*2;x.beginPath();x.moveTo(px-r,py-r*.3);x.lineTo(px+r*.6,py+r*.4);x.stroke()}}
 x.globalAlpha=1;return canvasTexture(c,kind==='sand'?3:kind==='grass'?2:1)
}
function makeLeafTexture(){const c=document.createElement('canvas');c.width=256;c.height=512;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,256,0);g.addColorStop(0,'#244d2d');g.addColorStop(.5,'#75a84e');g.addColorStop(1,'#1d4829');x.fillStyle=g;x.fillRect(0,0,256,512);x.strokeStyle='rgba(190,220,130,.75)';x.lineWidth=3;x.beginPath();x.moveTo(128,0);x.quadraticCurveTo(120,250,128,512);x.stroke();for(let y=18;y<500;y+=13){const w=Math.sin(y/512*Math.PI)*112;x.lineWidth=1.3;x.strokeStyle='rgba(15,55,25,.72)';x.beginPath();x.moveTo(128,y);x.quadraticCurveTo(128-w*.55,y-5,128-w,y-17);x.moveTo(128,y);x.quadraticCurveTo(128+w*.55,y-5,128+w,y-17);x.stroke()}return canvasTexture(c,1)}
const sandTex=makeSurfaceTexture('sand'),grassTex=makeSurfaceTexture('grass'),barkTex=makeSurfaceTexture('bark'),rockTex=makeSurfaceTexture('rock'),leafTex=makeLeafTexture();
const mats={sand:new THREE.MeshStandardMaterial({color:0xffffff,map:sandTex,roughness:.96}),grass:new THREE.MeshStandardMaterial({color:0xffffff,map:grassTex,roughness:1}),leaf:new THREE.MeshStandardMaterial({color:0xffffff,map:leafTex,roughness:.86,side:THREE.DoubleSide}),leafLight:new THREE.MeshStandardMaterial({color:0xb1cf78,map:leafTex,roughness:.9,side:THREE.DoubleSide}),trunk:new THREE.MeshStandardMaterial({color:0xffffff,map:barkTex,roughness:.96,bumpMap:barkTex,bumpScale:.16}),rock:new THREE.MeshStandardMaterial({color:0xffffff,map:rockTex,roughness:.99,bumpMap:rockTex,bumpScale:.22}),wood:new THREE.MeshStandardMaterial({color:0x98704a,roughness:.9}),water:new THREE.MeshPhysicalMaterial({color:0x167f91,roughness:.13,metalness:.04,clearcoat:1,clearcoatRoughness:.08,transparent:true,opacity:.96}),player:new THREE.MeshStandardMaterial({color:0x354c43,roughness:.88})};
const oceanGeometry=new THREE.PlaneGeometry(300,300,isMobile?72:128,isMobile?72:128);const ocean=new THREE.Mesh(oceanGeometry,mats.water);ocean.rotation.x=-Math.PI/2;ocean.position.y=-.75;scene.add(ocean);
const island=new THREE.Mesh(new THREE.CylinderGeometry(23,26,2.5,96,3),mats.sand);island.position.y=-.1;island.receiveShadow=true;scene.add(island);
const terrainGeometry=new THREE.CircleGeometry(22.7,isMobile?112:180);const tp=terrainGeometry.attributes.position;for(let i=0;i<tp.count;i++){const x=tp.getX(i),z=tp.getY(i),edge=Math.hypot(x,z)/22.7;const h=(Math.sin(x*.31)*Math.cos(z*.27)*.34+Math.sin((x+z)*.17)*.22+Math.sin(z*.7+x*.18)*.07)*(1-edge*.6);tp.setZ(i,h)}terrainGeometry.computeVertexNormals();
const ground=new THREE.Mesh(terrainGeometry,mats.grass);ground.rotation.x=-Math.PI/2;ground.position.y=1.17;ground.receiveShadow=true;scene.add(ground);
// Dense grass is instanced to keep draw calls low while adding close-up detail.
const grassGeo=new THREE.ConeGeometry(.032,.42,3,1);grassGeo.translate(0,.21,0);const grassCount=isMobile?2600:6200;const grassInstances=new THREE.InstancedMesh(grassGeo,mats.leaf,grassCount);const dummy=new THREE.Object3D();const color=new THREE.Color();let placed=0;
for(let i=0;i<grassCount*3&&placed<grassCount;i++){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*21.6;if(r<3.1)continue;const x=Math.cos(a)*r,z=Math.sin(a)*r;const h=1.17+(Math.sin(x*.31)*Math.cos(z*.27)*.34+Math.sin((x+z)*.17)*.22);dummy.position.set(x,h,z);dummy.rotation.set((Math.random()-.5)*.22,Math.random()*Math.PI*2,(Math.random()-.5)*.25);const sc=.55+Math.random()*.9;dummy.scale.set(sc,sc,sc);dummy.updateMatrix();grassInstances.setMatrixAt(placed,dummy.matrix);color.setHSL(.25+Math.random()*.07,.3,.28+Math.random()*.12);grassInstances.setColorAt(placed,color);placed++}grassInstances.count=placed;grassInstances.instanceMatrix.needsUpdate=true;grassInstances.receiveShadow=true;scene.add(grassInstances);
const objects=[];const resourceMeshes=[];const swayGroups=[];
function makeLeafGeometry(length=2.7,width=.38){const verts=[],uv=[],idx=[],segments=10;for(let i=0;i<=segments;i++){const t=i/segments,w=Math.sin(Math.PI*t)*width*(1-.35*t),y=Math.sin(t*Math.PI*.72)*.32-t*.12;verts.push(0,y,-length*t,-w,y+.015,-length*t,w,y+.015,-length*t);uv.push(.5,t,0,t,1,t);if(i<segments){const a=i*3;idx.push(a,a+1,a+3,a+1,a+4,a+3,a,a+3,a+2,a+2,a+3,a+5)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
const broadLeaf=makeLeafGeometry(2.9,.42);
function addTree(x,z){
 const g=new THREE.Group();const height=3.3+Math.random()*1.25;
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.17,.34,height,12,5),mats.trunk);trunk.position.y=height/2;trunk.castShadow=true;trunk.receiveShadow=true;g.add(trunk);
 const branchMat=mats.trunk;
 for(let b=0;b<5;b++){const a=b/5*Math.PI*2+.4,len=.9+Math.random()*.65;const branch=new THREE.Mesh(new THREE.CylinderGeometry(.045,.105,len,7),branchMat);branch.position.set(Math.cos(a)*.47,height*.58+b%2*.34,Math.sin(a)*.47);branch.rotation.z=Math.cos(a)*-.85;branch.rotation.x=Math.sin(a)*.85;branch.castShadow=true;g.add(branch)}
 // Separate overlapping leaf clusters create a broken, natural canopy silhouette instead of polygon balls.
 const clusterCount=isMobile?7:12;
 for(let i=0;i<clusterCount;i++){const a=i*2.399,ring=.35+Math.random()*.95,y=height*.64+Math.random()*1.1;const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(.48+Math.random()*.34,1),i%4===0?mats.leafLight:mats.leaf);leaf.position.set(Math.cos(a)*ring,y,Math.sin(a)*ring);leaf.scale.set(.72+Math.random()*.55,.48+Math.random()*.35,.8+Math.random()*.5);leaf.rotation.set(Math.random()*.5,Math.random()*Math.PI,Math.random()*.5);leaf.castShadow=!isMobile;g.add(leaf)}
 g.position.set(x,1.15,z);scene.add(g);objects.push({mesh:g,type:'tree',x,z});swayGroups.push({mesh:g,phase:Math.random()*6,amount:.018});
}
function addShrub(x,z){const g=new THREE.Group();const n=isMobile?5:8;for(let i=0;i<n;i++){const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(.28+Math.random()*.2,1),i%3?mats.leaf:mats.leafLight);const a=i/n*Math.PI*2;leaf.position.set(Math.cos(a)*.35,.35+Math.random()*.38,Math.sin(a)*.35);leaf.scale.set(1.15,.72,.9);leaf.castShadow=!isMobile;g.add(leaf)}g.position.set(x,1.15,z);scene.add(g);swayGroups.push({mesh:g,phase:Math.random()*6,amount:.035});objects.push({mesh:g,type:'shrub',x,z})}
function addStructure(x,z,kind='hut'){
 const g=new THREE.Group();const wall=new THREE.MeshStandardMaterial({color:kind==='bunker'?0x626b68:0x756047,roughness:.95});const dark=new THREE.MeshStandardMaterial({color:0x202a29,roughness:.9});const roofMat=new THREE.MeshStandardMaterial({color:kind==='bunker'?0x414b4a:0x40372c,roughness:.92});
 const w=kind==='bunker'?4.8:3.8,h=kind==='bunker'?1.9:2.7,d=kind==='bunker'?3.8:3.4;
 const shell=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wall);shell.position.y=h/2;shell.castShadow=true;shell.receiveShadow=true;g.add(shell);
 const roof=new THREE.Mesh(kind==='bunker'?new THREE.BoxGeometry(w+.35,.28,d+.35):new THREE.ConeGeometry(w*.78,1.15,4),roofMat);roof.position.y=h+(kind==='bunker'?.12:.42);if(kind!=='bunker')roof.rotation.y=Math.PI/4;roof.castShadow=true;g.add(roof);
 const door=new THREE.Mesh(new THREE.BoxGeometry(.85,1.8,.12),dark);door.position.set(0,.9,d/2+.065);g.add(door);
 for(const side of [-1,1]){const win=new THREE.Mesh(new THREE.BoxGeometry(.72,.58,.1),dark);win.position.set(side*w*.29,1.65,d/2+.07);g.add(win)}
 if(kind==='bunker'){const vent=new THREE.Mesh(new THREE.BoxGeometry(.8,.35,.08),dark);vent.position.set(0,h-.5,d/2+.08);g.add(vent)}
 g.position.set(x,1.12,z);g.rotation.y=Math.random()*.18;scene.add(g);objects.push({mesh:g,type:'structure',x,z});
}

function addRock(x,z){const rockGeo=new THREE.IcosahedronGeometry(.72,2);const rp=rockGeo.attributes.position;for(let j=0;j<rp.count;j++){const v=new THREE.Vector3().fromBufferAttribute(rp,j);const n=1+.10*Math.sin(v.x*13+v.y*7)*Math.cos(v.z*11)+.045*Math.sin(v.y*23+v.z*17);rp.setXYZ(j,v.x*n,v.y*n,v.z*n)}rockGeo.computeVertexNormals();const mesh=new THREE.Mesh(rockGeo,mats.rock);mesh.position.set(x,1.48,z);mesh.scale.set(.9+Math.random()*.7,.55+Math.random()*.5,.8+Math.random()*.6);mesh.rotation.set(Math.random()*.4,Math.random()*3,Math.random()*.4);mesh.castShadow=true;scene.add(mesh);objects.push({mesh,type:'rock',x,z});}
function addPickup(x,z,type){const mesh=new THREE.Mesh(type==='wood'?new THREE.BoxGeometry(.8,.22,.24):new THREE.DodecahedronGeometry(.35,0),type==='wood'?mats.wood:mats.rock);mesh.position.set(x,1.45,z);mesh.rotation.set(.2,Math.random()*3,.3);mesh.castShadow=true;scene.add(mesh);resourceMeshes.push({mesh,type,x,z});}
for(let i=0,treeTotal=isMobile?24:42;i<treeTotal;i++){const a=i/treeTotal*Math.PI*2,r=6+Math.random()*13,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.hypot(x,z)<20)addTree(x,z)}
for(let i=0;i<24;i++){const a=Math.random()*Math.PI*2,r=4+Math.random()*16;addRock(Math.cos(a)*r,Math.sin(a)*r)}
for(let i=0;i<16;i++){const a=Math.random()*Math.PI*2,r=3+Math.random()*17;addPickup(Math.cos(a)*r,Math.sin(a)*r,i%2?'stone':'wood')}
for(let i=0;i<(isMobile?12:20);i++){const a=i*2.4,r=7+Math.random()*12;addShrub(Math.cos(a)*r,Math.sin(a)*r)}
addStructure(-10,-5,'hut');addStructure(11,12,'bunker');addStructure(15,-9,'hut');
function makePalm(x,z){const group=new THREE.Group();const t=new THREE.Mesh(new THREE.CylinderGeometry(.12,.23,4.1,10,4),mats.trunk);t.position.y=2.02;t.rotation.z=-.08;t.castShadow=true;group.add(t);const crown=new THREE.Group();crown.position.y=4.05;for(let i=0;i<13;i++){const leaf=new THREE.Mesh(broadLeaf,i%3===0?mats.leafLight:mats.leaf);leaf.rotation.y=i/13*Math.PI*2;leaf.rotation.x=-.12+Math.random()*.12;leaf.castShadow=true;crown.add(leaf)}group.add(crown);group.position.set(x,1.1,z);scene.add(group);swayGroups.push({mesh:group,phase:Math.random()*6,amount:.025})}
makePalm(-5,-4);makePalm(5,6);makePalm(12,-5);makePalm(-13,7);makePalm(15,10);
const rainCount=650,rainPositions=new Float32Array(rainCount*3);for(let i=0;i<rainCount;i++){rainPositions[i*3]=(Math.random()-.5)*65;rainPositions[i*3+1]=Math.random()*22;rainPositions[i*3+2]=(Math.random()-.5)*65}
const rainGeometry=new THREE.BufferGeometry();rainGeometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
const rain=new THREE.Points(rainGeometry,new THREE.PointsMaterial({color:0xb9d9e8,size:.075,transparent:true,opacity:.0,depthWrite:false}));scene.add(rain);let raining=false,rainTimer=0,temperature=24;
const player={pos:new THREE.Vector3(0,1.2,4),yaw:0,pitch:0,velocity:0,grounded:true};
let firstPerson=false;
const avatar=new THREE.Group();
const skinMat=new THREE.MeshStandardMaterial({color:0xb98565,roughness:.9}),shirtMat=new THREE.MeshStandardMaterial({color:0x344c43,roughness:.95}),pantsMat=new THREE.MeshStandardMaterial({color:0x343b3b,roughness:1}),bootMat=new THREE.MeshStandardMaterial({color:0x29251f,roughness:.95}),packMat=new THREE.MeshStandardMaterial({color:0x594a35,roughness:1});
const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.31,.56,4,9),shirtMat);torso.position.y=1.05;torso.castShadow=true;avatar.add(torso);
const head=new THREE.Mesh(new THREE.SphereGeometry(.235,16,12),skinMat);head.position.y=1.78;head.castShadow=true;avatar.add(head);
const hair=new THREE.Mesh(new THREE.SphereGeometry(.24,12,8,0,Math.PI*2,0,Math.PI*.48),new THREE.MeshStandardMaterial({color:0x30271f,roughness:1}));hair.position.y=1.88;avatar.add(hair);
const backpack=new THREE.Mesh(new THREE.BoxGeometry(.48,.62,.22),packMat);backpack.position.set(0,1.15,-.31);backpack.castShadow=true;avatar.add(backpack);
const limbs=[];for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,3,7),shirtMat);arm.position.set(side*.39,1.08,0);arm.rotation.z=side*-.12;arm.castShadow=true;avatar.add(arm);limbs.push({mesh:arm,side,kind:'arm'});const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.48,3,7),pantsMat);leg.position.set(side*.17,.43,0);leg.castShadow=true;avatar.add(leg);limbs.push({mesh:leg,side,kind:'leg'});const boot=new THREE.Mesh(new THREE.BoxGeometry(.24,.15,.38),bootMat);boot.position.set(side*.17,.12,.08);avatar.add(boot)}
avatar.position.copy(player.pos);scene.add(avatar);
camera.position.set(0,2.8,8);camera.lookAt(0,1,0);
const inventory={wood:0,stone:0,food:0,water:0,ammo:0,torches:0,meat:0};let health=100,hunger=100,thirst=100,energy=100,day=1,minutes=480,paused=false,selected=0,objectiveDone=false;
let hasRifle=false,hasTorch=false,torchOn=false,axeOwned=false;
const chests=[],animals=[],campfires=[],dangerState={cooldown:0};let playerTorch=null;
const keys={};let joy={x:0,y:0};let toastTimer;
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1700)}
function updateUI(){for(const [k,v] of Object.entries({health,hunger,thirst,energy})){$(k+'-value').textContent=Math.round(v);$(k+'-bar').style.width=Math.max(0,v)+'%'}$('wood-count').textContent=inventory.wood;$('stone-count').textContent=inventory.stone;$('food-count').textContent=inventory.food;$('water-count').textContent=inventory.water;$('day-label').textContent='ДЕНЬ '+day;$('time-label').textContent=String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(Math.floor(minutes%60)).padStart(2,'0');$('temp-value').textContent=Math.round(temperature)+'°C';$('objective').textContent=objectiveDone?'Построй костёр и продолжай выживать':'Собери 5 веток и 3 камня';$('objective-progress').textContent=objectiveDone?'Первый этап завершён':Math.min(inventory.wood,5)+' / 5 веток · '+Math.min(inventory.stone,3)+' / 3 камня'}

function distanceTo(x,z){return Math.hypot(player.pos.x-x,player.pos.z-z)}
function addChest(x,z){
 const g=new THREE.Group(),woodMat=new THREE.MeshStandardMaterial({color:0x68442a}),metalMat=new THREE.MeshStandardMaterial({color:0xb6a477,metalness:.65,roughness:.35});
 const box=new THREE.Mesh(new THREE.BoxGeometry(1,.62,.72),woodMat);box.position.y=.38;box.castShadow=true;g.add(box);
 const lid=new THREE.Mesh(new THREE.BoxGeometry(1.04,.15,.76),woodMat);lid.position.y=.77;lid.castShadow=true;g.add(lid);
 const latch=new THREE.Mesh(new THREE.BoxGeometry(.12,.2,.05),metalMat);latch.position.set(0,.63,.39);g.add(latch);
 g.position.set(x,1.15,z);scene.add(g);chests.push({mesh:g,lid,x,z,open:false});
}
[[-13,5],[10,-12],[14,8],[-8,-14]].forEach(p=>addChest(...p));
function addAnimal(kind,x,z){
 const g=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:kind==='deer'?0x96643e:0x49382e,roughness:1});
 const torso=new THREE.Mesh(new THREE.BoxGeometry(kind==='deer'?1:.95,.55,.42),mat);torso.position.y=.82;torso.castShadow=true;g.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.22,10,8),mat);head.position.set(.48,1.08,0);g.add(head);
 for(let i=0;i<4;i++){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.045,.065,.5,6),mat);leg.position.set(i<2?-.3:.3,.32,i%2?-.13:.13);g.add(leg)}
 if(kind==='deer'){const hornMat=new THREE.MeshStandardMaterial({color:0xd9c69e});for(let side of [-1,1]){const horn=new THREE.Mesh(new THREE.CylinderGeometry(.018,.035,.42,5),hornMat);horn.position.set(.48,1.39,side*.1);g.add(horn)}}
 g.position.set(x,1.15,z);scene.add(g);animals.push({group:g,kind,alive:true,phase:Math.random()*6,health:kind==='wolf'?2:1});
}
[[-9,1],[7,11],[-15,-7]].forEach(p=>addAnimal('deer',...p));
[[15,-3],[-12,-11]].forEach(p=>addAnimal('wolf',...p));
function makeCampfire(x,z){
 const g=new THREE.Group();const log=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,1.05,7),mats.wood);log.rotation.z=Math.PI/2;log.position.y=1.25;g.add(log);
 const flame=new THREE.Mesh(new THREE.ConeGeometry(.34,.9,7),new THREE.MeshBasicMaterial({color:0xff9a35}));flame.position.y=1.8;g.add(flame);
 const light=new THREE.PointLight(0xff9a45,2.4,11);light.position.y=2;g.add(light);g.position.set(x,0,z);scene.add(g);campfires.push({group:g,flame,light});
}
function isLitNear(x,z){return campfires.some(f=>Math.hypot(f.group.position.x-x,f.group.position.z-z)<9)||(torchOn&&distanceTo(x,z)<7)}
function openChest(c){
 c.open=true;c.lid.rotation.x=-1.05;c.lid.position.z=-.22;
 const rolls=[['wood',2+Math.floor(Math.random()*3)],['food',1+Math.floor(Math.random()*2)],['ammo',3+Math.floor(Math.random()*6)],['water',1],['torches',1]];
 const loot=rolls[Math.floor(Math.random()*rolls.length)];inventory[loot[0]]+=loot[1];
 if(!hasRifle&&Math.random()<.55){hasRifle=true;toast('В сундуке найдено оружие! Патроны ищи отдельно.')}
 else toast('Найдено: '+({wood:'древесина',food:'еда',ammo:'патроны',water:'вода',torches:'факел'}[loot[0]])+' × '+loot[1]);
 updateUI();save();
}
function attack(){
 if(hasRifle&&inventory.ammo>0){inventory.ammo--;const wolf=animals.find(a=>a.alive&&a.kind==='wolf'&&distanceTo(a.group.position.x,a.group.position.z)<14);
  if(wolf){wolf.health--;if(wolf.health<=0){wolf.alive=false;scene.remove(wolf.group);inventory.meat+=2;toast('Хищник повержен: +2 мяса')}else toast('Хищник ранен')}
  else toast('Выстрел. Патроны расходуются отдельно.');
 }else if(axeOwned){const a=animals.find(a=>a.alive&&distanceTo(a.group.position.x,a.group.position.z)<2.7);if(a){a.health--;if(a.health<=0){a.alive=false;scene.remove(a.group);inventory.meat+=a.kind==='wolf'?2:1;toast('Получено мясо')}else toast('Животное ранено')}else toast('Подойди ближе')}
 else toast('Нужно оружие из сундука или каменный топор');
 updateUI();
}
function toggleTorch(){
 if(!hasTorch){if(inventory.torches>0){inventory.torches--;hasTorch=true}else{toast('Найди факел в сундуке или создай его');return}}
 torchOn=!torchOn;if(torchOn){if(!playerTorch){playerTorch=new THREE.PointLight(0xffb45c,2.3,12);scene.add(playerTorch)}toast('Факел зажжён')}else toast('Факел выключен');
}

function nearTarget(){let best=null,dist=3.2;for(const o of [...resourceMeshes,...objects.filter(o=>o.type==='rock')]){const d=Math.hypot(player.pos.x-o.x,player.pos.z-o.z);if(d<dist){dist=d;best=o}}return best}
function interact(){const chest=chests.find(c=>!c.open&&distanceTo(c.x,c.z)<3.2);if(chest){openChest(chest);return}const t=nearTarget();if(!t){toast('Рядом нет ресурсов');return}if(t.type==='wood'||t.type==='stone'){inventory[t.type]++;scene.remove(t.mesh);resourceMeshes.splice(resourceMeshes.indexOf(t),1);toast(t.type==='wood'?'Подобрана древесина':'Подобран камень')}else if(t.type==='rock'){inventory.stone++;scene.remove(t.mesh);objects.splice(objects.indexOf(t),1);toast('Подобран камень')}updateUI();checkObjective()}
function checkObjective(){if(!objectiveDone&&inventory.wood>=5&&inventory.stone>=3){objectiveDone=true;toast('Отлично! Теперь открой крафт и создай костёр.')} }
function openPanel(type){paused=true;$('panel-overlay').classList.remove('hidden');const c=$('panel-content');if(type==='craft'){c.innerHTML='<h2>СТОЛ КРАФТА</h2><p>Создавай полезные предметы из собранных ресурсов.</p><div class="recipe"><span>🔥 Костёр <small> · 5 древесины, 3 камня</small></span><button id="make-fire">СОЗДАТЬ</button></div><div class="recipe"><span>🪓 Каменный топор <small> · 3 древесины, 2 камня</small></span><button id="make-axe">СОЗДАТЬ</button></div><div class="recipe"><span>🔦 Факел <small> · 2 древесины</small></span><button id="make-torch">СОЗДАТЬ</button></div>';$('make-fire').disabled=inventory.wood<5||inventory.stone<3;$('make-axe').disabled=inventory.wood<3||inventory.stone<2;$('make-torch').disabled=inventory.wood<2;$('make-fire').onclick=()=>{inventory.wood-=5;inventory.stone-=3;makeCampfire(player.pos.x+Math.sin(player.yaw)*2,player.pos.z-Math.cos(player.yaw)*2);toast('Костёр создан!');objectiveDone=true;updateUI();openPanel('craft')};$('make-axe').onclick=()=>{inventory.wood-=3;inventory.stone-=2;axeOwned=true;toast('Каменный топор создан');updateUI();openPanel('craft')};$('make-torch').onclick=()=>{inventory.wood-=2;inventory.torches++;toast('Создан факел');updateUI();openPanel('craft')}}else if(type==='inventory'){c.innerHTML='<h2>ИНВЕНТАРЬ</h2><p>Твои припасы и материалы.</p>'+Object.entries(inventory).map(([k,v])=>'<div class="inventory-item"><span>'+({wood:'🪵 Древесина',stone:'🪨 Камень',food:'🥥 Еда',water:'💧 Вода',ammo:'🔸 Патроны',torches:'🔦 Факелы',meat:'🥩 Мясо'}[k])+'</span><b>'+v+'</b></div>').join('')+'<div class="recipe"><span>Съесть еду/мясо · +25 голода</span><button id="eat">ИСПОЛЬЗОВАТЬ</button></div><div class="recipe"><span>Выпить воду · +30 жажды</span><button id="drink">ИСПОЛЬЗОВАТЬ</button></div><div class="recipe"><span>🔦 Факел · T включить/выключить</span><button id="torch">ИСПОЛЬЗОВАТЬ</button></div><div class="recipe"><span>Оружие · F атаковать</span><button id="attack">АТАКА</button></div>';$('eat').disabled=inventory.food+inventory.meat<1;$('torch').onclick=()=>{closePanel();toggleTorch()};$('attack').onclick=()=>{attack();openPanel('inventory')};$('drink').disabled=inventory.water<1;$('eat').onclick=()=>{if(inventory.food>0)inventory.food--;else inventory.meat--;hunger=Math.min(100,hunger+25);updateUI();openPanel('inventory')};$('drink').onclick=()=>{inventory.water--;thirst=Math.min(100,thirst+30);updateUI();openPanel('inventory')}}else if(type==='settings'){c.innerHTML='<h2>ЗВУК И НАСТРОЙКИ</h2><p>Звуки запускаются после первого нажатия — так работают ограничения мобильных браузеров.</p><div class="recipe"><span>🌊 Окружение: океан и ветер</span><button id="audio-start">ВКЛЮЧИТЬ</button></div><div class="recipe"><label for="volume">Общая громкость</label><input id="volume" type="range" min="0" max="1" step=".05" value="'+audioVolume+'" style="width:130px"></div><div class="recipe"><span>Звук</span><button id="mute-audio">'+(audioMuted?'ВКЛЮЧИТЬ':'ВЫКЛЮЧИТЬ')+'</button></div><p>В игре есть атмосферные звуки прибоя, ветра, шагов, костра, птиц и ночного леса.</p>';$('audio-start').onclick=()=>{startAudio();if(audioCtx)audioCtx.resume()};$('volume').oninput=e=>setAudioVolume(+e.target.value);$('mute-audio').onclick=()=>{audioMuted=!audioMuted;setAudioVolume(audioVolume);$('mute-audio').textContent=audioMuted?'ВКЛЮЧИТЬ':'ВЫКЛЮЧИТЬ'}}else{c.innerHTML='<h2>ПАУЗА</h2><p>Остров никуда не исчезнет. Прогресс сохраняется автоматически.</p><button class="action primary" id="resume">ПРОДОЛЖИТЬ</button><button class="action" id="reset">НОВАЯ ИГРА</button>';$('resume').onclick=closePanel;$('reset').onclick=()=>{localStorage.removeItem('survival-island-save');location.reload()}}}
function closePanel(){paused=false;$('panel-overlay').classList.add('hidden')}
$('close-panel').onclick=closePanel;$('craft-btn').onclick=()=>openPanel('craft');$('inventory-btn').onclick=()=>openPanel('inventory');$('pause-btn').onclick=()=>openPanel('pause');$('sound-btn').onclick=()=>openPanel('settings');$('interact-btn').onclick=interact;$('mobile-interact').onclick=interact;$('mobile-attack').onclick=attack;$('mobile-torch').onclick=toggleTorch;
$('quickbar').querySelectorAll('button').forEach(b=>b.onclick=()=>{selected=+b.dataset.slot;$('quickbar').querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x===b))});
addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='KeyE')interact();if(e.code==='KeyV'){firstPerson=!firstPerson;toast(firstPerson?'Вид от первого лица':'Вид от третьего лица')}if(e.code==='Space'&&player.grounded&&!paused){player.velocity=6.2;player.grounded=false;}if(e.code==='KeyF')attack();if(e.code==='KeyT')toggleTorch();if(e.code==='KeyC')openPanel('craft');if(e.code==='KeyI')openPanel('inventory');if(e.code==='Escape')openPanel('pause');if(/^Digit[1-5]$/.test(e.code)){$('quickbar').querySelector('[data-slot="'+(Number(e.code.slice(-1))-1)+'"]').click()}});
addEventListener('keyup',e=>keys[e.code]=false);
function clearMovementKeys(){for(const k of Object.keys(keys))keys[k]=false}
addEventListener('blur',clearMovementKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMovementKeys()});
let dragging=false,lastX=0,lastY=0;renderer.domElement.addEventListener('click',()=>{if(matchMedia('(pointer:fine)').matches&&!paused)renderer.domElement.requestPointerLock?.()});document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&!paused){player.yaw-=e.movementX*.002;player.pitch=Math.max(-.55,Math.min(.55,player.pitch-e.movementY*.0015))}});renderer.domElement.addEventListener('touchstart',e=>{if(e.touches.length===1){lastX=e.touches[0].clientX;lastY=e.touches[0].clientY;dragging=true}},{passive:true});renderer.domElement.addEventListener('touchmove',e=>{if(dragging&&e.touches.length===1&&!paused){const t=e.touches[0];player.yaw-=(t.clientX-lastX)*.006;player.pitch=Math.max(-.5,Math.min(.5,player.pitch-(t.clientY-lastY)*.003));lastX=t.clientX;lastY=t.clientY}},{passive:true});renderer.domElement.addEventListener('touchend',()=>dragging=false);
const joyEl=$('joystick'),stick=$('stick');let joyPointer=null;joyEl.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joyEl.setPointerCapture(e.pointerId);moveJoy(e)});joyEl.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)moveJoy(e)});function moveJoy(e){const r=joyEl.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.min(36,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);joy.x=Math.cos(a)*len/36;joy.y=Math.sin(a)*len/36;stick.style.transform=`translate(${joy.x*36}px,${joy.y*36}px)`}function endJoy(){joyPointer=null;joy={x:0,y:0};stick.style.transform='translate(0,0)'}joyEl.addEventListener('pointerup',endJoy);joyEl.addEventListener('pointercancel',endJoy);
$('mobile-jump').onclick=()=>{if(player.grounded&&!paused){player.velocity=6.2;player.grounded=false;energy=Math.max(0,energy-2)}};
function save(){const data={inventory,health,hunger,thirst,energy,day,minutes,pos:player.pos.toArray(),yaw:player.yaw,hasRifle,hasTorch,torchOn,axeOwned};localStorage.setItem('survival-island-save',JSON.stringify(data));$('save-status').textContent='● СОХРАНЕНО'}
function load(){try{const d=JSON.parse(localStorage.getItem('survival-island-save'));if(d){Object.assign(inventory,d.inventory||{});health=d.health??100;hunger=d.hunger??100;thirst=d.thirst??100;energy=d.energy??100;day=d.day??1;minutes=d.minutes??480;if(d.pos)player.pos.fromArray(d.pos);player.yaw=d.yaw||0;hasRifle=!!d.hasRifle;hasTorch=!!d.hasTorch;torchOn=!!d.torchOn;axeOwned=!!d.axeOwned;avatar.position.copy(player.pos)}}catch{}}
load();updateUI();setInterval(save,12000);
const wakeAudio=()=>{startAudio();if(audioCtx)audioCtx.resume();window.removeEventListener('pointerdown',wakeAudio);window.removeEventListener('keydown',wakeAudio)};window.addEventListener('pointerdown',wakeAudio,{once:true});window.addEventListener('keydown',wakeAudio,{once:true});
let last=performance.now(),survivalTick=0;
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;if(!paused){const forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y;const side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x;const len=Math.hypot(forward,side)||1;const hungryPenalty=hunger<20?.62:hunger<40?.82:1;const crouching=!!(keys.ShiftLeft||keys.ShiftRight);const speed=(crouching?2.15:3.7)*hungryPenalty;// Movement basis matches the camera's actual forward/right vectors (Three.js camera looks along -Z).
const dx=(-Math.sin(player.yaw)*forward+Math.cos(player.yaw)*side)/len*speed*dt,dz=(-Math.cos(player.yaw)*forward-Math.sin(player.yaw)*side)/len*speed*dt;const nx=player.pos.x+dx,nz=player.pos.z+dz;if(Math.hypot(nx,nz)<21.5){player.pos.x=nx;player.pos.z=nz}
 player.velocity-=15*dt;player.pos.y+=player.velocity*dt;if(player.pos.y<=1.2){player.pos.y=1.2;player.velocity=0;player.grounded=true}
 avatar.position.copy(player.pos);avatar.visible=!firstPerson;avatar.rotation.y=player.yaw;avatar.scale.y=crouching?.78:1;const moving=Math.abs(forward)+Math.abs(side)>.1;const gait=moving?Math.sin(now*.012)*.48:0;for(const limb of limbs){limb.mesh.rotation.x=limb.kind==='leg'?gait*(limb.side>0?1:-1):gait*(limb.side>0?-.65:.65)}energy=Math.min(100,energy+(moving?-.7:2)*dt);
 if(firstPerson){camera.position.set(player.pos.x,player.pos.y+(crouching?1.52:1.68)+player.pitch*.5,player.pos.z);camera.rotation.order='YXZ';camera.rotation.y=player.yaw;camera.rotation.x=player.pitch}else{camera.rotation.order='XYZ';camera.position.set(player.pos.x+Math.sin(player.yaw)*5,player.pos.y+(crouching?1.65:2.2)+player.pitch*2,player.pos.z+Math.cos(player.yaw)*5);const target=new THREE.Vector3(player.pos.x,player.pos.y+(crouching?.95:1.3)+player.pitch*2,player.pos.z);camera.lookAt(target)}minutes+=dt*.7;const hour=(minutes/60)%24,night=hour<6||hour>19;
 sun.intensity=night?.18:2.3;scene.background.set(night?0x101c2c:0x9ab8b2);scene.fog.color.set(night?0x172333:0x9ab8b2);
 if(playerTorch&&torchOn)playerTorch.position.set(player.pos.x,player.pos.y+1.6,player.pos.z);
 if(night){for(const a of animals){if(!a.alive||a.kind!=='wolf')continue;const d=distanceTo(a.group.position.x,a.group.position.z);
  if(d<10&&!isLitNear(a.group.position.x,a.group.position.z)){const dx=player.pos.x-a.group.position.x,dz=player.pos.z-a.group.position.z,len=Math.hypot(dx,dz)||1;a.group.position.x+=dx/len*dt*1.3;a.group.position.z+=dz/len*dt*1.3;
   if(d<1.6&&dangerState.cooldown<=0){health=Math.max(0,health-9);dangerState.cooldown=2.2;toast('Нападение хищника! Найди свет!')}}}}
 dangerState.cooldown=Math.max(0,dangerState.cooldown-dt);
 for(const a of animals){if(a.alive&&a.kind==='deer'){a.phase+=dt;a.group.position.x+=Math.sin(a.phase*.45)*dt*.18;a.group.position.z+=Math.cos(a.phase*.4)*dt*.16}}
 for(const f of campfires){f.flame.scale.y=1+Math.sin(now*.012)*.12;f.light.intensity=2.2+Math.sin(now*.01)*.25}
 survivalTick+=dt;if(survivalTick>8){survivalTick=0;hunger=Math.max(0,hunger-.7);thirst=Math.max(0,thirst-1.1);if(hunger===0||thirst===0)health=Math.max(0,health-2);if(health===0){toast('Ты потерял сознание. Нажми «Новая игра» в меню.');paused=true}if(minutes>=1440){minutes=0;day++}updateUI()}for(const o of resourceMeshes)o.mesh.rotation.y+=dt*.3;
 for(const g of swayGroups){g.phase+=dt*(raining?2.8:1.5);g.mesh.rotation.z=Math.sin(g.phase+now*.0003)*g.amount;g.mesh.rotation.x=Math.cos(g.phase*.7)*g.amount*.45}
 const pos=oceanGeometry.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);pos.setZ(i,Math.sin(x*.11+now*.0007)*.12+Math.cos(y*.13+now*.00055)*.09)}pos.needsUpdate=true;oceanGeometry.computeVertexNormals();
 rainTimer+=dt;if(rainTimer>95){rainTimer=0;raining=Math.random()<.48;rain.material.opacity=raining?.48:0;if(raining)toast('Начался дождь. Найди укрытие или костёр.');else toast('Дождь закончился.')}
 if(raining){const rp=rainGeometry.attributes.position;for(let i=0;i<rainCount;i++){let y=rp.getY(i)-dt*13;if(y<0){y=18+Math.random()*5;rp.setX(i,(Math.random()-.5)*65);rp.setZ(i,(Math.random()-.5)*65)}rp.setY(i,y)}rp.needsUpdate=true;temperature=Math.max(12,temperature-dt*.12);if(audioReady&&windGain)windGain.gain.setTargetAtTime(.1,audioCtx.currentTime,.8)}else{temperature=Math.min(26,temperature+dt*.025);if(audioReady&&windGain)windGain.gain.setTargetAtTime(.055,audioCtx.currentTime,1)}
 if(moving&&now-lastStepAt>430/(crouching?.8:1)){if(audioReady)soundStep();lastStepAt=now}
 if(audioReady&&!audioMuted){if(now-lastBirdAt>(night?9000:5200)){if(!night&&Math.random()<.7){tone(1200+Math.random()*650,.22,'sine',.018,300);tone(1650+Math.random()*400,.16,'sine',.012,-250)}lastBirdAt=now}if(night&&now-lastNightAt>16000){tone(430,.7,'sine',.012,-170);lastNightAt=now}if(campfires.length&&Math.random()<.035)soundFire()}
 }renderer.render(scene,camera)}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.5:2))});
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
