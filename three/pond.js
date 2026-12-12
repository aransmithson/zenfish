import * as THREE from 'three';
import { createPondAudio } from './sound.js';
import { createWakeField } from './wakes.js';
import { createRainField } from './rain.js';

const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
const wakeField = createWakeField(scene);
const rainField = createRainField(scene);
const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 260);
camera.position.z = 120;
const clock = { time: 0, previous: performance.now() };
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const random = THREE.MathUtils.randFloat;
const turn = Math.PI * 2;
const sphere = new THREE.SphereGeometry(1, 18, 12);
const disk = new THREE.CircleGeometry(1, 40);
const ring = new THREE.RingGeometry(.976, 1, 64);
const hemisphere = new THREE.HemisphereLight(0xf5ffef, 0x597c83, 2.1);
const light = new THREE.DirectionalLight(0xffe9c1, 2.15);
light.position.set(-140, 230, 180);
scene.add(hemisphere, light);

let width = 1;
let height = 1;
const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 }, size: { value: new THREE.Vector2() }, rain: { value: 0 } },
  vertexShader: `
    varying vec2 uvWater;
    void main() {
      uvWater = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float time;
    uniform float rain;
    uniform vec2 size;
    varying vec2 uvWater;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 s = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), s.x),
                 mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), s.x), s.y);
    }
    void main() {
      vec2 xy = uvWater * size;
      vec2 p = xy * .012;
      vec2 flow = vec2(time * .13, -time * .10);
      vec2 warp = vec2(noise(p + flow), noise(p.yx - flow));
      float grain = noise(xy * .026 + warp) * .55 + noise(xy * .083) * .27 + hash(xy) * .18;
      float pool = noise(xy * .004 + warp * .45);
      float basin = smoothstep(.18,.85,uvWater.y + .24 * (noise(uvWater * 3.0) - .5));
      float sunlight = exp(-3.2 * length((uvWater - vec2(.25,.84)) * vec2(.87,1.0)));
      vec3 color = mix(vec3(.004,.018,.031), vec3(.016,.121,.106), basin * .53 + pool * .24 + sunlight * .23);
      color *= .74 + grain * (.32 + basin * .24);
      float waves = sin(p.x * 1.9 + p.y * 2.0 + warp.x * 6.0 + time * .39)
                  + sin(p.x * 2.7 - p.y * 1.1 + warp.y * 6.2 - time * .29);
      float caustics = 1.0 - smoothstep(.017,.14 + .13 * (1.0 - basin),abs(waves - .08));
      color += vec3(.10,.25,.19) * caustics * pow(sunlight, 1.34) * (.07 + .24 * basin);
      color += vec3(.024,.057,.043) * sunlight * basin * (.35 + .65 * pool);
      color *= 1.0 - .56 * smoothstep(.34,.76,length((uvWater - .5) * vec2(.8,1.0)));
      color = mix(color, color * vec3(.74,.82,.89) + vec3(.006,.010,.015) * basin, rain);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`
}));
water.position.z = -48;
scene.add(water);

