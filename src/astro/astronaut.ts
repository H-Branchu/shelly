import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Astronaut = {
  root: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  jets: THREE.Group;
  crack: THREE.Object3D;
  /** Everything that takes the mood colour. */
  accent: THREE.MeshStandardMaterial;
  visor: THREE.MeshPhysicalMaterial;
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function fabricBump(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 4) {
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.fillRect(i, 0, 1, 128);
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(0, i, 128, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
}

function patch(text: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#07090a";
  g.beginPath();
  g.roundRect(4, 4, 248, 120, 22);
  g.fill();
  g.strokeStyle = "#39ff14";
  g.lineWidth = 8;
  g.stroke();
  g.fillStyle = "#ffffff";
  g.font = "900 66px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildAstronaut(): Astronaut {
  const bump = fabricBump();
  const suit = new THREE.MeshPhysicalMaterial({ color: 0xd9dde2, roughness: 0.62, metalness: 0.05, sheen: 0.4, bumpMap: bump, bumpScale: 0.6 });
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f6, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.45, metalness: 0.55 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xaeb6bf, roughness: 0.25, metalness: 1 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.22, metalness: 1 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x39ff14, emissiveIntensity: 2.2 });
  const visor = new THREE.MeshPhysicalMaterial({ color: 0x0a120d, roughness: 0.04, metalness: 1, clearcoat: 1, envMapIntensity: 1.8 });

  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, p = V(0, 0, 0)) => {
    const o = new THREE.Mesh(g, m);
    o.position.copy(p);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  const box = (w: number, h: number, d: number, r: number, m: THREE.Material, parent: THREE.Object3D, p: THREE.Vector3) =>
    mesh(new RoundedBoxGeometry(w, h, d, 4, r), m, parent, p);
  /** A capsule stretched between two points. */
  const bone = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, parent: THREE.Object3D) => {
    const dir = b.clone().sub(a);
    const o = mesh(new THREE.CapsuleGeometry(r, dir.length(), 8, 24), m, parent, a.clone().add(b).multiplyScalar(0.5));
    o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    return o;
  };
  /** A ring round a limb, part of the way from a to b. */
  const band = (a: THREE.Vector3, b: THREE.Vector3, at: number, r: number, tube: number, m: THREE.Material, parent: THREE.Object3D) => {
    const o = mesh(new THREE.TorusGeometry(r, tube, 12, 40), m, parent, a.clone().lerp(b, at));
    o.quaternion.setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize());
    return o;
  };
  const hose = (points: THREE.Vector3[], r: number, m: THREE.Material, parent: THREE.Object3D) =>
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, r, 10), m, parent);

  const root = new THREE.Group();

  // --- legs and boots ---
  for (const s of [-1, 1]) {
    const hip = V(0.22 * s, 1.02, 0);
    const knee = V(0.27 * s, 0.68, 0.03);
    const ankle = V(0.3 * s, 0.32, 0);
    bone(hip, knee, 0.19, suit, root);
    bone(knee, ankle, 0.17, suit, root);
    band(hip, knee, 0.55, 0.19, 0.014, dark, root);
    box(0.24, 0.2, 0.12, 0.05, dark, root, V(0.27 * s, 0.68, 0.17));
    box(0.14, 0.022, 0.02, 0.008, accent, root, V(0.27 * s, 0.68, 0.235));
    band(knee, ankle, 0.85, 0.185, 0.035, metal, root);
    // boot
    box(0.38, 0.24, 0.52, 0.11, shell, root, V(0.31 * s, 0.18, 0.08));
    box(0.41, 0.1, 0.56, 0.045, rubber, root, V(0.31 * s, 0.05, 0.08));
    box(0.415, 0.018, 0.565, 0.008, accent, root, V(0.31 * s, 0.085, 0.08));
    for (let i = 0; i < 3; i++) box(0.2, 0.025, 0.04, 0.01, dark, root, V(0.31 * s, 0.305, 0.06 + i * 0.075));
  }

  // --- hips and belt ---
  box(0.72, 0.28, 0.46, 0.13, suit, root, V(0, 1.06, 0));
  box(0.76, 0.11, 0.5, 0.04, dark, root, V(0, 1.18, 0));
  box(0.17, 0.12, 0.06, 0.02, gold, root, V(0, 1.18, 0.26));
  for (const s of [-1, 1]) box(0.15, 0.17, 0.12, 0.04, dark, root, V(0.27 * s, 1.08, 0.24));

  // --- torso ---
  const torso = mesh(new THREE.CapsuleGeometry(0.38, 0.22, 10, 40), suit, root, V(0, 1.47, 0));
  torso.scale.set(1.12, 1, 0.8);
  // chest unit
  box(0.46, 0.3, 0.14, 0.05, dark, root, V(0, 1.5, 0.3));
  box(0.26, 0.09, 0.02, 0.008, accent, root, V(-0.05, 1.55, 0.375));
  [0xff2e45, 0xffc21a, 0xe8ecef].forEach((c, i) =>
    mesh(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 }), root, V(-0.14 + i * 0.075, 1.425, 0.37)),
  );
  const dial = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 24), metal, root, V(0.14, 1.52, 0.38));
  dial.rotation.x = Math.PI / 2;
  // shoulder straps
  for (const s of [-1, 1]) hose([V(0.28 * s, 1.82, 0.12), V(0.3 * s, 1.62, 0.3), V(0.3 * s, 1.36, 0.28), V(0.26 * s, 1.22, 0.24)], 0.033, dark, root);
  // patches
  const bp = mesh(new THREE.PlaneGeometry(0.19, 0.095), new THREE.MeshStandardMaterial({ map: patch("BP"), transparent: true }), root, V(0.21, 1.695, 0.33));
  bp.rotation.set(-0.18, 0.38, 0);

  // --- backpack ---
  box(0.82, 0.86, 0.34, 0.12, shell, root, V(0, 1.55, -0.4));
  box(0.66, 0.6, 0.06, 0.03, dark, root, V(0, 1.55, -0.59));
  for (const s of [-1, 1]) {
    const tank = mesh(new THREE.CapsuleGeometry(0.11, 0.5, 8, 24), metal, root, V(0.46 * s, 1.55, -0.42));
    band(V(tank.position.x, 1.3, -0.42), V(tank.position.x, 1.8, -0.42), 0.5, 0.113, 0.012, accent, root);
    mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.14, 24), dark, root, V(0.24 * s, 1.06, -0.45));
    hose([V(0.34 * s, 1.3, -0.3), V(0.52 * s, 1.24, 0.02), V(0.38 * s, 1.33, 0.29), V(0.21 * s, 1.43, 0.36)], 0.03, metal, root);
  }
  hose([V(0.3, 1.9, -0.45), V(0.42, 2.25, -0.45), V(0.56, 2.62, -0.4)], 0.014, metal, root);
  mesh(new THREE.SphereGeometry(0.035, 16, 12), accent, root, V(0.56, 2.62, -0.4));

  // --- thrusters (energy boost only) ---
  const jets = new THREE.Group();
  const flame = new THREE.MeshBasicMaterial({ color: 0x8dff6a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const s of [-1, 1]) {
    const f = mesh(new THREE.ConeGeometry(0.09, 0.55, 20, 1, true), flame, jets, V(0.24 * s, 0.72, -0.45));
    f.rotation.x = Math.PI;
  }
  root.add(jets);

  // --- arms ---
  const arm = (s: number) => {
    const g = new THREE.Group();
    g.position.set(0.47 * s, 1.72, 0);
    const shoulder = V(0, 0, 0);
    const elbow = V(0.2 * s, -0.32, 0.02);
    const wrist = V(0.25 * s, -0.63, 0.14);
    mesh(new THREE.SphereGeometry(0.2, 32, 24), shell, g);
    band(shoulder, elbow, 0.2, 0.19, 0.022, dark, g);
    bone(shoulder, elbow, 0.145, suit, g);
    bone(elbow, wrist, 0.135, suit, g);
    for (let i = -1; i <= 1; i++) band(shoulder, wrist, 0.5 + i * 0.055, 0.15, 0.018, suit, g);
    band(elbow, wrist, 0.78, 0.15, 0.036, metal, g);
    band(elbow, wrist, 0.62, 0.142, 0.011, accent, g);
    // glove: palm, four fingers and a thumb
    const palm = V(0.265 * s, -0.75, 0.17);
    box(0.19, 0.18, 0.13, 0.055, dark, g, palm);
    for (let i = 0; i < 4; i++) {
      const x = palm.x + (i - 1.5) * 0.045;
      bone(V(x, palm.y - 0.08, palm.z), V(x, palm.y - 0.15, palm.z + 0.04), 0.022, rubber, g);
    }
    bone(V(palm.x - 0.1 * s, palm.y + 0.01, palm.z + 0.03), V(palm.x - 0.13 * s, palm.y - 0.07, palm.z + 0.07), 0.028, rubber, g);
    root.add(g);
    return g;
  };
  const armL = arm(-1);
  const armR = arm(1);

  // --- neck ring ---
  const ring = mesh(new THREE.TorusGeometry(0.34, 0.065, 20, 64), metal, root, V(0, 1.9, 0));
  ring.rotation.x = Math.PI / 2;
  const trim = mesh(new THREE.TorusGeometry(0.385, 0.012, 10, 64), accent, root, V(0, 1.9, 0));
  trim.rotation.x = Math.PI / 2;

  // --- helmet ---
  const head = new THREE.Group();
  head.position.set(0, 1.9, 0);
  const c = V(0, 0.47, 0);
  mesh(new THREE.SphereGeometry(0.53, 64, 48), shell, head, c);
  // The visor: a slightly larger cap of the sphere, facing forward (+z).
  const cap = (radius: number, w: number, h: number) => new THREE.SphereGeometry(radius, 64, 40, Math.PI / 2 - w / 2, w, Math.PI / 2 - h / 2, h);
  mesh(cap(0.542, 2.1, 1.35), visor, head, c);
  // gold frame round the visor
  const edge: THREE.Vector3[] = [];
  const on = (phi: number, theta: number) =>
    V(-0.545 * Math.cos(phi) * Math.sin(theta), 0.545 * Math.cos(theta), 0.545 * Math.sin(phi) * Math.sin(theta)).add(c);
  const [p0, p1, t0, t1] = [Math.PI / 2 - 1.05, Math.PI / 2 + 1.05, Math.PI / 2 - 0.675, Math.PI / 2 + 0.675];
  for (let i = 0; i < 16; i++) edge.push(on(p0 + ((p1 - p0) * i) / 16, t0));
  for (let i = 0; i < 16; i++) edge.push(on(p1, t0 + ((t1 - t0) * i) / 16));
  for (let i = 0; i < 16; i++) edge.push(on(p1 - ((p1 - p0) * i) / 16, t1));
  for (let i = 0; i < 16; i++) edge.push(on(p0, t1 - ((t1 - t0) * i) / 16));
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 200, 0.028, 12, true), gold, head);
  // ear units, crest and lamp
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 40), dark, head, V(0.53 * s, 0.47, -0.02));
    ear.rotation.z = Math.PI / 2;
    const glow = mesh(new THREE.TorusGeometry(0.1, 0.016, 10, 40), accent, head, V(0.585 * s, 0.47, -0.02));
    glow.rotation.y = Math.PI / 2;
    const hub = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 24), metal, head, V(0.59 * s, 0.47, -0.02));
    hub.rotation.z = Math.PI / 2;
  }
  const crest = mesh(new THREE.TorusGeometry(0.535, 0.028, 10, 64, Math.PI), dark, head, c);
  crest.rotation.y = Math.PI / 2;
  box(0.19, 0.07, 0.12, 0.025, dark, head, V(0, 0.93, 0.29)).rotation.x = 0.55;
  box(0.11, 0.022, 0.02, 0.008, accent, head, V(0, 0.938, 0.353)).rotation.x = 0.55;

  const crackPoints = [
    [1.95, 1.05], [1.82, 1.3], [1.9, 1.36], [1.68, 1.62], [1.82, 1.3], [2.05, 1.38],
  ].map(([phi, theta]) => on(phi, theta).sub(c).multiplyScalar(1.004).add(c));
  const crack = new THREE.Line(new THREE.BufferGeometry().setFromPoints(crackPoints), new THREE.LineBasicMaterial({ color: 0xffffff }));
  head.add(crack);
  root.add(head);

  return { root, head, armL, armR, jets, crack, accent, visor };
}
