import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { ShellyActionAnimation, ShellyBaseState } from "../shelly/types";
import { buildAstronaut } from "./astronaut";

const TINT: Record<ShellyBaseState, number> = {
  idle: 0x39ff14,
  hyper: 0xc6ff00,
  sunburnt: 0xff7a1a,
  dry: 0xffc21a,
  sleepy: 0x1f7a45,
  sad: 0x2f8fff,
  fat: 0x8dff6a,
  drunk: 0xb04cff,
  low_health: 0xff2e45,
};

export type AstroScene = {
  set(state: ShellyBaseState, action: ShellyActionAnimation | null): void;
  dispose(): void;
};

const NOISE_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

/** A wide cone of light through haze: bright at the lamp, soft at the edges. */
function beam(topX: number, topY: number, z: number, length: number, radius: number) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x39ff14) }, uPower: { value: 1 }, uTime: { value: 0 } },
    vertexShader: NOISE_VERT,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPower; uniform float uTime;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.2);
        float fall = pow(vUv.y, 1.35);
        float haze = 0.82 + 0.18 * sin(vUv.y * 17.0 - uTime * 0.8 + sin(vUv.x * 25.0 + uTime * 0.3) * 2.0);
        gl_FragColor = vec4(uColor * edge * fall * haze * uPower * 0.55, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const geometry = new THREE.CylinderGeometry(0.07, radius, length, 64, 1, true);
  geometry.translate(0, -length / 2, 0);
  const cone = new THREE.Mesh(geometry, material);
  cone.position.set(topX, topY, z);
  return { cone, material };
}

