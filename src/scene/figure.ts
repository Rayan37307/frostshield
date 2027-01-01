import * as THREE from 'three';

const mat = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });

export interface Figure {
  root: THREE.Group;
  upper: THREE.Group;
  scarf: THREE.Group;
  tail: THREE.Group;
  mittens: THREE.Group;
}

/** Toy-like patient made from simple shapes, about 2 units tall, standing on y = 0. */
export function buildFigure(): Figure {
  const root = new THREE.Group();
  const upper = new THREE.Group();
  root.add(upper);

  const coat = mat('#3C93BF');
  const trim = mat('#F3E6D6', 0.95);
  const skin = mat('#C98F6B', 0.7);
  const dark = mat('#1A3A4A');
  const warm = mat('#F0813A', 0.95);
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  for (const side of [-1, 1]) {
    add(root, new THREE.CapsuleGeometry(0.115, 0.34, 6, 16), dark, side * 0.15, 0.36, 0);
    const boot = add(root, new THREE.CapsuleGeometry(0.125, 0.12, 6, 16), mat('#6B4A3A'), side * 0.15, 0.13, 0.05);
    boot.rotation.x = Math.PI / 2;
  }

  // Coat: one smooth turned shape, flaring at the hem.
  const profile = [[0, 0.5], [0.36, 0.5], [0.385, 0.56], [0.36, 0.75], [0.31, 1.0], [0.27, 1.18], [0.18, 1.3], [0, 1.33]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  add(upper, new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(40), 40), coat);
  add(upper, new THREE.TorusGeometry(0.365, 0.045, 12, 40), trim, 0, 0.54, 0).rotation.x = Math.PI / 2;
  for (const y of [0.74, 0.9, 1.06]) add(upper, new THREE.SphereGeometry(0.026, 12, 12), trim, 0, y, 0.385 - (y - 0.6) * 0.16);

  const mittens = new THREE.Group();
  upper.add(mittens);
  for (const side of [-1, 1]) {
    const arm = add(upper, new THREE.CapsuleGeometry(0.095, 0.42, 6, 16), coat, side * 0.37, 0.98, 0.03);
    arm.rotation.z = side * 0.3;
    add(upper, new THREE.TorusGeometry(0.085, 0.032, 10, 24), trim, side * 0.455, 0.72, 0.03).rotation.set(Math.PI / 2, side * 0.3, 0);
    add(upper, new THREE.SphereGeometry(0.08, 20, 20), skin, side * 0.478, 0.64, 0.035);
    const mitten = add(mittens, new THREE.SphereGeometry(0.112, 24, 24), warm, side * 0.482, 0.63, 0.035);
    mitten.scale.set(0.9, 1.15, 0.95);
    add(mittens, new THREE.SphereGeometry(0.046, 16, 16), warm, side * 0.4, 0.66, 0.1);
  }

  const head = add(upper, new THREE.SphereGeometry(0.265, 40, 40), skin, 0, 1.54, 0);
  head.scale.set(1, 1.04, 0.97);
  for (const side of [-1, 1]) {
    add(upper, new THREE.SphereGeometry(0.024, 12, 12), dark, side * 0.09, 1.55, 0.248);
    add(upper, new THREE.SphereGeometry(0.036, 12, 12), mat('#D9785C'), side * 0.155, 1.475, 0.2).scale.z = 0.4;
  }
  const smile = add(upper, new THREE.TorusGeometry(0.045, 0.009, 8, 20, Math.PI), dark, 0, 1.475, 0.252);
  smile.rotation.z = Math.PI;

  // A knitted hat always: many people lose hair during chemotherapy.
  add(upper, new THREE.SphereGeometry(0.285, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.46), trim, 0, 1.585, -0.01);
  add(upper, new THREE.TorusGeometry(0.272, 0.05, 14, 44), mat('#FFFFFF', 1), 0, 1.625, -0.01).rotation.x = Math.PI / 2 - 0.08;
  add(upper, new THREE.SphereGeometry(0.085, 20, 20), mat('#FFFFFF', 1), 0, 1.9, -0.02);

  const scarf = new THREE.Group();
  upper.add(scarf);
  add(scarf, new THREE.TorusGeometry(0.2, 0.088, 16, 44), warm, 0, 1.315, 0.01).rotation.x = Math.PI / 2;
  add(scarf, new THREE.TorusGeometry(0.205, 0.075, 16, 44), warm, 0, 1.415, 0.025).rotation.x = Math.PI / 2 - 0.12;
  const tail = new THREE.Group();
  tail.position.set(0.15, 1.3, 0.2);
  scarf.add(tail);
  const strip = add(tail, new THREE.CapsuleGeometry(0.075, 0.34, 6, 16), warm, 0.02, -0.2, 0.06);
  strip.scale.z = 0.45;
  strip.rotation.x = -0.12;
  add(tail, new THREE.BoxGeometry(0.15, 0.03, 0.075), trim, 0.02, -0.34, 0.08);

  return { root, upper, scarf, tail, mittens };
}

/** Frees GPU memory. React mounts and unmounts these scenes as people move around. */
export function disposeScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const m = mesh.material;
    if (Array.isArray(m)) m.forEach((i) => i.dispose());
    else m?.dispose();
  });
  renderer.dispose();
  renderer.forceContextLoss();
  renderer.domElement.remove();
}