function resize() {
  const previousWidth = width;
  const previousHeight = height;
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  if (width !== previousWidth || height !== previousHeight) {
    wakeField.clear();
    rainField.clear();
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  camera.right = width;
  camera.bottom = -height;
  camera.updateProjectionMatrix();
  water.position.set(width / 2, -height / 2, -48);
  water.scale.set(width, height, 1);
  water.material.uniforms.size.value.set(width, height);
  for (const item of [...fish, ...flowers, ...food, ...ripples, ...scares]) {
    item.x *= width / previousWidth;
    item.y *= height / previousHeight;
  }
}

function ellipsoid(parent, material, x, y, z, sx, sy, sz) {
  const mesh = new THREE.Mesh(sphere, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

const fish = [];
const flowers = [];
const food = [];
const ripples = [];
const scares = [];
const fishColors = [
  { ivory: 0xffecd9, pigment: 0xc32d18, amount: 1 },
  { ivory: 0xf0b645, pigment: 0xce7626, amount: .35 },
  { ivory: 0xe1e4df, pigment: 0x2a3337, amount: 1 },
  { ivory: 0xfce8cc, pigment: 0xeb6b2a, amount: 1 },
  { ivory: 0xc84b2b, pigment: 0x74251d, amount: .62 },
  { ivory: 0xfff3de, pigment: 0xa92520, amount: 1 }
];
const eye = new THREE.MeshStandardMaterial({ color: 0x172525, roughness: .35 });
const pellet = new THREE.MeshStandardMaterial({ color: 0xe7ae52, roughness: .6 });
const flowerCore = new THREE.MeshStandardMaterial({ color: 0xd69842, roughness: .68 });
const leafMaterials = [0x49694a, 0x526d37, 0x315b4a, 0x697747].map(color =>
  new THREE.MeshStandardMaterial({ color, roughness: .64, vertexColors: true }));
const lilyBeds = [
  [.17, .29], [.79, .22], [.13, .66], [.83, .61], [.54, .83]
];
const shadowMaterial = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `
    varying vec2 point;
    void main() {
      point = uv * 2.0 - 1.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec2 point;
    void main() {
      gl_FragColor = vec4(.003,.018,.019,.48 * (1.0 - smoothstep(.1,1.0,length(point))));
    }`
});

function makeFinShape(outline) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  outline(shape);
  return shape;
}

const pectoralFin = new THREE.ShapeGeometry(makeFinShape(shape => {
  shape.bezierCurveTo(-1, 4, -6, 11, -12, 9);
  shape.bezierCurveTo(-15, 7, -10, 3, 0, 0);
}), 10);
const tailOutline = makeFinShape(shape => {
  shape.bezierCurveTo(-6, 1, -11, 7, -18, 7);
  shape.bezierCurveTo(-17, 4, -15, 2, -13, 0);
  shape.bezierCurveTo(-15, -2, -17, -4, -18, -7);
  shape.bezierCurveTo(-11, -7, -6, -1, 0, 0);
});
// Fish swim in the XY plane. The tail's lobes run up and down in XZ,
// with just enough thickness to read from the overhead camera.
const tailFin = new THREE.ExtrudeGeometry(tailOutline, {
  depth: .7, bevelSize: .25, bevelThickness: .30, bevelSegments: 2, curveSegments: 10
}).translate(0, 0, -.35).rotateX(Math.PI / 2);

