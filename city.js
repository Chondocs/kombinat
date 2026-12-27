// Le mégabloc : une ville saturée de néons, un immeuble-monde qu'on répare et végétalise étage par étage.
// Modèles : Cyberpunk City Kit (vinish.dev, CC BY 4.0). Feuillages : ambientCG (CC0).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const world = window.world, canvas = document.getElementById('city'), boot = window.boot;
const fail = why => { document.body.classList.add('nogl'); boot.done(); throw new Error(why); };
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch { fail('WebGL indisponible'); }
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hq = location.hash === '#hq';  // pour les captures : qualité fixe et réparation instantanée
let ratio = Math.min(devicePixelRatio || 1, 1.5);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 1, 1400);
const C = h => new THREE.Color(h), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[rnd() * a.length | 0];
const U = { uFront: { value: -10 }, uT: { value: 0 }, uFix: { value: 0 } };
scene.fog = new THREE.FogExp2('#1b0d2e', .0048);

/* ---------- ciel : nuit de néons puis aube dorée ---------- */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: U.uT, fix: U.uFix },
  vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 v;uniform float t,fix;
    float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int k=0;k<5;k++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
    void main(){
      float y=clamp(v.y,0.,1.);
      vec2 p=v.xz/(abs(v.y)+.22)*1.6;
      float c1=fbm(p+vec2(t*.02,0.)),c2=fbm(p*1.9-vec2(t*.03,2.));
      vec3 nb=mix(vec3(.20,.035,.16),vec3(.006,.008,.03),smoothstep(0.,.55,y));
      nb+=vec3(.02,.17,.22)*pow(1.-y,6.)*smoothstep(-.2,.9,v.x)+vec3(.28,.04,.14)*pow(1.-y,7.)*smoothstep(-.2,.9,-v.x);
      nb+=vec3(.16,.05,.15)*smoothstep(.45,.8,c1)*(1.-y*.7);
      vec3 dg=mix(vec3(1.,.62,.3),vec3(.05,.22,.6),smoothstep(0.,.42,y));
      vec3 sd=normalize(vec3(-.55,.2,-.75));float s=max(dot(v,sd),0.);
      dg+=vec3(1.,.72,.35)*(pow(s,8.)*.6+pow(s,900.)*8.);
      dg+=vec3(1.,.55,.3)*pow(1.-y,5.)*.45;
      dg=mix(dg,vec3(1.,.86,.72),smoothstep(.52,.78,c2*.6+c1*.5)*smoothstep(0.,.2,y)*.85);
      gl_FragColor=vec4(mix(nb,dg,fix),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), skyMat); sky.frustumCulled = false; scene.add(sky);

/* environnements pour les reflets : un de nuit, un de jour */
const pmrem = new THREE.PMREMGenerator(renderer);
function envFrom(fix) {
  const s = new THREE.Scene(), was = U.uFix.value; U.uFix.value = fix;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), skyMat));
  const lamp = (color, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(3) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  if (!fix) { lamp('#ff2d95', -20, 2, 12, 3, 14); lamp('#18e0ff', 22, 6, 8, 3, 16); lamp('#ffb04a', 6, -4, 24, 8, 2); }
  const rt = pmrem.fromScene(s, .02); U.uFix.value = was; return rt.texture;
}
const envNight = envFrom(0), envDay = envFrom(1);
scene.environment = envNight;

const hemi = new THREE.HemisphereLight('#6a55b0', '#150a18', 1), sun = new THREE.DirectionalLight('#7fb0ff', 1);
sun.position.set(70, 95, 110); sun.target.position.set(0, 40, 0); scene.add(hemi, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12;
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 80, bottom: -70, near: 10, far: 320 });
const pinkL = new THREE.PointLight('#ff2d95', 0, 90, 1.7), cyanL = new THREE.PointLight('#18e0ff', 0, 90, 1.7), warmL = new THREE.PointLight('#ffb45c', 0, 60, 1.7);
scene.add(pinkL, cyanL, warmL);

/* ---------- matière réparable : tout s'allume quand le chantier passe à sa hauteur ---------- */
function repairable(m, kind) {
  m.customProgramCacheKey = () => 'rep-' + kind;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vRW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 rw=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      rw=instanceMatrix*rw;
      #endif
      vRW=(modelMatrix*rw).xyz;`);
    let f = `varying vec3 vRW;uniform float uFront,uT,uFix;
      float rh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+1.),f.x),f.y);}
      ` + s.fragmentShader;
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      float rEdge=uFront-vRW.y+rn(vRW.xz*.45+vRW.y*.2)*5.-2.5;
      float rep=smoothstep(-1.5,2.5,rEdge);
      float grime=rn(vec2((vRW.x+vRW.z)*.9,vRW.y*.14))*.6+rn(vec2(vRW.x+vRW.z,vRW.y)*.7)*.4;
      float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
      diffuseColor.rgb=mix(mix(vec3(lum)*vec3(.82,.84,1.),diffuseColor.rgb,.55)*(.35+.75*grime),diffuseColor.rgb*(1.05+.1*grime),rep);`);
    f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor*=mix(.55,1.,max(rep,uFix));');
    let glow = `
      vec2 cell=floor(vec2((vRW.x+vRW.z)*.42,vRW.y*.36));
      float on=step(.5,rh(cell));
      float blink=step(.04,rh(cell+floor(uT*7.)))*(.75+.25*step(.9,rh(cell+9.))*sin(uT*23.));
      totalEmissiveRadiance*=mix((.08+1.35*on*blink),.9,rep)*mix(1.,.45,uFix);
      float seam=exp(-abs(rEdge)*2.2)*step(-6.,uFront)*step(uFront,108.);
      totalEmissiveRadiance+=vec3(.25,1.,.45)*seam*.35;`;
    if (kind === 'far') glow = `
      vec2 g=vec2((vRW.x+vRW.z)*.55,vRW.y*.42),id=floor(g),q=fract(g);
      float win=step(.2,q.x)*step(q.x,.78)*step(.28,q.y)*step(q.y,.76);
      float l=rh(id);vec3 wc=l>.95?vec3(.1,.85,1.):l>.9?vec3(1.,.12,.5):vec3(1.,.55,.18);
      totalEmissiveRadiance+=wc*win*step(.7,l)*mix(1.4,.25,uFix);
      diffuseColor.rgb*=mix(1.,.45,win);
      float seam=exp(-abs(rEdge)*1.3)*step(-6.,uFront)*step(uFront,108.);
      totalEmissiveRadiance+=vec3(.25,1.,.45)*seam*.5;`;
    s.fragmentShader = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + glow);
  };
  return m;
}

