import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { modelManifest, SYSTEMS } from './model.js';
import { loadExhibitVehicle } from './exhibit-model.js';
import { initKnowledgePanel } from './knowledge-panel.js';

const $ = s => document.querySelector(s);
$('#loading strong').textContent = '正在加载写实车体与内饰';
$('#loading span').textContent = '准备曲面、材质和可拆分结构';
let powerOpening=document.documentElement.classList.contains('power-opening');
const vehicleRequest = new URLSearchParams(location.search).get('source') === 'editable'
  ? import('./realistic-model.js').then(module => module.createRealisticVehicle())
  : loadExhibitVehicle();
const vehicle = await vehicleRequest.catch(error => {
  document.documentElement.classList.remove('power-opening');
  $('#loading').hidden=true;const card=$('#webglError');card.hidden=false;
  card.innerHTML='<h2>写实模型未能加载</h2><p>请检查网络或本地模型文件是否完整，然后重新加载页面。</p><button type="button" id="retryModel">重新加载</button>';
  $('#retryModel').addEventListener('click',()=>location.reload());throw error;
});
const { root, parts, byId, materialOriginals } = vehicle;
const manifest = { ...modelManifest(parts), ...vehicle.metadata };
const state = { mode: 0, system: 'all', query: '', selected: null, hovered: null, learningHighlights: [], shellHidden: false, ghost: false, progress: 0, targetProgress: 0 };
const icons = {
  all: '<path d="m12 3 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  battery: '<rect x="3" y="6" width="17" height="12" rx="2"/><path d="M20 10h2v4h-2M7 10v4m4-4v4m4-4v4"/>',
  motor: '<circle cx="11" cy="12" r="6"/><path d="M17 9h4v6h-4M3 8V5h4M3 16v3h4M8 7v10m5-10v10"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4M10 10h4v4h-4z"/>',
  thermal: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 9v8M17 5h3m-3 4h3m-3 4h3"/>',
  wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="m5 7 5 4m4 2 5 4M7 19l4-5m2-4 4-5"/>',
  body: '<path d="m3 15 2-6 4-3h7l4 4 1 5v4h-3v-2H6v2H3zM5 10h14M7 14h2m6 0h2"/>',
  seat: '<path d="M8 3h5v9h5l2 7H7l-3-9h4V3zM7 19v3m10-3v3M9 7h3"/>',
  bolt: '<path d="m13 2-8 12h6l-1 8 9-13h-6l1-7z"/>'
};
const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.chip}</svg>`;
const system = id => SYSTEMS.find(s => s.id === id);
const escapeHTML = str => String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastTimer;
function toast(text) { $('#toast').textContent = text; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2700); }

const scene = new THREE.Scene();
scene.background=new THREE.Color('#192c3c');scene.fog=new THREE.Fog('#192c3c',14,45);
scene.add(root);
const studioBackground=scene.background;
let platform, exhibitRings;
function syncStudioFinish(){
  const titanium=document.documentElement.dataset.palette==='titanium';
  studioBackground.set(titanium?'#26333f':'#192c3c');
  scene.fog.color.copy(studioBackground);
  focusLight.color.set(titanium?'#f1f3eb':'#5bdeff');
  if(window.zhiweiEV?.ready)applyAppearance();
  if(exhibitRings)exhibitRings.visible=titanium&&!powerOpening;
}
window.addEventListener('zhiwei:appearance',syncStudioFinish);
const isPack=p=>p.id==='battery-tray'||p.id.startsWith('battery-module-');
const isExterior=p=>p.system==='body'||p.system==='cabin'||/^(wheel-|brake-disc-|brake-caliper-|steering-)/.test(p.id);
function placePowerModel(){
  for(const p of parts){
    p.group.position.copy(p.base);
    if(powerOpening)p.group.position.y+=isPack(p)?-.55:.8;
  }
  root.updateMatrixWorld(true);
}
function enterWorkbench(){
  if(!powerOpening)return;
  powerOpening=false;
  document.documentElement.classList.remove('power-opening','power-live');
  view.querySelectorAll('.power-locator').forEach(pin=>pin.remove());
  stage.prepend(view);
  scene.background=null;
  if(platform)platform.visible=true;
  if(exhibitRings)exhibitRings.visible=document.documentElement.dataset.palette==='titanium';
  camera.fov=35;
  if(controls)controls.maxDistance=23;
  placePowerModel();resize();applyAppearance();fitScene(false);
  window.scrollTo(0,0);
}
const camera = new THREE.PerspectiveCamera(35, 1, .04, 120);
camera.position.set(-6.8, 4.4, 7.4);
let renderer, controls, thumbRenderer, thumbScene, thumbCamera, cameraMove = null;
let firstFrame = true;
let lastTime = 0, highlighted = null, thumbnailStarted = false, contextLost = false;
const view = $('#viewport'), stage = $('#stage');
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const focusLight = new THREE.PointLight('#5bdeff', 0, 3, 2);
scene.add(focusLight);

function installLights(target, strength = 1) {
  target.add(new THREE.HemisphereLight('#ecf3f8', '#727b83', .9 * strength));
  const key = new THREE.DirectionalLight('#fff9f1', 3.0 * strength); key.position.set(-3, 7, 5); target.add(key);
  const fill = new THREE.DirectionalLight('#d7e4f0', 1.2 * strength); fill.position.set(4, 3, -4); target.add(fill);
  const rim = new THREE.DirectionalLight('#ffffff', .65 * strength); rim.position.set(2, 5, 5); target.add(rim);
  return key;
}

const mobileGraphics=matchMedia('(pointer:coarse)').matches||window.innerWidth<=800;
function init3D() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileGraphics?1.15:1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-label', '可旋转、缩放与点选的新能源汽车三维模型');
    renderer.domElement.setAttribute('role', 'img');
    view.appendChild(renderer.domElement);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = .075; controls.target.set(0, .9, 0);
    controls.minDistance = .16; controls.maxDistance = 23; controls.maxPolarAngle = Math.PI * .51;
    controls.enablePan = true; controls.screenSpacePanning = true;
    controls.addEventListener('start', () => { cameraMove = null; });
    const key = installLights(scene);
    key.castShadow = true; key.shadow.mapSize.set(mobileGraphics?1024:2048, mobileGraphics?1024:2048);
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .1, far: 22 });
    key.shadow.bias = -.0004; key.shadow.normalBias = .015;
    const environment = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(environment, .04).texture; environment.dispose(); pmrem.dispose();
    // Only render contact shadows. An opaque lit floor creates a visible horizon
    // against the CSS backdrop, especially when the camera is tilted or panned.
    platform = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.ShadowMaterial({color:'#070d14',opacity:.25,depthWrite:false,fog:false}));
    platform.rotation.x=-Math.PI/2;platform.position.y=.158;platform.receiveShadow=true;scene.add(platform);syncStudioFinish();
    // Static exhibit markings: no extra lights, textures or animation loop.
    exhibitRings = new THREE.Group();
    const ringMaterial = new THREE.MeshBasicMaterial({ color:'#c5dbe5', transparent:true, opacity:.065, depthWrite:false, side:THREE.DoubleSide, fog:false });
    for(const radius of [2.92,3.02]){
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius,radius+.006,128),ringMaterial);
      ring.rotation.x=-Math.PI/2;ring.position.y=.161;exhibitRings.add(ring);
    }
    scene.add(exhibitRings);
    exhibitRings.visible=document.documentElement.dataset.palette==='titanium'&&!powerOpening;
    if(!powerOpening)scene.background=null;
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', () => setHover(null));
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); contextLost = true; $('#webglError').hidden = false; });
    renderer.domElement.addEventListener('webglcontextrestored', () => { contextLost = false; $('#webglError').hidden = true; });
    if(powerOpening){
      $('#powerMount').append(view);
      platform.visible=false;scene.background=null;camera.fov=18;controls.maxDistance=36;
      placePowerModel();
      const locator=document.createElement('a');locator.href='?system=energy&part=battery-tray';locator.className='power-locator';locator.textContent='动力电池包';view.append(locator);
      const motorPin=document.createElement('a');motorPin.className='power-locator motor-pin';motorPin.href='?system=drive&part=front-motor';motorPin.textContent='前驱动电机';view.append(motorPin);
    }
    new ResizeObserver(resize).observe(view);
    resize(); fitScene(false);
    requestAnimationFrame(animate);
  } catch (error) {
    enterWorkbench();
    console.error('WebGL initialization failed', error); renderer = null;
    $('#webglError').hidden = false; $('#exportGLB').disabled = false;
  }
}

function resize() {
  if (!renderer) return;
  const w = view.clientWidth, h = view.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
  if(powerOpening)fitScene(false);
  else if (state.mode === 2) fitScene(true);
}

function visibleByFilter(p) {
  if(powerOpening)return isPack(p)||isExterior(p);
  if(state.system!=='all' && p.system!==state.system)return false;
  if(state.shellHidden && p.shell)return false;
  if(state.mode!==0 || state.ghost || state.shellHidden || state.system!=='all')return true;
  return isExterior(p);
}
function futureBox() {
  const result = new THREE.Box3();
  for (const p of parts) if (visibleByFilter(p)) result.union(p.baseBox.clone().translate(p.offset.clone().multiplyScalar(state.targetProgress)));
  return result.isEmpty() ? new THREE.Box3(new THREE.Vector3(-2.5, 0, -1.1), new THREE.Vector3(2.5, 2, 1.1)) : result;
}
function cameraTo(target, position, smooth = true) {
  if (!controls) return;
  if (!smooth || matchMedia('(prefers-reduced-motion: reduce)').matches) { controls.target.copy(target); camera.position.copy(position); controls.update(); cameraMove = null; return; }
  cameraMove = { time: performance.now(), duration: 850, startPos: camera.position.clone(), endPos: position.clone(), startTarget: controls.target.clone(), endTarget: target.clone() };
}
function fittedPosition(bounds, direction, minDistance = 2.5, padding = 1.12) {
  const center = bounds.getCenter(new THREE.Vector3());
  const dir = direction.clone().normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let requiredDistance=0;
  for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
    const v = new THREE.Vector3(x, y, z).sub(center);
    const depth=v.dot(dir);
    requiredDistance=Math.max(requiredDistance,Math.abs(v.dot(up))/tan+depth,Math.abs(v.dot(right))/(tan*camera.aspect)+depth);
  }
  const d = requiredDistance*padding;
  return center.clone().addScaledVector(dir, Math.max(d, minDistance));
}
function fitScene(smooth = true, top = false) {
  if (!controls) return;
  if(powerOpening){
    const bounds=new THREE.Box3();
    for(const p of parts)if(visibleByFilter(p))bounds.union(p.baseBox.clone().translate(p.group.position.clone().sub(p.base)));
    const direction=new THREE.Vector3(-3.7,2.05,5.8).normalize();
    const center=bounds.getCenter(new THREE.Vector3());
    const position=fittedPosition(bounds,direction).sub(center).multiplyScalar(.75).add(center);
    cameraTo(center,position,false);return;
  }
  const bounds = futureBox();
  const dir = top ? new THREE.Vector3(-.001, 1, .001) : new THREE.Vector3(-.83, .36, 1.22);
  const heroView = state.mode===0 && state.system==='all' && !state.shellHidden && !state.ghost && !top && camera.aspect>1.25;
  cameraTo(bounds.getCenter(new THREE.Vector3()), fittedPosition(bounds, dir, 2.5, heroView?1.04:1.12), smooth);
}
function focusPart(id) {
  enterWorkbench();
  const p = byId.get(id); if (!p) return;
  if(!controls){setSelection(id);return;}
  state.hovered = null;
  if (state.system !== 'all' && p.system !== state.system) { state.system = 'all'; renderSystems(); }
  if (p.shell) state.shellHidden = false;
  setSelection(id);
  const bounds = p.baseBox.clone().translate(p.group.position.clone().sub(p.base));
  bounds.expandByScalar(.13);
  const dir = camera.position.clone().sub(controls.target).normalize();
  cameraTo(bounds.getCenter(new THREE.Vector3()), fittedPosition(bounds, dir, .2), true);
  syncButtons(); applyAppearance();
}

function renderSystems() {
  $('#activeSystem').textContent=state.system==='all'?'整车全部系统':system(state.system).name;
  const rows = [{ id: 'all', name: '整车全部系统', icon: 'all', color: '#67aeff' }, ...SYSTEMS];
  $('#systemList').innerHTML = rows.map(s => `<button class="system-button ${state.system === s.id ? 'active' : ''}" data-system="${s.id}" style="--system-color:${s.color}" aria-pressed="${state.system === s.id}">${svg(s.icon)}<span>${s.name}</span><span class="system-count">${s.id === 'all' ? parts.length : parts.filter(p => p.system === s.id).length}</span></button>`).join('');
  $('#systemList').querySelectorAll('[data-system]').forEach(b => b.addEventListener('click', () => {
    const menu=$('#systemMenu');if(menu.open){menu.open=false;menu.querySelector('summary').focus()}
    state.system = b.dataset.system; showInspector(false);
    if (state.system === 'body') state.shellHidden = false;
    state.selected = null; state.hovered = null;
    renderSystems(); renderAtlas(); applyAppearance(); renderDetails(); syncButtons(); fitScene(true);
    if (state.system !== 'all' && state.mode === 0) setMode(1);
  }));
}

const thumbnails = new Map();
function matchingParts() {
  const q = state.query.trim().toLowerCase();
  return parts.filter(p => (state.system === 'all' || p.system === state.system) && (!q || `${p.name} ${p.en} ${p.id} ${p.tags.join(' ')} ${system(p.system).name}`.toLowerCase().includes(q)));
}
function renderAtlas() {
  if (state.hovered) setHover(null);
  const list = matchingParts();
  $('#atlasCount').textContent = `${list.length} 个部件组`;
  $('#emptyResults').hidden = list.length !== 0;
  $('#partGrid').innerHTML = list.map(p => `<button class="part-card ${state.selected === p.id ? 'selected' : ''}" data-part="${p.id}" style="--system-color:${system(p.system).color}" aria-label="${escapeHTML(p.name)}，${system(p.system).name}" aria-pressed="${state.selected === p.id}">${thumbnails.has(p.id) ? `<img src="${thumbnails.get(p.id)}" alt="${escapeHTML(p.name)}的三维缩略图" draggable="false">` : `<span class="thumb-placeholder">${svg(system(p.system).icon)}</span>`}<strong>${p.name}</strong><small>${system(p.system).name}</small></button>`).join('');
  $('#partGrid').querySelectorAll('.part-card').forEach(card => {
    const id = card.dataset.part;
    card.addEventListener('pointerenter', () => setHover(id)); card.addEventListener('pointerleave', () => setHover(null));
    card.addEventListener('focus', () => setHover(id)); card.addEventListener('blur', () => setHover(null));
    card.addEventListener('click', () => { setSelection(id); toast(`${byId.get(id).name} · 已在模型中定位`); });
    card.addEventListener('dblclick', () => focusPart(id));
  });
  $('#partGrid').hidden = !list.length;
}

function setHover(id) {
  if (state.hovered === id) return;
  state.hovered = id; applyAppearance(); renderDetails();
}
function setSelection(id) {
  if (id && !byId.has(id)) return;
  if(id)enterWorkbench();
  const changed = state.selected !== id;
  if (changed) clearKnowledgeScene();
  state.selected = id; if(id)showInspector(true); applyAppearance(); renderDetails();
  $('#partGrid').querySelectorAll('[data-part]').forEach(c => { c.classList.toggle('selected', c.dataset.part === id); c.setAttribute('aria-pressed', String(c.dataset.part === id)); });
  if (changed) window.dispatchEvent(new CustomEvent('zhiwei:part-selected', { detail: { id } }));
}
function applyAppearance() {
  const titanium=document.documentElement.dataset.palette==='titanium';
  const tint=new THREE.Color(titanium?'#d8ddd9':'#4edbf4');
  const active = state.hovered || state.selected; highlighted = active;
  let count = 0;
  for (const p of parts) {
    const highlight = p.id === active || state.learningHighlights.includes(p.id);
    p.group.visible = visibleByFilter(p) || highlight;
    if (visibleByFilter(p)) count++;
    p.group.traverse(o => {
      if (!o.isMesh) return;
      o.material.copy(materialOriginals.get(o.userData.material_key));
      o.renderOrder = o.userData.originalRenderOrder;
      if (state.ghost && p.shell && !highlight) { o.material.transparent = true; o.material.opacity = .13; o.material.depthWrite = false; }
      if (highlight) {
        o.material.color.lerp(tint, titanium ? .18 : .35);
        o.material.emissive.set(titanium?'#c7cec9':'#20b9e3'); o.material.emissiveIntensity = titanium ? .24 : .8;
        o.material.depthTest = false; o.material.depthWrite = false;
        o.material.transparent = true; o.material.opacity = .94; o.renderOrder = 100;
      }
      o.material.needsUpdate = true;
    });
  }
  $('#visibleCount').textContent = `${count} / ${parts.length} 部件组`;
  $('#partLabel').hidden = !active;
  if (active) {
    const p = byId.get(active); $('#partLabel strong').textContent = p.name; $('#partLabel small').textContent = p.en;
    focusLight.intensity = titanium ? .6 : 2.1;
  } else focusLight.intensity = 0;
}

function renderDetails() {
  const id = state.hovered || state.selected;
  $('.detail-panel').classList.toggle('mobile-open', Boolean(state.selected) && matchMedia('(max-width: 900px)').matches);
  const data = $('#detailContent');
  if (!id) {
    const sys = state.system === 'all' ? null : system(state.system);
    const title = sys ? sys.name : '把一辆车，\n慢慢看懂。';
    $('#detailBadge').textContent = sys ? '系统概览' : '整车概览';
    data.innerHTML = `<h2 class="detail-title">${title.replace('\n', '<br>')}</h2><div class="detail-en">${sys ? sys.en : 'ONE VEHICLE. A WORLD OF KNOWLEDGE.'}</div><p class="detail-desc">${sys ? sys.intro : '沿着写实车体与座舱，走进电池、电驱和控制系统。展开装配层级，找到每个部件的位置与作用。'}</p><div class="detail-rule"></div><div class="model-facts"><div><strong>${sys ? parts.filter(p => p.system === sys.id).length : parts.length}</strong><small>可探索部件组</small></div><div><strong>${sys ? '3D' : SYSTEMS.length}</strong><small>${sys ? '结构位置联动' : '整车系统'}</small></div></div><div class="system-preview"><img src="./assets/hall.webp" alt="双电机纯电概念车"><p>写实车体 · 纯电内部结构示意</p></div><div class="detail-section-label">探索方式</div><div class="detail-pills"><span class="detail-pill">点击部件</span><span class="detail-pill">分层爆炸图</span><span class="detail-pill">悬停定位</span></div>`;
    $('#companionHint').textContent = state.mode === 2 ? '试着把鼠标移到下方的部件小图上，看看它藏在哪里。' : '先点击“展开整车结构”，看看外壳下面藏着什么。';
    return;
  }
  const p = byId.get(id), sys = system(p.system);
  $('#detailBadge').textContent = state.hovered ? '悬停定位' : '已选部件';
  data.innerHTML = `<h2 class="detail-title">${p.name}</h2><div class="detail-en">${p.en}</div><div class="detail-key" style="--system-color:${sys.color}"><span></span>${sys.name}</div><p class="detail-desc">${p.description}</p><div class="detail-pills">${p.tags.map(t => `<span class="detail-pill">${t}</span>`).join('')}</div><button class="primary-button focus-button" id="focusPart">${svg('all')}聚焦此部件</button><details class="part-relations"><summary>探索关联部件</summary>${p.related.filter(r => byId.has(r)).map(r => `<button class="related-button" data-related="${r}">${byId.get(r).name}</button>`).join('')}</details><div class="part-id">${p.id}</div>`;
  $('#focusPart').addEventListener('click', () => focusPart(id));
  data.querySelectorAll('[data-related]').forEach(b => b.addEventListener('click', () => { state.hovered = null; focusPart(b.dataset.related); }));
  $('#companionHint').textContent = `找到${p.name}了。你还可以沿着关联部件继续探索它的作用。`;
}

function syncButtons() {
  $('#shellToggle').setAttribute('aria-pressed', String(state.shellHidden));
  $('#shellToggle span').textContent = state.shellHidden ? '显示外壳' : '隐藏外壳';
  $('#ghostToggle').setAttribute('aria-pressed', String(state.ghost));
}
function setMode(mode) {
  enterWorkbench();
  state.mode = mode; state.targetProgress = [0, 1, 1][mode];
  $('#atlas').hidden = mode !== 2;
  document.querySelectorAll('[data-mode]').forEach(b => { b.classList.toggle('active', Number(b.dataset.mode) === mode); b.setAttribute('aria-pressed', String(Number(b.dataset.mode) === mode)); });
  $('#cycleMode span').textContent = ['展开整车结构', '铺开部件图谱', '收起回整车'][mode];
  $('#modeDescription').textContent = ['ASSEMBLED VIEW', 'EXPLODED VIEW', 'PARTS EXPLORER'][mode];
  if (mode === 2) { renderAtlas(); startThumbnails(); }
  state.hovered = null; applyAppearance(); renderDetails();
  const selectedBeforeFit=state.selected;
  requestAnimationFrame(() => { resize(); if(state.selected===selectedBeforeFit)fitScene(true); });
}
function cycleMode() { setMode((state.mode + 1) % 3); }

let downPoint = null, orbitMoved = false;
function onPointerDown(e) { downPoint = [e.clientX, e.clientY]; orbitMoved = false; }
function hitAt(e) {
  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.set((e.clientX - bounds.left) / bounds.width * 2 - 1, -(e.clientY - bounds.top) / bounds.height * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(root.children, true);
  for (const hit of hits) {
    const p = byId.get(hit.object.userData.part_id);
    if (p && p.group.visible && !(state.ghost && p.shell)) return p.id;
  }
  return null;
}
function onPointerMove(e) {
  if (e.buttons) { if (downPoint && Math.hypot(e.clientX - downPoint[0], e.clientY - downPoint[1]) > 5) orbitMoved = true; return; }
  if(powerOpening)return;
  const id = hitAt(e); renderer.domElement.style.cursor = id ? 'pointer' : 'grab'; setHover(id);
}
function onPointerUp(e) {
  if (!downPoint || orbitMoved || Math.hypot(e.clientX - downPoint[0], e.clientY - downPoint[1]) > 5 || e.button !== 0) { downPoint = null; return; }
  downPoint = null;
  const id = hitAt(e); setSelection(id);
}

function animate(time) {
  requestAnimationFrame(animate);
  if (document.hidden || contextLost) return;
  if(mobileGraphics&&time-lastTime<1000/30)return;
  const dt = Math.min((time - lastTime) / 1000 || .016, 1); lastTime = time;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const delta = state.targetProgress - state.progress;
  state.progress = reduce ? state.targetProgress : Math.abs(delta) < .0002 ? state.targetProgress : state.progress + delta * (1 - Math.exp(-dt * 5));
  if(!powerOpening)for (const p of parts) p.group.position.copy(p.base).addScaledVector(p.offset, state.progress);
  if (cameraMove) {
    const t = Math.min(1, (time - cameraMove.time) / cameraMove.duration), f = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(cameraMove.startPos, cameraMove.endPos, f); controls.target.lerpVectors(cameraMove.startTarget, cameraMove.endTarget, f);
    if (t === 1) cameraMove = null;
  }
  controls.update();
  if (highlighted) {
    const p = byId.get(highlighted), point = p.group.localToWorld(p.centerLocal.clone());
    focusLight.position.copy(point).add(new THREE.Vector3(0, .3, .2));
    const top = p.baseBox.max.y + p.group.position.y - p.base.y + .12;
    const projected = new THREE.Vector3(point.x, top, point.z).project(camera);
    const label = $('#partLabel'), half = label.offsetWidth / 2 + 12;
    const px = (projected.x * .5 + .5) * view.clientWidth, py = (-projected.y * .5 + .5) * view.clientHeight;
    label.hidden = projected.z > 1 || projected.z < -1;
    label.style.left = `${Math.max(half, Math.min(view.clientWidth - half, px))}px`;
    label.style.top = `${Math.max(115, Math.min(view.clientHeight - 65, py))}px`;
  }
  if(!view.clientWidth||!view.clientHeight)return;
  if(firstFrame){resize();if(!state.selected)fitScene(false)}
  renderer.render(scene, camera);
  if(firstFrame){
    firstFrame=false;
    const loading=$('#loading');loading.style.opacity='0';
    setTimeout(()=>{loading.hidden=true},500);
  }
  if (powerOpening) {
    document.documentElement.classList.add('power-live');
    const pack = byId.get('battery-tray');
    const anchor = pack.baseBox.min.clone();
    anchor.z = pack.baseBox.max.z;
    anchor.y = pack.baseBox.max.y - .55;
    anchor.project(camera);
    const motor=byId.get('front-motor').baseBox.getCenter(new THREE.Vector3());
    motor.y+=.8;motor.project(camera);
    const motorPin=view.querySelector('.motor-pin');
    motorPin.style.left=Math.min(view.clientWidth-88,Math.max(4,(motor.x+1)*view.clientWidth/2))+'px';
    motorPin.style.top=Math.max(12,Math.min(view.clientHeight-35,(1-motor.y)*view.clientHeight/2))+'px';
    const locator = view.querySelector('.power-locator');
    locator.style.left = Math.max(92, Math.min(view.clientWidth - 12, (anchor.x + 1) * view.clientWidth / 2)) + 'px';
    locator.style.top = Math.max(12, Math.min(view.clientHeight - 22, (1 - anchor.y) * view.clientHeight / 2)) + 'px';
  }
}

function startThumbnails() {
  if (thumbnailStarted || !renderer) return;
  thumbnailStarted = true;
  try {
    thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbRenderer.setSize(mobileGraphics?160:240, mobileGraphics?96:144); thumbRenderer.setPixelRatio(1);
    thumbRenderer.outputColorSpace = THREE.SRGBColorSpace; thumbRenderer.toneMapping = THREE.ACESFilmicToneMapping; thumbRenderer.toneMappingExposure = 1.15;
    thumbRenderer.setClearColor(0, 0);
    thumbScene = new THREE.Scene(); thumbCamera = new THREE.PerspectiveCamera(35, 240 / 144, .001, 100);
    installLights(thumbScene, 1.1);
    const env = new RoomEnvironment(), pm = new THREE.PMREMGenerator(thumbRenderer);
    thumbScene.environment = pm.fromScene(env, .04).texture; env.dispose(); pm.dispose();
    const queue=[],queued=new Set();let running=false;
    const schedule=()=>setTimeout(batch,mobileGraphics?80:24);
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){const id=entry.target.dataset.part;if(!thumbnails.has(id)&&!queued.has(id)){queued.add(id);queue.push(byId.get(id))}observer.unobserve(entry.target)}
      if(queue.length&&!running){running=true;schedule()}
    },{rootMargin:'60px'});
    const observe=()=>$('#partGrid').querySelectorAll('.part-card').forEach(card=>{if(!thumbnails.has(card.dataset.part))observer.observe(card)});
    const changes=new MutationObserver(observe);changes.observe($('#partGrid'),{childList:true});observe();
    function batch() {
      if(document.hidden||state.mode!==2){running=false;return;}
      const p=queue.shift();if(!p){running=false;return;}
      try {
        const clone = p.group.clone(true); clone.visible = true; clone.position.copy(p.base);
        clone.traverse(o => { if (o.isMesh) { o.material = materialOriginals.get(o.userData.material_key); o.renderOrder = 0; } });
        clone.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(clone), center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
        clone.position.sub(center); thumbScene.add(clone);
        const radius = Math.max(size.length() / 2, .04), distance = radius / Math.sin(THREE.MathUtils.degToRad(35 / 2)) * 1.0;
        thumbCamera.position.set(1.05, .85, 1.35).normalize().multiplyScalar(distance); thumbCamera.lookAt(0, 0, 0);
        thumbCamera.near = Math.max(distance / 100, .0001); thumbCamera.far = distance * 10; thumbCamera.updateProjectionMatrix();
        thumbRenderer.render(thumbScene, thumbCamera);
        const url = thumbRenderer.domElement.toDataURL('image/png'); thumbnails.set(p.id, url);
        const card = document.querySelector(`[data-part="${p.id}"]`);
        if (card) { const placeholder = card.querySelector('.thumb-placeholder'); if (placeholder) { const img = document.createElement('img'); img.src = url; img.alt = p.name + '的三维缩略图'; img.draggable = false; placeholder.replaceWith(img); } }
        thumbScene.remove(clone);
      } catch { /* The named, selectable card stays available if a thumbnail fails. */ }
      if(thumbnails.size===parts.length){observer.disconnect();changes.disconnect();thumbRenderer.dispose();thumbRenderer=null;running=false;return;}
      if(queue.length)schedule();else running=false;
    }
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&queue.length&&!running){running=true;schedule()}});
    $('#partGrid').addEventListener('scroll',()=>{if(queue.length&&!running){running=true;schedule()}});
  } catch (error) { console.error('Thumbnail rendering failed', error); toast('缩略图暂未生成，仍可按名称探索部件。'); }
}

function downloadBlob(data, name, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function buildGLB() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const exported = new THREE.Group(); exported.name = root.name; exported.userData = { model: manifest.title, model_version:manifest.model_version, units: 'meters', schematic: true, geometry_assets:manifest.geometry_assets, scope:manifest.scope };
  for (const p of parts) {
    const clone = p.group.clone(true); clone.position.copy(p.base); clone.visible = true;
    clone.traverse(o => {
      if (!o.isMesh) return;
      o.material = materialOriginals.get(o.userData.material_key).clone(); o.renderOrder = 0;
      o.userData = { part_id: p.id, knowledge_id: p.id, system_id: p.system };
    });
    exported.add(clone);
  }
  const exporter = new GLTFExporter();
  const binary = await exporter.parseAsync(exported, { binary: true, onlyVisible: false });
  exported.traverse(o => { if (o.isMesh) o.material.dispose(); });
  return binary;
}

const systemMenu=$('#systemMenu');
document.addEventListener('pointerdown',event=>{if(systemMenu.open&&!systemMenu.contains(event.target))systemMenu.open=false});
systemMenu.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();systemMenu.open=false;systemMenu.querySelector('summary').focus()}});
$('#cycleMode').addEventListener('click', cycleMode); $('#structureTitle').addEventListener('click', cycleMode);
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(Number(b.dataset.mode))));
$('#closeAtlas').addEventListener('click', () => setMode(1));
$('#shellToggle').addEventListener('click', () => { state.shellHidden = !state.shellHidden; if (state.shellHidden && byId.get(state.selected)?.shell) state.selected = null; state.hovered = null; syncButtons(); applyAppearance(); renderDetails(); });
$('#ghostToggle').addEventListener('click', () => { state.ghost = !state.ghost; syncButtons(); applyAppearance(); });
$('#resetView').addEventListener('click', () => { state.hovered = null; state.selected = null; applyAppearance(); renderDetails(); fitScene(true); });
$('#topView').addEventListener('click', () => fitScene(true, true));
$('#partSearch').addEventListener('input', e => { state.query = e.target.value; if (state.query && state.mode !== 2) setMode(2); else renderAtlas(); });
$('#partSearch').addEventListener('keydown', e => { if (e.key === 'Enter' && matchingParts().length) { state.hovered = null; focusPart(matchingParts()[0].id); } });
$('#exportButton').addEventListener('click', e => { e.stopPropagation(); $('#exportMenu').hidden = !$('#exportMenu').hidden; });
document.addEventListener('click', e => { if (!e.target.closest('.header-actions')) $('#exportMenu').hidden = true; });
$('#exportGLB').addEventListener('click', async () => {
  const b = $('#exportGLB'); b.disabled = true; $('#exportMenu').hidden = true; toast('正在整理所有部件，生成 GLB 模型…');
  try { const binary = await buildGLB(); downloadBlob(binary, 'zhiwei-dual-motor-ev.glb', 'model/gltf-binary'); toast('模型已导出，包含部件编号与知识节点映射。'); }
  catch (error) { console.error(error); toast('模型导出失败，请重试；部件数据仍可单独下载。'); }
  finally { b.disabled = false; }
});
$('#exportJSON').addEventListener('click', () => { downloadBlob(JSON.stringify(manifest, null, 2), 'zhiwei-ev-model-map.json', 'application/json'); $('#exportMenu').hidden = true; });
$('#exportImage').addEventListener('click', () => { if (!renderer) return toast('三维视图尚未启动。'); renderer.render(scene, camera); renderer.domElement.toBlob(blob => { if (blob) downloadBlob(blob, 'zhiwei-ev-view.png', 'image/png'); }); $('#exportMenu').hidden = true; });
$('#mappingLink').href = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }));
const help = $('#helpDialog'); $('#helpButton').addEventListener('click', () => help.showModal()); $('#closeHelp').addEventListener('click', () => help.close()); $('#startExploring').addEventListener('click', () => help.close());
help.addEventListener('click', e => { if (e.target === help) { const r = help.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) help.close(); } });
$('#fallbackAtlas').addEventListener('click', () => setMode(2));
function showInspector(open){
  document.querySelector('.detail-panel').classList.toggle('inspector-open',open);
  document.querySelector('#inspectorToggle').setAttribute('aria-expanded',String(open));
}
document.querySelector('#inspectorToggle').onclick=()=>showInspector(!document.querySelector('.detail-panel').classList.contains('inspector-open'));
document.querySelector('#mobileDetailClose').onclick=()=>{showInspector(false);document.querySelector('#inspectorToggle').focus()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))showInspector(false)});
document.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.querySelector('dialog[open]')) return;
  if (e.code === 'Space' && !['BUTTON', 'A'].includes(document.activeElement?.tagName)) { e.preventDefault(); cycleMode(); }
  if (e.key.toLowerCase() === 'r') fitScene(true);
  if (e.key === 'Escape') { state.hovered = null; setSelection(null); }
});

function clearKnowledgeScene() {
  state.learningHighlights = [];
  const banner = $('#knowledgeScene'); if (banner) banner.hidden = true;
}
function exploreKnowledgeNodes(ids, title = '知识关联结构') {
  const valid = [...new Set(ids)].filter(id => byId.has(id)).slice(0, 6);
  if (!valid.length) return false;
  state.hovered = null; state.system = 'all'; state.query = ''; $('#partSearch').value = ''; renderSystems();
  setSelection(valid[0]); showInspector(false); state.learningHighlights = valid; setMode(1); applyAppearance();
  let banner = $('#knowledgeScene');
  if (!banner) { banner = document.createElement('div'); banner.id = 'knowledgeScene'; banner.className = 'knowledge-scene'; stage.append(banner); }
  banner.hidden = false;
  banner.innerHTML = `<div><span>知识与结构联动</span><button id="clearKnowledgeScene" aria-label="结束知识结构高亮">×</button></div><strong>${escapeHTML(title)}</strong><p>${valid.map(id => escapeHTML(byId.get(id).name)).join(' · ')}</p>`;
  $('#clearKnowledgeScene').onclick = () => { clearKnowledgeScene(); applyAppearance(); };
  return true;
}
// Stable integration surface for the knowledge panel and AI scene controller.
window.zhiweiEV = {
  ready: false, manifest, getState: () => ({ ...state, thumbnails: thumbnails.size }),
  selectNode: id => { if (!byId.has(id)) return false; state.hovered = null; setSelection(id); return true; },
  focusNode: id => { if (!byId.has(id)) return false; focusPart(id); return true; },
  setMode, getPart: id => byId.get(id), reset: () => fitScene(true), buildGLB,
  exploreNodes: exploreKnowledgeNodes,
  getRendererInfo: () => renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries } : null
};

initKnowledgePanel(window.zhiweiEV);
renderSystems(); renderAtlas(); renderDetails(); init3D(); applyAppearance(); syncButtons();
$('#modelStats').textContent = `${SYSTEMS.length} 个系统 · ${parts.length} 个部件组 · 本地三维渲染`;
window.zhiweiEV.ready = true;
const query=new URLSearchParams(location.search);
if(query.has('mode')&&/^[012]$/.test(query.get('mode')))setMode(Number(query.get('mode')));
const initialSystem=query.get('system');
if(SYSTEMS.some(s=>s.id===initialSystem))document.querySelector('[data-system="'+initialSystem+'"]').click();
const powerFlow=[
  {ids:['battery-tray','battery-module-01','hv-cable-front'],title:'电池包输出直流电',body:'电芯组成模组，电池包汇集电能，通过高压线束送往逆变器。'},
  {ids:['front-inverter','hv-cable-front','front-motor'],title:'逆变器调节电机供电',body:'逆变器把直流电转换为交流电，调节电机的输出。'},
  {ids:['front-motor','front-reducer','front-halfshaft-left','wheel-front-left'],title:'电机带动车轮',body:'电机输出转矩，经减速器和驱动半轴传递到车轮。'}
];
if(/^[1-3]$/.test(query.get('flow'))){
  const n=Number(query.get('flow')),step=powerFlow[n-1];
  exploreKnowledgeNodes(step.ids,n+' / 3 · '+step.title);
  const banner=$('#knowledgeScene');banner.querySelector('p').textContent=step.body;
  const nav=document.createElement('nav');nav.className='flow-actions';nav.setAttribute('aria-label','动力传递步骤');
  const link=(href,label)=>{const a=document.createElement('a');a.href=href;a.textContent=label;nav.append(a)};
  if(n>1)link('?flow='+(n-1),'上一步');
  if(n<3)link('?flow='+(n+1),'下一步 →');else link('./explorer.html?view=layers','返回分层观察');
  banner.append(nav);
}
if(!renderer)$('#loading').hidden=true;
window.addEventListener('pagehide', () => { renderer?.dispose(); thumbRenderer?.dispose(); });