function makeKoiBody(pattern) {
  const geometry = new THREE.SphereGeometry(1, 64, 28);
  const positions = geometry.attributes.position;
  const base = new THREE.Color(pattern.ivory);
  const accent = new THREE.Color(pattern.pigment);
  const tint = new THREE.Color();
  const colors = [];
  const spots = [.65, .18, -.33, -.69].map(x => ({
    x: x + random(-.10, .10), y: random(-.6, .6), length: random(.14, .30), width: random(.40, .85)
  }));
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const outline = Math.sin(x * 31 + y * 8) * .11 + Math.cos(y * 17 - z * 3) * .09;
    let coverage = 0;
    for (const spot of spots) {
      const dx = (x - spot.x) / spot.length;
      const dy = (y - spot.y) / spot.width;
      coverage = Math.max(coverage, 1 - THREE.MathUtils.smoothstep(dx * dx + dy * dy + outline, .78, 1.1));
    }
    const taper = .86 + x * .43;
    tint.copy(base).lerp(accent, coverage * pattern.amount * THREE.MathUtils.smoothstep(z, -.8, .12));
    tint.multiplyScalar(.94 + .06 * Math.cos(x * 52 + Math.sin(y * 12) * 1.4));
    colors.push(tint.r, tint.g, tint.b);
    positions.setXYZ(i, x * 20, y * 7.8 * taper, z * 5.6 * taper);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function shadeKoiDepth(shader, depth) {
  shader.uniforms.waterDepth = depth;
  shader.fragmentShader = 'uniform float waterDepth;\n' + shader.fragmentShader
    .replace('#include <opaque_fragment>', `
      outgoingLight = mix(outgoingLight, vec3(.014,.075,.080), waterDepth * .39);
      #include <opaque_fragment>
    `);
}

function createFish(index) {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(disk, shadowMaterial);
  scene.add(group, shadow);
  const pattern = fishColors[index % fishColors.length];
  const phase = random(0, turn);
  const bend = { value: 0 };
  const depth = { value: 0 };
  const bodyMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 });
  bodyMaterial.onBeforeCompile = shader => {
    shader.uniforms.bend = bend;
    shader.vertexShader = 'uniform float bend;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        float rear = max(0.0, (4.0 - position.x) / 24.0);
        objectNormal.x += objectNormal.y * bend * rear / 12.0;
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        transformed.y += bend * rear * rear;
      `);
    shadeKoiDepth(shader, depth);
  };
  group.add(new THREE.Mesh(makeKoiBody(pattern), bodyMaterial));
  const fin = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pattern.ivory).lerp(new THREE.Color(pattern.pigment), .24),
    roughness: .55, side: THREE.DoubleSide, transparent: true, opacity: .83, depthWrite: false
  });
  fin.onBeforeCompile = shader => shadeKoiDepth(shader, depth);
  const fins = [-1, 1].map(side => {
    ellipsoid(group, eye, 14.5, side * 4.7, 4.1, 1.15, .91, .73);
    const wing = new THREE.Mesh(pectoralFin, fin);
    wing.position.set(7, side * 5, -.5);
    wing.scale.y = side;
    group.add(wing);
    return wing;
  });
  const tail = new THREE.Mesh(tailFin, fin);
  tail.position.x = -17;
  group.add(tail);
  const scale = random(.71, 1.27);
  group.scale.setScalar(scale);
  shadow.scale.set(36 * scale, 13 * scale, 1);
  return {
    group, shadow, tail, fins, bend, depth, scale, phase, depthPhase: phase, heading: -phase,
    wakeDelay: random(0, .5), speed: random(35, 59), boost: 1,
    x: random(0, width), y: random(0, height),
    vx: Math.cos(phase) * 45, vy: Math.sin(phase) * 45
  };
}

function makeLilyPad() {
  const positions = [0, 0, -.055];
  const colors = [.69, .75, .58];
  const indices = [];
  for (let i = 0; i <= 50; i++) {
    const angle = .25 + i / 50 * (turn - .5);
    const radius = 1 + .025 * Math.sin(9 * angle) + .014 * Math.sin(17 * angle);
    positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, .018 * Math.sin(6 * angle));
    const color = .80 + .13 * Math.cos(4 * angle) + .04 * Math.sin(13 * angle);
    colors.push(color, color, color * .89);
    if (i > 0) indices.push(0, i, i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const lilyPad = makeLilyPad();
const petals = [
  [0xca5d80, 0xf8b9cb], [0xdbc2b4, 0xfff2d7], [0xa4446b, 0xe68bab], [0xd77877, 0xffc5aa]
].map(pair => pair.map(color => new THREE.MeshStandardMaterial({ color, roughness: .65 })));
const bedOffsets = [[0, 0], [-37, -25], [44, -11], [20, 41]];

function createFlower(index) {
  const group = new THREE.Group();
  const bed = Math.floor(index / bedOffsets.length);
  const member = index % bedOffsets.length;
  const scale = random(.64, 1.06) * (member === 0 ? 1.22 : 1);
  const [outer, inner] = petals[(bed + member * 2) % petals.length];
  const count = member % 2 ? 7 : 9;
  for (let i = 0; i < count; i++) {
    const angle = i * turn / count;
    const petal = ellipsoid(group, outer, Math.cos(angle) * 9, Math.sin(angle) * 9, 0, 8, 3.9, 1.9);
    petal.rotation.set(0, -.20, angle, 'ZYX');
    const offset = angle + .27;
    const cup = ellipsoid(group, inner, Math.cos(offset) * 5.5, Math.sin(offset) * 5.5, 2.1, 6, 2.65, 2.2);
    cup.rotation.set(0, -.21, offset, 'ZYX');
  }
  ellipsoid(group, flowerCore, 0, 0, 3.8, 3.6, 3.6, 1.9);
  const leaf = new THREE.Mesh(lilyPad, leafMaterials[(bed + member) % leafMaterials.length]);
  leaf.scale.set(27 * scale, 21 * scale, 6);
  group.scale.setScalar(scale);
  scene.add(leaf, group);
  return {
    group, leaf, bed, member, x: 0, y: 0, scale, rotation: random(0, turn),
    padAngle: random(0, turn), phase: random(0, turn), spin: 0
  };
}

function updateFish(koi, dt) {
  const previousX = koi.x;
  const previousY = koi.y;
  let alignX = 0;
  let alignY = 0;
  let count = 0;
  let steerX = Math.cos(koi.phase * .66) * 20;
  let steerY = Math.sin(koi.phase * .66) * 20;
  for (const neighbor of fish) {
    if (neighbor === koi) continue;
    const dx = neighbor.x - koi.x;
    const dy = neighbor.y - koi.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1 || distance > 96) continue;
    const pull = distance < 37 ? -.72 : .18;
    steerX += dx * pull;
    steerY += dy * pull;
    alignX += neighbor.vx;
    alignY += neighbor.vy;
    count++;
  }
  if (count) {
    steerX += (alignX / count - koi.vx) * .53;
    steerY += (alignY / count - koi.vy) * .53;
  }

  let nearest;
  let range = 360;
  for (const crumb of food) {
    const distance = Math.hypot(crumb.x - koi.x, crumb.y - koi.y);
    if (distance < range && crumb.life > 0) {
      nearest = crumb;
      range = distance;
    }
  }
  if (nearest) {
    const pull = 220 * (1 - range / 360) / Math.max(1, range);
    steerX += (nearest.x - koi.x) * pull;
    steerY += (nearest.y - koi.y) * pull;
    if (range < 18) nearest.life -= dt * 13;
  }
  let startled = false;
  let rippleForce = 0;
  let rippleX = 0;
  let rippleY = 0;
  for (const scare of scares) {
    const dx = koi.x - scare.x;
    const dy = koi.y - scare.y;
    const distance = Math.hypot(dx, dy);
    const radius = scare.trace ? 115 : 180;
    if (distance >= radius) continue;
    startled = true;
    const force = (scare.trace ? 590 : 410) * scare.life * (1 - distance / radius);
    const inverseDistance = 1 / Math.max(1, distance);
    if (!scare.trace) {
      steerX += dx * inverseDistance * force;
      steerY += dy * inverseDistance * force;
    } else if (force > rippleForce) {
      // Use the strongest ring so overlapping ripples don't compound the scare.
      rippleForce = force;
      rippleX = dx * inverseDistance * force;
      rippleY = dy * inverseDistance * force;
    }
  }
  steerX += rippleX;
  steerY += rippleY;
  koi.boost = THREE.MathUtils.damp(koi.boost, startled ? 1.65 : 1, startled ? 8 : 2, dt);
  koi.vx += steerX * dt;
  koi.vy += steerY * dt;
  const normalization = koi.speed * koi.boost / Math.max(.01, Math.hypot(koi.vx, koi.vy));
  koi.vx *= normalization;
  koi.vy *= normalization;
  koi.x = wrap(koi.x + koi.vx * dt, width, 45);
  koi.y = wrap(koi.y + koi.vy * dt, height, 45);
  koi.phase += dt * (4.6 + koi.speed * .044) * koi.boost;

  const heading = Math.atan2(-koi.vy, koi.vx);
  const delta = Math.atan2(Math.sin(heading - koi.heading), Math.cos(heading - koi.heading));
  koi.heading += delta * (1 - Math.exp(-12 * dt));
  const reducedMotion = motionPreference.matches;
  const stroke = reducedMotion ? 0 : Math.sin(koi.phase) * (4 + 2 * (koi.boost - 1));
  koi.bend.value = stroke;
  const surface = .5 + .5 * Math.sin(koi.depthPhase + (reducedMotion ? 0 : koi.phase * .063));
  koi.depth.value = 1 - surface;
  koi.group.position.set(koi.x, -koi.y, -23 + surface * 17);
  koi.group.rotation.set(Math.max(-.24, Math.min(.24, -delta * .55)), 0, koi.heading, 'ZYX');
  koi.tail.position.y = stroke * (.875 ** 2);
  koi.tail.rotation.set(-stroke * .055, 0, -Math.atan(stroke * .875 / 12), 'ZYX');
  const paddle = reducedMotion ? 0 : Math.cos(koi.phase - .4) * .18;
  koi.fins[0].rotation.z = -.12 + paddle;
  koi.fins[1].rotation.z = .12 - paddle;
  koi.shadow.position.set(koi.x + 5 + surface * 9, -koi.y - 5 - surface * 8, -33);
  koi.shadow.rotation.z = koi.heading;
  koi.wakeDelay -= dt;
  if (!reducedMotion && surface > .67 && koi.wakeDelay <= 0 &&
      Math.hypot(koi.x - previousX, koi.y - previousY) < 12) {
    const distance = 29 * koi.scale;
    wakeField.emit(koi.x - Math.cos(heading) * distance, -koi.y - Math.sin(heading) * distance,
      heading, (surface - .59) * .38 + Math.min(.11, Math.abs(delta) * 1.1));
    koi.wakeDelay = .37 + .39 * (1 - surface);
  }
}

function wrap(position, length, margin) {
  return THREE.MathUtils.euclideanModulo(position + margin, length + margin * 2) - margin;
}

function updateFlower(flower, dt) {
  const [centerX, centerY] = lilyBeds[flower.bed];
  const [offsetX, offsetY] = bedOffsets[flower.member];
  const phase = flower.bed * 1.6;
  const time = motionPreference.matches ? 0 : clock.time;
  const spacing = THREE.MathUtils.clamp(width / 730, .67, 1.33);
  const edge = 67 * spacing;
  const anchorX = THREE.MathUtils.clamp(centerX * width, edge, width - edge);
  const dockClearance = width <= 540 || flower.bed === lilyBeds.length - 1 ? 155 : 66;
  const anchorY = Math.min(centerY * height, height - dockClearance);
  flower.x = anchorX + offsetX * spacing + Math.sin(time * .17 + phase) * 14 * spacing;
  flower.y = anchorY + offsetY * spacing + Math.cos(time * .13 + phase) * 19 * spacing
    + Math.sin(time * .38 + flower.phase) * 3;
  flower.spin *= Math.exp(-2.1 * dt);
  flower.rotation += motionPreference.matches ? 0 : (.10 + flower.spin) * dt;
  flower.group.position.set(flower.x, -flower.y, 6);
  flower.group.rotation.z = flower.rotation;
  flower.leaf.position.set(flower.x - 6, -flower.y - 4, 3);
  flower.leaf.rotation.z = flower.padAngle + Math.sin(time * .2 + flower.phase) * .16;
}

const rippleStyles = {
  splash: { duration: 1.8, colors: [0xc3e8d6, 0x88cbbe] },
  trace: { duration: 1.12, colors: [0xb3eadc] },
  rain: { duration: .94, colors: [0xc4ebe9, 0x8fbfc7, 0xe5f4e9] }
};

function makeRipple(x, y, strength = 1, kind = 'splash') {
  const trace = kind === 'trace';
  if (trace && ripples.length >= 62) return;
  const group = new THREE.Group();
  group.position.set(x, -y, 1);
  const { colors, duration } = rippleStyles[kind];
  for (const [index, color] of colors.entries()) {
    const geometry = kind === 'rain' && index === 2 ? disk : ring;
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    group.add(new THREE.Mesh(geometry, material));
  }
  scene.add(group);
  ripples.push({ x, y, group, life: duration, duration, strength, kind });
  if (trace) scares.push({ x, y, life: .72, trace: true });
}

function drawRipple(ripple) {
  const progress = 1 - ripple.life / ripple.duration;
  ripple.group.position.set(ripple.x, -ripple.y, 1);
  if (ripple.kind === 'rain') {
    const [first, second, glint] = ripple.group.children;
    const echo = Math.max(0, (progress - .17) / .83);
    first.scale.setScalar((1.5 + 26 * progress ** .66) * ripple.strength);
    first.material.opacity = .51 * (1 - progress) ** 1.45;
    second.scale.setScalar((1.2 + 19 * echo ** .71) * ripple.strength);
    second.material.opacity = Math.min(1, echo * 18) * .32 * (1 - echo) ** 1.55;
    glint.scale.setScalar((.7 + 1.4 * progress) * ripple.strength);
    glint.material.opacity = .64 * Math.max(0, 1 - progress * 9);
    return;
  }

  const radius = (5 + (1 - (1 - progress) ** 2.6) * 62) * ripple.strength;
  ripple.group.children.forEach((mesh, i) => {
    mesh.scale.setScalar(radius * (1 - .35 * i));
    mesh.material.opacity = (1 - progress) ** 1.6 * (ripple.kind === 'trace' ? .38 : .53 - .25 * i);
  });
}

function feed(x, y) {
  for (let i = 0; i < 11; i++) {
    const angle = random(0, turn);
    const distance = random(3, 18);
    const mesh = ellipsoid(scene, pellet, x, -y, 2, 2.1, 2.1, 1.6);
    food.push({ x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance, mesh,
      life: random(5, 7.5), size: random(1.2, 2.8), phase: angle });
  }
  makeRipple(x, y);
  audio.drop(x / width);
}

function updateTransient(items, dt, render) {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    item.life -= dt;
    if (item.life > 0) {
      render?.(item, dt);
      continue;
    }
    item.mesh?.removeFromParent();
    if (item.group) {
      item.group.removeFromParent();
      for (const mesh of item.group.children) mesh.material.dispose();
    }
    items.splice(i, 1);
  }
}

const rainButton = document.querySelector('#rain');
let rainMode = 0;
let raining = false;
let weatherTimer = 20;
function rainImpact(x, y, size) {
  makeRipple(x, y, size, 'rain');
  if (Math.random() < .09) audio.drop(x / width, .10);
}

function updateRain(dt) {
  if (rainMode === 0) {
    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      raining = !raining;
      weatherTimer = raining ? random(5, 20) : 20;
    }
  }
  const active = rainMode === 1 || (rainMode === 0 && raining);
  water.material.uniforms.rain.value = rainField.update(dt, width, height, active, motionPreference.matches, rainImpact);
  audio.rain(active);
}

const audio = createPondAudio(document.querySelector('#sound'));
resize();
for (let i = 0; i < 25; i++) fish.push(createFish(i));
for (let i = 0; i < lilyBeds.length * bedOffsets.length; i++) flowers.push(createFlower(i));
new ResizeObserver(resize).observe(canvas);

let gesture;
let lastTouchTap;
const instructionsSurface = document.querySelector('main');

function pondPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function insidePond(x, y) {
  return x >= 0 && x < width && y >= 0 && y < height;
}

function traceTo(x, y) {
  let dx = x - gesture.x;
  let dy = y - gesture.y;
  let distance = Math.hypot(dx, dy);
  if (!gesture.dragging) {
    if (distance < 10) return;
    gesture.dragging = true;
    lastTouchTap = undefined;
    makeRipple(gesture.x, gesture.y, .53, 'trace');
  }
  const spacing = Math.max(18, distance / 16);
  while (distance >= spacing) {
    gesture.x += dx * spacing / distance;
    gesture.y += dy * spacing / distance;
    if (insidePond(gesture.x, gesture.y)) makeRipple(gesture.x, gesture.y, .53, 'trace');
    dx = x - gesture.x;
    dy = y - gesture.y;
    distance = Math.hypot(dx, dy);
  }
}

canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || gesture) return;
  const touch = event.pointerType === 'touch';
  instructionsSurface.dataset.input = touch ? 'touch' : 'mouse';
  gesture = { ...pondPoint(event), id: event.pointerId, touch, dragging: false };
  canvas.setPointerCapture(event.pointerId);
  audio.activate();
});
canvas.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  const { x, y } = pondPoint(event);
  traceTo(x, y);
});
canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const { x, y } = pondPoint(event);
  traceTo(x, y);
  const { dragging, touch } = gesture;
  gesture = undefined;
  if (dragging || !insidePond(x, y)) return;

  const flower = flowers.find(bloom => Math.hypot(x - bloom.x, y - bloom.y) < bloom.scale * 23);
  if (flower) {
    lastTouchTap = undefined;
    flower.spin = 11;
    scares.push({ x: flower.x, y: flower.y, life: 1.2 });
    makeRipple(flower.x, flower.y, 1.45);
    audio.drop(x / width);
  } else if (!touch || (lastTouchTap &&
      event.timeStamp - lastTouchTap.time <= 360 &&
      Math.hypot(x - lastTouchTap.x, y - lastTouchTap.y) <= 36)) {
    lastTouchTap = undefined;
    feed(x, y);
  } else {
    lastTouchTap = { x, y, time: event.timeStamp };
    makeRipple(x, y, .42, 'trace');
  }
});
function cancelGesture(event) {
  if (gesture?.id !== event.pointerId) return;
  gesture = undefined;
  lastTouchTap = undefined;
}
canvas.addEventListener('pointercancel', cancelGesture);
canvas.addEventListener('lostpointercapture', cancelGesture);

function feedCenter() {
  lastTouchTap = undefined;
  audio.activate();
  feed(width / 2, height / 2);
}
document.querySelector('#feed').addEventListener('click', feedCenter);
document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() === 'f' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
    feedCenter();
  }
});
rainButton.addEventListener('click', () => {
  audio.activate();
  rainMode = (rainMode + 1) % 3;
  rainButton.textContent = ['Rain auto', 'Rain on', 'Rain off'][rainMode];
});

function frame(now) {
  const dt = Math.min(.04, Math.max(0, (now - clock.previous) / 1000));
  clock.previous = now;
  clock.time += dt;
  water.material.uniforms.time.value = motionPreference.matches ? 0 : clock.time;
  for (const flower of flowers) updateFlower(flower, dt);
  for (const koi of fish) updateFish(koi, dt);
  if (motionPreference.matches) wakeField.clear();
  else wakeField.update(dt);
  updateRain(dt);
  updateTransient(scares, dt);
  updateTransient(food, dt, (crumb, step) => {
    crumb.x += Math.cos(crumb.phase + clock.time) * step * 5;
    crumb.y += 14 * step;
    crumb.mesh.position.set(crumb.x, -crumb.y, 2);
    crumb.mesh.scale.setScalar(crumb.size * Math.min(1, crumb.life));
  });
  updateTransient(ripples, dt, drawRipple);
  renderer.render(scene, camera);
}

frame(performance.now());
canvas.dataset.ready = '';
document.querySelector('#fallback').hidden = true;
renderer.setAnimationLoop(frame);
