// Renderer, lights, environment map, post-fx and the quality slider.
// Adapted from KINETIC's renderer setup (ACES + composer + final grade pass), re-tuned for a bright toy-box look.
import { THREE, G } from './core.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const QUALITY = {
  low: { pr: 0.75, shadows: false, shadowMap: 512, post: false, ao: false, bloom: false },
  med: { pr: 1.0, shadows: true, shadowMap: 1024, post: true, ao: false, bloom: true },
  high: { pr: 1.5, shadows: true, shadowMap: 2048, post: true, ao: true, bloom: true },
};

let composer, renderPass, bloom, gtao, tilt, output, sun, hemi, mainCam;
export let renderer, scene;

const TiltShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uVig: { value: 0.18 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmt, uVig; uniform vec2 uRes; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float b = smoothstep(0.18, 0.5, abs(vUv.y - 0.5)) * uAmt;
      if (b > 0.01) { vec4 s = vec4(0.0); for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) s += texture2D(tDiffuse, vUv + vec2(float(i), float(j)) * b * 2.2 / uRes); c = mix(c, s / 49.0, min(1.0, b * 1.2)); }
      float v = 1.0 - uVig * smoothstep(0.45, 0.95, length((vUv - 0.5) * vec2(1.2, 1.0))); gl_FragColor = vec4(c.rgb * v, c.a); }`,
};

export function initRenderer(canvasParent) {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  canvasParent.appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ed4ff);
  scene.fog = new THREE.Fog(0xbfe2ff, 70, 230);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  hemi = new THREE.HemisphereLight(0xfff4e0, 0x8a7a66, 1.1); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 2.6); sun.position.set(30, 60, 20);
  sun.shadow.camera.left = -40; sun.shadow.camera.right = 40; sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 160; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);
  G.scene = scene; G.renderer = renderer;
  mainCam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400);
  addEventListener('resize', resize);
  return { renderer, scene };
}

export function setSky(top = 0x9ed4ff, fog = 0xbfe2ff, near = 70, far = 230, sunI = 2.6, hemiI = 1.1) {
  scene.background = new THREE.Color(top); scene.fog.color.set(fog); scene.fog.near = near; scene.fog.far = far; sun.intensity = sunI; hemi.intensity = hemiI;
}

export function applyQuality(q) {
  const Q = QUALITY[q] || QUALITY.med; G.quality = q;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr));
  renderer.shadowMap.enabled = Q.shadows; sun.castShadow = Q.shadows;
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  sun.shadow.mapSize.set(Q.shadowMap, Q.shadowMap);
  scene.traverse(o => { if (o.material) { const m = Array.isArray(o.material) ? o.material : [o.material]; m.forEach(x => x.needsUpdate = true); } });
  composer = null;
  if (Q.post) {
    composer = new EffectComposer(renderer);
    renderPass = new RenderPass(scene, mainCam); composer.addPass(renderPass);
    gtao = null;
    if (Q.ao) { try { gtao = new GTAOPass(scene, mainCam, innerWidth, innerHeight); gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = 0.85; gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1, scale: 1 }); composer.addPass(gtao); } catch (e) { gtao = null; } }
    // bloom only on HDR power effects (emissive > 1, toneMapped off), never on the plastic
    if (Q.bloom) { bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.65, 0.4, 2.4); composer.addPass(bloom); }
    output = new OutputPass(); composer.addPass(output);
    tilt = new ShaderPass(TiltShader); tilt.uniforms.uAmt.value = G.settings && G.settings.tilt ? 1 : 0; composer.addPass(tilt);
  }
  resize();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setSize(innerWidth, innerHeight); if (tilt) tilt.uniforms.uRes.value.set(innerWidth, innerHeight); }
}

export const _dbg = () => ({ gtao, composer, bloom, tilt });
export function setTilt(on) { if (tilt) tilt.uniforms.uAmt.value = on ? 1 : 0; }

// keep the shadow frustum centred on the action
export function followSun(p) { sun.position.set(p.x + 30, p.y + 60, p.z + 20); sun.target.position.copy(p); }

// views: [{ cam, x, y, w, h }] in 0..1 screen fractions. One view uses post-fx; split-screen renders direct.
export function render(views) {
  renderer.info.reset();
  if (views.length === 1 && composer) {
    const v = views[0]; v.cam.aspect = innerWidth / innerHeight; v.cam.updateProjectionMatrix();
    renderPass.camera = v.cam; if (gtao) gtao.camera = v.cam; composer.render(); return;
  }
  renderer.setScissorTest(true);
  const W = innerWidth, H = innerHeight;
  for (const v of views) {
    const x = v.x * W, y = (1 - v.y - v.h) * H, w = v.w * W, h = v.h * H;
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
    v.cam.aspect = w / h; v.cam.updateProjectionMatrix();
    renderer.render(scene, v.cam);
  }
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
}
