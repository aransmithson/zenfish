import * as THREE from 'three';

export function createRainField(scene) {
  const limit = 40;
  const random = THREE.MathUtils.randFloat;
  const geometry = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0);
  const brightness = new THREE.InstancedBufferAttribute(new Float32Array(limit), 1);
  geometry.setAttribute('brightness', brightness);
  const surface = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float brightness;
      varying float opacity;
      varying vec2 streak;
      void main() {
        streak = uv;
        opacity = brightness;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float opacity;
      varying vec2 streak;
      void main() {
        float taper = mix(1.0, .19, streak.y);
        float crossSection = 1.0 - smoothstep(.12, taper, abs(streak.x * 2.0 - 1.0));
        float gradient = smoothstep(0.0, .16, streak.y) * pow(1.0 - streak.y, 1.45);
        gl_FragColor = vec4(.44, .71, .72, opacity * gradient * crossSection);
        #include <colorspace_fragment>
      }`
  }), limit);
  surface.name = 'Rain streaks';
  surface.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  surface.frustumCulled = false;
  surface.count = 0;
  scene.add(surface);

  const drops = [];
  const pose = new THREE.Object3D();
  let amount = 0;
  let spawnCredit = 0;
  let gustClock = 0;

  function spawn(width, height) {
    const x = random(0, width);
    const y = random(height * .06, height);
    const size = random(.5, 1.2);
    const fall = random(340, 560) * (.78 + size * .26);
    const wind = fall * (.14 + .07 * Math.sin(gustClock)) + random(-11, 11);
    const flight = random(.27, .63);
    drops.push({ x, y, size, wind, fall, flight, age: 0 });
  }

  function clear() {
    drops.length = 0;
    surface.count = 0;
    spawnCredit = 0;
  }

  return {
    clear,
    update(dt, width, height, active, reducedMotion, onImpact) {
      if (reducedMotion) {
        clear();
        amount = active ? .75 : 0;
        return amount;
      }
      amount = THREE.MathUtils.damp(amount, active ? 1 : 0, active ? 1.55 : 1.9, dt);
      gustClock += dt * .44;
      const rate = THREE.MathUtils.clamp(Math.sqrt(width * height) * .030, 14, 32);
      spawnCredit += dt * amount * rate;
      while (spawnCredit >= 1 && drops.length < limit) {
        spawnCredit--;
        spawn(width, height);
      }
      spawnCredit = Math.min(spawnCredit, 1);
      for (let i = drops.length - 1; i >= 0; i--) {
        const drop = drops[i];
        drop.age += dt;
        if (drop.age >= drop.flight) {
          onImpact(drop.x, drop.y, drop.size);
          drops.splice(i, 1);
        }
      }

      surface.count = drops.length;
      if (!drops.length) return amount;
      for (let i = 0; i < drops.length; i++) {
        const drop = drops[i];
        const remaining = drop.flight - drop.age;
        pose.position.set(drop.x - drop.wind * remaining, -drop.y + drop.fall * remaining, 10);
        pose.rotation.z = Math.atan2(drop.wind, drop.fall);
        pose.scale.set(.73 + drop.size * .50, Math.min(24 * drop.size, drop.age * drop.fall), 1);
        pose.updateMatrix();
        surface.setMatrixAt(i, pose.matrix);
        brightness.setX(i, (.48 + .34 * drop.size) * Math.min(1, drop.age * 12) * (.55 + .45 * amount));
      }
      surface.instanceMatrix.needsUpdate = true;
      brightness.needsUpdate = true;
      return amount;
    }
  };
}
