import * as THREE from 'three';
import type { BodyZone } from '@/lib/ctcae';
import { buildFigure, disposeScene } from './figure';

const SPOTS: [BodyZone, number, number, number, number][] = [
  ['face', 0, 1.57, 0.27, 0.085],
  ['jaw', 0, 1.385, 0.25, 0.07],
  ['throat', 0, 1.24, 0.27, 0.075],
  ['hands', -0.49, 0.62, 0.1, 0.11],
  ['hands', 0.49, 0.62, 0.1, 0.11],
  ['feet', -0.17, 0.14, 0.2, 0.11],
  ['feet', 0.17, 0.14, 0.2, 0.11],
];

export interface BodyScene {
  select: (zones: BodyZone[]) => void;
  dispose: () => void;
}

/** Tap a spot to pick it, drag to turn. Draws only when something changes. */
export function createBodyScene(host: HTMLElement, onPick: (z: BodyZone) => void): BodyScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y';
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#AFC9D5', 2.4));
  const key = new THREE.DirectionalLight('#FFFFFF', 1.8);
  key.position.set(-2, 4, 4);
  scene.add(key);

  const person = buildFigure();
  person.scarf.visible = false;
  person.mittens.visible = false;
  scene.add(person.root);
  const spots = SPOTS.map(([zone, x, y, z, r]) => {
    const spot = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.SphereGeometry(r * 1.22, 24, 24), new THREE.MeshBasicMaterial({ color: '#12577F', side: THREE.BackSide }));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 24), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
    spot.add(ring, ball);
    spot.position.set(x, y, z);
    // Flattened discs stay tappable without hiding the figure.
    spot.scale.z = 0.35;
    spot.userData.zone = zone;
    person.root.add(spot);
    return { zone, spot, ball };
  });

  let turn = -0.15;
  const draw = () => {
    person.root.rotation.y = turn;
    renderer.render(scene, camera);
  };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 1.1, Math.max(5, 3.1 / camera.aspect));
    camera.lookAt(0, 0.98, 0);
    camera.updateProjectionMatrix();
    draw();
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);

  let start: { x: number; turn: number; moved: boolean } | null = null;
  const el = renderer.domElement;
  const down = (e: PointerEvent) => { start = { x: e.clientX, turn, moved: false }; };
  const move = (e: PointerEvent) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 6) start.moved = true;
    if (!start.moved) return;
    turn = Math.max(-0.9, Math.min(0.9, start.turn + dx * 0.01));
    draw();
  };
  const up = (e: PointerEvent) => {
    const tapped = start && !start.moved;
    start = null;
    if (!tapped || e.target !== el) return;
    // Nearest spot within a finger's width, so small areas are still easy to hit.
    const box = el.getBoundingClientRect();
    let best: BodyZone | null = null;
    let near = 26;
    for (const { zone, spot } of spots) {
      const p = spot.getWorldPosition(new THREE.Vector3()).project(camera);
      const d = Math.hypot(((p.x + 1) / 2) * box.width + box.left - e.clientX, ((1 - p.y) / 2) * box.height + box.top - e.clientY);
      if (d < near) { near = d; best = zone; }
    }
    if (best) onPick(best);
  };
  const cancel = () => { start = null; };
  el.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  resize();

  return {
    select: (zones) => {
      spots.forEach(({ zone, ball }) => (ball.material as THREE.MeshBasicMaterial).color.set(zones.includes(zone) ? '#1F9BE0' : '#FFFFFF'));
      draw();
    },
    dispose: () => {
      sizes.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      disposeScene(scene, renderer);
    },
  };
}