/* ---------- textures peintes à la volée ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; const s = 1 + rnd() * 3; g.fillRect(rnd() * w, rnd() * h, s, s * (1 + rnd() * 6)); } };
const concrete = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#77726f'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2600, .12); g.fillStyle = '#4c4846'; g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 4, h); }, [1, 1]);

/* ---------- chargement des modèles ---------- */
const NAMES = ['container-flats', 'sign-wall', 'pipe-wall', 'fire-stairs', 'skywalk', 'tower-block', 'rooftop-screen', 'noodle-stall', 'vending-machines', 'street-kiosk', 'power-pole', 'neon-sign', 'hologram-fish', 'tower-block-lo', 'corner-block-lo'];
const gltf = new GLTFLoader(), materials = new Map(), models = {};
const flat = repairable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .25 }), 'part');
const neon = repairable(new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', vertexColors: true }), 'part');
neon.onBeforeCompile = (f => s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb*2.6;'); })(neon.onBeforeCompile);
neon.customProgramCacheKey = () => 'rep-neon';

function floats(attr) {
  const n = attr.count, k = attr.itemSize, a = new Float32Array(n * k);
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) a[i * k + j] = attr.getComponent(i, j);
  return new THREE.BufferAttribute(a, k);
}
function bake(name, root) {
  root.updateMatrixWorld(true);
  const groups = new Map(), screen = new THREE.Box3();
  root.traverse(o => {
    if (!o.isMesh) return;
    // de loin, les câbles et les petits aciers ne se voient pas
    if (name.endsWith('-lo') && /^(Cable|Galv|Steel|Frame_Black|Dark|Grille|Insulator|Pipe)/.test(o.material.name)) return;
    let p = o; while (p && p !== root && p.name !== 'Screen') p = p.parent;
    if (name === 'rooftop-screen' && p && p.name === 'Screen' && o.material.name === 'Screens') { screen.expandByObject(o); return; }
    const src = o.material, g = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'uv']) if (o.geometry.attributes[a]) g.setAttribute(a, floats(o.geometry.attributes[a]));
    g.setIndex(o.geometry.index ? [...o.geometry.index.array] : [...Array(g.attributes.position.count).keys()]);
    g.applyMatrix4(o.matrixWorld);
    const glowing = src.emissive && src.emissive.r + src.emissive.g + src.emissive.b > 0;
    let mat, colour;
    if (!src.map && !src.emissiveMap && !src.transparent) {
      mat = glowing ? neon : flat; colour = glowing ? src.emissive : src.color;
      g.deleteAttribute('uv');
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) colour.toArray(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    } else {
      mat = materials.get(src.name);
      if (!mat) {
        mat = src; if (mat.map) mat.map.anisotropy = 4;
        if (mat.emissiveMap) mat.emissiveIntensity = 2.1;
        if (mat.transparent) { mat.depthWrite = false; if (glowing) mat.emissiveIntensity = 2; }
        repairable(mat, 'part'); materials.set(src.name, mat);
      }
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push(g);
  });
  const parts = [...groups].map(([mat, list]) => ({ mat, geo: mergeGeometries(list) }));
  const box = new THREE.Box3(); parts.forEach(p => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
  return { name, parts, box, screen, list: [] };
}
let loaded = 0;
// 90 % pour les fichiers, le reste pour le montage de la scène et la première image
const step = () => boot.set(++loaded / (NAMES.length + 6) * .9);
async function load(name) {
  const res = await fetch(`models/${name}.bin`); if (!res.ok) throw new Error(name);
  let buf = await res.arrayBuffer();
  const head = new Uint8Array(buf, 0, 2);
  if (head[0] === 0x1f && head[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const g = await gltf.parseAsync(buf, '');
  models[name] = bake(name, g.scene);
  step();
}
const dummy = new THREE.Object3D();
/** pose un modèle : x, y du sol, z de sa face arrière */
function place(name, x, y, z, { ry = 0, s = 1, centre = false, shadow = true } = {}) {
  const m = models[name];
  dummy.position.set(x, y, centre || ry ? z : z - m.box.min.z * s); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
  m.list.push({ matrix: dummy.matrix.clone(), shadow });
}
function flushModels() {
  for (const m of Object.values(models)) for (const cast of [true, false]) {
    const list = m.list.filter(o => o.shadow === cast); if (!list.length) continue;
    for (const p of m.parts) {
      const mesh = new THREE.InstancedMesh(p.geo, p.mat, list.length);
      list.forEach((o, i) => mesh.setMatrixAt(i, o.matrix));
      mesh.userData.n = m.name; mesh.castShadow = cast && !p.mat.transparent; mesh.receiveShadow = cast; mesh.computeBoundingSphere(); scene.add(mesh);
    }
  }
}

/* ---------- végétation : de vraies feuilles, qui poussent quand le chantier passe ---------- */
const texLoader = new THREE.TextureLoader();
const tex = url => new Promise((ok, ko) => texLoader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; step(); ok(t); }, undefined, ko));
function growing(map, sway, axis) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .45, side: THREE.DoubleSide, roughness: .8, emissive: '#1c3308', emissiveIntensity: .35 });
  m.customProgramCacheKey = () => 'grow-' + axis;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uFront,uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 at=instanceMatrix[3].xyz;
      float ph=fract(sin(dot(at.xz,vec2(12.9,78.2)))*437.5);
      float g=clamp((uFront-at.y-ph*7.)/6.,0.,1.),q=g-1.;
      transformed${axis === 'y' ? '.y' : ''}*=max(0.,1.+2.2*q*q*q+1.2*q*q);
      transformed.x+=sin(uT*1.3+at.x+at.y+position.y*2.)*${sway.toFixed(3)}*abs(position.y);`);
  };
  return m;
}
function clump(n = 15) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(1.25, 1.25);
    const d = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(.25 + rnd() * .55);
    g.rotateZ(rnd() * 6.3); g.rotateX((rnd() - .5) * 2.4); g.rotateY((rnd() - .5) * 2.8); g.translate(d.x, d.y * .7, d.z);
    const p = g.attributes.position, nrm = g.attributes.normal, v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).normalize().y += .55; v.normalize(); nrm.setXYZ(k, v.x, v.y, v.z); }
    list.push(g);
  }
  return mergeGeometries(list);
}
const leafList = [], vineList = [], trunkList = [], panelList = [];
const GREENS = ['#ffffff', '#d8f0b0', '#a9d888', '#f4ffc0', '#8fc070'];
const leaf = (x, y, z, s, sy = s, c) => leafList.push({ x, y, z, sx: s, sy, sz: s, c: c || pick(GREENS), ry: rnd() * 6.3 });
const vine = (x, y, z, len, w = 1.6) => vineList.push({ x, y, z, sx: w * .8, sy: len, sz: 1, ry: (rnd() - .5) * .5 });
const tree = (x, y, z, s) => { trunkList.push({ x, y, z, sx: s * .15, sy: s * 1.3, sz: s * .15 }); leaf(x, y + s * 1.75, z, s * .85); leaf(x + s * .55, y + s * 1.35, z + s * .25, s * .6); leaf(x - s * .5, y + s * 1.45, z - s * .2, s * .65); leaf(x + s * .1, y + s * 2.35, z - s * .1, s * .55); };
const planter = (x0, x1, y, z, s = 1) => { for (let x = x0; x <= x1; x += .9 * s + rnd() * .5) leaf(x, y + .25 * s + rnd() * .2, z + (rnd() - .5) * .3, s * (.45 + rnd() * .55), s * (.35 + rnd() * .45), rnd() < .05 ? pick(['#ffd34a', '#ff9ac0', '#ff8a4a']) : undefined); };
function flushList(list, geo, mat, cast = false) {
  if (!list.length) return;
  const mesh = new THREE.InstancedMesh(geo, mat, list.length), col = new THREE.Color();
  list.forEach((o, i) => {
    dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); dummy.scale.set(o.sx, o.sy, o.sz); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    if (o.c) mesh.setColorAt(i, col.set(o.c));
  });
  mesh.castShadow = cast; mesh.frustumCulled = false; scene.add(mesh);
}

/* ---------- la composition ---------- */
const HS = [15, 36, 57, 78], TOP = 94, N = HS.length;
function building() {
  // le noyau de béton derrière les façades
  const coreTex = concrete.clone(); coreTex.repeat.set(8, 22); coreTex.needsUpdate = true;
  const core = new THREE.Mesh(new THREE.BoxGeometry(34, TOP, 14), repairable(new THREE.MeshStandardMaterial({ map: coreTex, color: '#8d8894', roughness: .85 }), 'part'));
  core.position.set(0, TOP / 2, -7); core.castShadow = core.receiveShadow = true; scene.add(core);

  const slabMat = repairable(new THREE.MeshStandardMaterial({ map: concrete, color: '#6f6a70', roughness: .7, metalness: .1 }), 'part');
  const slab = (x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), slabMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); };

  // façade avant : rangées de modules empilées jusqu'au toit
  const rows = ['signs', 'flats', 'pipes', 'flats', 'stairs', 'signs', 'flats', 'pipes', 'signs', 'flats'];
  let y = 0;
  for (let i = 0; y < TOP - 3; i++) {
    const kind = rows[i % rows.length];
    let h = 0, front = 0;
    if (kind === 'flats') {
      if (y + 15.4 > TOP + 2) { y = TOP; break; }
      for (const x of [-8.45, 8.45]) { place('container-flats', x, y, 0); }
      h = 15.45; front = 6.8;
      for (const lvl of [3.7, 7.5, 11.3, 15.2]) for (let k = 0; k < 6; k++) { const x = -15 + rnd() * 30; if (rnd() < .6) planter(x, x + 1.5 + rnd() * 2.5, y + lvl, front - .5, .9); if (rnd() < .3) vine(x, y + lvl, front - .2, 1.6 + rnd() * 2.2, 1); }
    } else if (kind === 'signs') {
      for (const x of [-10.5, 0, 10.5]) place('sign-wall', x, y, 0);
      h = 9.35; front = 2.4;
      for (let k = 0; k < 7; k++) vine(-16 + rnd() * 32, y + h + .2, front + .2 + rnd() * .3, 3 + rnd() * 6, 1.4 + rnd());
    } else if (kind === 'pipes') {
      for (let k = 0; k < 5; k++) place('pipe-wall', -12.6 + k * 6.3, y, 0, { s: 1.05 });
      h = 4.35; front = 1.7;
    } else {
      for (const x of [-12.5, 12.5]) place('fire-stairs', x, y, 0);
      place('sign-wall', 0, y, 0, { s: 1.15 }); place('pipe-wall', 0, y + 9.35 * 1.15, 0, { s: 1.2 });
      h = 15.7; front = 3.2;
      for (let k = 0; k < 5; k++) vine(-9 + rnd() * 18, y + h, front, 4 + rnd() * 6);
    }
    y += h;
    // la corniche entre deux rangées, avec sa jardinière et ses panneaux solaires
    slab(0, y + .2, front / 2 - .2, 34.6, .45, front + .9);
    if (y < TOP - 2) {
      planter(-16, 16, y + .45, front + .1, 1.05 + rnd() * .3);
      for (let k = 0; k < 5; k++) if (rnd() < .45) panelList.push({ x: -13 + k * 6.5 + rnd(), y: y + .9, z: front + 1.1, sx: 3.6, sy: 1, sz: 1.7, rx: .42 });
    }
    y += .45;
  }
  // flancs
  for (let fy = 2; fy < TOP - 6; fy += 9.4) for (const s of [-1, 1]) {
    place('pipe-wall', s * (17 - models['pipe-wall'].box.min.z), fy, -4 - rnd() * 6, { ry: s * Math.PI / 2, s: 1.5 });
  }
  // le toit : jardin suspendu, écran et arbres
  slab(0, TOP + .3, -5, 36, .7, 20);
  place('rooftop-screen', -8, TOP + .6, -10, { centre: true, s: 1.1 });
  place('power-pole', 12, TOP + .6, -8, { centre: true });
  for (let i = 0; i < 26; i++) tree(-16 + rnd() * 32, TOP + .7, -12 + rnd() * 16, 1.3 + rnd() * 1.5);
  planter(-17, 17, TOP + .7, 4.6, 1.5);
  for (let k = 0; k < 14; k++) vine(-17 + rnd() * 34, TOP + .4, 5.2, 3 + rnd() * 7, 1.8);

  // les deux tours qui l'encadrent, et les passerelles
  for (const s of [-1, 1]) {
    place('tower-block', s * 27.5, 0, -8, { centre: true }); place('tower-block', s * 28, 54.5, -10, { centre: true, ry: s * Math.PI / 2, s: .92 });
    for (const sy of [24, 46, 69]) { place('skywalk', s * 20.5, sy + (s > 0 ? 3 : 0), -3, { centre: true, s: .75 }); for (let k = 0; k < 6; k++) vine(s * (15 + rnd() * 10), sy + (s > 0 ? 3 : 0) + 3, -1.4, 3 + rnd() * 4, 1.3); }
    for (let ty = 12; ty < 105; ty += 6.2) if (rnd() < .7) { const x = s * (22 + rnd() * 10); planter(x - 2, x + 2, ty, -1.2, 1.3); vine(x, ty, -1, 2 + rnd() * 4); }
    for (let k = 0; k < 5; k++) tree(s * (23 + rnd() * 8), 54.6, -12 + rnd() * 8, 1.4 + rnd());
  }
}
function terraces() {
  const deckMat = repairable(new THREE.MeshStandardMaterial({ map: concrete, color: '#8a848c', roughness: .45, metalness: .25 }), 'part');
  const railMat = repairable(new THREE.MeshStandardMaterial({ color: '#2c2a33', roughness: .35, metalness: .8 }), 'part');
  const box = (mat, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  HS.forEach((h, i) => {
    const side = i % 2 ? -1 : 1;
    box(deckMat, 0, h - .35, 8.4, 24, .7, 11.2);
    box(deckMat, 0, h - 1.1, 7.8, 21, .8, 9);
    for (const x of [-9.5, 9.5]) { const b = box(railMat, x, h - 4.1, 5.2, .55, 8.6, .55); b.rotation.x = .82; }
    box(railMat, 0, h + 1.15, 13.9, 24, .12, .12);
    for (let x = -12; x <= 12; x += 2) box(railMat, x, h + .55, 13.9, .1, 1.2, .1);
    for (const x of [-12, 12]) { box(railMat, x, h + 1.15, 8.4, .12, .12, 11.2); planter(x - .4, x + .4, h, 9 + rnd() * 3, 1.6); tree(x * .9, h, 12, 1.15); }
    planter(-11.5, 11.5, h - .1, 13.6, .95);
    for (let k = 0; k < 9; k++) vine(-11.5 + rnd() * 23, h - .6, 14.1, 1.8 + rnd() * 4.5, 1.2 + rnd() * .6);
    // le mobilier : chaque terrasse a sa petite place
    const prop = ['noodle-stall', 'street-kiosk', 'vending-machines', 'noodle-stall'][i];
    place(prop, side * 8.6, h, 9, { centre: true, ry: -side * .35, s: prop === 'street-kiosk' ? 1.15 : 1 });
    place(i === 1 ? 'vending-machines' : 'neon-sign', -side * 9.8, h, 6.5, { centre: true, ry: side * .3, s: i === 1 ? 1 : .8 });
    if (i === 3) place('hologram-fish', -side * 8.2, h, 11, { centre: true });
  });
}
function city() {
  // la rue
  for (const [n, x, z, ry, s] of [['noodle-stall', -13, 14, .5, 1.3], ['vending-machines', 12, 9, -.2, 1.2], ['street-kiosk', 8, 17, -.5, 1.2], ['power-pole', -20, 16, .3, 1.2], ['power-pole', 21, 13, -.4, 1.2], ['neon-sign', 17, 7, -.3, 1], ['neon-sign', -17, 8, .3, 1], ['hologram-fish', 0, 18, 0, 1.3]])
    place(n, x, 0, z, { centre: true, ry, s });
  for (let i = 0; i < 90; i++) { const x = (rnd() - .5) * 130, z = 8 + rnd() * 70; if (Math.abs(x) < 9 && z < 40) continue; tree(x, 0, z, 1.2 + rnd() * 1.6); }
  // les voisins immédiats
  for (const s of [-1, 1]) {
    for (const [x, z] of innerWidth < 820 ? [[46, -4], [56, -40], [80, -10]] : [[46, -4], [62, -34], [44, -50], [84, -12], [72, 14]]) {
      const tall = rnd() < .5 ? 'tower-block-lo' : 'corner-block-lo', sc = tall === 'tower-block-lo' ? .9 + rnd() * .5 : 1.3 + rnd() * .9;
      place(tall, s * (x + rnd() * 6), 0, z + rnd() * 6, { centre: true, ry: -s * (.2 + rnd() * .5), s: sc, shadow: false });
      tree(s * x, models[tall].box.max.y * sc * .93, z, 2.4);
    }
    place('corner-block-lo', s * 33, 0, 9, { centre: true, ry: -s * .7 });
  }
  place('tower-block-lo', -16, 0, -48, { centre: true, s: 1.5, shadow: false }); place('tower-block-lo', 20, 0, -55, { centre: true, s: 1.7, shadow: false });
  // la masse lointaine
  const far = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), repairable(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .55, metalness: .35 }), 'far'), 520), col = new THREE.Color();
  for (let i = 0; i < 520; i++) {
    let x, z;
    do { const a = rnd() * 6.283, d = 85 + rnd() * rnd() * 260; x = Math.sin(a) * d; z = Math.cos(a) * d - 20; } while (z > -10 && Math.abs(x) < 95);
    const h = 18 + rnd() * rnd() * 110, w = 6 + rnd() * 10;
    dummy.position.set(x, h / 2, z); dummy.rotation.set(0, rnd() * 1.57, 0); dummy.scale.set(w, h, 6 + rnd() * 10); dummy.updateMatrix(); far.setMatrixAt(i, dummy.matrix);
    far.setColorAt(i, col.set(pick(['#35304a', '#2a2b3a', '#453a4e', '#3a3f52', '#5a4a55'])));
    if (rnd() < .5) leaf(x, h + 1.2, z, w * .34, w * .22);
  }
  far.frustumCulled = false; scene.add(far);
}

/* ---------- sol : bitume trempé, puis jardins et canaux ---------- */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .25, metalness: .5 }));
ground.material.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = 'varying vec3 vRW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = `varying vec3 vRW;uniform float uFront,uFix,uT;
    float rh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+1.),f.x),f.y);}
    ` + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      float k=smoothstep(-20.,20.,uFix*420.-length(vRW.xz));
      float n=rn(vRW.xz*.5)*.6+rn(vRW.xz*3.)*.4;
      vec2 st=abs(fract(vRW.xz/34.+vec2(.5,.2))-.5)*34.;float road=step(min(st.x,st.y),3.5);
      vec3 wet=vec3(.018,.016,.024)*(.6+n);
      vec3 grass=mix(vec3(.03,.10,.015),vec3(.16,.24,.04),rn(vRW.xz*.12))*(.55+n*.9);
      vec3 path=vec3(.34,.26,.17)*(.75+n*.5);
      float river=smoothstep(8.,6.,abs(vRW.z-52.-sin(vRW.x*.035)*14.));
      vec3 green=mix(mix(grass,path,road),vec3(.015,.09,.14),river);
      diffuseColor.rgb=mix(wet,green,k);
      float puddle=smoothstep(.45,.62,rn(vRW.xz*.14));`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(.42,.04,puddle),mix(.95,.1,river),k);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=mix(.65,river*.6,k);')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lane=step(abs(st.x-1.8),.07)*step(.5,fract(vRW.z*.12))+step(abs(st.y-1.8),.07)*step(.5,fract(vRW.x*.12));
      totalEmissiveRadiance+=mix(vec3(1.,.12,.55),vec3(.1,.8,1.),step(.5,rh(floor(vRW.xz/34.))))*lane*(1.-k)*1.8;
      float ripple=rn(vec2(vRW.x*.7,vRW.z*3.-uT*.6));
      float col=floor((vRW.x+ripple*1.4)*.55);
      vec3 hue=rh(vec2(col,3.))>.66?vec3(1.,.55,.18):rh(vec2(col,3.))>.33?vec3(1.,.1,.55):vec3(.08,.75,1.);
      float streak=smoothstep(.45,.9,rn(vec2(vRW.x*1.6+ripple,vRW.z*.06)))*step(.35,rh(vec2(col,8.)));
      float reach=smoothstep(4.,9.,vRW.z)*smoothstep(62.,10.,vRW.z)*smoothstep(46.,14.,abs(vRW.x));
      totalEmissiveRadiance+=hue*streak*reach*(.25+.75*puddle)*(.6+.8*ripple)*(1.-k)*.55;`);
};
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

/* ---------- les écrans géants : chaque création affichée sur sa terrasse ---------- */
const screenMats = [];
function screens(apps) {
  const off = canvasTex(880, 560, (g, w, h) => {
    g.fillStyle = '#14020c'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = '#ff2d6a';
    g.font = '900 150px "Big Shoulders Display", Impact, sans-serif'; g.fillText('HORS SERVICE', w / 2, h / 2 + 20);
    g.fillStyle = '#35e8ff'; g.font = '700 46px "Sofia Sans Condensed", sans-serif'; g.fillText('réparation en route', w / 2, h / 2 + 110);
  });
  const mk = (map) => {
    const m = new THREE.ShaderMaterial({ uniforms: { on: { value: map }, off: { value: off }, r: { value: 0 }, t: U.uT }, toneMapped: false,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D on,off;uniform float r,t;varying vec2 u;
        float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
        void main(){
          vec2 p=u;float band=floor(p.y*24.),tick=floor(t*8.);
          p.x+=step(.9,h(vec2(band,tick)))*(h(vec2(tick,band))-.5)*.25*(1.-r);
          vec3 bad=texture2D(off,p).rgb*.9+h(floor(u*vec2(220.,140.))+tick)*.09;
          vec3 good=texture2D(on,u).rgb*.93;
          float wipe=step(1.-u.y,r*1.04);
          vec3 c=mix(bad,good,wipe);
          c+=vec3(.2,1.,.45)*exp(-abs(1.-u.y-r*1.04)*40.)*step(.01,r)*step(r,.99);
          c*=.93+.07*sin(u.y*520.);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` });
    screenMats.push(m); return m;
  };
  const src = models['rooftop-screen'], size = src.screen.getSize(new THREE.Vector3()), centre = src.screen.getCenter(new THREE.Vector3());
  HS.forEach((h, i) => {
    const s = 1.35, g = new THREE.Group();
    g.position.set(0, h, 6.2); g.scale.setScalar(s); scene.add(g);
    for (const p of src.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = !p.mat.transparent; g.add(m); }
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.y), mk(apps[i])); plane.position.set(centre.x, centre.y, src.screen.max.z + .03); g.add(plane);
  });
}

