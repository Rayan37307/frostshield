import * as THREE from 'three';
import { buildFigure, disposeScene } from './figure';

export interface ShieldState {
  /** 0 = far below the cold line, 1 = at or above it. */
  warmth: number;
  covered: boolean;
  /** Feels-like temperature. Snow only falls in the scene when it is cold. */
  feels: number;
  /** km/h */
  wind: number;
}

export interface ShieldScene {
  update: (s: ShieldState) => void;
  setMoving: (on: boolean) => void;
  dispose: () => void;
}

const EMBER = new THREE.Color('#FFB070');
const ICE = new THREE.Color('#8FD0F2');

function addLandscape(scene: THREE.Scene) {
  const snow = new THREE.MeshStandardMaterial({ color: '#E8F3F8', roughness: 1 });
  const profile = [[0, 0], [1.2, -0.005], [2.15, -0.05], [2.45, -0.16], [2.5, -0.3], [2.3, -0.42]].map(([x, y]) => new THREE.Vector2(x, y));
  const top = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(40), 72), snow);
  top.receiveShadow = true;
  // A lathe drawn from the centre outwards faces down, so draw both sides.
  snow.side = THREE.DoubleSide;
  scene.add(top);
  const under = new THREE.Mesh(
    new THREE.ConeGeometry(2.33, 1.25, 9, 3),
    new THREE.MeshStandardMaterial({ color: '#2C6A87', roughness: 0.9, flatShading: true })
  );
  under.rotation.x = Math.PI;
  under.position.y = -1.0;
  const p = under.geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const wobble = 1 + 0.09 * Math.sin(p.getX(i) * 7 + p.getZ(i) * 5);
    p.setX(i, p.getX(i) * wobble);
    p.setZ(i, p.getZ(i) * wobble);
  }
  under.geometry.computeVertexNormals();
  scene.add(under);

  const bark = new THREE.MeshStandardMaterial({ color: '#5B4438', roughness: 1 });
  const pine = new THREE.MeshStandardMaterial({ color: '#1F6170', roughness: 1, flatShading: true });
  const cap = new THREE.MeshStandardMaterial({ color: '#F4FAFD', roughness: 1, flatShading: true });
  for (const [x, z, s] of [[-1.75, -0.85, 1.15], [-1.2, -1.6, 0.85], [1.15, -1.7, 1.05], [-2.05, 0.15, 0.6]]) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 8), bark);
    trunk.position.y = 0.12;
    tree.add(trunk);
    [[0.5, 0.62, 0.5], [0.4, 0.54, 0.86], [0.28, 0.46, 1.19]].forEach(([r, h, y], i) => {
      const layer = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), pine);
      layer.position.y = y;
      layer.rotation.y = i;
      layer.castShadow = true;
      const white = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h * 0.56, 9), cap);
      white.position.y = y + h * 0.235;
      white.rotation.y = i;
      tree.add(layer, white);
    });
    tree.position.set(x, -0.05, z);
    tree.scale.setScalar(s);
    scene.add(tree);
  }

  const iron = new THREE.MeshStandardMaterial({ color: '#12303F', roughness: 0.5, metalness: 0.4 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.3, 12), iron);
  post.position.set(1.72, 1.1, -0.55);
  post.castShadow = true;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), iron);
  hood.position.set(1.72, 2.5, -0.55);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 20), new THREE.MeshBasicMaterial({ color: '#FFD9A8' }));
  bulb.position.set(1.72, 2.33, -0.55);
  const lamp = new THREE.PointLight('#FFB36B', 9, 6, 1.7);
  lamp.position.copy(bulb.position);
  scene.add(post, hood, bulb, lamp);
}

/** Warm where you look across it, clear where you look through it. */
function makeShield() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { color: { value: EMBER.clone() }, strength: { value: 0.8 }, time: { value: 0 } },
      vertexShader: `
        varying vec3 vNormalView; varying vec3 vToEye; varying vec3 vPos;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vToEye = normalize(-mv.xyz);
          vPos = position;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 color; uniform float strength; uniform float time;
        varying vec3 vNormalView; varying vec3 vToEye; varying vec3 vPos;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vToEye))), 2.6);
          float drift = 0.86 + 0.14 * sin(vPos.y * 9.0 + vPos.x * 4.0 + time * 0.9);
          gl_FragColor = vec4(color, (rim * 0.95 + 0.045) * strength * drift);
        }`,
    })
  );
}

const MAX_FLAKES = 900;
const CENTRE = new THREE.Vector3(0, 0.85, 0);

