import * as THREE from 'three';

export function createWakeField(scene) {
  const capacity = 64;
  const strength = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
  const geometry = new THREE.PlaneGeometry(2, 2);
  geometry.setAttribute('faintness', strength);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float faintness;
      varying float opacity;
      varying vec2 wake;
      void main() {
        wake = uv * 2.0 - 1.0;
        opacity = faintness;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float opacity;
      varying vec2 wake;
      void main() {
        float distanceBehind = 1.0 - (wake.x * .5 + .5);
        float branch = .12 + distanceBehind * distanceBehind * .64;
        float line = 1.0 - smoothstep(.025, .13, abs(abs(wake.y) - branch));
        float fade = smoothstep(.06, .27, distanceBehind) * (1.0 - smoothstep(.50, .98, distanceBehind));
        gl_FragColor = vec4(.30,.61,.50, line * fade * opacity);
        #include <colorspace_fragment>
      }`
  });
  const layer = new THREE.InstancedMesh(geometry, material, capacity);
  layer.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  layer.frustumCulled = false;
  layer.count = 0;
  scene.add(layer);
  const pose = new THREE.Object3D();
  const wakes = [];
  const lifetime = 1.1;

  return {
    emit(x, y, heading, intensity) {
      if (wakes.length === capacity) wakes.shift();
      wakes.push({ x, y, heading, intensity, age: 0 });
    },
    clear() {
      wakes.length = 0;
      layer.count = 0;
    },
    update(dt) {
      for (let i = wakes.length - 1; i >= 0; i--) {
        wakes[i].age += dt;
        if (wakes[i].age >= lifetime) wakes.splice(i, 1);
      }
      layer.count = wakes.length;
      if (!wakes.length) return;
      for (let i = 0; i < wakes.length; i++) {
        const wake = wakes[i];
        const progress = wake.age / lifetime;
        pose.position.set(wake.x, wake.y, 0);
        pose.rotation.z = wake.heading;
        pose.scale.set(10 + 5 * progress, 4 + 12 * progress, 1);
        pose.updateMatrix();
        layer.setMatrixAt(i, pose.matrix);
        strength.setX(i, wake.intensity * Math.min(1, progress * 12) * (1 - progress) ** 1.5);
      }
      layer.instanceMatrix.needsUpdate = true;
      strength.needsUpdate = true;
    }
  };
}