/** The LED wall: a slow wave running through a grid of dots. */
function ledWall() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x39ff14) }, uTime: { value: 0 } },
    vertexShader: NOISE_VERT,
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
      void main() {
        vec2 cells = vec2(110.0, 62.0);
        vec2 id = floor(vUv * cells);
        vec2 p = fract(vUv * cells) - 0.5;
        float dot_ = smoothstep(0.34, 0.2, length(p));
        vec2 c = (id / cells - 0.5) * vec2(1.78, 1.0);
        float ring = pow(0.5 + 0.5 * sin(length(c) * 16.0 - uTime * 1.5), 6.0);
        float vignette = smoothstep(1.0, 0.25, length(c));
        gl_FragColor = vec4(uColor * dot_ * (0.008 + ring * 0.09) * vignette, 1.0);
      }`,
  });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.2), material), material };
}

function softDot(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** The festival logo as a texture. The file has no fixed size, so give it one. */
async function logoTexture(): Promise<THREE.CanvasTexture> {
  const svg = (await (await fetch("/bplogo-text.svg")).text()).replace('width="100%" height="100%"', 'width="1510" height="860"');
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  const c = document.createElement("canvas");
  c.width = 1510;
  c.height = 860;
  c.getContext("2d")!.drawImage(img, 0, 0, 1510, 860);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** What the glossy helmet and visor reflect: a dark hall with a few big lamps. */
function reflections(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x050807);
  const panel = (color: number, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0x39ff14, 3, 1.2, 7, -6, 2, 2);
  panel(0x39ff14, 3, 1.2, 7, 6, 2, 1);
  panel(0xffffff, 2.5, 5, 1.4, -1, 6, 4);
  panel(0xffffff, 1.2, 1, 3, 4, 1, 6);
  panel(0x39ff14, 0.5, 10, 0.4, 0, -1, 7);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.02).texture;
  pmrem.dispose();
  return texture;
}

export function createAstroScene(host: HTMLElement): AstroScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const ratio = Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.domElement.className = "astro-canvas";
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "Shelly the astronaut on the Beach Please stage");
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010302);
  scene.environment = reflections(renderer);
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

  // lights on the astronaut: white from the front, green from both sides behind
  scene.add(new THREE.HemisphereLight(0xdfffe0, 0x060a06, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(-2.5, 5, 5);
  key.castShadow = true;
  scene.add(key);
  const rims = [-1, 1].map((s) => {
    const rim = new THREE.DirectionalLight(0x39ff14, 2.4);
    rim.position.set(4 * s, 3, -2.5);
    scene.add(rim);
    return rim;
  });

  const astro = buildAstronaut();
  scene.add(astro.root);

  // back of the stage
  const wall = ledWall();
  wall.mesh.position.set(0, 3.5, -3.2);
  scene.add(wall.mesh);

  const logoMaterial = new THREE.MeshBasicMaterial({ color: 0xcfd4cf, transparent: true, opacity: 0 });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 1.62), logoMaterial);
  logo.position.set(0, 4.05, -2.9);
  scene.add(logo);
  let alive = true;
  void logoTexture().then((t) => {
    if (!alive) return t.dispose();
    logoMaterial.map = t;
    logoMaterial.opacity = 1;
    logoMaterial.needsUpdate = true;
  }, () => {});

  // a great ring of light behind the astronaut
  const halo = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x39ff14, emissiveIntensity: 0.9 });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.028, 12, 160), halo);
  arc.position.set(0, 1.9, -2.4);
  scene.add(arc);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.008, 8, 160), halo);
  inner.position.copy(arc.position);
  scene.add(inner);

  const glow = softDot();
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x1aa50c, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false }));
  haze.position.set(0, 1.5, -2.7);
  haze.scale.set(8, 5, 1);
  scene.add(haze);

  // two huge beams, mirrored, swinging together
  const beams = [-1, 1].map((s) => {
    const b = beam(2.15 * s, 5.7, -1.8, 7.5, 1.35);
    scene.add(b.cone);
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xcaffc0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    lamp.position.copy(b.cone.position);
    lamp.scale.set(1.3, 1.3, 1);
    scene.add(lamp);
    return { ...b, side: s };
  });

  // glossy black stage floor
  const mirror = new Reflector(new THREE.PlaneGeometry(30, 18), { textureWidth: 512, textureHeight: 512, color: 0x777777 });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.z = 3;
  scene.add(mirror);
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.MeshStandardMaterial({ color: 0x020402, roughness: 0.9, transparent: true, opacity: 0.86 }));
  gloss.rotation.x = -Math.PI / 2;
  gloss.position.set(0, 0.002, 3);
  gloss.receiveShadow = true;
  scene.add(gloss);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(30, 0.025, 0.025), halo);
  edge.position.set(0, 0.01, -3.1);
  scene.add(edge);
  const podium = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.018, 8, 100), halo);
  podium.rotation.x = -Math.PI / 2;
  podium.position.y = 0.015;
  scene.add(podium);

  // dust drifting in the light
  const DUST = 140;
  const positions = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    positions[i * 3] = (((i * 61) % 100) / 100 - 0.5) * 8;
    positions[i * 3 + 1] = ((i * 37) % 100) / 18;
    positions[i * 3 + 2] = (((i * 13) % 100) / 100) * 3.5 - 2;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ map: glow, color: 0x9dff8a, size: 0.045, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }));
  composer.setPixelRatio(ratio);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.35, 0.96);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    // Fit 5.6 units of height, or 3.7 of width on a narrow screen.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(5.6 / 2 / half, 3.7 / 2 / half / camera.aspect);
    camera.position.set(0, 1.9, distance);
    camera.lookAt(0, 2.18, 0);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  let state: ShellyBaseState = "idle";
  let busy = false;
  const clock = new THREE.Clock();
  const color = new THREE.Color(TINT.idle);

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = 0;

  renderer.setAnimationLoop((now) => {
    // About 30 frames a second is plenty here and easier on a phone battery.
    if (now - last < 31) return;
    last = now;
    const t = clock.getElapsedTime();
    color.lerp(new THREE.Color(TINT[state]), 0.06);
    astro.accent.emissive.copy(color);
    astro.visor.color.copy(color).multiplyScalar(0.06);

    const down = state === "low_health";
    const tired = state === "sleepy";
    const speed = state === "hyper" || busy ? 4 : tired ? 0.8 : 1.6;
    const breathe = Math.sin(t * speed);
    astro.root.position.y = state === "hyper" ? 0.22 + breathe * 0.06 : 0;
    astro.root.rotation.y = -0.16 + Math.sin(t * 0.45) * 0.2;
    astro.root.rotation.z = state === "drunk" ? Math.sin(t * 2) * 0.09 : down ? -0.07 : 0;
    astro.head.position.y = 1.9 + breathe * 0.012;
    astro.head.rotation.y = Math.sin(t * 0.7 + 1) * 0.14;
    astro.head.rotation.x = tired || down ? 0.24 : Math.sin(t * 0.5) * 0.03;
    astro.armL.rotation.z = -0.04 - breathe * 0.025;
    astro.armR.rotation.z = 0.04 + breathe * 0.025;
    astro.armR.rotation.x = busy ? -0.9 + Math.sin(t * 9) * 0.15 : 0;
    astro.jets.visible = state === "hyper";
    astro.jets.scale.y = 1 + Math.sin(t * 30) * 0.12;
    astro.crack.visible = down;

    // One shared, gentle dip in the lights now and then (never fast enough to hurt).
    const cycle = t % 6;
    const dip = still ? 1 : cycle > 5.1 && cycle < 5.3 ? 0.55 : cycle > 5.55 && cycle < 5.75 ? 0.7 : 1;
    for (const b of beams) {
      b.cone.rotation.z = b.side * (-0.36 + (still ? 0 : Math.sin(t * 0.5) * 0.15));
      b.material.uniforms.uPower.value = dip;
      b.material.uniforms.uTime.value = t;
    }
    for (const rim of rims) rim.intensity = 2.4 * dip;
    halo.emissiveIntensity = 0.9 * dip;
    wall.material.uniforms.uTime.value = t;
    dust.rotation.y = Math.sin(t * 0.06) * 0.2;
    dust.position.y = Math.sin(t * 0.25) * 0.15;

    composer.render();
  });

  return {
    set(next, action) {
      state = next;
      busy = action !== null;
    },
    dispose() {
      alive = false;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of [m.material].flat()) {
          if (!mat) continue;
          (mat as THREE.MeshStandardMaterial).map?.dispose();
          mat.dispose();
        }
      });
      scene.environment?.dispose();
      mirror.dispose();
      bloom.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
