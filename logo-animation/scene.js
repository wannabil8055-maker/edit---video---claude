// AA LAND SDN BHD — cinematic 3D logo reveal.
// Every frame is a pure function of time t (seconds), so frames can be
// rendered in any order and the result is fully deterministic.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import opentype from 'opentype';

const params = new URLSearchParams(location.search);
const W = +(params.get('w') || 1920);
const H = +(params.get('h') || 1080);
export const DURATION = 8.0;

// ---------------------------------------------------------------- timeline
const T = {
  arcsEnd: 2.35,       // swirling segments fully collapsed
  flash: 2.15,         // segments plunge into the ground
  iconsStart: 2.0,     // house / A frame start rising
  armIn: 2.35,         // excavator parts fly in
  windup: 3.3,
  impact: 4.15,        // bucket hits the ground
  liftStart: 4.45,
  dock: 5.45,          // arm locks onto the A
  rotEnd: 6.2,         // logo aligned to camera
  textStart: 5.85,     // letters start extruding
  glintStart: 6.55,
  glintEnd: 7.75,
};
window.TIMELINE = T;

// ---------------------------------------------------------------- helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const eOut = (k) => 1 - Math.pow(1 - k, 3);
const eIn = (k) => k * k * k;
const eInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eOutBack = (k, s = 1.70158) => { const c3 = s + 1; return 1 + c3 * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2); };
const eOutQuint = (k) => 1 - Math.pow(1 - k, 5);
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BG = new THREE.Color(0x030403);
scene.background = BG;
scene.fog = new THREE.FogExp2(0x030403, 0.03);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 200);

// ---------------------------------------------------------------- lights
const key = new THREE.SpotLight(0xffffff, 1500, 0, 0.62, 0.85, 2);
key.position.set(-5.5, 13, 11);
key.target.position.set(0.5, 1.2, 0);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
key.shadow.camera.near = 5;
key.shadow.camera.far = 40;
scene.add(key, key.target);

const rim = new THREE.SpotLight(0xdff5e3, 900, 0, 0.7, 0.9, 2);
rim.position.set(6, 7, -9);
rim.target.position.set(0, 2, 0);
scene.add(rim, rim.target);

const fillL = new THREE.SpotLight(0xffffff, 260, 0, 0.8, 1.0, 2);
fillL.position.set(9, 4, 9);
fillL.target.position.set(0, 2, 0);
scene.add(fillL, fillL.target);

const greenGlow = new THREE.PointLight(0x37ff5c, 0, 14, 2);
greenGlow.position.set(0, 0.5, 3.0);
scene.add(greenGlow);

const impactLight = new THREE.PointLight(0x5bff7a, 0, 10, 2);
scene.add(impactLight);

scene.add(new THREE.HemisphereLight(0x8899aa, 0x050505, 0.15));

