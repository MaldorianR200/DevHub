import * as T from 'three';
import { makeRoom } from './models';

function viewer(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-3.45, 3.45, 2.76, -2.76, 0.1, 40);
  const sky = new T.HemisphereLight(0xfffaff, 0xe7e2e1, 1.63);
  const sun = new T.DirectionalLight(0xfff8ec, 2.12);
  sun.position.set(4, 7, 5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 20 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.006;
  sun.shadow.bias = -0.00018;
  sun.target.position.set(0, 1, 0);
  scene.add(sky, sun, sun.target);
  const models = {};
  let kind, yaw, pitch;
  function draw() {
    const height = kind === 'kitchen' ? 1.31 : 1.29;
    const scale = kind === 'kitchen' ? 1 : 1.16;
    camera.zoom = scale / (1 + Math.max(0, pitch - 0.415) * 0.42);
    camera.position.set(
      10 * Math.sin(yaw) * Math.cos(pitch),
      height + 10 * Math.sin(pitch),
      10 * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(0, height, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function size(width) {
    const w = Math.round(width / 5) * 5;
    renderer.setSize(w, w * 0.8, false);
  }
  function reset() {
    yaw = kind === 'kitchen' ? 0.635 : 0.465;
    pitch = kind === 'kitchen' ? 0.415 : 0.295;
  }
  function select(next) {
    if (kind) scene.remove(models[kind]);
    kind = next;
    scene.add((models[kind] ??= makeRoom(kind)));
    reset();
    draw();
  }
  function dispose() {
    for (const model of Object.values(models))
      model.traverse((m) => {
        if (!m.isMesh) return;
        m.geometry.dispose();
        m.material.map?.dispose();
        m.material.dispose();
      });
    sun.shadow.dispose();
    renderer.dispose();
  }
  return {
    select,
    draw,
    reset,
    size,
    dispose,
    rotate: (dx, dy) => {
      yaw = Math.max(-1.44, Math.min(1.54, yaw + dx));
      pitch = Math.max(0.075, Math.min(1.15, pitch + dy));
      draw();
    },
    sun,
    sky,
  };
}
window.createViewer = viewer;