/* ---------- énergie : éoliennes profilées, panneaux ---------- */
const turbines = [];
function energy() {
  const white = new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: .28, metalness: .15 });
  const blade = new THREE.Shape(); blade.moveTo(-.12, .2); blade.bezierCurveTo(-.55, 1.2, -.22, 3, -.04, 4.4); blade.lineTo(.04, 4.4); blade.bezierCurveTo(.12, 2.6, .2, 1, .12, .2);
  const bg = new THREE.ExtrudeGeometry(blade, { depth: .07, bevelEnabled: false, curveSegments: 10 });
  const spots = [[-12, TOP + 9, -2, 1], [3, TOP + 11, -7, 1.2], [15, TOP + 7, 1, .85], [-29, 108, -10, 1], [30, 108, -12, 1.1], [-20, 33, 3, .55], [20.5, 58, 3, .6], [-21, 80, 3, .6]];
  spots.forEach(([x, y, z, s], i) => {
    const g = new THREE.Group(), rotor = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.12, .24, 7, 10), white); mast.position.y = -3.5; g.add(mast);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(.34, 16, 12), white); hub.scale.z = 1.6; rotor.add(hub);
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(bg, white); b.rotation.z = k * Math.PI * 2 / 3; rotor.add(b); }
    rotor.position.z = .5; g.add(rotor); g.position.set(x, y, z); scene.add(g); turbines.push({ g, rotor, y, s: s * 1.7, sp: 1.6 + (i % 3) * .5 });
  });
  const cells = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#c9d2e0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const gr = g.createLinearGradient(i * 32, j * 32, i * 32 + 30, j * 32 + 30); gr.addColorStop(0, '#0b1d52'); gr.addColorStop(1, '#173f8f'); g.fillStyle = gr; g.fillRect(i * 32 + 2, j * 32 + 2, 28, 28); } });
  const pm = new THREE.MeshStandardMaterial({ map: cells, roughness: .12, metalness: .75 });
  pm.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'uniform float uFront;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed*=smoothstep(0.,6.,uFront-instanceMatrix[3].y);'); };
  flushList(panelList, new THREE.BoxGeometry(1, .06, 1), pm, true);
}