// ---------------------------------------------------------------- glint shader injection
const glintUniforms = {
  uSweep: { value: -100 },
  uGlint: { value: 0 },
  uFlash: { value: 0 },
};
function addGlint(mat, flashAmount = 0) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSweep = glintUniforms.uSweep;
    shader.uniforms.uGlint = glintUniforms.uGlint;
    shader.uniforms.uFlash = glintUniforms.uFlash;
    shader.uniforms.uFlashAmt = { value: flashAmount };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlintPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGlintPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlintPos;\nuniform float uSweep;\nuniform float uGlint;\nuniform float uFlash;\nuniform float uFlashAmt;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float gd = (vGlintPos.x * 0.85 + vGlintPos.y * 0.55) - uSweep;
        float band = exp(-gd * gd * 5.0);
        float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        edge = pow(clamp(edge, 0.0, 1.0), 1.6);
        totalEmissiveRadiance += vec3(1.0, 1.0, 0.95) * band * uGlint * (0.18 + 2.6 * edge);
        totalEmissiveRadiance += diffuseColor.rgb * uFlash * uFlashAmt;
      }`);
  };
  mat.customProgramCacheKey = () => 'glint' + flashAmount;
  return mat;
}

// ---------------------------------------------------------------- materials
const M = {
  black: addGlint(new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.92, roughness: 0.3 })),
  blackSide: addGlint(new THREE.MeshStandardMaterial({ color: 0x0c0d0f, metalness: 0.95, roughness: 0.22 })),
  green: addGlint(new THREE.MeshStandardMaterial({ color: 0x0db52c, metalness: 0.05, roughness: 0.42, emissive: 0x08901f, emissiveIntensity: 0.3 }), 0.8),
  greenSide: addGlint(new THREE.MeshStandardMaterial({ color: 0x0f7a24, metalness: 0.6, roughness: 0.24, emissive: 0x04300c, emissiveIntensity: 0.3 }), 0.5),
  chrome: addGlint(new THREE.MeshStandardMaterial({ color: 0xb8c0c4, metalness: 1.0, roughness: 0.18 })),
};
const glassMat = (opacity) => new THREE.MeshPhysicalMaterial({
  color: 0x2fe555, emissive: 0x0f9a30, emissiveIntensity: 0.32, metalness: 0.0, roughness: 0.12,
  transparent: true, opacity, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide,
});

// ---------------------------------------------------------------- procedural ground texture
function noiseCanvas(size, seed) {
  const rnd = mulberry32(seed);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const acc = new Float32Array(size * size);
  const octaves = [[8, 0.35], [32, 0.3], [128, 0.2], [size, 0.15]];
  for (const [g, amp] of octaves) {
    const grid = new Float32Array((g + 1) * (g + 1));
    for (let i = 0; i < grid.length; i++) grid[i] = rnd();
    for (let gy = 0; gy <= g; gy++) grid[gy * (g + 1) + g] = grid[gy * (g + 1)];
    for (let gx = 0; gx <= g; gx++) grid[g * (g + 1) + gx] = grid[gx];
    const cell = size / g;
    for (let y = 0; y < size; y++) {
      const fy = y / cell, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = x / cell, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const a = grid[iy * (g + 1) + ix], b = grid[iy * (g + 1) + ix + 1];
        const cc = grid[(iy + 1) * (g + 1) + ix], d = grid[(iy + 1) * (g + 1) + ix + 1];
        acc[y * size + x] += amp * lerp(lerp(a, b, sx), lerp(cc, d, sx), sy);
      }
    }
  }
  for (let i = 0; i < acc.length; i++) {
    const v = clamp(acc[i]) * 255;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
const noiseTex = new THREE.CanvasTexture(noiseCanvas(512, 7));
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.repeat.set(26, 26);
noiseTex.anisotropy = 8;
const groundColorTex = noiseTex.clone();
groundColorTex.colorSpace = THREE.SRGBColorSpace;
groundColorTex.needsUpdate = true;

const groundMat = new THREE.MeshStandardMaterial({
  color: 0x2a2c2c, map: groundColorTex, roughness: 0.92, roughnessMap: noiseTex,
  bumpMap: noiseTex, bumpScale: 1.6, metalness: 0.0,
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// soft green bounce decal under the logo (appears with the logo)
function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner); g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const softTex = radialTexture();
const glowDecal = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  map: softTex, color: 0x1f9a38, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
}));
glowDecal.rotation.x = -Math.PI / 2; glowDecal.position.set(0, 0.012, 0.8); glowDecal.scale.set(16, 7, 1);
scene.add(glowDecal);

// ---------------------------------------------------------------- extrusion helpers
function poly(pts, holes = []) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  for (const h of holes) {
    const p = new THREE.Path();
    p.moveTo(h[0][0], h[0][1]);
    for (let i = 1; i < h.length; i++) p.lineTo(h[i][0], h[i][1]);
    p.closePath();
    s.holes.push(p);
  }
  return s;
}
function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }

const FRONT = 0.42;
// green face + darker-green bevel, sitting on a wider metallic black backing
function layered(shapes, o = {}) {
  const faceDepth = o.faceDepth ?? 0.16, backDepth = o.backDepth ?? 0.34, outline = o.outline ?? 0.085;
  const g = new THREE.Group();
  const faceGeo = new THREE.ExtrudeGeometry(shapes, { depth: faceDepth, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 });
  const face = shadowed(new THREE.Mesh(faceGeo, [o.face ?? M.green, o.side ?? M.greenSide]));
  face.position.z = FRONT - (faceDepth + 0.035);
  const backGeo = new THREE.ExtrudeGeometry(shapes, { depth: backDepth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: outline, bevelSegments: 2, curveSegments: 24 });
  const back = shadowed(new THREE.Mesh(backGeo, [M.black, M.blackSide]));
  back.position.z = FRONT - 0.025 - (backDepth + 0.05);
  g.add(back, face);
  return g;
}
function solid(shapes, mat = M.black, o = {}) {
  const depth = o.depth ?? 0.5, bev = o.bevel ?? 0.05;
  const geo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 24 });
  const m = shadowed(new THREE.Mesh(geo, Array.isArray(mat) ? mat : [mat, M.blackSide]));
  m.position.z = (o.front ?? FRONT) - (depth + bev);
  return m;
}
// thick tapered limb along a curve, with rounded ends (excavator parts)
function limbShape(curve, w0, w1, seg = 40) {
  const L = [], R = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const p = curve.getPoint(u), tg = curve.getTangent(u);
    const w = lerp(w0, w1, u) / 2;
    L.push([p.x - tg.y * w, p.y + tg.x * w]);
    R.push([p.x + tg.y * w, p.y - tg.x * w]);
  }
  const pts = [...L];
  const pe = curve.getPoint(1), te = curve.getTangent(1), a1 = Math.atan2(te.y, te.x);
  for (let i = 1; i < 12; i++) { const a = a1 + Math.PI / 2 - (Math.PI * i) / 12; pts.push([pe.x + Math.cos(a) * w1 / 2, pe.y + Math.sin(a) * w1 / 2]); }
  pts.push(...R.reverse());
  const ps = curve.getPoint(0), ts = curve.getTangent(0), a0 = Math.atan2(ts.y, ts.x);
  for (let i = 1; i < 12; i++) { const a = a0 - Math.PI / 2 - (Math.PI * i) / 12; pts.push([ps.x + Math.cos(a) * w0 / 2, ps.y + Math.sin(a) * w0 / 2]); }
  return poly(pts);
}
function pin(x, y, r = 0.14) {
  const g = new THREE.Group();
  const c = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.78, 32), M.chrome));
  c.rotation.x = Math.PI / 2; c.position.z = 0.06;
  const ring = shadowed(new THREE.Mesh(new THREE.TorusGeometry(r * 1.25, r * 0.32, 12, 40), M.green));
  ring.position.z = FRONT + 0.06;
  g.add(c, ring); g.position.set(x, y, 0);
  return g;
}

// ---------------------------------------------------------------- the logo (icon)
// Shape coordinates: x to the right, y up. Icon spans x≈0.2..10.3, y≈1.4..5.4
const ICON_CX = 5.25, ICON_LIFT = 0.74 - 1.4;
const iconPivot = new THREE.Group();          // rotates the whole icon
const icon = new THREE.Group();               // logo-space content
icon.position.set(-ICON_CX, ICON_LIFT, 0);
iconPivot.add(icon);
scene.add(iconPivot);

const parts = {};
function riser(name, obj) { const g = new THREE.Group(); g.add(obj); icon.add(g); parts[name] = g; return g; }

// roof chevron (house "A")
riser('roof', layered([poly([[0.3, 2.3], [2.7, 4.7], [5.1, 2.3], [4.3, 2.3], [2.7, 3.9], [1.1, 2.3]])], { backDepth: 0.4 }));
// chimney
riser('chimney', layered([poly([[0.98, 3.02], [1.46, 3.5], [1.46, 4.12], [1.12, 4.12], [0.82, 3.86], [0.98, 3.86]])]));
// window frame + 4 panes
const winC = [2.7, 2.78];
const frame = solid([poly([[winC[0] - 0.62, winC[1] - 0.62], [winC[0] + 0.62, winC[1] - 0.62], [winC[0] + 0.62, winC[1] + 0.62], [winC[0] - 0.62, winC[1] + 0.62]])], M.black, { depth: 0.36, bevel: 0.06, front: FRONT - 0.03 });
riser('frame', frame);
const panes = new THREE.Group();
for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
  const cx = winC[0] + dx * 0.27, cy = winC[1] + dy * 0.27, s = 0.21;
  const p = solid([poly([[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s]])], [M.green, M.greenSide], { depth: 0.14, bevel: 0.03, front: FRONT + 0.06 });
  panes.add(p);
}
riser('panes', panes);
// black A arch
riser('arch', solid([poly([[4.75, 1.4], [6.52, 4.78], [7.48, 4.78], [8.6, 1.4], [7.85, 1.4], [6.99, 4.08], [6.9, 4.08], [5.55, 1.4]])], M.black, { depth: 0.46, bevel: 0.06 }));
// green inner A with counter
riser('innerA', layered([poly(
  [[5.86, 1.4], [6.95, 3.82], [7.6, 1.4], [7.2, 1.4], [7.08, 1.92], [6.68, 1.92], [6.47, 1.4]],
  [[[6.68, 2.38], [6.98, 3.18], [7.18, 2.38]]],
)], { faceDepth: 0.14, backDepth: 0.22, outline: 0.05 }));

// excavator arm: root → boom → stick → bucket
const P0 = new THREE.Vector2(7.3, 4.5), P1 = new THREE.Vector2(9.05, 5.05), P2 = new THREE.Vector2(9.95, 3.25);
const armRoot = new THREE.Group(); armRoot.position.set(P0.x, P0.y, 0); icon.add(armRoot);
const armRootInner = new THREE.Group(); armRoot.add(armRootInner);
const boomG = new THREE.Group(); armRootInner.add(boomG);
const boomFly = new THREE.Group(); boomG.add(boomFly);
const off0 = (x, y) => new THREE.Vector2(x - P0.x, y - P0.y);
{
  const c = new THREE.QuadraticBezierCurve(off0(7.3, 4.5), off0(8.1, 5.32), off0(9.05, 5.05));
  boomFly.add(solid([limbShape(c, 0.58, 0.44)], M.black, { depth: 0.44, bevel: 0.05 }));
  const ci = new THREE.QuadraticBezierCurve(off0(7.55, 4.66), off0(8.15, 5.18), off0(8.8, 5.02));
  boomFly.add(solid([limbShape(ci, 0.12, 0.1)], [M.green, M.greenSide], { depth: 0.06, bevel: 0.02, front: FRONT + 0.05 }));
  const p = pin(0, 0, 0.15); boomFly.add(p);
}
const stickG = new THREE.Group(); stickG.position.set(P1.x - P0.x, P1.y - P0.y, 0); boomG.add(stickG);
const stickFly = new THREE.Group(); stickG.add(stickFly);
const off1 = (x, y) => new THREE.Vector2(x - P1.x, y - P1.y);
{
  const c = new THREE.QuadraticBezierCurve(off1(9.05, 5.05), off1(9.75, 4.45), off1(9.95, 3.25));
  stickFly.add(solid([limbShape(c, 0.46, 0.36)], M.black, { depth: 0.4, bevel: 0.05 }));
  const ci = new THREE.QuadraticBezierCurve(off1(9.25, 4.85), off1(9.68, 4.4), off1(9.84, 3.6));
  stickFly.add(solid([limbShape(ci, 0.1, 0.08)], [M.green, M.greenSide], { depth: 0.06, bevel: 0.02, front: FRONT + 0.05 }));
  stickFly.add(pin(0, 0, 0.14));
}
const bucketG = new THREE.Group(); bucketG.position.set(P2.x - P1.x, P2.y - P1.y, 0); stickG.add(bucketG);
const bucketFly = new THREE.Group(); bucketG.add(bucketFly);
const off2 = (x, y) => [x - P2.x, y - P2.y];
{
  const pts = [[9.75, 3.45], [10.2, 3.36], [10.34, 2.86], [10.17, 2.3], [9.77, 1.97], [9.3, 1.9],
    [8.98, 2.0], [9.2, 2.12], [8.96, 2.27], [9.2, 2.36], [8.99, 2.52], [9.38, 2.56], [9.62, 2.43], [9.85, 2.62], [9.9, 2.96]].map(([x, y]) => off2(x, y));
  bucketFly.add(solid([poly(pts)], M.black, { depth: 0.5, bevel: 0.035 }));
  const lip = [[9.62, 2.43], [9.38, 2.56], [9.22, 2.5], [9.55, 2.33]].map(([x, y]) => off2(x, y));
  bucketFly.add(solid([poly(lip)], [M.green, M.greenSide], { depth: 0.08, bevel: 0.02, front: FRONT + 0.04 }));
  const back = [[10.12, 3.2], [10.24, 2.86], [10.09, 2.36], [9.94, 2.42], [10.05, 2.86], [9.96, 3.15]].map(([x, y]) => off2(x, y));
  bucketFly.add(solid([poly(back)], [M.green, M.greenSide], { depth: 0.08, bevel: 0.02, front: FRONT + 0.04 }));
  bucketFly.add(pin(0, 0, 0.13));
}
const bucketTip = new THREE.Object3D(); bucketTip.position.set(...off2(9.3, 1.9), 0.2); bucketFly.add(bucketTip);
// hydraulic cylinder: barrel on the boom, rod reaching to the stick
const cylAnchorBoom = new THREE.Object3D(); cylAnchorBoom.position.set(7.75 - P0.x, 5.12 - P0.y, FRONT - 0.04); boomFly.add(cylAnchorBoom);
const cylAnchorStick = new THREE.Object3D(); cylAnchorStick.position.set(9.3 - P1.x, 5.42 - P1.y, FRONT - 0.04); stickFly.add(cylAnchorStick);
const barrel = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 24).translate(0, 0.5, 0).rotateX(Math.PI / 2), M.black));
const rod = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 16).translate(0, -0.5, 0).rotateX(Math.PI / 2), M.chrome));
icon.add(barrel, rod);
const _va = new THREE.Vector3(), _vb = new THREE.Vector3();
function updateCylinder() {
  icon.updateMatrixWorld(true);
  cylAnchorBoom.getWorldPosition(_va); cylAnchorStick.getWorldPosition(_vb);
  icon.worldToLocal(_va); icon.worldToLocal(_vb);
  const len = _va.distanceTo(_vb);
  barrel.position.copy(_va); barrel.lookAt(icon.localToWorld(_vb.clone())); barrel.scale.set(1, 1, len * 0.62);
  // the rod geometry extends along -Z, so aim +Z away from the barrel
  rod.position.copy(_vb); rod.scale.set(1, 1, len * 0.55);
  rod.lookAt(icon.localToWorld(_vb.clone().multiplyScalar(2).sub(_va)));
}

// ---------------------------------------------------------------- 3D text
const textRoot = new THREE.Group();
textRoot.position.set(0, 0, 0.75);
scene.add(textRoot);
const letters = [];
async function buildText() {
  const buf = await (await fetch('./node_modules/@fontsource/russo-one/files/russo-one-latin-400-normal.woff')).arrayBuffer();
  const font = opentype.parse(buf);
  const str = 'AA LAND SDN BHD';
  const glyphs = font.stringToGlyphs(str);
  const shear = 0.2, TARGET_W = 10.0;
  let w1 = 0; // width at size 1 (tracking 3% of size)
  glyphs.forEach((g, i) => { w1 += g.advanceWidth / font.unitsPerEm + 0.03; if (i < glyphs.length - 1) w1 += font.getKerningValue(g, glyphs[i + 1]) / font.unitsPerEm; });
  const size = TARGET_W / (w1 - 0.03), scale = size / font.unitsPerEm, track = 0.03 * size;
  let x = 0;
  const items = [];
  for (let i = 0; i < glyphs.length; i++) {
    const gph = glyphs[i];
    if (str[i] !== ' ') {
      const sp = new THREE.ShapePath();
      const X = (px, py) => x + (px + shear * py) * scale, Y = (py) => py * scale;
      for (const c of gph.path.commands) {
        if (c.type === 'M') sp.moveTo(X(c.x, c.y), Y(c.y));
        else if (c.type === 'L') sp.lineTo(X(c.x, c.y), Y(c.y));
        else if (c.type === 'Q') sp.quadraticCurveTo(X(c.x1, c.y1), Y(c.y1), X(c.x, c.y), Y(c.y));
        else if (c.type === 'C') sp.bezierCurveTo(X(c.x1, c.y1), Y(c.y1), X(c.x2, c.y2), Y(c.y2), X(c.x, c.y), Y(c.y));
      }
      items.push({ shapes: sp.toShapes(), x0: x, x1: x + gph.advanceWidth * scale });
    }
    let adv = gph.advanceWidth * scale + track;
    if (i < glyphs.length - 1) adv += font.getKerningValue(gph, glyphs[i + 1]) * scale;
    x += adv;
  }
  const total = x - track;
  for (const it of items) {
    const outer = new THREE.Group();
    const g = layered(it.shapes, { faceDepth: 0.2, backDepth: 0.42, outline: 0.075 });
    g.position.x = -total / 2;
    outer.add(g);
    outer.userData.cx = (it.x0 + it.x1) / 2 - total / 2;
    textRoot.add(outer);
    letters.push(outer);
  }
}

// ---------------------------------------------------------------- swirling arcs (phase 1)
const arcs = [];
{
  const rnd = mulberry32(42);
  const N = 15;
  for (let i = 0; i < N; i++) {
    const r0 = 1.4 + i * 0.62 + rnd() * 0.3;
    const w = 0.16 + rnd() * 0.5;
    const span = (0.35 + rnd() * 0.75) * Math.PI;
    const s = new THREE.Shape();
    s.absarc(0, 0, r0 + w, 0, span, false);
    s.absarc(0, 0, r0, span, 0, true);
    s.closePath();
    const h = 0.08 + rnd() * 0.32;
    const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 96 });
    geo.rotateX(-Math.PI / 2);
    const isGlass = i % 3 !== 1;
    const mat = isGlass ? glassMat(0.32 + rnd() * 0.3) : M.black;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !isGlass;
    mesh.renderOrder = isGlass ? 2 : 0;
    const pivot = new THREE.Group(); pivot.add(mesh); scene.add(pivot);
    arcs.push({
      pivot, mesh, isGlass, baseOpacity: isGlass ? mat.opacity : 1,
      th0: rnd() * Math.PI * 2, dir: rnd() < 0.75 ? 1 : -1, spin: 1.6 + rnd() * 2.2,
      tiltX: (rnd() - 0.5) * 0.9, tiltZ: (rnd() - 0.5) * 0.9, y1: 0.15 + rnd() * 1.2, delay: rnd() * 0.35,
    });
  }
}

// ---------------------------------------------------------------- motion-path arrows
const arrowMat = (c = 0x6dff8a) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
function makeArrow(curve, r = 0.025, parent = scene, color) {
  const mat = arrowMat(color);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, r, 8, false), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 4, r * 11, 16).rotateX(Math.PI / 2), mat);
  parent.add(tube, head);
  const a = { tube, head, curve, mat, idx: tube.geometry.index.count };
  return a;
}
const _up = new THREE.Vector3();
function setArrow(a, p, opacity) {
  const vis = p > 0.001 && opacity > 0.001;
  a.tube.visible = a.head.visible = vis;
  if (!vis) return;
  const n = Math.max(6, Math.floor((a.idx * p) / 6) * 6);
  a.tube.geometry.setDrawRange(0, n);
  const pt = a.curve.getPointAt(p), tg = a.curve.getTangentAt(p);
  a.head.position.copy(pt);
  a.head.lookAt(_up.copy(pt).add(tg));
  a.mat.opacity = opacity;
}
function circleCurve(cx, cy, cz, r, a0, a1, plane = 'xz', wobble = 0) {
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const a = lerp(a0, a1, i / 64);
    const rr = r * (1 + wobble * i / 64);
    if (plane === 'xz') pts.push(new THREE.Vector3(cx + Math.cos(a) * rr, cy + 0.25 * i / 64, cz + Math.sin(a) * rr));
    else pts.push(new THREE.Vector3(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz));
  }
  return new THREE.CatmullRomCurve3(pts);
}
const arrowsA = new THREE.Group(); scene.add(arrowsA);
const phaseAArrows = [
  { a: makeArrow(circleCurve(0, 0.35, 0, 4.6, 0.3, 2.9, 'xz', -0.1), 0.028, arrowsA), t0: 0.15, t1: 1.6 },
  { a: makeArrow(circleCurve(0, 0.9, 0, 7.2, 2.5, 5.1, 'xz', -0.12), 0.035, arrowsA), t0: 0.0, t1: 1.5 },
  { a: makeArrow(circleCurve(0, 0.15, 0, 9.4, 4.2, 6.6, 'xz', -0.1), 0.04, arrowsA, 0xe8e8e8), t0: 0.25, t1: 1.8 },
  { a: makeArrow(circleCurve(0, 1.4, 0, 6.0, -1.0, 1.4, 'xz', -0.15), 0.03, arrowsA), t0: 0.4, t1: 1.85 },
];
const phaseBArrows = [
  { a: makeArrow(circleCurve(1.3, 2.4, FRONT + 0.6, 1.5, 3.5, 4.9, 'xy'), 0.026, icon), t0: 2.75, t1: 3.6 },
  { a: makeArrow(circleCurve(8.4, 4.2, FRONT + 0.7, 1.8, 0.35, 1.45, 'xy'), 0.026, icon, 0xe8e8e8), t0: 2.9, t1: 3.75 },
  { a: makeArrow(circleCurve(6.4, 2.2, FRONT + 0.7, 1.9, 4.2, 5.25, 'xy'), 0.026, icon), t0: 3.05, t1: 3.9 },
  { a: makeArrow(circleCurve(2.6, 3.4, FRONT + 0.7, 2.6, 2.2, 1.0, 'xy'), 0.022, icon), t0: 2.6, t1: 3.5 },
];

// ---------------------------------------------------------------- particles (GPU, analytic)
const sparkTex = radialTexture();
function particleSystem(n, seed, gen, o) {
  const rnd = mulberry32(seed);
  const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), life = new Float32Array(n), size = new Float32Array(n), dl = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = gen(rnd);
    pos.set(p.p, i * 3); vel.set(p.v, i * 3); life[i] = p.life; size[i] = p.size; dl[i] = p.delay || 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aDelay', new THREE.BufferAttribute(dl, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: -1 }, uOrigin: { value: new THREE.Vector3() }, uTex: { value: sparkTex }, uColor: { value: new THREE.Color(o.color) },
      uDrag: { value: o.drag }, uG: { value: o.gravity }, uScale: { value: H * 0.5 }, uAlpha: { value: o.alpha ?? 1 }, uGrow: { value: o.grow ?? 0 } },
    vertexShader: `
      attribute vec3 aVel; attribute float aLife; attribute float aSize; attribute float aDelay;
      uniform float uT; uniform vec3 uOrigin; uniform float uDrag; uniform float uG; uniform float uScale; uniform float uGrow;
      varying float vA;
      void main(){
        float t = uT - aDelay;
        if (t < 0.0 || t > aLife) { gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; vA = 0.0; return; }
        float k = uDrag;
        float f = (1.0 - exp(-k*t)) / k;
        vec3 p = uOrigin + position + vec3(aVel.x*f, (aVel.y + uG/k)*f - uG*t/k, aVel.z*f);
        p.y = max(p.y, 0.03);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float lf = t / aLife;
        vA = pow(1.0 - lf, 1.4) * smoothstep(0.0, 0.04, t);
        gl_PointSize = aSize * (1.0 + uGrow * lf) * uScale / -mv.z;
      }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec3 uColor; uniform float uAlpha; varying float vA;
      void main(){ vec4 tx = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(uColor * tx.a * vA * uAlpha, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, mat };
}
const sparks = particleSystem(900, 11, (r) => {
  const a = r() * Math.PI * 2, vh = 1.2 + Math.pow(r(), 1.5) * 9, vy = 0.6 + r() * 6;
  return { p: [(r() - 0.5) * 0.4, 0.05, (r() - 0.5) * 0.4], v: [Math.cos(a) * vh, vy, Math.sin(a) * vh], life: 0.5 + r() * 1.3, size: 0.025 + r() * 0.05, delay: r() * 0.06 };
}, { color: 0x59ff7c, drag: 1.6, gravity: 9.8, alpha: 2.0 });
const ripplePts = particleSystem(1400, 12, (r) => {
  const a = r() * Math.PI * 2, ring = Math.floor(r() * 3), vh = 4 + ring * 2.2 + r() * 0.8;
  return { p: [Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3], v: [Math.cos(a) * vh, 0, Math.sin(a) * vh], life: 1.2 + r() * 0.8, size: 0.03 + r() * 0.03, delay: ring * 0.09 };
}, { color: 0x3cff63, drag: 1.3, gravity: 0, alpha: 1.3 });
const dust = particleSystem(160, 13, (r) => {
  const a = r() * Math.PI * 2, vh = 0.5 + r() * 2.5;
  return { p: [(r() - 0.5) * 0.8, 0.1 + r() * 0.3, (r() - 0.5) * 0.8], v: [Math.cos(a) * vh, 0.4 + r() * 1.6, Math.sin(a) * vh], life: 1.6 + r() * 1.6, size: 0.6 + r() * 0.9 };
}, { color: 0x6b746d, drag: 1.8, gravity: -0.2, alpha: 0.16, grow: 1.8 });
const flashRipple = particleSystem(900, 14, (r) => {
  const a = r() * Math.PI * 2, vh = 3 + r() * 5;
  return { p: [Math.cos(a) * 0.5, 0.04, Math.sin(a) * 0.5], v: [Math.cos(a) * vh, r() * 0.6, Math.sin(a) * vh], life: 0.8 + r() * 0.9, size: 0.025 + r() * 0.03, delay: r() * 0.05 };
}, { color: 0x4dff70, drag: 1.5, gravity: 1.0, alpha: 1.2 });
// ambient motes
const motes = particleSystem(260, 15, (r) => ({
  p: [(r() - 0.5) * 30, r() * 7, (r() - 0.5) * 20], v: [(r() - 0.5) * 0.3, 0.05 + r() * 0.1, (r() - 0.5) * 0.3], life: 100, size: 0.02 + r() * 0.03,
}), { color: 0x9ad6a6, drag: 0.001, gravity: 0, alpha: 0.35 });

