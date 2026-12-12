import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/** Where the floor is on screen, so the drawn astronaut can stand on it. */
export type StageFit = {
  /** Pixels from the bottom of the stage to the floor under the astronaut. */
  floor: number;
  /** Pixels per unit of height there. */
  unit: number;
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
function beam(radius: number) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x39ff14) }, uPower: { value: 1 }, uTime: { value: 0 } },
    vertexShader: NOISE_VERT,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPower; uniform float uTime;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        // Never hand pow() a negative: one bad pixel is smeared by the glow into a black screen.
        float edge = pow(max(abs(dot(normalize(vNormal), normalize(vView))), 0.0001), 2.2);
        float fall = pow(max(vUv.y, 0.0001), 1.35);
        float haze = 0.82 + 0.18 * sin(vUv.y * 17.0 - uTime * 0.8 + sin(vUv.x * 25.0 + uTime * 0.3) * 2.0);
        gl_FragColor = vec4(uColor * edge * fall * haze * uPower * 0.55, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const geometry = new THREE.CylinderGeometry(0.07, radius, 1, 64, 1, true);
  geometry.translate(0, -0.5, 0);
  const cone = new THREE.Mesh(geometry, material);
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
        float dot_ = 1.0 - smoothstep(0.2, 0.34, length(p));
        vec2 c = (id / cells - 0.5) * vec2(1.78, 1.0);
        float ring = pow(max(0.5 + 0.5 * sin(length(c) * 16.0 - uTime * 1.5), 0.0001), 6.0);
        float vignette = 1.0 - smoothstep(0.25, 1.0, length(c));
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

export function createAstroScene(host: HTMLElement, onFit: (fit: StageFit) => void): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const ratio = Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = "astro-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010302);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

  // light on the floor
  scene.add(new THREE.HemisphereLight(0xdfffe0, 0x060a06, 0.35));
  for (const side of [-1, 1]) {
    const rim = new THREE.DirectionalLight(0x39ff14, 2.4);
    rim.position.set(4 * side, 3, -2.5);
    scene.add(rim);
  }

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

  // two huge beams from the upper corners, mirrored, swinging together
  const beams = [-1, 1].map((side) => {
    const b = beam(1.45);
    scene.add(b.cone);
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xcaffc0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    lamp.scale.set(1.5, 1.5, 1);
    scene.add(lamp);
    return { ...b, lamp, side, aim: 0 };
  });

  // two more from the top middle, fanning outwards so they cross the corner ones
  const middle = [-1, 1].map((side) => {
    const b = beam(1.05);
    b.material.uniforms.uPower.value = 0.8;
    scene.add(b.cone);
    return { ...b, side, aim: 0 };
  });
  const midLamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xcaffc0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  midLamp.scale.set(1.3, 1.3, 1);
  scene.add(midLamp);

  // glossy black stage floor
  const mirror = new Reflector(new THREE.PlaneGeometry(30, 18), { textureWidth: 512, textureHeight: 512, color: 0x777777 });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.z = 3;
  scene.add(mirror);
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.MeshStandardMaterial({ color: 0x020402, roughness: 0.9, transparent: true, opacity: 0.86 }));
  gloss.rotation.x = -Math.PI / 2;
  gloss.position.set(0, 0.002, 3);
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
    camera.updateMatrixWorld();

    // Put each lamp exactly in its top corner, whatever the shape of the screen.
    for (const b of beams) {
      const ray = new THREE.Vector3(b.side, 1, 0.5).unproject(camera).sub(camera.position);
      const corner = camera.position.clone().addScaledVector(ray, (-1.8 - camera.position.z) / ray.z);
      b.cone.position.copy(corner);
      b.lamp.position.copy(corner);
      const toX = 0.25 * b.side - corner.x;
      const toY = -0.3 - corner.y;
      b.aim = Math.atan2(toX, -toY);
      b.cone.scale.y = Math.hypot(toX, toY) * 1.08;
    }
    // The middle pair share one lamp at the top centre and aim at the bottom corners.
    const up = new THREE.Vector3(0, 1, 0.5).unproject(camera).sub(camera.position);
    const top = camera.position.clone().addScaledVector(up, (-1.8 - camera.position.z) / up.z);
    midLamp.position.copy(top);
    for (const b of middle) {
      b.cone.position.copy(top);
      const toX = beams[0].cone.position.x * -b.side * 0.95 - top.x;
      const toY = -0.3 - top.y;
      b.aim = Math.atan2(toX, -toY);
      b.cone.scale.y = Math.hypot(toX, toY) * 1.08;
    }

    const y = (height: number) => ((1 - new THREE.Vector3(0, height, 0).project(camera).y) / 2) * h;
    onFit({ floor: h - y(0), unit: (y(0) - y(2.95)) / 2.95 });
  };
  // Resizing clears the canvas, so paint again straight away instead of flashing black.
  const observer = new ResizeObserver(() => {
    resize();
    composer.render();
  });
  observer.observe(host);
  resize();

  const clock = new THREE.Clock();

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = 0;

  renderer.setAnimationLoop((now) => {
    // About 30 frames a second is plenty here and easier on a phone battery.
    if (now - last < 31) return;
    last = now;
    const t = clock.getElapsedTime();
    for (const b of beams) {
      b.cone.rotation.z = b.aim + b.side * (still ? 0 : Math.sin(t * 0.5) * 0.11);
      b.material.uniforms.uTime.value = t;
    }
    for (const b of middle) {
      // swinging the other way, so the crossing point keeps moving
      b.cone.rotation.z = b.aim + b.side * (still ? 0 : Math.sin(t * 0.5) * 0.1);
      b.material.uniforms.uTime.value = t + 7;
    }
    wall.material.uniforms.uTime.value = t;
    dust.rotation.y = Math.sin(t * 0.06) * 0.2;
    dust.position.y = Math.sin(t * 0.25) * 0.15;

    composer.render();
  });

  return () => {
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
      mirror.dispose();
      bloom.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
  };
}