/* ---------- pluie, pollen, drones ---------- */
const NR = 900, rainPos = new Float32Array(NR * 6), rainBase = Array.from({ length: NR }, () => [(rnd() - .5) * 70, rnd() * 60, (rnd() - .5) * 60, 30 + rnd() * 20]);
const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#8fb8ff', transparent: true, opacity: .3, depthWrite: false })); rain.frustumCulled = false; if (!still) scene.add(rain);
const NP = 420, pPos = new Float32Array(NP * 3);
for (let i = 0; i < NP; i++) pPos.set([(rnd() - .5) * 60, (rnd() - .5) * 50, (rnd() - .5) * 46], i * 3);
const pG = new THREE.BufferGeometry(); pG.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const dot = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const pollen = new THREE.Points(pG, new THREE.PointsMaterial({ color: '#ffe9a0', map: dot, size: .45, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pollen.frustumCulled = false; scene.add(pollen);
const drones = Array.from({ length: 10 }, (_, i) => {
  const g = new THREE.Group(); scene.add(g);
  const shell = new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: .3, metalness: .6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.55, 14, 10), shell); body.scale.y = .45; g.add(body);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), new THREE.MeshBasicMaterial({ color: C('#38ff9a').multiplyScalar(4) })); eye.position.set(0, -.12, .5); g.add(eye);
  const rots = [-1, 1].flatMap(a => [-1, 1].map(b => { const ring = new THREE.Mesh(new THREE.TorusGeometry(.34, .04, 6, 18), shell); ring.rotation.x = Math.PI / 2; ring.position.set(a * .8, .1, b * .8); g.add(ring); const bl = new THREE.Mesh(new THREE.BoxGeometry(.6, .02, .06), shell); bl.position.copy(ring.position); g.add(bl); return bl; }));
  return { g, rots };
});