// debris chunks
const DEB = 110;
const debris = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: 0x1b1d1c, roughness: 0.8, metalness: 0.1 }), DEB);
debris.castShadow = true; debris.frustumCulled = false; scene.add(debris);
const debrisData = [];
{
  const r = mulberry32(21);
  for (let i = 0; i < DEB; i++) {
    const a = r() * Math.PI * 2, vh = 0.8 + r() * 4.5;
    debrisData.push({ v: [Math.cos(a) * vh, 1.5 + r() * 5, Math.sin(a) * vh], s: 0.4 + r() * 1.4, rot: [r() * 6, r() * 6, r() * 6], spin: (r() - 0.5) * 20, green: r() < 0.3 });
    if (debrisData[i].green) debris.setColorAt(i, new THREE.Color(0x2bd648)); else debris.setColorAt(i, new THREE.Color(0x222524));
  }
}
// ground shockwave rings
const rings = [];
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 160), new THREE.MeshBasicMaterial({ color: 0x46ff6b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; scene.add(m); rings.push(m);
}

// ---------------------------------------------------------------- post-processing
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.42, 0.45, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 1.0 }, uAspect: { value: W / H } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uVig; uniform float uAspect; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*37.17) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      // subtle chromatic fringe toward the edges
      vec2 d = (uv - 0.5); float r2 = dot(d*vec2(uAspect,1.0), d*vec2(uAspect,1.0));
      vec3 c;
      c.r = texture2D(tDiffuse, uv + d * 0.0018 * r2).r;
      c.g = texture2D(tDiffuse, uv).g;
      c.b = texture2D(tDiffuse, uv - d * 0.0018 * r2).b;
      // cinematic grade: lifted greens, crushed but not clipped blacks
      c = mix(c, c * vec3(0.96, 1.03, 0.98), 0.6);
      c = pow(c, vec3(1.04));
      float vig = smoothstep(1.25, 0.25, length(d * vec2(uAspect*0.78, 1.0)));
      c *= mix(1.0, vig, 0.75 * uVig);
      c += (hash(uv * 1000.0) - 0.5) * 0.018;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(grade);