export function createShieldScene(host: HTMLElement, first: ShieldState, moving: boolean): ShieldScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight('#BFE3F7', '#2B5468', 1.5));
  const moon = new THREE.DirectionalLight('#DDF0FF', 2.1);
  moon.position.set(-3, 5.5, 4);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  moon.shadow.radius = 5;
  moon.shadow.bias = -0.0008;
  scene.add(moon);
  const glow = new THREE.PointLight('#FF9A52', 4, 5, 1.6);
  glow.position.set(0.5, 1.1, 1.3);
  scene.add(glow);

  addLandscape(scene);
  const person = buildFigure();
  person.root.rotation.y = -0.22;
  scene.add(person.root);
  const shield = makeShield();
  shield.position.copy(CENTRE);
  scene.add(shield);
  const shieldMat = shield.material as THREE.ShaderMaterial;

  // Snow
  const flakes = new Float32Array(MAX_FLAKES * 3);
  const seeds = new Float32Array(MAX_FLAKES);
  for (let i = 0; i < MAX_FLAKES; i += 1) {
    flakes[i * 3] = (Math.random() - 0.5) * 9;
    flakes[i * 3 + 1] = Math.random() * 6 - 1.6;
    flakes[i * 3 + 2] = (Math.random() - 0.5) * 7;
    seeds[i] = Math.random();
  }
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  snowGeometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const snow = new THREE.Points(
    snowGeometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { scale: { value: 1 } },
      vertexShader: `
        attribute float seed; uniform float scale; varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = scale * (0.55 + seed * 0.9) / -mv.z;
          vAlpha = smoothstep(-1.6, -0.4, position.y) * (1.0 - smoothstep(3.2, 4.4, position.y))
                 * (1.0 - smoothstep(3.0, 4.5, abs(position.x))) * (0.45 + seed * 0.5);
        }`,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(1.0, 1.0, 1.0, vAlpha * smoothstep(0.5, 0.15, d));
        }`,
    })
  );
  snow.frustumCulled = false;
  scene.add(snow);

  let target = first;
  const now = { radius: 0, tint: 0, cover: 0, flakes: 0 };
  const goal = () => ({
    radius: 1.22 + target.warmth * 0.78,
    tint: target.warmth,
    cover: target.covered ? 1 : 0,
    flakes: target.feels > 7 ? 0 : 260 + (1 - target.warmth) * 640,
  });
  Object.assign(now, goal());

  const pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let time = 0;
  let last = 0;
  let frame = 0;
  let running = moving;
  let visible = true;

  const draw = (dt: number) => {
    time += dt;
    const g = goal();
    const ease = dt ? 1 - Math.exp(-dt * 2.6) : 1;
    (Object.keys(now) as (keyof typeof now)[]).forEach((k) => { now[k] += (g[k] - now[k]) * ease; });

    shield.scale.setScalar(now.radius * (1 + Math.sin(time * 1.1) * 0.008));
    shieldMat.uniforms.time.value = time;
    shieldMat.uniforms.strength.value = 0.62 + now.tint * 0.5;
    shieldMat.uniforms.color.value.copy(ICE).lerp(EMBER, 0.55 + now.tint * 0.45);
    glow.intensity = 1.6 + now.tint * 5;

    const cover = Math.max(0.001, now.cover);
    person.scarf.scale.setScalar(cover);
    person.scarf.position.y = (1 - cover) * 1.36;
    person.scarf.visible = cover > 0.02;
    person.mittens.visible = now.cover > 0.5;
    const shiver = now.tint < 0.25 && now.cover < 0.5 ? Math.sin(time * 26) * 0.006 : 0;
    person.upper.position.set(shiver, Math.sin(time * 1.7) * 0.008, 0);
    const gust = Math.min(1, target.wind / 40);
    person.tail.rotation.z = 0.12 + gust * 0.5 + Math.sin(time * (1.6 + gust * 3)) * (0.05 + gust * 0.16);

    snowGeometry.setDrawRange(0, Math.round(now.flakes));
    if (dt) {
      const r = now.radius + 0.04;
      for (let i = 0; i < now.flakes; i += 1) {
        const k = i * 3;
        flakes[k] += dt * (0.12 + gust * 1.9) + Math.sin(time * 0.8 + seeds[i] * 40) * dt * 0.16;
        flakes[k + 1] -= dt * (0.38 + seeds[i] * 0.42);
        flakes[k + 2] += Math.cos(time * 0.6 + seeds[i] * 30) * dt * 0.1;
        if (flakes[k + 1] < -1.6) flakes[k + 1] = 4.4;
        if (flakes[k] > 4.5) flakes[k] = -4.5;
        // Snow slides round the shield and never lands on the patient.
        const dx = flakes[k] - CENTRE.x;
        const dy = flakes[k + 1] - CENTRE.y;
        const dz = flakes[k + 2] - CENTRE.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < r && d > 0.001) {
          flakes[k] = CENTRE.x + (dx / d) * r;
          flakes[k + 1] = CENTRE.y + (dy / d) * r;
          flakes[k + 2] = CENTRE.z + (dz / d) * r;
        }
      }
      snowGeometry.attributes.position.needsUpdate = true;
    }

    look.x += (pointer.x - look.x) * (dt ? 0.05 : 1);
    look.y += (pointer.y - look.y) * (dt ? 0.05 : 1);
    const angle = look.x * 0.32 + Math.sin(time * 0.16) * 0.1;
    const distance = camera.userData.distance as number;
    camera.position.set(Math.sin(angle) * distance, 2.0 - look.y * 0.5, Math.cos(angle) * distance);
    camera.lookAt(0, 0.72, 0);
    renderer.render(scene, camera);
  };

  const tick = (t: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    draw(dt);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    if (running && visible && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole island in view on narrow screens.
    camera.userData.distance = Math.max(8.6, 10.4 / camera.aspect);
    camera.updateProjectionMatrix();
    (snow.material as THREE.ShaderMaterial).uniforms.scale.value = h * renderer.getPixelRatio() * 0.085;
    draw(0);
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
  seen.observe(host);
  const onPointer = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', sync);
  resize();
  sync();

  return {
    update: (s) => { target = s; if (!running) draw(0); },
    setMoving: (on) => { running = on; sync(); if (!on) draw(0); },
    dispose: () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', sync);
      disposeScene(scene, renderer);
    },
  };
}