/* ---------- des tournesols plantés au doigt sur la façade ---------- */
const flowerTex = canvasTex(256, 256, g => {
  g.translate(128, 128);
  for (const [n, len, col, off] of [[18, 118, '#e59a00', 0], [18, 104, '#ffc61a', .17]]) for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * 6.283 + off); g.fillStyle = col; g.beginPath(); g.ellipse(0, -len * .62, 14, len * .4, 0, 0, 6.283); g.fill(); g.restore(); }
  g.fillStyle = '#3c2208'; g.beginPath(); g.arc(0, 0, 44, 0, 6.283); g.fill();
  for (let i = 0; i < 150; i++) { const a = i * 2.4, r = 3.4 * Math.sqrt(i); g.fillStyle = i % 3 ? '#8a5a18' : '#5a3710'; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 3, 0, 6.283); g.fill(); }
});
const FL = 180, flowers = [];
const heads = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: flowerTex, alphaTest: .5, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: flowerTex, emissiveIntensity: .45 }), FL);
heads.count = 0; heads.frustumCulled = false; scene.add(heads);
const ray = new THREE.Raycaster(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), -7.5), hit = new THREE.Vector3();
let planted = 0;
addEventListener('click', e => {
  if (e.target.closest('button, a, .poster, .pop, #demo, #hud, .list')) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  if (!ray.ray.intersectPlane(wall, hit)) return;
  for (let i = 0; i < 7; i++) flowers.push({ x: hit.x + (rnd() - .5) * 4, y: hit.y + (rnd() - .5) * 3.4, z: hit.z + rnd() * .8, s: .4 + rnd() * .5, born: performance.now() / 1000 + i * .06 });
  while (flowers.length > FL) flowers.shift();
  planted += 7;
  const el = document.getElementById('count'); if (el) el.textContent = `Tournesols plantés pendant la visite : ${planted}.`;
});