// ---------------------------------------------------------------- arm poses
const POSE_FINAL = { x: 0, y: 0, z: 0, rz: 0, a1: 0, a2: 0, a3: 0 };
const POSE_FOLD = { x: 2.3, y: 1.9, z: 1.2, rz: 0.4, a1: 0.55, a2: 1.25, a3: 1.7 };
const POSE_WIND = { x: 2.9, y: 2.7, z: 1.5, rz: 0.55, a1: 0.75, a2: 1.6, a3: 2.1 };
const POSE_HIT = { x: 0, y: 0, z: 1.6, rz: -0.1, a1: -0.4, a2: -0.5, a3: -0.55 };
const POSE_DIG = { x: 0, y: 0, z: 1.6, rz: -0.06, a1: -0.36, a2: -0.42, a3: -0.15 };
function lerpPose(a, b, k) { const o = {}; for (const key in a) o[key] = lerp(a[key], b[key], k); return o; }
function applyPose(p) {
  armRootInner.position.set(p.x, p.y, p.z);
  armRootInner.rotation.z = p.rz;
  boomG.rotation.z = p.a1; stickG.rotation.z = p.a2; bucketG.rotation.z = p.a3;
}
function iconRotY(t) { return lerp(-0.62, 0, eInOut(prog(t, 4.55, T.rotEnd))); }
let impactPos = new THREE.Vector3();
function calibrateHit() {
  // place the bucket tip on the ground in front of the logo at the impact moment
  iconPivot.rotation.y = iconRotY(T.impact);
  applyPose({ ...POSE_HIT, x: 0, y: 0 });
  scene.updateMatrixWorld(true);
  const tip = bucketTip.getWorldPosition(new THREE.Vector3());
  // vector in icon space that moves the tip to y = -0.06 and x (icon) = 8.2
  const tipIcon = icon.worldToLocal(tip.clone());
  const dy = (-0.06 - tip.y);
  const dx = 8.4 - tipIcon.x;
  for (const P of [POSE_HIT, POSE_DIG]) { P.x = dx; P.y = dy; }
  applyPose(POSE_HIT); scene.updateMatrixWorld(true);
  impactPos = bucketTip.getWorldPosition(new THREE.Vector3()); impactPos.y = 0.0;
  applyPose({ ...POSE_DIG }); scene.updateMatrixWorld(true);
}
function armState(t) {
  if (t < T.windup) return lerpPose(POSE_FOLD, POSE_WIND, eInOut(prog(t, 2.9, T.windup)));
  if (t < T.windup + 0.45) return lerpPose(POSE_WIND, { ...POSE_WIND, y: POSE_WIND.y + 0.35, a3: 2.35, a2: 1.75 }, eOut(prog(t, T.windup, T.windup + 0.45)));
  if (t < T.impact) { const W2 = { ...POSE_WIND, y: POSE_WIND.y + 0.35, a3: 2.35, a2: 1.75 }; return lerpPose(W2, POSE_HIT, eIn(prog(t, T.windup + 0.45, T.impact))); }
  if (t < T.liftStart) return lerpPose(POSE_HIT, POSE_DIG, eOut(prog(t, T.impact, T.liftStart)));
  if (t < T.dock) {
    const k = eInOut(prog(t, T.liftStart, T.dock));
    const p = lerpPose(POSE_DIG, POSE_FINAL, k);
    p.y += Math.sin(k * Math.PI) * 1.1; p.z += Math.sin(k * Math.PI) * 0.4; // arc up and over
    p.a3 += Math.sin(k * Math.PI) * 0.9; // curl the bucket while lifting
    return p;
  }
  const d = t - T.dock;
  const wob = Math.exp(-d * 9) * Math.sin(d * 34);
  return { ...POSE_FINAL, a1: -0.05 * wob, a2: 0.08 * wob, a3: 0.12 * wob, y: -0.03 * wob };
}

