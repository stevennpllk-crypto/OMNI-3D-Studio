import * as THREE from 'three';
import { createOrganicCityLayout,createOrganicFacadeProfile,organicBuildingTypeForIndex } from './procedural-city.js';
import { advanceTrafficWithSignals,createTrafficAgents,projectPolylineProgress,sampleTrafficPath,trafficSignalPhase } from './traffic-sim.js';
import { advanceCrossingPedestrianAgents,advancePedestrianAgents,advancePedestrianNetworkAgents,createCrossingPedestrianAgents,createPedestrianAgents,createPedestrianNetwork,createPedestrianNetworkAgents } from './pedestrian-sim.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';

const root=document.querySelector('#app');
root.innerHTML=`
<header class="topbar"><div class="brand"><span class="brandmark">O</span><div><b>OMNI 3D</b><small>STUDIO · MOBILE</small></div></div><div class="topbar-actions"><button id="environment-toggle" class="environment-toggle">وضع الليل</button><button id="export" class="primary">تصدير GLB</button></div></header>
<main><section class="viewport-wrap"><div class="viewport-head"><span class="live-dot"></span><span>مساحة العمل ثلاثية الأبعاد</span><span id="object-count">0 عناصر</span></div><div id="viewport"></div><div class="hint">اسحب بإصبعك للدوران · قرّب بإصبعين</div></section>
<section class="panel"><div class="section-title"><b>إضافة مجسم</b><span>01 / CREATE</span></div><div class="tools">
<button data-add="box"><i>▧</i><span>مكعب</span></button><button data-add="sphere"><i>◉</i><span>كرة</span></button><button data-add="cylinder"><i>⬭</i><span>أسطوانة</span></button><button id="import"><i>⇧</i><span>استيراد GLB</span></button></div>
<div class="section-title"><b>مكتبة أصول جاهزة</b><span>CC0 · GLB</span></div><div class="tools library-tools">
<button data-library-asset="house"><i>⌂</i><span>منزل جاهز</span></button><button data-library-asset="car"><i>🚙</i><span>سيارة</span></button><button data-library-asset="tree"><i>♣</i><span>شجرة جاهزة</span></button><button data-library-asset="road"><i>━</i><span>قطعة طريق</span></button><button data-library-asset="light"><i>☼</i><span>عمود إنارة</span></button><button data-library-asset="crosswalk"><i>▤</i><span>ممر مشاة</span></button><button data-library-asset="shop"><i>⌂</i><span>متجر</span></button><button data-library-asset="restaurant"><i>♨</i><span>مطعم</span></button><button data-library-asset="bench"><i>▰</i><span>مقعد</span></button><button data-library-asset="bin"><i>▤</i><span>سلة مهملات</span></button><button data-library-asset="traffic"><i>🚦</i><span>إشارة مرور</span></button><button data-library-asset="bus"><i>🚌</i><span>حافلة</span></button></div>
<div class="tools terrain-tools"><button id="add-terrain"><i>⌁</i><span>إنشاء تضاريس</span></button></div><div class="tools environment-tools"><button id="add-tree"><i>♣</i><span>شجرة</span></button><button id="add-forest"><i>♧</i><span>غابة</span></button><button id="add-rock"><i>◆</i><span>صخرة</span></button><button id="add-road"><i>━</i><span>طريق مستقيم</span></button></div><div class="tools world-tools"><button id="add-curved-road"><i>∿</i><span>طريق منحني</span></button><button id="add-building"><i>▥</i><span>مبنى</span></button><button id="add-district"><i>▦</i><span>إنشاء حي</span></button><button id="add-city"><i>▤</i><span>مدينة إجرائية</span></button><button id="draw-road"><i>⌁</i><span>رسم طريق</span></button><button id="add-vehicle"><i>🚗</i><span>سيارة</span></button></div>
<div class="organic-city-controls"><div class="organic-city-heading">توليد مدينة عضوية</div><label>البذرة <input id="organic-city-seed" type="number" min="0" max="2147483647" value="42"></label><label>كثافة الطرق <span id="organic-density-value">2</span><input id="organic-city-density" type="range" min="1" max="3" step="1" value="2"></label><label>عدد المباني <span id="organic-buildings-value">12</span><input id="organic-city-buildings" type="range" min="6" max="18" step="1" value="12"></label><button id="add-organic-city"><i>⌘</i><span>إنشاء مدينة عضوية</span></button></div><div class="traffic-controls"><div><b>حركة المرور</b><small id="traffic-status">تبدأ مع إنشاء المدينة العضوية</small></div><button id="traffic-toggle">إيقاف الحركة</button></div><div class="tools sculpt-tools"><button id="sculpt-up"><i>＋</i><span>رفع الأرض</span></button><button id="sculpt-down"><i>－</i><span>خفض الأرض</span></button></div>
<div class="section-title"><b>تحرير العنصر</b><span>02 / EDIT</span></div><div class="tools edit-tools">
<button data-mode="translate" class="active"><i>✥</i><span>تحريك</span></button><button data-mode="rotate"><i>↻</i><span>دوران</span></button><button data-mode="scale"><i>⤢</i><span>حجم</span></button><button id="delete"><i>⌫</i><span>حذف</span></button></div>
<div class="section-title"><b>العناصر في المشهد</b><span>03 / HIERARCHY</span></div><div id="hierarchy" class="hierarchy"><span class="empty-hierarchy">لا توجد عناصر بعد</span></div><div class="section-title"><b>اللون</b><span>04 / COLOR</span></div><div class="colors"><button data-color="#8b7cff" style="--c:#8b7cff"></button><button data-color="#42c7ff" style="--c:#42c7ff"></button><button data-color="#53d6a0" style="--c:#53d6a0"></button><button data-color="#ffb45e" style="--c:#ffb45e"></button><button data-color="#f47b9b" style="--c:#f47b9b"></button><button data-color="#e8edf8" style="--c:#e8edf8"></button></div>
<div class="section-title"><b>مكتبة الخامات</b><span>05 / SURFACE</span></div><div class="tools material-presets">
<button data-material-preset="wood"><i>▤</i><span>خشب</span></button><button data-material-preset="concrete"><i>▦</i><span>خرسانة</span></button><button data-material-preset="metal"><i>▧</i><span>معدن</span></button><button data-material-preset="glass"><i>◇</i><span>زجاج</span></button><button data-material-preset="grass"><i>♧</i><span>عشب</span></button><button data-material-preset="asphalt"><i>━</i><span>إسفلت</span></button></div>
<div class="material-tuning"><label><span>الخشونة <output id="roughness-value">65%</output></span><input id="material-roughness" type="range" min="0" max="100" value="65"></label><label><span>المعدنية <output id="metalness-value">10%</output></span><input id="material-metalness" type="range" min="0" max="100" value="10"></label><button id="apply-material-properties">تطبيق خصائص الخامة</button></div>
<div class="section-title"><b>المشروع</b><span>06 / PROJECT</span></div><div class="tools project-tools"><button id="save-project"><i>↓</i><span>حفظ المشروع</span></button><button id="open-project"><i>↑</i><span>فتح مشروع</span></button></div><div class="footer-note" id="status">اختر مجسماً أو أضف واحداً للبدء.</div></section></main>
<input id="file-input" type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden><input id="project-input" type="file" accept=".json,.omni3d.json,application/json" hidden>`;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x0b0e19);
const camera=new THREE.PerspectiveCamera(45,1,.1,100);camera.position.set(5,4.2,6);
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.outputColorSpace=THREE.SRGBColorSpace;
document.querySelector('#viewport').appendChild(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.08;
const hemisphere=new THREE.HemisphereLight(0xcbd8ff,0x24243c,2);scene.add(hemisphere);
const key=new THREE.DirectionalLight(0xffffff,2);key.position.set(4,7,5);scene.add(key);
const grid=new THREE.GridHelper(20,20,0x4c4e75,0x24283c);grid.position.y=-.01;scene.add(grid);
const objects=new THREE.Group();scene.add(objects);
const gizmo=new TransformControls(camera,renderer.domElement);scene.add(gizmo.getHelper());
gizmo.addEventListener('dragging-changed',e=>controls.enabled=!e.value);
let selected=null;const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
let trafficEnabled=true;const trafficSystems=[];const trafficClock=new THREE.Clock();
let sculptDirection=0;const brushRadius=1.8,brushStrength=.28;
function createAsphaltTexture(){
  const size=128,canvas=document.createElement('canvas');
  canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size);
  const hash=(x,y)=>{const n=Math.sin(x*91.7+y*173.3)*43758.5453;return n-Math.floor(n);};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const grain=(hash(x,y)-.5)*34;
    const broad=(hash(Math.floor(x/12),Math.floor(y/12))-.5)*15;
    const value=Math.max(0,Math.min(255,54+grain+broad));
    const i=(y*size+x)*4;
    image.data[i]=value*.91;image.data[i+1]=value*.94;image.data[i+2]=value;image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  for(let i=0;i<190;i++){
    const x=hash(i,4)*size,y=hash(i,8)*size,r=.25+hash(i,12)*.8;
    const v=hash(i,16)>.5?'rgba(185,185,178,.20)':'rgba(8,10,14,.28)';
    ctx.fillStyle=v;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate=true;
  return texture;
}
const asphaltTexture=createAsphaltTexture();
const asphaltMaterial=()=>new THREE.MeshStandardMaterial({
  color:0xffffff,map:asphaltTexture,bumpMap:asphaltTexture,bumpScale:.025,
  roughness:.96,side:THREE.DoubleSide
});

const materialPresetTextureCache=new Map();
function createMaterialPresetTexture(preset){
  if(preset==='asphalt')return asphaltTexture;
  if(materialPresetTextureCache.has(preset))return materialPresetTextureCache.get(preset);
  const size=128,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size);
  const hash=(x,y)=>{const n=Math.sin((x+19)*127.1+(y+37)*311.7)*43758.5453;return n-Math.floor(n);};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const fine=(hash(x,y)-.5),broad=hash(Math.floor(x/9),Math.floor(y/9))-.5;
    let r=128,g=128,b=128;
    if(preset==='wood'){
      const grain=Math.sin(y*.32+Math.sin(x*.075)*2.2)*13+Math.sin(y*1.7+x*.035)*3;
      r=133+grain+fine*15+broad*10;g=88+grain*.66+fine*10+broad*7;b=52+grain*.34+fine*7;
    }else if(preset==='concrete'){
      const n=fine*25+broad*14;r=132+n;g=133+n;b=136+n;
    }else if(preset==='metal'){
      const brushed=Math.sin(y*.9)*3;r=112+fine*10+brushed;g=122+fine*10+brushed;b=133+fine*10+brushed;
    }else if(preset==='grass'){
      const n=fine*27+broad*17;r=67+n*.55;g=105+n;b=55+n*.45;
    }
    const i=(y*size+x)*4;
    image.data[i]=Math.max(0,Math.min(255,r));image.data[i+1]=Math.max(0,Math.min(255,g));image.data[i+2]=Math.max(0,Math.min(255,b));image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  if(preset==='concrete'||preset==='grass'){
    for(let i=0;i<150;i++){
      const x=hash(i,5)*size,y=hash(i,13)*size,r=.25+hash(i,23)*.85;
      ctx.fillStyle=preset==='grass'?'rgba(25,64,30,.22)':'rgba(45,48,52,.17)';
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(preset==='wood'?2:3,preset==='wood'?2:3);
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());texture.needsUpdate=true;
  materialPresetTextureCache.set(preset,texture);
  return texture;
}
function createMaterialPreset(preset){
  const source=['wood','concrete','metal','grass','asphalt'].includes(preset)?createMaterialPresetTexture(preset):null;
  const map=source?source.clone():null;if(map)map.needsUpdate=true;
  const specs={
    wood:{color:0xffffff,map,bumpMap:map,bumpScale:.045,roughness:.82,metalness:0},
    concrete:{color:0xffffff,map,bumpMap:map,bumpScale:.035,roughness:.94,metalness:0},
    metal:{color:0xffffff,map,bumpMap:map,bumpScale:.012,roughness:.32,metalness:.82},
    glass:{color:0x8ec9df,transparent:true,opacity:.44,depthWrite:false,roughness:.12,metalness:.12,side:THREE.DoubleSide},
    grass:{color:0xffffff,map,bumpMap:map,bumpScale:.02,roughness:.98,metalness:0},
    asphalt:{color:0xffffff,map,bumpMap:map,bumpScale:.025,roughness:.96,metalness:.02,side:THREE.DoubleSide}
  };
  if(!specs[preset])throw new Error('Unknown material preset');
  return new THREE.MeshStandardMaterial(specs[preset]);
}

function addRoadUVs(geometry,segments,repeatLength=6){
  const uv=[];
  for(let i=0;i<=segments;i++){
    const v=(i/segments)*repeatLength;
    uv.push(0,v,1,v);
  }
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
}

function resize(){const el=document.querySelector('#viewport'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
new ResizeObserver(resize).observe(document.querySelector('#viewport'));resize();
const status=t=>document.querySelector('#status').textContent=t;
let lightingMode='day';
function setObjectEmissiveEnvironment(object,isNight){
  object.traverse(node=>{
    if(!node.isMesh||!node.material)return;
    const materials=Array.isArray(node.material)?node.material:[node.material];
    for(const material of materials){
      if(!material.emissive)continue;
      if(material.userData?.omniWindowMaterial){
        material.emissive.set(isNight?0xffc77d:0x000000);
        material.emissiveIntensity=isNight ? 0.72 : 0;
      }
      if(material.userData?.omniStreetLight){
        material.emissive.set(isNight?0xffd18a:0x000000);
        material.emissiveIntensity=isNight ? 1.8 : 0;
      }
      material.needsUpdate=true;
    }
  });
}
function applyEnvironmentLighting(mode){
  if(!['day','night'].includes(mode))throw new Error('Lighting mode must be day or night');
  const isNight=mode==='night';
  lightingMode=mode;
  scene.background.set(isNight?0x080e20:0x0b0e19);
  hemisphere.color.set(isNight?0x687aa9:0xcbd8ff);
  hemisphere.groundColor.set(isNight?0x10182a:0x24243c);
  hemisphere.intensity=isNight ? 0.62 : 2;
  key.color.set(isNight?0x8fa9e8:0xffffff);
  key.intensity=isNight ? 0.3 : 2;
  setObjectEmissiveEnvironment(objects,isNight);
  objects.userData.omniEnvironment={lightingMode:mode};
  const button=document.querySelector('#environment-toggle');
  if(button)button.textContent=isNight?'وضع النهار':'وضع الليل';
  return {lightingMode:mode};
}
function setLightingMode(mode){
  const result=applyEnvironmentLighting(mode);
  status(mode==='night'?'تم تفعيل الإضاءة الليلية وإضاءة النوافذ والمصابيح.':'تمت استعادة إضاءة النهار.');
  return result;
}

applyEnvironmentLighting('day');
document.querySelector('#environment-toggle').onclick=()=>setLightingMode(lightingMode==='day'?'night':'day');
const refreshHierarchy=()=>{
  const list=document.querySelector('#hierarchy');
  list.replaceChildren();
  if(!objects.children.length){const empty=document.createElement('span');empty.className='empty-hierarchy';empty.textContent='لا توجد عناصر بعد';list.append(empty);return;}
  objects.children.forEach((object,index)=>{
    const item=document.createElement('button');
    item.className='hierarchy-item'+(selected===object?' active':'');
    item.type='button';item.textContent=object.name||('عنصر '+(index+1));
    item.onclick=()=>select(object);
    list.append(item);
  });
};
const count=()=>{document.querySelector('#object-count').textContent=objects.children.length+' عناصر';refreshHierarchy();};
function select(o){gizmo.detach();if(o){while(o.parent&&o.parent!==objects)o=o.parent;}selected=o||null;if(selected){gizmo.attach(selected);status('تم تحديد العنصر.');}else status('لم يتم تحديد عنصر.');refreshHierarchy();}
function add(type){const geo=type==='sphere'?new THREE.SphereGeometry(.7,20,14):type==='cylinder'?new THREE.CylinderGeometry(.55,.55,1.2,20):new THREE.BoxGeometry(1.2,1.2,1.2);const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x8b7cff,roughness:.6}));mesh.position.set((Math.random()-.5)*1.2,.65,(Math.random()-.5)*1.2);mesh.name=type+'_'+(objects.children.length+1);objects.add(mesh);select(mesh);count();}
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>add(b.dataset.add));
function groundHeight(x,z){
  const terrain=objects.children.find(o=>o.name?.startsWith('terrain_'));
  if(!terrain)return 0;
  terrain.updateMatrixWorld(true);
  const down=new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0));
  const hit=down.intersectObject(terrain,false)[0];
  return hit?hit.point.y:0;
}
let treeSerial=0;
function makeTree(x,z){
  const tree=new THREE.Group();tree.name='tree_'+(++treeSerial);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.19,1.25,7),new THREE.MeshStandardMaterial({color:0x795137,roughness:1}));
  trunk.position.y=.62;tree.add(trunk);
  const crown=new THREE.Mesh(new THREE.ConeGeometry(.72,1.8,8),new THREE.MeshStandardMaterial({color:0x28764d,roughness:1}));
  crown.position.y=1.9;tree.add(crown);
  const crown2=new THREE.Mesh(new THREE.ConeGeometry(.55,1.35,8),new THREE.MeshStandardMaterial({color:0x36945d,roughness:1}));
  crown2.position.y=2.55;tree.add(crown2);
  tree.position.set(x,groundHeight(x,z),z);objects.add(tree);return tree;
}
function addTree(){
  const x=(Math.random()-.5)*12,z=(Math.random()-.5)*12;
  const tree=makeTree(x,z);select(tree);count();status('أضيفت شجرة فوق سطح التضاريس.');
}
function addForest(){
  let last=null;
  for(let i=0;i<12;i++){
    const x=(Math.random()-.5)*15,z=(Math.random()-.5)*15;
    last=makeTree(x,z);
  }
  select(last);count();status('تم زرع 12 شجرة كعناصر مستقلة فوق التضاريس.');
}
function addRock(){
  const geo=new THREE.DodecahedronGeometry(.65,0);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){const k=.82+Math.random()*.34;pos.setXYZ(i,pos.getX(i)*k,pos.getY(i)*(.7+Math.random()*.3),pos.getZ(i)*k);}
  geo.computeVertexNormals();
  const rock=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x777b83,roughness:1,flatShading:true}));
  rock.name='rock_'+(objects.children.length+1);const rx=(Math.random()-.5)*12,rz=(Math.random()-.5)*12;rock.position.set(rx,groundHeight(rx,rz)+.28,rz);rock.rotation.set(Math.random()*.3,Math.random()*Math.PI,Math.random()*.3);rock.scale.set(1,.7+Math.random()*.5,1);
  objects.add(rock);select(rock);count();status('تمت إضافة صخرة.');
}
function addCurvedRoad(){
  const road=new THREE.Group();road.name='curved_road_'+(objects.children.length+1);
  const curve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9,0,-8),new THREE.Vector3(-5,0,-4),
    new THREE.Vector3(-2,0,1),new THREE.Vector3(3,0,3),
    new THREE.Vector3(7,0,7),new THREE.Vector3(9,0,10)
  ]);
  const segments=96,width=2.8,vertices=[],indices=[];
  const centers=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPoint(t),tangent=curve.getTangent(t).normalize();
    const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
    const left=p.clone().addScaledVector(side,width/2),right=p.clone().addScaledVector(side,-width/2);
    left.y=groundHeight(left.x,left.z)+.045;right.y=groundHeight(right.x,right.z)+.045;
    vertices.push(left.x,left.y,left.z,right.x,right.y,right.z);
    centers.push({x:p.x,z:p.z,tangent});
    if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  addRoadUVs(geometry,segments,7);
  const asphalt=new THREE.Mesh(geometry,asphaltMaterial());
  road.add(asphalt);
  const dashMaterial=new THREE.MeshStandardMaterial({color:0xe6d9a4,roughness:1});
  for(let i=3;i<segments-2;i+=8){
    const p=curve.getPoint(i/segments),tangent=curve.getTangent(i/segments);
    const dash=new THREE.Mesh(new THREE.BoxGeometry(.09,.035,.85),dashMaterial);
    dash.position.set(p.x,groundHeight(p.x,p.z)+.085,p.z);
    dash.rotation.y=Math.atan2(tangent.x,tangent.z);road.add(dash);
  }
  objects.add(road);select(road);count();status('تم إنشاء طريق منحني يتبع ارتفاعات التضاريس.');
}
function addBuilding(){
  const building=new THREE.Group();building.name='building_'+(objects.children.length+1);
  const width=2.8+Math.random()*1.2,depth=2.6+Math.random()*1.1;
  const floors=2+Math.floor(Math.random()*2),floorHeight=1.75,height=floors*floorHeight+.35;
  building.userData.omniBuildingDimensions={width,depth,floors,floorHeight};
  const palette=[0xb9b0a0,0xa7a49b,0xc4b7a4,0x999b98,0xb5a99a];
  const wallMat=new THREE.MeshStandardMaterial({color:palette[Math.floor(Math.random()*palette.length)],roughness:.92});
  const trimMat=new THREE.MeshStandardMaterial({color:0xe0d6c4,roughness:.85});
  const darkMat=new THREE.MeshStandardMaterial({color:0x343943,roughness:.9});
  const glassMat=new THREE.MeshStandardMaterial({color:0x527d91,metalness:.18,roughness:.24});
  glassMat.userData.omniWindowMaterial=true;
  const metalMat=new THREE.MeshStandardMaterial({color:0x454d58,metalness:.65,roughness:.38});
  const woodMat=new THREE.MeshStandardMaterial({color:0x49372e,roughness:.85});
  const addPart=(geometry,material,x,y,z,parent=building)=>{
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  // Main masonry volume and raised foundation.
  addPart(new THREE.BoxGeometry(width,height,depth),wallMat,0,height/2,0);
  addPart(new THREE.BoxGeometry(width+.14,.22,depth+.14),darkMat,0,.11,0);
  // Floor bands and subtle corner pilasters break up the flat facade.
  for(let floor=1;floor<floors;floor++){
    const y=floor*floorHeight;
    addPart(new THREE.BoxGeometry(width+.12,.11,depth+.12),trimMat,0,y,0);
  }
  for(const x of [-width/2+.09,width/2-.09]){
    addPart(new THREE.BoxGeometry(.16,height-.25,.16),trimMat,x,height/2,depth/2+.015);
  }
  // Repeated framed windows on the front and rear elevations.
  const windowXs=floors===3?[-width*.31,0,width*.31]:[-width*.28,width*.28];
  for(let floor=0;floor<floors;floor++){
    const y=.62+floor*floorHeight;
    for(const x of windowXs){
      addPart(new THREE.BoxGeometry(.62,.88,.075),darkMat,x,y,depth/2+.045);
      addPart(new THREE.BoxGeometry(.5,.74,.035),glassMat,x,y,depth/2+.09);
      addPart(new THREE.BoxGeometry(.66,.09,.13),trimMat,x,y-.49,depth/2+.07);
      addPart(new THREE.BoxGeometry(.66,.07,.12),trimMat,x,y+.49,depth/2+.07);
      addPart(new THREE.BoxGeometry(.055,.88,.12),trimMat,x-.33,y,depth/2+.07);
      addPart(new THREE.BoxGeometry(.055,.88,.12),trimMat,x+.33,y,depth/2+.07);
      // A narrow central mullion adds believable window construction.
      addPart(new THREE.BoxGeometry(.035,.74,.025),metalMat,x,y,depth/2+.115);
    }
    // Smaller side windows add depth when the building is viewed obliquely.
    for(const side of [-1,1]){
      addPart(new THREE.BoxGeometry(.07,.72,.52),darkMat,side*(width/2+.035),y,0);
      addPart(new THREE.BoxGeometry(.035,.59,.39),glassMat,side*(width/2+.075),y,0);
    }
  }
  // Ground-floor entrance, door surround and two shallow entry steps.
  addPart(new THREE.BoxGeometry(.78,1.42,.09),trimMat,0,.76,depth/2+.055);
  addPart(new THREE.BoxGeometry(.58,1.25,.055),woodMat,0,.69,depth/2+.11);
  addPart(new THREE.BoxGeometry(.055,.055,.035),metalMat,.19,.68,depth/2+.145);
  addPart(new THREE.BoxGeometry(1.02,.13,.42),darkMat,0,.12,depth/2+.24);
  addPart(new THREE.BoxGeometry(.86,.1,.25),trimMat,0,.23,depth/2+.18);
  // Shallow balconies with metal rails on selected upper windows.
  if(floors>1){
    const balconyY=floorHeight+.12;
    for(const x of windowXs.slice(0,Math.min(2,windowXs.length))){
      addPart(new THREE.BoxGeometry(.94,.09,.48),darkMat,x,balconyY,depth/2+.27);
      addPart(new THREE.BoxGeometry(.94,.055,.055),metalMat,x,balconyY+.48,depth/2+.48);
      for(let post=0;post<5;post++){
        addPart(new THREE.BoxGeometry(.035,.44,.035),metalMat,x-.44+post*.22,balconyY+.25,depth/2+.48);
      }
      for(const side of [-1,1]){
        addPart(new THREE.BoxGeometry(.045,.42,.38),metalMat,x+side*.46,balconyY+.24,depth/2+.29);
      }
    }
  }
  // Compact rooftop parapet and a small rooftop service block.
  const roofY=height+.08;
  addPart(new THREE.BoxGeometry(width+.22,.16,depth+.22),darkMat,0,roofY,0);
  for(const side of [-1,1]){
    addPart(new THREE.BoxGeometry(width+.22,.32,.12),trimMat,0,height+.28,side*(depth/2+.05));
    addPart(new THREE.BoxGeometry(.12,.32,depth+.22),trimMat,side*(width/2+.05),height+.28,0);
  }
  addPart(new THREE.BoxGeometry(.72,.48,.62),wallMat,width*.22,height+.4,-depth*.18);
  // Small wall-mounted AC units create useful close-up facade detail.
  for(let floor=1;floor<floors;floor++){
    const y=floor*floorHeight+.42;
    addPart(new THREE.BoxGeometry(.38,.28,.2),trimMat,width*.34,y,depth/2+.12);
    addPart(new THREE.BoxGeometry(.24,.035,.025),metalMat,width*.34,y,depth/2+.23);
  }
  const x=(Math.random()-.5)*10,z=(Math.random()-.5)*10;
  building.position.set(x,groundHeight(x,z),z);
  objects.add(building);setObjectEmissiveEnvironment(building,lightingMode==='night');select(building);count();
  status('تم إنشاء مبنى متعدد الطوابق بواجهات ونوافذ وشرفات وتفاصيل سطح.');
  return building;
}

function decorateOrganicBuildingFacade(building,type,index){
  const dimensions=building.userData.omniBuildingDimensions||{};
  const width=dimensions.width||3.4,depth=dimensions.depth||2.9;
  const profile=createOrganicFacadeProfile(type,index,width,depth);
  const facade=new THREE.Group();
  facade.name='organic_facade_'+type+'_'+(index+1);
  facade.userData.omniFacadeType=type;
  const frameMaterial=new THREE.MeshStandardMaterial({color:0x343943,roughness:.88});
  const glassMaterial=new THREE.MeshStandardMaterial({color:0x6f9eae,metalness:.12,roughness:.3});
  const trimMaterial=new THREE.MeshStandardMaterial({color:0xe1d5c1,roughness:.86});
  const signMaterial=new THREE.MeshStandardMaterial({color:profile.signColor,emissive:profile.signColor,emissiveIntensity:lightingMode==='night'?.11:.018,roughness:.76});
  const awningMaterial=new THREE.MeshStandardMaterial({color:profile.awningColor,roughness:.88});
  const accentMaterial=new THREE.MeshStandardMaterial({color:profile.accentColor,roughness:.86});
  const potMaterial=new THREE.MeshStandardMaterial({color:0x876b51,roughness:1});
  const foliageMaterial=new THREE.MeshStandardMaterial({color:0x3e8052,roughness:1});
  const lampMaterial=new THREE.MeshStandardMaterial({color:0xffc77a,emissive:0xffb65c,emissiveIntensity:lightingMode==='night'?.55:.09,roughness:.55});
  const addPart=(geometry,material,x,y,z,parent=facade)=>{
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  const frontZ=profile.frontOffset;
  if(profile.accessory==='planters'){
    for(const side of [-1,1]){
      const x=side*Math.min(width*.32,.72);
      addPart(new THREE.BoxGeometry(.42,.34,.38),potMaterial,x,.18,frontZ+.36);
      const shrub=addPart(new THREE.ConeGeometry(.24,.5,6),foliageMaterial,x,.57,frontZ+.36);
      shrub.rotation.y=side*.18;
      addPart(new THREE.BoxGeometry(.12,.22,.07),lampMaterial,side*.62,1.3,frontZ+.12);
      addPart(new THREE.BoxGeometry(.18,.045,.1),trimMaterial,side*.62,1.43,frontZ+.12);
    }
  }else{
    for(const side of [-1,1]){
      const x=side*width*.28;
      addPart(new THREE.BoxGeometry(.78,.86,.085),frameMaterial,x,.72,frontZ+.065);
      addPart(new THREE.BoxGeometry(.66,.72,.035),glassMaterial,x,.72,frontZ+.12);
      addPart(new THREE.BoxGeometry(.8,.07,.12),trimMaterial,x,.27,frontZ+.09);
    }
    addPart(new THREE.BoxGeometry(profile.signWidth,.36,.13),frameMaterial,0,1.96,frontZ+.09);
    addPart(new THREE.BoxGeometry(profile.signWidth-.12,.24,.045),signMaterial,0,1.96,frontZ+.17);
    addPart(new THREE.BoxGeometry(profile.signWidth-.24,.025,.025),accentMaterial,0,1.79,frontZ+.17);
    addPart(new THREE.BoxGeometry(profile.awningWidth,.11,profile.awningDepth),awningMaterial,0,1.55,frontZ+profile.awningDepth*.42);
    const stripes=5,stripeWidth=profile.awningWidth/stripes;
    for(let stripe=0;stripe<stripes;stripe++){
      const x=-profile.awningWidth/2+stripeWidth*(stripe+.5);
      addPart(new THREE.BoxGeometry(stripeWidth-.012,.14,.055),stripe%2===0?accentMaterial:trimMaterial,x,1.47,frontZ+profile.awningDepth*.88);
    }
    for(const side of [-1,1]){
      const bracket=addPart(new THREE.BoxGeometry(.055,.31,.055),frameMaterial,side*(profile.awningWidth/2-.08),1.34,frontZ+.25);
      bracket.rotation.x=-.16;
    }
    if(profile.accessory==='menu-board'){
      const menu=new THREE.Group();
      menu.name='restaurant_menu_board';
      const boardX=width*.39;
      addPart(new THREE.BoxGeometry(.46,.54,.07),frameMaterial,boardX,.68,frontZ+.58,menu);
      addPart(new THREE.BoxGeometry(.34,.42,.025),signMaterial,boardX,.68,frontZ+.625,menu);
      for(let line=0;line<3;line++){
        addPart(new THREE.BoxGeometry(.22,.025,.018),accentMaterial,boardX,.79-line*.11,frontZ+.645,menu);
      }
      for(const side of [-1,1]){
        const leg=addPart(new THREE.BoxGeometry(.045,.56,.045),frameMaterial,boardX+side*.15,.31,frontZ+.58,menu);
        leg.rotation.z=side*.12;
      }
      facade.add(menu);
    }
  }
  building.userData.omniFacadeType=type;
  building.add(facade);
  return facade;
}

function addVehicle(){
  const car=new THREE.Group();
  car.name='vehicle_car_'+(objects.children.length+1);
  const paint=new THREE.MeshStandardMaterial({color:0x8b2635,metalness:.28,roughness:.38});
  const glass=new THREE.MeshStandardMaterial({color:0x78b8d2,metalness:.12,roughness:.22});
  const rubber=new THREE.MeshStandardMaterial({color:0x171a22,roughness:1});
  const rim=new THREE.MeshStandardMaterial({color:0xaeb6c4,metalness:.7,roughness:.3});
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.75,.58,3.45),paint);
  body.position.y=.72;car.add(body);
  const hood=new THREE.Mesh(new THREE.BoxGeometry(1.68,.22,.92),paint);
  hood.position.set(0,1.02,-1.12);car.add(hood);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.38,.72,1.62),glass);
  cabin.position.set(0,1.27,.05);car.add(cabin);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.4,.12,1.42),paint);
  roof.position.set(0,1.68,.05);car.add(roof);
  const bumperMat=new THREE.MeshStandardMaterial({color:0x252a34,roughness:.8});
  for(const z of [-1.78,1.78]){
    const bumper=new THREE.Mesh(new THREE.BoxGeometry(1.78,.16,.12),bumperMat);
    bumper.position.set(0,.55,z);car.add(bumper);
  }
  const lampMat=new THREE.MeshStandardMaterial({color:0xffedbd,emissive:0x66502a,roughness:.25});
  for(const x of [-.58,.58]){
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.34,.16,.06),lampMat);
    lamp.position.set(x,.86,-1.76);car.add(lamp);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(.34,.14,.06),new THREE.MeshStandardMaterial({color:0xc72d32,emissive:0x3b0808}));
    tail.position.set(x,.84,1.76);car.add(tail);
  }
  for(const x of [-.91,.91])for(const z of [-1.12,1.12]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.405,.405,.27,24),rubber);
    wheel.rotation.z=Math.PI/2;wheel.position.set(x,.43,z);wheel.castShadow=true;car.add(wheel);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.205,.205,.285,20),rim);
    hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);car.add(hub);
    const brake=new THREE.Mesh(new THREE.CylinderGeometry(.135,.135,.29,16),new THREE.MeshStandardMaterial({color:0x555b65,metalness:.65,roughness:.4}));
    brake.rotation.z=Math.PI/2;brake.position.copy(wheel.position);car.add(brake);
  }
  const darkTrim=new THREE.MeshStandardMaterial({color:0x202630,roughness:.7});
  const chrome=new THREE.MeshStandardMaterial({color:0xb9c2cc,metalness:.82,roughness:.24});
  const addDetail=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);car.add(m);return m;};
  // Side mirrors and mirror stems.
  for(const side of [-1,1]){
    const stem=addDetail(new THREE.BoxGeometry(.08,.12,.18),darkTrim,side*.79,1.22,-.62);
    stem.rotation.x=-.18;
    addDetail(new THREE.BoxGeometry(.2,.14,.25),paint,side*.91,1.3,-.65);
    // Door handles and subtle door shut-lines.
    for(const z of [-.42,.72]){
      addDetail(new THREE.BoxGeometry(.16,.045,.035),chrome,side*.884,1.02,z);
    }
    for(const z of [-.72,.48]){
      const seam=addDetail(new THREE.BoxGeometry(.012,.48,.012),darkTrim,side*.884,.91,z);
      seam.rotation.x=.04;
    }
    const sill=addDetail(new THREE.BoxGeometry(.055,.12,1.45),darkTrim,side*.88,.48,.08);
  }
  // Front grille, badge, registration plates and rear exhausts.
  addDetail(new THREE.BoxGeometry(.72,.22,.055),darkTrim,0,.72,-1.765);
  addDetail(new THREE.BoxGeometry(.13,.08,.035),chrome,0,.73,-1.8);
  addDetail(new THREE.BoxGeometry(.52,.16,.035),chrome,0,.58,-1.805);
  addDetail(new THREE.BoxGeometry(.5,.14,.035),chrome,0,.61,1.805);
  for(const x of [-.52,.52]){
    const exhaust=addDetail(new THREE.CylinderGeometry(.075,.075,.12,12),chrome,x,.48,1.78);
    exhaust.rotation.x=Math.PI/2;
    const sideGlass=addDetail(new THREE.BoxGeometry(.025,.38,.9),glass,x*1.012,1.31,.1);
    sideGlass.rotation.z=0;
  }
  // Windshield and rear glass as separate glossy panels.
  const wind=addDetail(new THREE.BoxGeometry(1.22,.42,.035),glass,0,1.43,-.78);
  wind.rotation.x=-.22;
  const rearGlass=addDetail(new THREE.BoxGeometry(1.18,.38,.035),glass,0,1.42,.86);
  rearGlass.rotation.x=.22;
  const x=(Math.random()-.5)*8,z=(Math.random()-.5)*8;
  car.position.set(x,groundHeight(x,z),z);
  objects.add(car);select(car);count();
  status('تمت إضافة سيارة منخفضة التفاصيل؛ يمكن تحديدها وتحريكها وتدويرها وتصديرها.');
}
function addDistrictRoad(horizontal){
  const segments=48,halfWidth=1.35,vertices=[],indices=[];
  for(let i=0;i<=segments;i++){
    const along=-12+(24*i/segments);
    for(const side of [-halfWidth,halfWidth]){
      const x=horizontal?along:side,z=horizontal?side:along;
      vertices.push(x,groundHeight(x,z)+.055,z);
    }
    if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  addRoadUVs(geometry,segments,6);
  const road=new THREE.Mesh(geometry,asphaltMaterial());
  road.name=horizontal?'district_road_east_west':'district_road_north_south';
  objects.add(road);
}
function addDistrict(){
  const before=objects.children.length;
  addDistrictRoad(true);addDistrictRoad(false);
  const plots=[[-8,-8],[-8,8],[8,-8],[8,8],[-4,-8],[-4,8],[4,-8],[4,8]];
  for(const [x,z] of plots){
    addBuilding();
    if(selected){selected.position.set(x,groundHeight(x,z),z);selected.name='district_'+selected.name;}
  }
  for(const [x,z] of [[-10,-4],[-10,4],[10,-4],[10,4],[-4,-10],[4,-10],[-4,10],[4,10]]){
    makeTree(x,z);
  }
  count();
  select(objects.children[objects.children.length-1]);
  status('تم إنشاء حي أولي: شارعاْن متقاطعان، 8 مبانٍ و8 أشجار قابلة للتحرير.');
}
document.querySelector('#add-curved-road').onclick=addCurvedRoad;
document.querySelector('#add-building').onclick=addBuilding;

function addProceduralCity(){
  const city=new THREE.Group();
  city.name='procedural_city_'+(objects.children.length+1);
  const roadMat=asphaltMaterial();
  const roadWidth=2.25,roadSpan=25,roadLines=[-4.5,4.5];
  // A compact connected street grid: two north/south and two east/west roads.
  for(const horizontal of [true,false]){
    for(const line of roadLines){
      const segments=32,vertices=[],indices=[];
      for(let i=0;i<=segments;i++){
        const along=-roadSpan/2+roadSpan*i/segments;
        for(const side of [-roadWidth/2,roadWidth/2]){
          const x=horizontal?along:line+side;
          const z=horizontal?line+side:along;
          vertices.push(x,groundHeight(x,z)+.055,z);
        }
        if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();
      addRoadUVs(geometry,segments,7);
      const road=new THREE.Mesh(geometry,roadMat);
      road.name=horizontal?'city_road_east_west':'city_road_north_south';
      city.add(road);
      const dashMat=new THREE.MeshStandardMaterial({color:0xe6d9a4,roughness:1});
      for(let i=2;i<segments-1;i+=6){
        const along=-roadSpan/2+roadSpan*i/segments;
        const dash=new THREE.Mesh(new THREE.BoxGeometry(horizontal?.72:.09,.028,horizontal?.09:.72),dashMat);
        dash.position.set(horizontal?along:line,groundHeight(horizontal?along:line,horizontal?line:along)+.09,horizontal?line:along);
        city.add(dash);
      }
    }
  }

  // Raised sidewalks along both sides of each street, sampled against terrain.
  const sidewalkMaterial=new THREE.MeshStandardMaterial({color:0x858b91,roughness:1,side:THREE.DoubleSide});
  const addSidewalk=(horizontal,line,side)=>{
    const segments=32,half=.22,offset=roadWidth/2+.24,vertices=[],indices=[];
    for(let i=0;i<=segments;i++){
      const along=-roadSpan/2+roadSpan*i/segments;
      for(const edge of [-half,half]){
        const cross=line+side*(offset+edge);
        const x=horizontal?along:cross,z=horizontal?cross:along;
        vertices.push(x,groundHeight(x,z)+.035,z);
      }
      if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();addRoadUVs(geometry,segments,5);
    const pavement=new THREE.Mesh(geometry,sidewalkMaterial);
    pavement.name='city_sidewalk';city.add(pavement);
  };
  for(const horizontal of [true,false])for(const line of roadLines)for(const side of [-1,1])addSidewalk(horizontal,line,side);
  // Compact zebra crossings at all four street intersections.
  const crossingMaterial=new THREE.MeshStandardMaterial({color:0xe7e7e1,roughness:1});
  for(const x of roadLines)for(const z of roadLines){
    for(let stripe=-3;stripe<=3;stripe++){
      const dx=stripe*.27,dz=stripe*.27;
      const acrossHorizontal=new THREE.Mesh(new THREE.BoxGeometry(.13,.025,roadWidth*.84),crossingMaterial);
      acrossHorizontal.position.set(x+dx,groundHeight(x+dx,z)+.095,z);city.add(acrossHorizontal);
      const acrossVertical=new THREE.Mesh(new THREE.BoxGeometry(roadWidth*.84,.025,.13),crossingMaterial);
      acrossVertical.position.set(x,groundHeight(x,z+dz)+.095,z+dz);city.add(acrossVertical);
    }
  }

  // Fixed seed makes the same city reproducible; restore the app RNG immediately after generation.
  let seed=0x4f4d4e49;
  const originalRandom=Math.random;
  Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  try{
    const plots=[-8.5,0,8.5];
    for(let zi=0;zi<plots.length;zi++){
      for(let xi=0;xi<plots.length;xi++){
        const before=objects.children.length;
        addBuilding();
        const building=objects.children[objects.children.length-1];
        if(building&&objects.children.length>before){
          objects.remove(building);
          building.position.set(plots[xi],groundHeight(plots[xi],plots[zi]),plots[zi]);
          building.name='city_block_building_'+(zi*plots.length+xi+1);
          city.add(building);
        }
      }
    }
    for(const [x,z] of [[-11,-8],[-11,0],[-11,8],[11,-8],[11,0],[11,8],[-8,-11],[0,-11],[8,-11],[-8,11],[0,11],[8,11]]){
      const before=objects.children.length;
      makeTree(x,z);
      const tree=objects.children[objects.children.length-1];
      if(tree&&objects.children.length>before){objects.remove(tree);city.add(tree);}
    }
  }finally{
    Math.random=originalRandom;
  }
  objects.add(city);
  select(city);count();
  status('تم إنشاء مدينة إجرائية ثابتة البذرة: شبكة شوارع، 9 مبانٍ و12 شجرة. يمكنك تحديد المدينة وتحريكها أو تصديرها.');
}
document.querySelector('#add-city').onclick=addProceduralCity;
const organicDensity=document.querySelector('#organic-city-density'),organicBuildings=document.querySelector('#organic-city-buildings');
organicDensity.oninput=()=>document.querySelector('#organic-density-value').textContent=organicDensity.value;
organicBuildings.oninput=()=>document.querySelector('#organic-buildings-value').textContent=organicBuildings.value;
document.querySelector('#add-organic-city').onclick=()=>{
  try{
    const seed=Number(document.querySelector('#organic-city-seed').value);
    const density=Number(organicDensity.value),buildingCount=Number(organicBuildings.value);
    if(!Number.isInteger(seed)||seed<0||seed>2147483647)throw new Error('البذرة يجب أن تكون رقماً صحيحاً بين 0 و2147483647.');
    addOrganicCity({seed,density,buildingCount});
  }catch(error){status(error.message);}
};

document.querySelector('#add-district').onclick=addDistrict;
document.querySelector('#add-vehicle').onclick=addVehicle;
function addRoad(){
  const road=new THREE.Group();road.name='road_'+(objects.children.length+1);
  const roadGeometry=new THREE.PlaneGeometry(3,18);
  const roadTexture=asphaltTexture.clone();roadTexture.repeat.set(1,7);
  const asphalt=new THREE.Mesh(roadGeometry,new THREE.MeshStandardMaterial({color:0xffffff,map:roadTexture,bumpMap:roadTexture,bumpScale:.025,roughness:.96,side:THREE.DoubleSide}));
  asphalt.rotation.x=-Math.PI/2;asphalt.position.y=.035;road.add(asphalt);
  const dashMaterial=new THREE.MeshStandardMaterial({color:0xe6d9a4,roughness:1});
  for(let z=-7;z<=7;z+=3){
    const dash=new THREE.Mesh(new THREE.BoxGeometry(.09,.025,1.25),dashMaterial);
    dash.position.set(0,.06,z);road.add(dash);
  }
  road.position.set(0,groundHeight(0,0),0);objects.add(road);select(road);count();status('تم إنشاء طريق مستقيم بعلامات وسطية.');
}
document.querySelector('#add-tree').onclick=addTree;
document.querySelector('#add-forest').onclick=addForest;
document.querySelector('#add-rock').onclick=addRock;
document.querySelector('#add-road').onclick=addRoad;
function createTerrainSurfaceTexture(){
  const size=256,canvas=document.createElement('canvas');
  canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d');
  const image=ctx.createImageData(size,size);
  // Deterministic layered noise keeps every terrain visually consistent.
  const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
  const smooth=t=>t*t*(3-2*t);
  const noise=(x,y,scale)=>{
    const gx=x/scale,gy=y/scale,ix=Math.floor(gx),iy=Math.floor(gy);
    const fx=smooth(gx-ix),fy=smooth(gy-iy);
    const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);
    return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
  };
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const broad=noise(x,y,48),mid=noise(x,y,17),fine=noise(x,y,5);
    const dry=noise(x+93,y-41,73);
    const patch=Math.max(0,(dry-.66)*2.7);
    const grain=(fine-.5)*28;
    const i=(y*size+x)*4;
    image.data[i]=Math.max(0,Math.min(255,65+broad*26+mid*17+grain+patch*27));
    image.data[i+1]=Math.max(0,Math.min(255,91+broad*45+mid*25+grain-patch*17));
    image.data[i+2]=Math.max(0,Math.min(255,52+broad*17+mid*12+grain-patch*12));
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  // Small, sparse stones and dry grass flecks add close-up surface breakup.
  for(let i=0;i<340;i++){
    const x=hash(i,7)*size,y=hash(i,19)*size,r=.35+hash(i,31)*1.35;
    ctx.fillStyle=hash(i,43)>.5?'rgba(190,174,125,.24)':'rgba(25,48,31,.22)';
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(5,5);
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate=true;
  return texture;
}
document.querySelector('#add-terrain').onclick=()=>{
  const size=24,segments=48,geometry=new THREE.PlaneGeometry(size,size,segments,segments);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getY(i);
    const ridge=Math.sin(x*.34)*Math.cos(z*.27)*.7;
    const hills=Math.sin(x*.13+1.2)*Math.cos(z*.16-.5)*1.05;
    const detail=Math.sin(x*.9+z*.55)*.10;
    const plateau=Math.max(0,1-Math.hypot(x-4,z+3)/8)*.8;
    positions.setZ(i,ridge+hills+detail+plateau);
  }
  geometry.computeVertexNormals();
  const terrainTexture=createTerrainSurfaceTexture();
  const terrain=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xffffff,map:terrainTexture,bumpMap:terrainTexture,bumpScale:.075,roughness:.96,side:THREE.DoubleSide}));
  terrain.rotation.x=-Math.PI/2;terrain.position.y=-.05;terrain.name='terrain_'+(objects.children.length+1);
  objects.add(terrain);select(terrain);count();status('تم إنشاء تضاريس أولية قابلة للتحرير والتصدير.');
};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-mode]').forEach(x=>x.classList.remove('active'));b.classList.add('active');gizmo.setMode(b.dataset.mode);});
document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{
  try{const result=omniSetSelectedColor(b.dataset.color);status('تم تغيير لون '+result.materialsChanged+' مواد.');}
  catch(error){status(error.message);}
});
document.querySelectorAll('[data-material-preset]').forEach(button=>button.onclick=()=>{
  try{const result=omniSetMaterialPreset(button.dataset.materialPreset);status('تم تطبيق خامة '+result.preset+' على '+result.meshes+' مجسمات.');}
  catch(error){status(error.message);}
});
const roughnessControl=document.querySelector('#material-roughness'),metalnessControl=document.querySelector('#material-metalness');
roughnessControl.oninput=()=>document.querySelector('#roughness-value').textContent=roughnessControl.value+'%';
metalnessControl.oninput=()=>document.querySelector('#metalness-value').textContent=metalnessControl.value+'%';
document.querySelector('#apply-material-properties').onclick=()=>{
  try{const result=omniSetMaterialProperties({roughness:Number(roughnessControl.value)/100,metalness:Number(metalnessControl.value)/100});status('تم تحديث خصائص الخامة على '+result.materialsChanged+' مواد.');}
  catch(error){status(error.message);}
};
function disposeObjectResources(object){
  object.traverse(node=>{
    node.geometry?.dispose();
    const materials=Array.isArray(node.material)?node.material:(node.material?[node.material]:[]);
    for(const material of materials){
      for(const value of Object.values(material))if(value?.isTexture)value.dispose();
      material.dispose();
    }
  });
}
document.querySelector('#delete').onclick=()=>{if(!selected)return;gizmo.detach();unregisterTrafficSystem(selected);objects.remove(selected);disposeObjectResources(selected);selected=null;count();status('تم حذف العنصر وموارده.');};
function sculptAt(clientX,clientY){
  if(!sculptDirection||!selected?.isMesh||!selected.name?.startsWith('terrain_')||!selected.geometry?.attributes?.position)return false;
  const rect=renderer.domElement.getBoundingClientRect();
  pointer.set((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height*2-1));
  raycaster.setFromCamera(pointer,camera);
  const hit=raycaster.intersectObject(selected,true)[0];if(!hit)return false;
  const local=selected.worldToLocal(hit.point.clone()),pos=selected.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const dx=pos.getX(i)-local.x,dy=pos.getY(i)-local.y,d=Math.hypot(dx,dy);
    if(d>=brushRadius)continue;
    const falloff=1-d/brushRadius;
    pos.setZ(i,pos.getZ(i)+sculptDirection*brushStrength*falloff*falloff);
  }
  pos.needsUpdate=true;selected.geometry.computeVertexNormals();selected.geometry.computeBoundingSphere();return true;
}
document.querySelector('#sculpt-up').onclick=()=>{if(!selected?.name?.startsWith('terrain_')){status('حدد التضاريس أولاً لاستخدام النحت.');return;}sculptDirection=sculptDirection===1?0:1;gizmo.detach();document.querySelector('#sculpt-up').classList.toggle('active',sculptDirection===1);document.querySelector('#sculpt-down').classList.remove('active');status(sculptDirection?'وضع نحت: المس سطح التضاريس لرفع الأرض.':'تم إيقاف النحت.');};
document.querySelector('#sculpt-down').onclick=()=>{if(!selected?.name?.startsWith('terrain_')){status('حدد التضاريس أولاً لاستخدام النحت.');return;}sculptDirection=sculptDirection===-1?0:-1;gizmo.detach();document.querySelector('#sculpt-down').classList.toggle('active',sculptDirection===-1);document.querySelector('#sculpt-up').classList.remove('active');status(sculptDirection?'وضع نحت: المس سطح التضاريس لخفض الأرض.':'تم إيقاف النحت.');};
let roadDrawing=false,roadPoints=[],roadPreview=null;
function roadPointFromPointer(clientX,clientY){
  const rect=renderer.domElement.getBoundingClientRect();
  pointer.set((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height*2-1));
  raycaster.setFromCamera(pointer,camera);
  const terrain=objects.children.filter(o=>o.name?.startsWith('terrain_'));
  const hit=terrain.length?raycaster.intersectObjects(terrain,false)[0]:null;
  if(hit)return hit.point.clone();
  const ground=new THREE.Plane(new THREE.Vector3(0,1,0),0),point=new THREE.Vector3();
  return raycaster.ray.intersectPlane(ground,point)?point:null;
}
function updateRoadPreview(){
  if(roadPreview){scene.remove(roadPreview);roadPreview.geometry.dispose();roadPreview.material.dispose();roadPreview=null;}
  if(roadPoints.length<2)return;
  const curve=new THREE.CatmullRomCurve3(roadPoints);
  roadPreview=new THREE.Line(curve.getPoints(48),new THREE.LineBasicMaterial({color:0x8e83ff}));
  scene.add(roadPreview);
}
function finishDrawRoad(){
  if(roadPoints.length<2){status('أضف نقطتين على الأقل لرسم الطريق.');return;}
  const curve=new THREE.CatmullRomCurve3(roadPoints),segments=Math.max(32,roadPoints.length*16),half=1.35,vertices=[],indices=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPoint(t),tangent=curve.getTangent(t).normalize();
    const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
    for(const sign of [1,-1]){
      const edge=p.clone().addScaledVector(side,half*sign);
      edge.y=groundHeight(edge.x,edge.z)+.06;
      vertices.push(edge.x,edge.y,edge.z);
    }
    if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const road=new THREE.Group();road.name='drawn_road_'+(objects.children.length+1);
  addRoadUVs(geometry,segments,Math.max(5,segments/12));
  road.add(new THREE.Mesh(geometry,asphaltMaterial()));
  const dashMat=new THREE.MeshStandardMaterial({color:0xe6d9a4,roughness:1});
  for(let i=4;i<segments-2;i+=10){
    const t=i/segments,p=curve.getPoint(t),tangent=curve.getTangent(t);
    const dash=new THREE.Mesh(new THREE.BoxGeometry(.09,.035,.72),dashMat);
    dash.position.set(p.x,groundHeight(p.x,p.z)+.095,p.z);
    dash.rotation.y=Math.atan2(tangent.x,tangent.z);road.add(dash);
  }
  objects.add(road);select(road);count();
  status('تم إنشاء الطريق المرسوم وحفظه ضمن عناصر المشروع.');
  roadPoints=[];updateRoadPreview();
}
function setRoadDrawing(enabled){
  roadDrawing=enabled;controls.enabled=!enabled&&!gizmo.dragging;
  document.querySelector('#draw-road').classList.toggle('active',enabled);
  document.querySelector('#draw-road span').textContent=enabled?'إنهاء الطريق':'رسم طريق';
  if(enabled){roadPoints=[];status('المس نقاطاً متتابعة داخل المشهد، ثم اضغط إنهاء الطريق.');}
  else{if(roadPoints.length>=2)finishDrawRoad();else{roadPoints=[];status('تم إلغاء رسم الطريق.');}if(roadPreview){scene.remove(roadPreview);roadPreview.geometry.dispose();roadPreview.material.dispose();roadPreview=null;}}
}
document.querySelector('#draw-road').onclick=()=>setRoadDrawing(!roadDrawing);
renderer.domElement.addEventListener('pointerdown',e=>{if(roadDrawing){const point=roadPointFromPointer(e.clientX,e.clientY);if(point){roadPoints.push(point);updateRoadPreview();status('نقاط الطريق: '+roadPoints.length+' · اضغط إنهاء الطريق عند الاكتمال.');}return;}if(gizmo.dragging)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1));raycaster.setFromCamera(pointer,camera);if(sculptDirection&&selected&&sculptAt(e.clientX,e.clientY))return;const hits=raycaster.intersectObjects(objects.children,true);select(hits[0]?.object||null);});
renderer.domElement.addEventListener('pointermove',e=>{if(sculptDirection&&e.buttons===1&&selected)sculptAt(e.clientX,e.clientY);});
document.querySelector('#export').onclick=()=>new GLTFExporter().parse(objects,result=>{const blob=new Blob([result],{type:'model/gltf-binary'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='omni-scene.glb';a.click();URL.revokeObjectURL(url);status('تم تصدير المشهد بصيغة GLB.');},e=>status('فشل التصدير: '+e),{binary:true});
const input=document.querySelector('#file-input');document.querySelector('#import').onclick=()=>input.click();
input.onchange=()=>{const f=input.files?.[0];if(!f)return;const url=URL.createObjectURL(f);new GLTFLoader().load(url,g=>{objects.add(g.scene);select(g.scene);count();status('تم استيراد الملف.');URL.revokeObjectURL(url);},undefined,()=>{status('تعذر فتح الملف.');URL.revokeObjectURL(url);});input.value='';};

const libraryAssetFiles={
  house:{file:'house.glb',name:'cc0_house'},
  car:{file:'car.glb',name:'cc0_car'},
  tree:{file:'tree-ipe.glb',name:'cc0_ipe_tree'},
  road:{file:'road-straight.glb',name:'cc0_road_straight'},
  light:{file:'street-light.glb',name:'cc0_street_light'},
  crosswalk:{file:'crosswalk.glb',name:'cc0_crosswalk'},
  shop:{file:'shop-corner.glb',name:'cc0_corner_shop'},
  restaurant:{file:'restaurant.glb',name:'cc0_restaurant'},
  bench:{file:'bench.glb',name:'cc0_park_bench'},
  bin:{file:'trash-bin.glb',name:'cc0_trash_bin'},
  traffic:{file:'traffic-light.glb',name:'cc0_traffic_light'},
  bus:{file:'bus.glb',name:'cc0_bus'}
};
document.querySelectorAll('[data-library-asset]').forEach(button=>{
  button.onclick=()=>{
    const item=libraryAssetFiles[button.dataset.libraryAsset];
    if(!item)return;
    status('جارٍ تحميل الأصل الجاهز: '+item.name+'...');
    button.disabled=true;
    new GLTFLoader().load('/assets/cc0-city/'+item.file,gltf=>{
      const asset=gltf.scene;
      asset.name=item.name+'_'+(objects.children.length+1);
      const x=(Math.random()-.5)*10,z=(Math.random()-.5)*10;
      asset.position.set(x,0,z);asset.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(asset);
      asset.position.y+=groundHeight(x,z)-bounds.min.y;
      objects.add(asset);select(asset);count();
      status('تمت إضافة أصل CC0 جاهز إلى المشهد: '+item.name+'.');
      button.disabled=false;
    },undefined,error=>{
      console.error('OMNI library asset load failed:',error);
      status('تعذر تحميل الأصل. تحقق من اتصال الإنترنت ثم أعد المحاولة.');
      button.disabled=false;
    });
  };
});


const projectInput=document.querySelector('#project-input');
document.querySelector('#save-project').onclick=()=>{
  try{
    objects.userData.omniEnvironment={lightingMode};
    const project={format:'omni3d-project',version:1,scene:objects.toJSON(),savedAt:new Date().toISOString()};
    const blob=new Blob([JSON.stringify(project)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='omni-project.omni3d.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    status('تم حفظ المشروع بنجاح.');
  }catch(error){status('تعذر حفظ المشروع.');}
};
document.querySelector('#open-project').onclick=()=>projectInput.click();
projectInput.onchange=()=>{
  const file=projectInput.files?.[0];if(!file)return;
  if(file.size>100*1024*1024){status('حجم ملف المشروع أكبر من 100 MB.');projectInput.value='';return;}
  const reader=new FileReader();
  reader.onload=async()=>{
    try{
      const data=JSON.parse(reader.result);
      const sceneData=data?.format==='omni3d-project'?data.scene:data;
      if(!sceneData||typeof sceneData!=='object'||!sceneData.object)throw new Error('Invalid project');
      status('جارٍ تحميل موارد المشروع...');
      const parsed=await new THREE.ObjectLoader().parseAsync(sceneData);
      gizmo.detach();selected=null;
      for(const child of [...objects.children]){
        objects.remove(child);
        child.traverse(node=>{
          node.geometry?.dispose();
          const materials=Array.isArray(node.material)?node.material:(node.material?[node.material]:[]);
          for(const material of materials){
            for(const value of Object.values(material))if(value?.isTexture)value.dispose();
            material.dispose();
          }
        });
      }
      for(const child of [...parsed.children])objects.add(child);
      objects.userData={...objects.userData,...(parsed.userData||{})};
      applyEnvironmentLighting(objects.userData.omniEnvironment?.lightingMode==='night'?'night':'day');
      registerSceneTrafficSystems();
      count();status('تم فتح المشروع بنجاح.');
    }catch(error){console.error('OMNI project load failed:',error);status('تعذر فتح المشروع؛ لم يتم تغيير المشهد الحالي.');}
    projectInput.value='';
  };
  reader.onerror=()=>{status('تعذرت قراءة الملف.');projectInput.value='';};
  reader.readAsText(file);
};


/* Local MCP bridge: AI tools can inspect and safely edit the active scene. */


function createTrafficVehicle(agentIndex){
  const vehicle=new THREE.Group();vehicle.name='traffic_vehicle_'+(agentIndex+1);
  const palette=[0xc0392b,0x2878bd,0xe2b83b,0xe6e8ee,0x238b70,0x555b68];
  const paint=new THREE.MeshStandardMaterial({color:palette[agentIndex%palette.length],metalness:.28,roughness:.42});
  const glass=new THREE.MeshStandardMaterial({color:0x6ca8bd,metalness:.12,roughness:.24});
  const rubber=new THREE.MeshStandardMaterial({color:0x151922,roughness:1});
  const rim=new THREE.MeshStandardMaterial({color:0xaeb6c4,metalness:.65,roughness:.32});
  const dark=new THREE.MeshStandardMaterial({color:0x252a34,roughness:.82});
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.05,.42,2.05),paint);body.position.y=.56;vehicle.add(body);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(.82,.43,.98),glass);cabin.position.set(0,.94,.12);vehicle.add(cabin);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(.78,.09,.78),paint);roof.position.set(0,1.19,.12);vehicle.add(roof);
  const front=new THREE.Mesh(new THREE.BoxGeometry(.86,.1,.12),dark);front.position.set(0,.52,-1.04);vehicle.add(front);
  const rear=new THREE.Mesh(new THREE.BoxGeometry(.86,.1,.12),dark);rear.position.set(0,.52,1.04);vehicle.add(rear);
  const headlightMat=new THREE.MeshStandardMaterial({color:0xffedbd,emissive:0x66502a,emissiveIntensity:.45});
  const tailMat=new THREE.MeshStandardMaterial({color:0xd62e36,emissive:0x5a090d,emissiveIntensity:.35});
  for(const side of [-1,1]){
    const head=new THREE.Mesh(new THREE.BoxGeometry(.19,.09,.035),headlightMat);head.position.set(side*.34,.65,-1.04);vehicle.add(head);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(.19,.09,.035),tailMat);tail.position.set(side*.34,.65,1.04);vehicle.add(tail);
    for(const z of [-.68,.68]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.16,14),rubber);
      wheel.rotation.z=Math.PI/2;wheel.position.set(side*.54,.27,z);wheel.name='traffic-wheel';vehicle.add(wheel);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.17,12),rim);
      hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);vehicle.add(hub);
    }
  }
  vehicle.userData.omniTrafficVehicle={agentIndex};
  return vehicle;
}
function createTrafficSignal(axis,x,z,index){
  const signal=new THREE.Group();signal.name='traffic_signal_'+(index+1);
  signal.userData.omniTrafficSignal={axis};
  const poleMat=new THREE.MeshStandardMaterial({color:0x444c56,metalness:.62,roughness:.42});
  const caseMat=new THREE.MeshStandardMaterial({color:0x202630,roughness:.72});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.065,.09,2.25,7),poleMat);pole.position.y=1.125;signal.add(pole);
  const housing=new THREE.Mesh(new THREE.BoxGeometry(.36,.86,.34),caseMat);housing.position.set(0,2.22,0);signal.add(housing);
  const colors={red:0xef3434,yellow:0xf2c94c,green:0x35c978};
  const bulbs={};
  for(const [color,offset] of [['red',.27],['yellow',0],['green',-.27]]){
    const material=new THREE.MeshStandardMaterial({color:colors[color],emissive:colors[color],emissiveIntensity:.04,roughness:.3});
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.105,10,8),material);
    bulb.position.set(0,2.22+offset,.18);bulb.userData.omniSignalBulb={color};signal.add(bulb);bulbs[color]=bulb;
  }
  signal.position.set(x,groundHeight(x,z),z);
  signal.rotation.y=axis==='horizontal'?Math.PI/2:0;
  return signal;
}
function createOrganicCityStreetLamp(index,x,y,z,yaw){
  const lamp=new THREE.Group();lamp.name='organic_street_lamp_'+(index+1);
  const metal=new THREE.MeshStandardMaterial({color:0x343d4a,metalness:.58,roughness:.48});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,2.8,6),metal);
  pole.position.y=1.4;lamp.add(pole);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(.42,.055,.07),metal);
  arm.position.set(.19,2.72,0);lamp.add(arm);
  const shade=new THREE.Mesh(new THREE.BoxGeometry(.24,.07,.19),metal);
  shade.position.set(.39,2.66,0);lamp.add(shade);
  const bulbMaterial=new THREE.MeshStandardMaterial({color:0xffe4ae,emissive:0x000000,emissiveIntensity:0,roughness:.35});
  bulbMaterial.userData.omniStreetLight=true;
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.115,8,6),bulbMaterial);
  bulb.position.set(.39,2.57,0);lamp.add(bulb);
  lamp.position.set(x,groundHeight(x,z),z);
  lamp.rotation.y=yaw+Math.PI/2;
  lamp.userData.omniStreetLamp={index};
  return lamp;
}
function createSidewalkPedestrianPaths(trafficPaths){
  const paths=[];
  for(const road of trafficPaths){
    for(const side of [-1,1]){
      const offset=road.width/2+.24;
      const points=road.points.map((point,index)=>{
        const previous=road.points[Math.max(0,index-1)],next=road.points[Math.min(road.points.length-1,index+1)];
        const dx=next.x-previous.x,dz=next.z-previous.z,length=Math.hypot(dx,dz)||1;
        const normalX=-dz/length,normalZ=dx/length;
        return {x:point.x+normalX*side*offset,y:point.y+.025,z:point.z+normalZ*side*offset};
      });
      let length=0;
      for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);
      paths.push({id:road.id+'_sidewalk_'+(side>0?'left':'right'),kind:'sidewalk',roadId:road.id,roadKind:road.kind,side,points,length});
    }
  }
  return paths;
}
function createOrganicCityDestinationPoints(trafficPaths,buildingLots){
  const destinations=[];
  for(let index=0;index<buildingLots.length;index++){
    const lot=buildingLots[index];
    const type=organicBuildingTypeForIndex(index);
    const x=lot.x+Math.sin(lot.rotation)*2.05,z=lot.z+Math.cos(lot.rotation)*2.05;
    destinations.push({id:'building-destination-'+(index+1),sourceId:'building-'+(index+1),type,
      label:type==='shop'?'متجر':type==='restaurant'?'مطعم':'منزل',
      x,z,visitSeconds:type==='shop'?3.8:type==='restaurant'?5.5:2.6});
  }
  let stopIndex=0;
  for(const road of trafficPaths.filter(path=>path.kind==='main')){
    for(const progress of [.3,.72]){
      const point=sampleTrafficPath(road.points,progress,road.length);
      const side=stopIndex%2===0?1:-1,offset=road.width/2+.24;
      const x=point.x-point.tangent.z*side*offset,z=point.z+point.tangent.x*side*offset;
      destinations.push({id:'bus-stop-'+(++stopIndex),type:'bus_stop',label:'محطة حافلات',x,z,visitSeconds:2.2});
    }
  }
  return destinations;
}
function createPedestrianDestinationMarker(destination,index){
  const marker=new THREE.Group();marker.name='pedestrian_destination_'+destination.type+'_'+(index+1);
  marker.userData.omniPedestrianDestination={id:destination.id,type:destination.type};
  const palette={shop:0x7b8df5,restaurant:0xe49a51,bus_stop:0x54b7c5,park:0x64b77d};
  const color=palette[destination.type]||0x969eae;
  const poleMaterial=new THREE.MeshStandardMaterial({color:0x424b58,metalness:.38,roughness:.72});
  const signMaterial=new THREE.MeshStandardMaterial({color,roughness:.62,metalness:.08,emissive:color,emissiveIntensity:.08});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,1.12,6),poleMaterial);pole.position.y=.56;marker.add(pole);
  const sign=new THREE.Mesh(new THREE.BoxGeometry(destination.type==='bus_stop'?.48:.58,.34,.09),signMaterial);
  sign.position.set(0,1.17,0);marker.add(sign);
  if(destination.type==='shop'||destination.type==='restaurant'){
    const awning=new THREE.Mesh(new THREE.BoxGeometry(.72,.075,.34),signMaterial);
    awning.position.set(0,1.38,.12);marker.add(awning);
  }
  marker.position.set(destination.x,groundHeight(destination.x,destination.z),destination.z);
  return marker;
}
function createPedestrianCrossingPaths(trafficPaths,junction){
  return trafficPaths.filter(road=>road.kind==='main').map(road=>{
    const centerProgress=projectPolylineProgress(road.points,junction,road.length);
    const center=sampleTrafficPath(road.points,centerProgress,road.length);
    const normalX=-center.tangent.z,normalZ=center.tangent.x;
    const halfSpan=road.width/2+.48;
    const points=[-1,1].map(side=>{
      const x=center.x+normalX*side*halfSpan,z=center.z+normalZ*side*halfSpan;
      return {x,y:groundHeight(x,z)+.085,z};
    });
    const length=Math.hypot(points[1].x-points[0].x,points[1].z-points[0].z);
    return {id:'crosswalk_'+road.signalAxis,kind:'crossing',signalAxis:road.signalAxis,roadId:road.id,width:road.width,points,length};
  });
}
function createPedestrianCrossingSignal(axis,x,z,index){
  const signal=new THREE.Group();signal.name='pedestrian_crossing_signal_'+(index+1);
  signal.userData.omniPedestrianSignal={axis};
  const poleMat=new THREE.MeshStandardMaterial({color:0x424b58,metalness:.48,roughness:.58});
  const housingMat=new THREE.MeshStandardMaterial({color:0x1c2430,roughness:.78});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,1.05,6),poleMat);pole.position.y=.525;signal.add(pole);
  const housing=new THREE.Mesh(new THREE.BoxGeometry(.3,.48,.17),housingMat);housing.position.set(0,1.16,0);signal.add(housing);
  const redColor=0xf04444,greenColor=0x42d58b;
  for(const [color,y,hex] of [['red',1.28,redColor],['green',1.04,greenColor]]){
    const material=new THREE.MeshStandardMaterial({color:hex,emissive:hex,emissiveIntensity:.04,roughness:.34});
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.075,8,6),material);
    bulb.position.set(0,y,.095);bulb.userData.omniPedestrianSignalBulb={color};signal.add(bulb);
  }
  signal.position.set(x,groundHeight(x,z),z);
  return signal;
}
function addPedestrianCrosswalkMarkings(city,path,road,index,material){
  const center=sampleTrafficPath(path.points,.5,path.length);
  const roadProgress=projectPolylineProgress(road.points,center,road.length);
  const roadCenter=sampleTrafficPath(road.points,roadProgress,road.length);
  for(let stripe=-3;stripe<=3;stripe++){
    const along=stripe*.31;
    const x=center.x+roadCenter.tangent.x*along,z=center.z+roadCenter.tangent.z*along;
    const mark=new THREE.Mesh(new THREE.BoxGeometry(road.width*.86,.028,.16),material);
    mark.position.set(x,groundHeight(x,z)+.105,z);
    mark.rotation.y=roadCenter.yaw;
    mark.name='pedestrian_crosswalk_stripe_'+(index+1);
    city.add(mark);
  }
}
function createPedestrian(index,type='sidewalk'){
  const pedestrian=new THREE.Group();
  pedestrian.name=(type==='crossing'?'crossing_pedestrian_':'pedestrian_')+(index+1);
  const shirts=[0x4668b8,0xc46b43,0x358b70,0x9460b8];
  const shirt=new THREE.MeshStandardMaterial({color:shirts[index%shirts.length],roughness:.94});
  const trousers=new THREE.MeshStandardMaterial({color:0x30394a,roughness:1});
  const skin=new THREE.MeshStandardMaterial({color:0xc99c78,roughness:1});
  const shoes=new THREE.MeshStandardMaterial({color:0x20242b,roughness:1});
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.13,.18,.46,7),shirt);
  torso.position.y=.72;pedestrian.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.115,8,6),skin);
  head.position.y=1.08;pedestrian.add(head);
  const addLimb=(name,x,y,length,radius,material)=>{
    const pivot=new THREE.Group();pivot.name=name;pivot.position.set(x,y,0);
    const limb=new THREE.Mesh(new THREE.CylinderGeometry(radius*.82,radius,length,6),material);
    limb.position.y=-length/2;pivot.add(limb);pedestrian.add(pivot);
    return pivot;
  };
  addLimb('ped-left-leg',-.075,.48,.42,.065,trousers);
  addLimb('ped-right-leg',.075,.48,.42,.065,trousers);
  addLimb('ped-left-arm',-.2,.88,.36,.052,shirt);
  addLimb('ped-right-arm',.2,.88,.36,.052,shirt);
  const shoeL=new THREE.Mesh(new THREE.BoxGeometry(.12,.07,.2),shoes);shoeL.position.set(-.075,.045,-.045);pedestrian.add(shoeL);
  const shoeR=shoeL.clone();shoeR.position.x=.075;pedestrian.add(shoeR);
  pedestrian.scale.setScalar(.82);
  if(type==='crossing')pedestrian.userData.omniCrossingPedestrian={agentIndex:index};
  else if(type==='network')pedestrian.userData.omniNetworkPedestrian={agentIndex:index};
  else pedestrian.userData.omniPedestrian={agentIndex:index};
  return pedestrian;
}
function findOrganicJunction(paths){
  const a=paths[0]?.points||[],b=paths[1]?.points||[];
  let best=null,bestDistance=Infinity;
  for(const p of a)for(const q of b){
    const distance=(p.x-q.x)**2+(p.z-q.z)**2;
    if(distance<bestDistance){bestDistance=distance;best={x:(p.x+q.x)/2,z:(p.z+q.z)/2};}
  }
  return best||{x:0,z:0};
}
function prepareTrafficPaths(paths){
  const mainPaths=paths.filter(path=>path.kind==='main');
  const junction=findOrganicJunction(mainPaths);
  mainPaths.forEach((path,index)=>{
    path.signalAxis=path.signalAxis||(path.id?.includes('east-west')?'horizontal':(index===0?'horizontal':'vertical'));
    if(!Number.isFinite(path.stopProgress)){
      const junctionProgress=projectPolylineProgress(path.points,junction,path.length);
      const offset=(Number.isFinite(path.width)?path.width*.5:1.4)+1.15;
      path.stopProgress=Math.max(0,junctionProgress-offset/path.length);
    }
  });
  return junction;
}
function registerTrafficSystem(city){
  const state=city?.userData?.omniTraffic;
  if(!state||!Array.isArray(state.paths)||!Array.isArray(state.agents))return null;
  if(!Array.isArray(state.pedestrianPaths))state.pedestrianPaths=[];
  if(!Array.isArray(state.pedestrianAgents))state.pedestrianAgents=[];
  if(!Array.isArray(state.pedestrianCrossingPaths))state.pedestrianCrossingPaths=[];
  if(!Array.isArray(state.pedestrianCrossingAgents))state.pedestrianCrossingAgents=[];
  if(!Array.isArray(state.pedestrianNetworkAgents))state.pedestrianNetworkAgents=[];
  if(!state.pedestrianNetwork||!Array.isArray(state.pedestrianNetwork.edges))state.pedestrianNetwork=null;
  prepareTrafficPaths(state.paths);
  for(const agent of state.agents){
    if(!Number.isFinite(agent.currentSpeed))agent.currentSpeed=Number.isFinite(agent.speed)?agent.speed:0;
    if(typeof agent.stoppedBySignal!=='boolean')agent.stoppedBySignal=false;
    if(typeof agent.stoppedByTraffic!=='boolean')agent.stoppedByTraffic=false;
  }
  for(const agent of state.pedestrianAgents)if(!Number.isFinite(agent.walkPhase))agent.walkPhase=0;
  for(const agent of state.pedestrianCrossingAgents){
    if(!Number.isFinite(agent.walkPhase))agent.walkPhase=0;
    if(!Number.isInteger(agent.crossings))agent.crossings=0;
    if(agent.lastCrossingWindowId===undefined)agent.lastCrossingWindowId=null;
    if(!['waiting','crossing'].includes(agent.state))agent.state='waiting';
  }
  for(const agent of state.pedestrianNetworkAgents){
    if(!Number.isFinite(agent.walkPhase))agent.walkPhase=0;
    if(!Number.isInteger(agent.crossings))agent.crossings=0;
    if(agent.lastCrossingWindowId===undefined)agent.lastCrossingWindowId=null;
    if(!Number.isInteger(agent.routeChoices))agent.routeChoices=0;
    if(!Number.isInteger(agent.destinationChoices))agent.destinationChoices=0;
    if(!Number.isInteger(agent.destinationChanges))agent.destinationChanges=0;
    if(!Number.isInteger(agent.crowdSlowFrames))agent.crowdSlowFrames=0;
    if(agent.goalNode===undefined)agent.goalNode=null;
    if(agent.previousGoalNode===undefined)agent.previousGoalNode=null;
    if(!['walking','visiting'].includes(agent.activityState))agent.activityState='walking';
    if(!Number.isFinite(agent.visitRemaining))agent.visitRemaining=0;
    if(!Number.isFinite(agent.visitDuration))agent.visitDuration=0;
    if(!Number.isInteger(agent.completedVisits))agent.completedVisits=0;
    if(agent.destinationId===undefined)agent.destinationId=null;
    if(agent.destinationType===undefined)agent.destinationType='roaming';
    if(agent.previousDestinationId===undefined)agent.previousDestinationId=null;
    if(!['walking','waiting'].includes(agent.state))agent.state='walking';
  }
  const vehicles=new Array(state.agents.length),signals=[],walkers=new Array(state.pedestrianAgents.length);
  const crossingWalkers=new Array(state.pedestrianCrossingAgents.length),networkWalkers=new Array(state.pedestrianNetworkAgents.length),pedestrianSignals=[];
  city.traverse(node=>{
    const vehicleInfo=node.userData?.omniTrafficVehicle;
    if(vehicleInfo&&Number.isInteger(vehicleInfo.agentIndex))vehicles[vehicleInfo.agentIndex]=node;
    const pedestrianInfo=node.userData?.omniPedestrian;
    if(pedestrianInfo&&Number.isInteger(pedestrianInfo.agentIndex))walkers[pedestrianInfo.agentIndex]=node;
    const crossingInfo=node.userData?.omniCrossingPedestrian;
    if(crossingInfo&&Number.isInteger(crossingInfo.agentIndex))crossingWalkers[crossingInfo.agentIndex]=node;
    const networkInfo=node.userData?.omniNetworkPedestrian;
    if(networkInfo&&Number.isInteger(networkInfo.agentIndex))networkWalkers[networkInfo.agentIndex]=node;
    if(node.userData?.omniTrafficSignal)signals.push(node);
    if(node.userData?.omniPedestrianSignal)pedestrianSignals.push(node);
  });
  const collectParts=walker=>{
    const parts={};
    walker?.traverse(node=>{
      if(node.name==='ped-left-leg')parts.leftLeg=node;
      else if(node.name==='ped-right-leg')parts.rightLeg=node;
      else if(node.name==='ped-left-arm')parts.leftArm=node;
      else if(node.name==='ped-right-arm')parts.rightArm=node;
    });
    return parts;
  };
  const pedestrianParts=walkers.map(collectParts);
  const crossingParts=crossingWalkers.map(collectParts),networkParts=networkWalkers.map(collectParts);
  const existing=trafficSystems.findIndex(system=>system.city===city);
  const system={city,state,vehicles,signals,walkers,pedestrianParts,crossingWalkers,crossingParts,networkWalkers,networkParts,pedestrianSignals};
  if(existing>=0)trafficSystems[existing]=system;else trafficSystems.push(system);
  return system;
}
function unregisterTrafficSystem(city){
  for(let i=trafficSystems.length-1;i>=0;i--)if(trafficSystems[i].city===city)trafficSystems.splice(i,1);
  updateTrafficUi();
}
function registerSceneTrafficSystems(){
  trafficSystems.length=0;
  for(const child of objects.children)if(child.userData?.omniTraffic)registerTrafficSystem(child);
  updateTrafficUi();
}
function updateTrafficUi(){
  const button=document.querySelector('#traffic-toggle'),label=document.querySelector('#traffic-status');
  if(button)button.textContent=trafficEnabled?'إيقاف الحركة':'تشغيل الحركة';
  if(label){
    const vehicles=trafficSystems.reduce((sum,system)=>sum+system.vehicles.filter(Boolean).length,0);
    const pedestrians=trafficSystems.reduce((sum,system)=>sum+system.walkers.filter(Boolean).length+system.crossingWalkers.filter(Boolean).length+system.networkWalkers.filter(Boolean).length,0);
    const crossings=trafficSystems.reduce((sum,system)=>sum+system.crossingWalkers.filter(Boolean).length+system.state.pedestrianNetworkAgents.filter(agent=>system.state.pedestrianNetwork?.edges[agent.edgeIndex]?.kind==='crossing').length,0);
    label.textContent=trafficSystems.length?trafficSystems.length+' مدينة · '+vehicles+' سيارات · '+pedestrians+' مشاة · '+crossings+' عبور': 'تبدأ مع إنشاء المدينة العضوية';
  }
}
function setTrafficEnabled(enabled){
  if(typeof enabled!=='boolean')throw new Error('Traffic enabled must be true or false');
  trafficEnabled=enabled;
  for(const system of trafficSystems)system.state.enabled=enabled;
  updateTrafficUi();
  status(enabled?'تم تشغيل حركة المرور.':'تم إيقاف حركة المرور.');
  return getTrafficStatus();
}
function getTrafficStatus(){
  return {
    enabled:trafficEnabled,
    cities:trafficSystems.length,
    vehicles:trafficSystems.reduce((sum,system)=>sum+system.vehicles.filter(Boolean).length,0),
    pedestrians:trafficSystems.reduce((sum,system)=>sum+system.walkers.filter(Boolean).length+system.crossingWalkers.filter(Boolean).length+system.networkWalkers.filter(Boolean).length,0),
    crossingPedestrians:trafficSystems.reduce((sum,system)=>sum+system.crossingWalkers.filter(Boolean).length+system.state.pedestrianNetworkAgents.filter(agent=>system.state.pedestrianNetwork?.edges[agent.edgeIndex]?.kind==='crossing').length,0),
    crosswalks:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianCrossingPaths.length,0),
    pedestrianNetworkNodes:trafficSystems.reduce((sum,system)=>sum+(system.state.pedestrianNetwork?.nodes.length||0),0),
    pedestrianNetworkEdges:trafficSystems.reduce((sum,system)=>sum+(system.state.pedestrianNetwork?.edges.length||0),0),
    pedestrianNetworkWalkers:trafficSystems.reduce((sum,system)=>sum+system.networkWalkers.filter(Boolean).length,0),
    signals:trafficSystems.reduce((sum,system)=>sum+system.signals.length,0)
  };
}
function getPedestrianNetworkStatus(){
  return {
    cities:trafficSystems.filter(system=>system.state.pedestrianNetwork).length,
    nodes:trafficSystems.reduce((sum,system)=>sum+(system.state.pedestrianNetwork?.nodes.length||0),0),
    edges:trafficSystems.reduce((sum,system)=>sum+(system.state.pedestrianNetwork?.edges.length||0),0),
    walkers:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianNetworkAgents.length,0),
    onCrosswalk:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianNetworkAgents.filter(agent=>system.state.pedestrianNetwork?.edges[agent.edgeIndex]?.kind==='crossing').length,0),
    completedCrossings:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianNetworkAgents.reduce((total,agent)=>total+(agent.crossings||0),0),0),
    destinations:trafficSystems.reduce((sum,system)=>sum+(system.state.pedestrianNetwork?.destinations?.length||0),0),
    visiting:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianNetworkAgents.filter(agent=>agent.activityState==='visiting').length,0),
    destinationsReached:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianNetworkAgents.reduce((total,agent)=>total+(agent.destinationChanges||0),0),0),
    completedVisits:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianNetworkAgents.reduce((total,agent)=>total+(agent.completedVisits||0),0),0),
    crowdSlowEvents:trafficSystems.reduce((sum,system)=>sum+system.state.pedestrianNetworkAgents.reduce((total,agent)=>total+(agent.crowdSlowFrames||0),0),0)
  };
}
function updateTrafficSystems(deltaSeconds){
  for(let index=trafficSystems.length-1;index>=0;index--){
    const system=trafficSystems[index];
    if(system.city.parent!==objects){trafficSystems.splice(index,1);continue;}
    if(!trafficEnabled||system.state.enabled===false)continue;
    const frameDelta=Math.min(deltaSeconds,.1);
    system.state.signalElapsed=(system.state.signalElapsed||0)+frameDelta;
    const phase=trafficSignalPhase(system.state.signalElapsed);
    advanceTrafficWithSignals(system.state.agents,system.state.paths,frameDelta,phase);
    for(let i=0;i<system.state.agents.length;i++){
      const agent=system.state.agents[i],vehicle=system.vehicles[i],path=system.state.paths[agent.pathIndex];
      if(!vehicle||!path)continue;
      const point=sampleTrafficPath(path.points,agent.progress,path.length);
      vehicle.position.set(point.x,point.y,point.z);vehicle.rotation.y=point.yaw;
      const wheelSpeed=Number.isFinite(agent.currentSpeed)?agent.currentSpeed:agent.speed;
      for(const wheel of vehicle.children)if(wheel.name==='traffic-wheel')wheel.rotation.x+=wheelSpeed*frameDelta/.22;
    }
    advancePedestrianAgents(system.state.pedestrianAgents,system.state.pedestrianPaths,frameDelta,true);
    for(let i=0;i<system.state.pedestrianAgents.length;i++){
      const agent=system.state.pedestrianAgents[i],walker=system.walkers[i],path=system.state.pedestrianPaths[agent.pathIndex];
      if(!walker||!path)continue;
      const point=sampleTrafficPath(path.points,agent.progress,path.length);
      walker.position.set(point.x,point.y-.06,point.z);walker.rotation.y=point.yaw+(agent.direction<0?Math.PI:0);
      const swing=Math.sin(agent.walkPhase)*.48*agent.direction,parts=system.pedestrianParts[i];
      if(parts?.leftLeg)parts.leftLeg.rotation.x=swing;
      if(parts?.rightLeg)parts.rightLeg.rotation.x=-swing;
      if(parts?.leftArm)parts.leftArm.rotation.x=-swing*.72;
      if(parts?.rightArm)parts.rightArm.rotation.x=swing*.72;
    }
    advanceCrossingPedestrianAgents(system.state.pedestrianCrossingAgents,system.state.pedestrianCrossingPaths,frameDelta,phase,true);
    if(system.state.pedestrianNetwork&&Array.isArray(system.state.pedestrianNetworkAgents)){
      advancePedestrianNetworkAgents(system.state.pedestrianNetworkAgents,system.state.pedestrianNetwork,frameDelta,phase,true);
      for(let i=0;i<system.state.pedestrianNetworkAgents.length;i++){
        const agent=system.state.pedestrianNetworkAgents[i],walker=system.networkWalkers[i],edge=system.state.pedestrianNetwork.edges[agent.edgeIndex];
        if(!walker||!edge)continue;
        const point=sampleTrafficPath(edge.points,agent.progress,edge.length);
        walker.position.set(point.x,point.y-.06,point.z);walker.rotation.y=point.yaw+(agent.direction<0?Math.PI:0);
        const swing=agent.activityState==='visiting'?0:Math.sin(agent.walkPhase)*.48*agent.direction,parts=system.networkParts[i];
        if(parts?.leftLeg)parts.leftLeg.rotation.x=swing;
        if(parts?.rightLeg)parts.rightLeg.rotation.x=-swing;
        if(parts?.leftArm)parts.leftArm.rotation.x=-swing*.72;
        if(parts?.rightArm)parts.rightArm.rotation.x=swing*.72;
      }
    }
    for(let i=0;i<system.state.pedestrianCrossingAgents.length;i++){
      const agent=system.state.pedestrianCrossingAgents[i],walker=system.crossingWalkers[i],path=system.state.pedestrianCrossingPaths[agent.pathIndex];
      if(!walker||!path)continue;
      const point=sampleTrafficPath(path.points,agent.progress,path.length);
      walker.position.set(point.x,point.y-.06,point.z);
      walker.rotation.y=point.yaw+(agent.direction<0?Math.PI:0);
      const swing=agent.state==='crossing'?Math.sin(agent.walkPhase)*.48*agent.direction:0,parts=system.crossingParts[i];
      if(parts?.leftLeg)parts.leftLeg.rotation.x=swing;
      if(parts?.rightLeg)parts.rightLeg.rotation.x=-swing;
      if(parts?.leftArm)parts.leftArm.rotation.x=-swing*.72;
      if(parts?.rightArm)parts.rightArm.rotation.x=swing*.72;
    }
    for(const signal of system.pedestrianSignals){
      const axis=signal.userData.omniPedestrianSignal.axis;
      const crossingOpen=phase.pedestrianCrossing===axis;
      signal.traverse(node=>{
        const bulb=node.userData?.omniPedestrianSignalBulb;
        if(bulb&&node.material)node.material.emissiveIntensity=bulb.color===(crossingOpen?'green':'red')?0.95:0.035;
      });
    }
    for(const signal of system.signals){
      const axis=signal.userData.omniTrafficSignal.axis,active=phase[axis];
      signal.traverse(node=>{
        const bulb=node.userData?.omniSignalBulb;
        if(bulb&&node.material)node.material.emissiveIntensity=bulb.color===active?0.95:0.035;
      });
    }
  }
  if(trafficSystems.length===0)updateTrafficUi();
}
document.querySelector('#traffic-toggle').onclick=()=>setTrafficEnabled(!trafficEnabled);