/* ---------- image finale : halo des néons, vignette, panne ---------- */
const composer = new EffectComposer(renderer);
composer.renderTarget1.samples = composer.renderTarget2.samples = 2;
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .8, .55, .9); composer.addPass(bloom);
composer.addPass(new OutputPass());
const finish = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, k: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float t,k;varying vec2 u;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec2 p=u;float tick=floor(t*9.),band=floor(p.y*16.);
      float jump=step(.95,h(vec2(band,tick)))*k;
      p.x+=(h(vec2(tick,band*3.))-.5)*.06*jump;
      vec2 d=(u-.5)*(.004*k+.0015)+vec2(.008*jump,0.);
      vec3 c=vec3(texture2D(tDiffuse,p+d).r,texture2D(tDiffuse,p).g,texture2D(tDiffuse,p-d).b);
      c*=mix(1.,smoothstep(1.05,.3,length(u-.5)),.45);
      c+=(h(u*vec2(913.,517.)+fract(t))-.5)*.03;
      gl_FragColor=vec4(c,1.);
    }` });
composer.addPass(finish);

let W = 0, H = 0;
function size() {
  W = canvas.clientWidth; H = canvas.clientHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
  composer.setPixelRatio(ratio); composer.setSize(W, H);
  camera.aspect = W / H; camera.fov = W < H ? 64 : 48;
  // sur téléphone l'affiche occupe le bas : on remonte le sujet
  if (W < 820) camera.setViewOffset(W, H, 0, H * .17, W, H); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

function stop(n) {
  const wide = W >= 820;
  if (n <= 0) return [[wide ? -30 : -18, 8, wide ? 80 : 86], [wide ? -13 : 0, wide ? 38 : 34, 0]];
  if (n > N) return [[wide ? 58 : 48, 34, wide ? 136 : 160], [wide ? -26 : 0, wide ? 66 : 62, -6]];
  const h = HS[n - 1], side = n % 2 ? 1 : -1, a = side * .36, R = wide ? 31 : 33;
  return [[Math.sin(a) * R, h + 7.5, 8 + Math.cos(a) * R], [wide ? -side * 9 : 0, h + 4, 7]];
}

let at = 0, front = -10, last = performance.now(), slow = 0, frames = 0, ready = false, envIsDay = false;
const camTo = new THREE.Vector3(), lookTo = new THREE.Vector3(), look = new THREE.Vector3(0, 40, 0), v2 = new THREE.Vector3();
const fogBad = C('#24103c'), fogGood = C('#f0b476'), tmp = new THREE.Color();
function frame(now) {
  requestAnimationFrame(frame);
  if (world.paused || document.hidden) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000), ms = now - last; last = now; frames++;
  if (!hq && frames > 20) {
    slow = clamp(slow + (ms > 38 ? 1 : -1), 0, 90);
    if (slow >= 60) { slow = 0; if (ratio > 1) { ratio = Math.max(1, ratio - .25); size(); } else if (bloom.enabled) bloom.enabled = false; }
  }
  const t = still ? 0 : now / 1000; U.uT.value = t;

  at += ((world.at || 0) - at) * (hq || still ? 1 : Math.min(1, dt * 3.2));
  const i = Math.min(N, Math.floor(at)), k = smooth(at - i), a = stop(i), b = stop(i + 1);
  camTo.fromArray(a[0]).lerp(v2.fromArray(b[0]), k); lookTo.fromArray(a[1]).lerp(v2.fromArray(b[1]), k);
  camera.position.copy(camTo); look.copy(lookTo);
  if (!still) { camera.position.x += Math.sin(t * .23) * .5; camera.position.y += Math.sin(t * .31) * .35; }
  camera.lookAt(look);
  sky.position.copy(camera.position);

  // le front de réparation suit la caméra, avec un peu de retard
  const goal = at < .15 ? -10 : at > N + .5 ? 130 : lookTo.y + 6;
  front += (goal - front) * (hq || still ? 1 : Math.min(1, dt * 1.15));
  U.uFront.value = front;
  const fix = smooth((front - 4) / 96); U.uFix.value = fix;

  const day = fix > .42;
  if (day !== envIsDay) { envIsDay = day; scene.environment = day ? envDay : envNight; }
  scene.environmentIntensity = day ? lerp(.45, .75, fix) : lerp(1.1, .6, fix * 2);
  scene.fog.color.copy(fogBad).lerp(fogGood, fix); scene.fog.density = lerp(.0042, .0007, fix);
  hemi.color.set('#6a55b0').lerp(tmp.set('#bcd8ff'), fix); hemi.groundColor.set('#1c0d20').lerp(tmp.set('#57501f'), fix); hemi.intensity = lerp(1.5, .7, fix);
  sun.color.set('#7fb0ff').lerp(tmp.set('#ffd49a'), fix); sun.intensity = lerp(1.2, 4.2, fix);
  renderer.toneMappingExposure = lerp(1.35, 1.02, smooth(fix * 1.6));
  bloom.strength = lerp(.7, .16, smooth(fix * 2.4)); bloom.threshold = lerp(.85, 1.8, smooth(fix * 2));
  const y = clamp(lookTo.y, 10, 90), night = 1 - fix;
  pinkL.position.set(-19, y + 8, 14); pinkL.intensity = 620 * night;
  cyanL.position.set(20, y - 4, 15); cyanL.intensity = 620 * night;
  warmL.position.set(0, y + 6, 18); warmL.intensity = lerp(120, 40, fix);

  for (const [n, m] of screenMats.entries()) m.uniforms.r.value = smooth((front - HS[n]) / 9);
  turbines.forEach((o, n) => { const r = smooth((front - o.y + 14) / 10); o.g.visible = r > .01; o.g.scale.setScalar(o.s * r); o.rotor.rotation.z = t * o.sp + n; });
  drones.forEach((o, n) => {
    const u = t * (.13 + (n % 3) * .04) + n * 2.1, rad = 19 + (n % 4) * 3;
    o.g.position.set(Math.sin(u) * rad, clamp(front, 6, TOP + 10) + ((n % 5) - 2) * 2.4 + Math.sin(t * 2 + n), Math.cos(u) * rad * .55 + 8);
    o.g.rotation.y = u + Math.PI / 2; o.g.visible = front > 0; o.rots.forEach(r => r.rotation.y = t * 30);
  });

  rain.material.opacity = .34 * Math.max(0, 1 - fix * 2.2); rain.visible = rain.material.opacity > .01;
  if (rain.visible && !still) {
    for (let n = 0; n < NR; n++) {
      const [x, y0, z, sp] = rainBase[n], yy = ((y0 - t * sp) % 60 + 60) % 60 - 30;
      rainPos.set([x, yy, z, x + .12, yy + 1.3, z], n * 6);
    }
    rainG.attributes.position.needsUpdate = true; rain.position.copy(lookTo).setZ(18);
  }
  pollen.material.opacity = clamp(fix * 1.6 - .5);
  if (!still && pollen.material.opacity > 0) for (let n = 0; n < NP; n++) {
    let yy = pPos[n * 3 + 1] + dt * (.4 + (n % 7) * .15); if (yy > 25) yy -= 50;
    pPos[n * 3 + 1] = yy; pPos[n * 3] += Math.sin(t * .7 + n) * dt * .6;
  }
  pG.attributes.position.needsUpdate = true; pollen.position.copy(lookTo).setZ(14);

  const tn = performance.now() / 1000;
  flowers.forEach((o, n) => {
    const g = smooth((tn - o.born) * 2) * o.s;
    dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, Math.sin(n) * .4, n); dummy.scale.setScalar(g); dummy.updateMatrix(); heads.setMatrixAt(n, dummy.matrix);
  });
  heads.count = flowers.length; heads.instanceMatrix.needsUpdate = true;

  finish.uniforms.t.value = t; finish.uniforms.k.value = still ? 0 : Math.max(0, 1 - fix * 2.5) * .8;
  renderer.info.reset();
  composer.render();
  if (frames === 2) { boot.set(1); boot.done(); }
}

async function start() {
  try {
    const bitmap = window.createImageBitmap;
    window.createImageBitmap = undefined;  // textures lues par <img> : aucun fetch de blob nécessaire
    const assets = Promise.all([
      Promise.all(NAMES.map(load)),
      tex('tex/leaves.webp'), tex('tex/vine.webp'),
      Promise.all(['village', 'rues', 'calepin', 'buzzer'].map(n => tex(`tex/app-${n}.webp`)))
    ]);
    const [, leaves, vines, apps] = await assets.finally(() => { window.createImageBitmap = bitmap; });
    await (document.fonts?.load('900 90px "Big Shoulders Display"') || 0);
    building(); terraces(); city(); screens(apps);
    flushModels();
    flushList(leafList, clump(), growing(leaves, .05, 'all'));
    const hang = new THREE.PlaneGeometry(1, 1, 1, 6); hang.translate(0, -.5, 0);
    flushList(vineList, hang, growing(vines, .09, 'y'));
    const trunk = new THREE.CylinderGeometry(.6, 1, 1, 6); trunk.translate(0, .5, 0);
    const bark = new THREE.MeshStandardMaterial({ color: '#4a2f1c', roughness: .9 });
    bark.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'uniform float uFront;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed*=smoothstep(0.,7.,uFront-instanceMatrix[3].y);'); };
    flushList(trunkList, trunk, bark);
    energy();
    addEventListener('resize', size); size();
    renderer.shadowMap.needsUpdate = true;
    ready = true;
    document.body.classList.add('city-ready');
    requestAnimationFrame(frame);
  } catch (err) { console.error(err); fail('Décor 3D indisponible'); }
}
start();
window.__city = { info: () => ({ frames, ready, front: Math.round(front), ...renderer.info.render, ratio }) };