// ---------------------------------------------------------------- camera path
let camKeys = null;
function buildCamera() {
  const ip = impactPos;
  // [time, position, target, fov]
  camKeys = [
    [0.0, [9.0, 6.2, 11.0], [0, 0.2, 0], 38],
    [1.0, [6.5, 5.2, 12.0], [0, 0.4, 0], 36],
    [2.0, [4.6, 3.6, 13.4], [0, 1.4, 0], 34],
    [3.0, [6.3, 2.7, 11.6], [1.0, 2.4, 0.3], 32],
    [3.8, [7.4, 2.2, 10.2], [ip.x * 0.6, 1.6, ip.z * 0.6], 31],
    [4.4, [ip.x + 5.2, 1.5, ip.z + 6.4], [ip.x - 0.4, 0.9, ip.z], 31],
    [5.2, [3.8, 2.7, 12.4], [0.6, 2.0, 0.3], 31],
    [6.2, [1.0, 3.4, 16.4], [0, 2.4, 0.2], 30],
    [7.1, [0.0, 3.5, 16.6], [0, 2.55, 0.25], 30],
    [8.0, [0.0, 3.45, 16.0], [0, 2.55, 0.25], 30],
  ];
}
// non-uniform Catmull-Rom over time keys (smooth, passes through keys)
function crInterp(keys, t, sel) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const u = clamp((t - k1[0]) / (k2[0] - k1[0]));
  const f = (a, b, c, d) => {
    const t0 = k0[0], t1 = k1[0], t2 = k2[0], t3 = k3[0];
    const m1 = t2 - t0 > 0 ? (c - a) / (t2 - t0) * (t2 - t1) : 0;
    const m2 = t3 - t1 > 0 ? (d - b) / (t3 - t1) * (t2 - t1) : 0;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c + (u3 - u2) * m2;
  };
  const A = sel(k0), B = sel(k1), C = sel(k2), D = sel(k3);
  if (typeof A === 'number') return f(A, B, C, D);
  return A.map((_, j) => f(A[j], B[j], C[j], D[j]));
}