function addOrganicCity(options={}){
  const seed=Number.isInteger(options.seed)?options.seed:42;
  const density=Number.isInteger(options.density)?options.density:2;
  const buildingCount=Number.isInteger(options.buildingCount)?options.buildingCount:12;
  const layout=createOrganicCityLayout({seed,density,buildingCount});
  const city=new THREE.Group();
  city.name='organic_city_'+(objects.children.length+1)+'_seed_'+seed;
  const roadMaterial=asphaltMaterial();
  const sidewalkMaterial=new THREE.MeshStandardMaterial({color:0x898d91,roughness:.96,side:THREE.DoubleSide});
  const dashMaterial=new THREE.MeshStandardMaterial({color:0xe6d9a4,roughness:1});
  const trafficPaths=layout.roads.map(road=>{
    const curve=new THREE.CatmullRomCurve3(road.points.map(point=>new THREE.Vector3(point.x,0,point.z)),false,'catmullrom',.28);
    const points=curve.getPoints(64).map(point=>({x:point.x,y:groundHeight(point.x,point.z)+.055,z:point.z}));
    const length=points.slice(1).reduce((sum,point,index)=>sum+Math.hypot(point.x-points[index].x,point.z-points[index].z),0);
    return {id:road.id,kind:road.kind,width:road.width,points,length};
  });
  for(const road of layout.roads){
    const curve=new THREE.CatmullRomCurve3(road.points.map(point=>new THREE.Vector3(point.x,0,point.z)),false,'catmullrom',.28);
    const segments=48;
    const makeStrip=(offset,width,yLift,material,name)=>{
      const vertices=[],indices=[];
      for(let i=0;i<=segments;i++){
        const t=i/segments,p=curve.getPoint(t),tangent=curve.getTangent(t).normalize();
        const side=new THREE.Vector3(-tangent.z,0,tangent.x);
        for(const edge of [-width/2,width/2]){
          const x=p.x+side.x*(offset+edge),z=p.z+side.z*(offset+edge);
          vertices.push(x,groundHeight(x,z)+yLift,z);
        }
        if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();addRoadUVs(geometry,segments,6);
      const mesh=new THREE.Mesh(geometry,material);mesh.name=name;city.add(mesh);
    };
    makeStrip(0,road.width,.055,roadMaterial,road.id);
    for(const side of [-1,1])makeStrip(side*(road.width/2+.24),.38,.035,sidewalkMaterial,road.id+'_sidewalk');
    if(road.kind==='main'){
      for(let i=4;i<segments-2;i+=8){
        const t=i/segments,p=curve.getPoint(t),tangent=curve.getTangent(t).normalize();
        const dash=new THREE.Mesh(new THREE.BoxGeometry(.085,.028,.68),dashMaterial);
        dash.position.set(p.x,groundHeight(p.x,p.z)+.095,p.z);
        dash.rotation.y=Math.atan2(tangent.x,tangent.z);dash.name='road_center_dash';city.add(dash);
      }
    }
  }

  const originalRandom=Math.random;
  let randomState=seed>>>0;
  Math.random=()=>{
    randomState=(randomState+0x6D2B79F5)>>>0;
    let t=randomState;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  try{
    layout.buildingLots.forEach((lot,index)=>{
      const before=objects.children.length;
      addBuilding();
      const building=objects.children[before];
      if(!building||objects.children.length<=before)throw new Error('Could not create organic city building '+(index+1));
      gizmo.detach();objects.remove(building);city.add(building);
      building.position.set(lot.x,groundHeight(lot.x,lot.z),lot.z);
      building.rotation.y=lot.rotation;
      const buildingType=organicBuildingTypeForIndex(index);
      decorateOrganicBuildingFacade(building,buildingType,index);
      building.name='organic_building_'+(index+1)+'_'+lot.street;
    });
  }finally{
    Math.random=originalRandom;
  }
  for(const lot of layout.treeLots){
    const before=objects.children.length;
    const tree=makeTree(lot.x,lot.z);
    if(objects.children.length>before){objects.remove(tree);city.add(tree);}
  }
  const agents=createTrafficAgents(trafficPaths);
  agents.forEach((agent,index)=>city.add(createTrafficVehicle(index)));
  const pedestrianPaths=createSidewalkPedestrianPaths(trafficPaths);
  const pedestrianAgents=[];
  const junction=prepareTrafficPaths(trafficPaths);
  const pedestrianCrossingPaths=createPedestrianCrossingPaths(trafficPaths,junction);
  const pedestrianCrossingAgents=[];
  const destinationPoints=createOrganicCityDestinationPoints(trafficPaths,layout.buildingLots);
  const pedestrianNetwork=createPedestrianNetwork(pedestrianPaths,pedestrianCrossingPaths,{destinationPoints});
  pedestrianNetwork.destinations.forEach((destination,index)=>{if(destination.type!=='home')city.add(createPedestrianDestinationMarker(destination,index));});
  const pedestrianNetworkAgents=createPedestrianNetworkAgents(pedestrianNetwork,{count:4});
  pedestrianNetworkAgents.forEach((agent,index)=>city.add(createPedestrian(index,'network')));
  const crosswalkMaterial=new THREE.MeshStandardMaterial({color:0xf2f3ed,roughness:.9});
  pedestrianCrossingPaths.forEach((path,index)=>{
    const road=trafficPaths.find(item=>item.id===path.roadId);
    if(!road)return;
    addPedestrianCrosswalkMarkings(city,path,road,index,crosswalkMaterial);
    const end=path.points[0],center=sampleTrafficPath(path.points,.5,path.length);
    const roadProgress=projectPolylineProgress(road.points,center,road.length);
    const roadCenter=sampleTrafficPath(road.points,roadProgress,road.length);
    const signalX=end.x+roadCenter.tangent.x*.55,signalZ=end.z+roadCenter.tangent.z*.55;
    city.add(createPedestrianCrossingSignal(path.signalAxis,signalX,signalZ,index));
  });
  let streetLampIndex=0;
  trafficPaths.filter(path=>path.kind==='main').forEach((path,pathIndex)=>{
    for(const progress of [.22,.78]){
      const point=sampleTrafficPath(path.points,progress,path.length),side=pathIndex===0?1:-1;
      const offset=path.width/2+.78;
      const x=point.x-point.tangent.z*side*offset,z=point.z+point.tangent.x*side*offset;
      city.add(createOrganicCityStreetLamp(streetLampIndex++,x,point.y,z,point.yaw));
    }
  });
  const stopLineMaterial=new THREE.MeshStandardMaterial({color:0xf2f2e9,roughness:.92});
  for(const path of trafficPaths){
    if(!Number.isFinite(path.stopProgress))continue;
    const stopPoint=sampleTrafficPath(path.points,path.stopProgress,path.length);
    const marking=new THREE.Mesh(new THREE.BoxGeometry(path.width*.92,.026,.13),stopLineMaterial);
    marking.position.set(stopPoint.x,stopPoint.y+.028,stopPoint.z);
    marking.rotation.y=stopPoint.yaw;
    marking.name='traffic_stop_line';
    city.add(marking);
  }
  const signalOffsets=[
    {x:-2.2,z:-2.3,axis:'horizontal'},{x:2.2,z:2.3,axis:'horizontal'},
    {x:2.3,z:-2.2,axis:'vertical'},{x:-2.3,z:2.2,axis:'vertical'}
  ];
  signalOffsets.forEach((offset,index)=>city.add(createTrafficSignal(offset.axis,junction.x+offset.x,junction.z+offset.z,index)));
  city.userData={generator:'omni-organic-city',seed,density,buildingCount:layout.buildingLots.length,roadCount:layout.roads.length,
    omniTraffic:{version:3,enabled:trafficEnabled,paths:trafficPaths,agents,signalElapsed:0,pedestrianPaths,pedestrianAgents,pedestrianCrossingPaths,pedestrianCrossingAgents,pedestrianNetwork,pedestrianNetworkAgents}};
  objects.add(city);setObjectEmissiveEnvironment(city,lightingMode==='night');registerTrafficSystem(city);select(city);count();updateTrafficUi();
  status('مدينة عضوية جاهزة: '+layout.roads.length+' طرق، '+layout.buildingLots.length+' مبنى، وبذرة '+seed+'.');
  return {created:city.name,seed,density,roads:layout.roads.length,buildings:layout.buildingLots.length,pedestrianDestinations:pedestrianNetwork.destinations.length,scene:omniSceneSummary()};
}

function omniSceneSummary(){
  return {connected:true,lightingMode,objectCount:objects.children.length,selected:selected?.name||null,objects:objects.children.map((o,index)=>({index,name:o.name||'Object '+(index+1),type:o.type,position:{x:Number(o.position.x.toFixed(3)),y:Number(o.position.y.toFixed(3)),z:Number(o.position.z.toFixed(3))},children:o.children.length}))};
}
async function omniAddLibraryAsset(key){
  const item=libraryAssetFiles[key];
  if(!item)throw new Error('Unknown library asset key');
  const gltf=await new Promise((resolve,reject)=>new GLTFLoader().load('/assets/cc0-city/'+item.file,resolve,undefined,reject));
  const asset=gltf.scene;
  asset.name=item.name+'_'+(objects.children.length+1);
  const x=(Math.random()-.5)*10,z=(Math.random()-.5)*10;
  asset.position.set(x,0,z);asset.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(asset);
  asset.position.y+=groundHeight(x,z)-bounds.min.y;
  objects.add(asset);select(asset);count();status('أضاف الذكاء الاصطناعي أصلاً: '+item.name);
  return {added:asset.name};
}

function omniUniqueObjectName(base,exclude=null){
  const clean=String(base||'Object').trim().slice(0,64)||'Object';
  let name=clean,index=2;
  while(objects.children.some(object=>object!==exclude&&object.name===name))name=clean+'_'+index++;
  return name;
}
function omniDuplicateSelected(){
  if(!selected)throw new Error('No object is selected');
  const original=selected,copy=original.clone(true);
  copy.traverse(node=>{
    if(node.isMesh){
      if(node.geometry)node.geometry=node.geometry.clone();
      if(node.material)node.material=Array.isArray(node.material)?node.material.map(material=>material.clone()):node.material.clone();
    }
  });
  copy.name=omniUniqueObjectName((original.name||'Object')+'_copy');
  copy.position.x+=1.25;
  objects.add(copy);if(copy.userData?.omniTraffic)registerTrafficSystem(copy);select(copy);count();updateTrafficUi();
  return {duplicated:original.name,created:copy.name};
}
function omniRenameSelected(name){
  if(!selected)throw new Error('No object is selected');
  if(typeof name!=='string'||!name.trim()||name.trim().length>64)throw new Error('Name must contain 1 to 64 characters');
  const previous=selected.name;
  selected.name=omniUniqueObjectName(name.trim(),selected);
  count();status('تمت إعادة تسمية العنصر.');
  return {renamed:previous,name:selected.name};
}
function omniSetSelectedColor(color){
  if(!selected)throw new Error('No object is selected');
  if(typeof color!=='string'||!/^#?(?:[0-9a-fA-F]{6})$/.test(color))throw new Error('Color must be a six-digit hexadecimal value');
  const hex=color.startsWith('#')?color.slice(1):color;
  let changed=0;
  selected.traverse(node=>{
    if(!node.isMesh||!node.material)return;
    const materials=Array.isArray(node.material)?node.material:[node.material];
    for(const material of materials)if(material.color){material.color.set('#'+hex);changed++;}
  });
  if(!changed)throw new Error('Selected object has no color-capable material');
  return {object:selected.name,color:'#'+hex,materialsChanged:changed};
}
function omniSetMaterialPreset(preset){
  if(!selected)throw new Error('No object is selected');
  const allowed=['wood','concrete','metal','glass','grass','asphalt'];
  if(!allowed.includes(preset))throw new Error('Unsupported material preset');
  let meshes=0,materialsChanged=0;
  selected.traverse(node=>{
    if(!node.isMesh||!node.material)return;
    const oldMaterials=Array.isArray(node.material)?node.material:[node.material];
    node.material=Array.isArray(node.material)?oldMaterials.map(()=>createMaterialPreset(preset)):createMaterialPreset(preset);
    meshes++;materialsChanged+=oldMaterials.length;
  });
  if(!materialsChanged)throw new Error('Selected object has no mesh materials');
  status('تم تطبيق الخامة: '+preset);
  return {object:selected.name,preset,meshes,materialsChanged};
}
function omniSetMaterialProperties(properties){
  if(!selected)throw new Error('No object is selected');
  if(!properties||properties.roughness===undefined&&properties.metalness===undefined)throw new Error('Provide roughness or metalness');
  for(const key of ['roughness','metalness']){
    const value=properties[key];
    if(value!==undefined&&(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1))throw new Error(key+' must be a number from 0 to 1');
  }
  let materialsChanged=0;
  selected.traverse(node=>{
    if(!node.isMesh||!node.material)return;
    const materials=Array.isArray(node.material)?node.material:[node.material];
    for(const material of materials){
      if(properties.roughness!==undefined&&'roughness'in material)material.roughness=properties.roughness;
      if(properties.metalness!==undefined&&'metalness'in material)material.metalness=properties.metalness;
      materialsChanged++;
      material.needsUpdate=true;
    }
  });
  if(!materialsChanged)throw new Error('Selected object has no mesh materials');
  return {object:selected.name,roughness:properties.roughness??null,metalness:properties.metalness??null,materialsChanged};
}

async function handleOmniMcpCommand(command){
  const args=command.args||{};
  switch(command.action){
    case 'status': return omniSceneSummary();
    case 'add_primitive': {
      const type=String(args.type||'box');
      if(!['box','sphere','cylinder'].includes(type))throw new Error('Primitive type must be box, sphere, or cylinder');
      add(type);return {added:selected?.name,scene:omniSceneSummary()};
    }
    case 'add_asset': return omniAddLibraryAsset(String(args.key||''));
    case 'create_city': addProceduralCity();return {created:'procedural_city',scene:omniSceneSummary()};
    case 'create_organic_city': return addOrganicCity({seed:args.seed??42,density:args.density??2,buildingCount:args.buildingCount??12});
    case 'traffic_status': return getTrafficStatus();
    case 'pedestrian_network_status': return getPedestrianNetworkStatus();
    case 'set_traffic_enabled': return setTrafficEnabled(args.enabled);
    case 'set_lighting_mode': return setLightingMode(args.mode);
    case 'create_terrain': document.querySelector('#add-terrain').click();return {created:'terrain',scene:omniSceneSummary()};
    case 'create_building': addBuilding();select(objects.children[objects.children.length-1]);count();return {created:selected?.name};
    case 'create_forest': addForest();return {created:'forest',scene:omniSceneSummary()};
    case 'duplicate_selected': return omniDuplicateSelected();
    case 'rename_selected': return omniRenameSelected(args.name);
    case 'set_material_color': return omniSetSelectedColor(args.color);
    case 'set_material_preset': return omniSetMaterialPreset(args.preset);
    case 'set_material_properties': return omniSetMaterialProperties(args);
    case 'select_object': {
      const target=args.name?objects.children.find(o=>o.name===args.name):objects.children[Number(args.index)];
      if(!target)throw new Error('Object not found');
      select(target);return {selected:target.name};
    }
    case 'transform_selected': {
      if(!selected)throw new Error('No object is selected');
      for(const key of ['position','rotation','scale']){
        if(args[key]!==undefined){
          const v=args[key];
          if(!v||!['x','y','z'].every(k=>v[k]===undefined||Number.isFinite(Number(v[k]))))throw new Error('Invalid '+key);
          for(const axis of ['x','y','z'])if(v[axis]!==undefined)selected[key][axis]=Number(v[axis]);
        }
      }
      selected.updateMatrixWorld(true);gizmo.updateMatrixWorld(true);return {transformed:selected.name,position:selected.position.toArray(),rotation:selected.rotation.toArray(),scale:selected.scale.toArray()};
    }
    case 'save_project': document.querySelector('#save-project').click();return {saved:'omni-project.omni3d.json'};
    case 'export_glb': document.querySelector('#export').click();return {exportStarted:'omni-scene.glb'};
    case 'delete_selected': {
      if(!selected)throw new Error('No object is selected');
      const removed=selected.name;gizmo.detach();unregisterTrafficSystem(selected);objects.remove(selected);disposeObjectResources(selected);selected=null;count();status('حذف الذكاء الاصطناعي العنصر: '+removed);
      return {deleted:removed};
    }
    default: throw new Error('Unsupported OMNI MCP action');
  }
}
window.omniStudio={version:'1.0.0',getSummary:omniSceneSummary,handleMcpCommand,getTrafficStatus,setLightingMode,getLightingMode:()=>lightingMode};
let omniMcpSocket=null,omniMcpRetry=null;
function connectOmniMcpBridge(){
  if(omniMcpSocket&&[WebSocket.OPEN,WebSocket.CONNECTING].includes(omniMcpSocket.readyState))return;
  try{
    omniMcpSocket=new WebSocket('ws://127.0.0.1:8765');
    omniMcpSocket.onmessage=async event=>{
      let message;
      try{message=JSON.parse(event.data);}catch{return;}
      if(message.type!=='command'||!message.id)return;
      try{
        const result=await handleOmniMcpCommand(message);
        omniMcpSocket?.send(JSON.stringify({type:'result',id:message.id,ok:true,result}));
      }catch(error){
        omniMcpSocket?.send(JSON.stringify({type:'result',id:message.id,ok:false,error:error?.message||'Command failed'}));
      }
    };
    omniMcpSocket.onclose=()=>{omniMcpRetry=setTimeout(connectOmniMcpBridge,2500);};
    omniMcpSocket.onerror=()=>{try{omniMcpSocket.close();}catch{}};
  }catch{omniMcpRetry=setTimeout(connectOmniMcpBridge,2500);}
}
connectOmniMcpBridge();

(function loop(){requestAnimationFrame(loop);const delta=Math.min(trafficClock.getDelta(),.1);updateTrafficSystems(delta);controls.update();renderer.render(scene,camera);})();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