// ---------------------------------------------------------------- per-frame state
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function applyState(t) {
  // --- arcs
  for (const a of arcs) {
    const tt = Math.max(0, t - a.delay * 0.4);
    const gather = eOut(prog(tt, 0, 1.55));
    const collapse = eIn(prog(t, 1.55 + a.delay * 0.2, T.arcsEnd - 0.05));
    const sc = lerp(1.75, 1.0, gather) * lerp(1, 0.06, collapse);
    a.pivot.scale.setScalar(sc);
    a.pivot.rotation.set(a.tiltX * (1 - gather * 0.85), a.th0 + a.dir * (a.spin * (tt * 0.9 + 1.2 * eOut(prog(tt, 0, 1.6))) + 6.0 * collapse), a.tiltZ * (1 - gather * 0.85), 'YXZ');
    a.pivot.position.y = lerp(-0.35, a.y1, gather) * (1 - collapse) - 0.5 * collapse;
    a.pivot.visible = t < T.arcsEnd;
    if (a.isGlass) a.mesh.material.opacity = a.baseOpacity * (1 - prog(t, 1.95, T.arcsEnd)) * prog(t, 0, 0.15);
  }
  arrowsA.rotation.y = -t * 0.35;
  for (const { a, t0, t1 } of phaseAArrows) setArrow(a, eInOut(prog(t, t0, t1)), 1 - prog(t, 1.75, 2.25));
  for (const { a, t0, t1 } of phaseBArrows) setArrow(a, eInOut(prog(t, t0, t1)), 1 - prog(t, 4.3, 4.8));

  // --- central flash as the swirl plunges into the ground
  const fl = Math.exp(-Math.pow((t - T.flash) / 0.12, 2));
  greenGlow.intensity = 30 * fl * (1 - prog(t, 2.2, 2.6)) + 2.5 * prog(t, 2.2, 3.5);
  flashRipple.mat.uniforms.uT.value = t - T.flash;

  // --- icon parts rising from the ground
  const rise = (g, t0, dur, depth = 5.2) => {
    const k = prog(t, t0, t0 + dur);
    g.position.y = -depth * (1 - eOutBack(k, 1.15));
    g.visible = t > t0 - 0.01;
  };
  rise(parts.roof, 2.02, 1.0);
  rise(parts.chimney, 2.4, 0.75);
  rise(parts.frame, 2.18, 0.9);
  rise(parts.arch, 2.28, 0.95);
  rise(parts.innerA, 2.5, 0.9, 4.0);
  { // panes pop forward out of the frame
    const k = prog(t, 2.8, 3.35);
    parts.panes.position.set(0, -5.2 * (1 - eOutBack(prog(t, 2.18, 3.08), 1.15)), -0.5 * (1 - eOutBack(k, 2.2)));
    parts.panes.visible = t > 2.18;
    parts.panes.children.forEach((p, i) => { const kk = eOutBack(prog(t, 2.8 + i * 0.07, 3.25 + i * 0.07), 2.0); p.scale.set(1, 1, Math.max(0.01, kk)); });
  }
  iconPivot.rotation.y = iconRotY(t);

  // --- excavator arm
  applyPose(armState(t));
  const fly = (g, t0, dur, v, spin) => {
    const k = eOutQuint(prog(t, t0, t0 + dur));
    g.position.set(v[0] * (1 - k), v[1] * (1 - k), v[2] * (1 - k));
    g.rotation.set(spin[0] * (1 - k), spin[1] * (1 - k), spin[2] * (1 - k));
    g.visible = t > t0;
  };
  fly(boomFly, T.armIn, 0.75, [5, 4.5, -3], [0.6, -1.2, 1.5]);
  fly(stickFly, T.armIn + 0.15, 0.75, [6, -1.5, 3.5], [-1.0, 0.8, -2.2]);
  fly(bucketFly, T.armIn + 0.3, 0.75, [3.5, -4.0, 4.0], [1.4, 1.6, 3.0]);
  updateCylinder();
  barrel.visible = rod.visible = t > T.armIn + 0.55;

  // --- impact
  const di = t - T.impact;
  for (const sys of [sparks, ripplePts, dust]) { sys.mat.uniforms.uT.value = di; sys.mat.uniforms.uOrigin.value.copy(impactPos); }
  flashRipple.mat.uniforms.uOrigin.value.set(0, 0, 0);
  impactLight.position.copy(impactPos).add(_p.set(0, 0.6, 0.6));
  impactLight.intensity = di > 0 ? 70 * Math.exp(-di * 5) : 0;
  glintUniforms.uFlash.value = di > 0 ? 0.4 * Math.exp(-di * 7) : 0;
  rings.forEach((m, i) => {
    const d = di - i * 0.11;
    if (d < 0 || d > 1.6) { m.visible = false; return; }
    m.visible = true;
    const r = 0.3 + 7.5 * eOut(d / 1.6);
    m.scale.set(r, r, r);
    m.position.set(impactPos.x, 0.02, impactPos.z);
    m.material.opacity = 0.9 * Math.pow(1 - d / 1.6, 2);
  });
  for (let i = 0; i < DEB; i++) {
    const dd = debrisData[i];
    let s = 0;
    if (di > 0) {
      const k = 2.0, f = (1 - Math.exp(-k * di)) / k;
      _p.set(impactPos.x + dd.v[0] * f, (dd.v[1] + 9.8 / k) * f - 9.8 * di / k, impactPos.z + dd.v[2] * f);
      if (_p.y < 0.04) _p.y = 0.04;
      s = dd.s * clamp(1 - (di - 1.6) / 0.6);
      _e.set(dd.rot[0] + dd.spin * f, dd.rot[1] + dd.spin * f * 0.7, dd.rot[2]);
    } else { _p.set(0, -10, 0); }
    _q.setFromEuler(_e); _s.setScalar(Math.max(s, 0.0001));
    _m4.compose(_p, _q, _s); debris.setMatrixAt(i, _m4);
  }
  debris.instanceMatrix.needsUpdate = true;
  motes.mat.uniforms.uT.value = t + 5;

  // --- text
  letters.forEach((L, i) => {
    const t0 = T.textStart + i * 0.06;
    const k = prog(t, t0, t0 + 0.6);
    L.position.y = -1.75 * (1 - eOutBack(k, 1.6));
    L.visible = t > t0 - 0.01;
  });
  glowDecal.material.opacity = 0.55 * eOut(prog(t, 2.2, 3.4));

  // --- glints
  const gk = prog(t, T.glintStart, T.glintEnd);
  glintUniforms.uSweep.value = lerp(-9, 10, eInOut(gk));
  glintUniforms.uGlint.value = Math.sin(Math.PI * gk) * 1.6 + 0.6 * Math.exp(-Math.pow((t - 7.1) / 0.25, 2));
  // final lock pulse
  glintUniforms.uFlash.value += 0.18 * Math.exp(-Math.pow((t - 7.05) / 0.15, 2));

  // --- camera
  const pos = crInterp(camKeys, t, (k) => k[1]);
  const tgt = crInterp(camKeys, t, (k) => k[2]);
  const fov = crInterp(camKeys, t, (k) => k[3]);
  if (di > 0) {
    const amp = 0.16 * Math.exp(-di * 6.5);
    pos[0] += amp * Math.sin(di * 71); pos[1] += amp * Math.sin(di * 53 + 1.3); tgt[1] += amp * 0.6 * Math.sin(di * 61 + 2.1);
  }
  const s2 = Math.exp(-Math.pow((t - T.dock) / 0.05, 2)) * 0.03; pos[1] += s2;
  camera.position.set(...pos); camera.fov = fov; camera.updateProjectionMatrix();
  camera.lookAt(tgt[0], tgt[1], tgt[2]);
  grade.uniforms.uTime.value = t;
}

// ---------------------------------------------------------------- boot
async function init() {
  await buildText();
  calibrateHit();
  buildCamera();
  applyState(0);
  renderer.compile(scene, camera);
  composer.render();
}
window.renderFrame = (t, asJpeg = false) => {
  applyState(t);
  composer.render();
  return asJpeg ? renderer.domElement.toDataURL('image/jpeg', 0.96) : renderer.domElement.toDataURL('image/png');
};
window.ready = init().then(() => true).catch((e) => { console.error(e); window.initError = String(e && e.stack || e); return false; });

// interactive preview when opened in a normal browser: ?play
if (params.has('play')) {
  window.ready.then(() => {
    const start = performance.now();
    const loop = () => { const t = ((performance.now() - start) / 1000) % (DURATION + 1); applyState(Math.min(t, DURATION)); composer.render(); requestAnimationFrame(loop); };
    loop();
  });
}
