import * as T from 'three';
import { makeRoom } from './models';
import { softwareRenderer } from './software';
import { dimensionLines } from './measurements';
import { kitchenPlan } from './dimensions';

function viewer(canvas, software = false, framing = { scale: 1, x: 0, y: 0 }) {
  const attributes = { alpha: true, antialias: true, preserveDrawingBuffer: true };
  const context = !software && canvas.getContext('webgl2', attributes);
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, ...attributes })
    : softwareRenderer(canvas);
  if (context) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
  }
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-3.45, 3.45, 2.76, -2.76, 0.1, 40);
  const sky = new T.HemisphereLight(0xfffaff, 0xe7e2e1, 1.63);
  const sun = new T.DirectionalLight(0xfff8ec, 2.12);
  sun.position.set(4, 7, 5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 20 });
  const shadowSize = matchMedia('(pointer: coarse)').matches ? 768 : 1536;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.normalBias = 0.006;
  sun.shadow.bias = -0.00018;
  sun.target.position.set(0, 1, 0);
  scene.add(sky, sun, sun.target);
  const materials = new Map();
  const ray = new T.Raycaster();
  const overlay = document.querySelector('#measurements');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let kind, yaw, pitch, model, settings, animation;
  const parts = () => model.children.filter(child => child.isGroup);
  function applyPose(part, fraction) {
    const { type, origin, travel } = part.userData;
    if (part.userData.slide) part.position.x = origin[0] + travel * fraction;
    else if (type === 'door') part.rotation.y = travel * fraction;
    if (type === 'drawer') part.position.z = origin[2] + travel * fraction;
    if (type === 'move') part.position.x = settings.shift / 1000;
    part.userData.fraction = fraction;
  }
  function draw() {
    const height = kind === 'kitchen' ? 1.31 : 1.29;
    const linear = settings.layout === 'linear';
    const centerZ = linear ? -0.86 : 0;
    const scale = linear ? 1.14 : kind === 'kitchen' ? 1
      : ['corner', 'walkin'].includes(settings.layout) ? 1.02 : 1.16;
    // Fit the flat views without a jump when the user starts rotating again.
    const flat = Math.max(0, 1 - pitch / 0.28, (pitch - 1) / (Math.PI / 2 - 1));
    const oblique = scale / (1 + Math.max(0, pitch - 0.415) * 0.42);
    camera.zoom = framing.scale * T.MathUtils.lerp(oblique, kind === 'kitchen' ? 1.23 : 1.31, flat);
    const { min, max } = model.userData.plan.overall;
    if (kind === 'kitchen') {
      const k = Math.max(1, (max[0] - min[0]) / 4.84, max[1] / 2.8, (max[2] - min[2]) / 3.3);
      camera.zoom /= k;
    }
    if (framing.measure) camera.zoom *= 0.84;
    for (const child of model.children) if (child.name === 'pendant') child.visible = pitch < 1.25;
    camera.position.set(
      10 * Math.sin(yaw) * Math.cos(pitch),
      height + 10 * Math.sin(pitch),
      centerZ + 10 * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(0, height, centerZ);
    // A 2×2 viewport expresses the offset in the same coordinates as ray picking.
    camera.setViewOffset(2, 2, -framing.x, framing.y, 2, 2);
    renderer.render(scene, camera);
    if (overlay) {
      overlay.hidden = !framing.measure;
      if (framing.measure) {
        if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
          overlay.width = canvas.width;
          overlay.height = canvas.height;
        }
        const plan = model.userData.plan;
        const selected = plan.modules?.[framing.module];
        dimensionLines(overlay, camera, selected ?? plan.overall, !!selected,
          exportingImage ? 640 : Math.max(160, canvas.parentElement.clientWidth));
      }
    }
  }
  let exportingImage = false;
  function size(width, exporting = false) {
    exportingImage = exporting;
    const limit = context ? 1500 : exporting ? 1000 : 640;
    const w = Math.min(limit, Math.max(5, Math.round(width / 5) * 5));
    renderer.setSize(w, w * 0.8, false);
  }
  function reset() {
    yaw = kind === 'kitchen' ? 0.635 : 0.465;
    pitch = kind === 'kitchen' ? 0.415 : 0.295;
    if (settings.layout === 'linear') { yaw = 0.31; pitch = 0.315; }
    if (settings.layout === 'lshape') { yaw = 0.68; pitch = 0.49; }
    if (settings.layout === 'ushape') { yaw = 0.27; pitch = 0.56; }
    if (settings.layout === 'corner') { yaw = 0.64; pitch = 0.42; }
    if (settings.layout === 'walkin') { yaw = 0.15; pitch = 0.52; }
    if (framing.view === 'front') { yaw = 0; pitch = 0; }
    if (framing.view === 'top') { yaw = 0; pitch = Math.PI / 2 - 0.00001; }
  }
  function release() {
    cancelAnimationFrame(animation);
    if (!model) return;
    scene.remove(model);
    model.traverse(child => child.geometry?.dispose());
  }
  function rebuild() {
    release();
    model = makeRoom(kind, settings, materials, !context);
    scene.add(model);
    const names = new Set(parts().map(p => p.name));
    for (const name of settings.open) if (!names.has(name)) settings.open.delete(name);
    for (const name of Object.keys(settings.accents ?? {}))
      if (!names.has(name)) delete settings.accents[name];
    for (const part of parts()) applyPose(part, Number(settings.open.has(part.name)));
    draw();
  }
  function select(next, options) {
    kind = next;
    settings = options ?? (kind === 'kitchen'
      ? { layout: 'island', finish: 'mixed', worktop: 'white', shift: 650, open: new Set() }
      : { width: 3650, height: 2700, depth: 800, finish: 'graphite', shift: 800, open: new Set() });
    reset();
    rebuild();
  }
  function pick(x, y) {
    ray.setFromCamera({ x, y }, camera);
    const parent = ray.intersectObject(model, true).find(hit => hit.object.visible)?.object.parent;
    return parent?.userData.type ? parent : null;
  }
  function moduleAt(x, y) {
    const part = pick(x, y);
    if (part?.userData.moduleId) return part.userData.moduleId;
    let closest = Infinity, result;
    const box = new T.Box3(), hit = new T.Vector3();
    for (const [id, bounds] of Object.entries(model.userData.plan.modules ?? {})) {
      box.min.fromArray(bounds.min);
      box.max.fromArray(bounds.max);
      if (!ray.ray.intersectBox(box, hit)) continue;
      const distance = hit.distanceTo(ray.ray.origin);
      if (distance < closest) { result = id; closest = distance; }
    }
    return result;
  }
  function png() {
    if (!framing.measure) return canvas.toDataURL('image/png');
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    ctx.drawImage(canvas, 0, 0);
    ctx.drawImage(overlay, 0, 0);
    return out.toDataURL('image/png');
  }
  function toggle(target) {
    const items = parts().filter(p => p.userData.type === target || p.name === target);
    const open = items.some(p => !settings.open.has(p.name));
    for (const p of items) {
      if (open) settings.open.add(p.name);
      else settings.open.delete(p.name);
    }
    // Slide the door clear before extending drawers, and retract them before closing it.
    const leaf = parts().find(p => p.userData.coversDrawers);
    if (leaf && open && items.some(p => p.userData.type === 'drawer')) settings.open.add(leaf.name);
    if (leaf && !open && items.includes(leaf)) {
      for (const p of parts()) if (p.userData.type === 'drawer') settings.open.delete(p.name);
    }
    cancelAnimationFrame(animation);
    const start = performance.now();
    const changes = parts().filter(p => p.userData.type !== 'move')
      .map(p => ({ p, from: p.userData.fraction, to: Number(settings.open.has(p.name)) }))
      .filter(({ from, to }) => from !== to);
    const staged = changes.some(c => c.p === leaf) && changes.some(c => c.p.userData.type === 'drawer');
    const duration = staged ? 2 : 1;
    function tick(now) {
      const elapsed = reduced.matches ? duration : (now - start) / 420;
      for (const { p, from, to } of changes) {
        const wait = staged && (p.userData.type === 'drawer' ? to === 1 : to === 0);
        const t = T.MathUtils.clamp(elapsed - Number(wait), 0, 1);
        applyPose(p, from + (to - from) * t * t * (3 - 2 * t));
      }
      draw();
      if (elapsed < duration) animation = requestAnimationFrame(tick);
    }
    tick(start);
  }
  function move() {
    applyPose(parts().find(p => p.userData.type === 'move'), 0);
    draw();
  }
  // Project the one-metre rail onto the screen, including the current camera tilt.
  function displacement(dx, dy) {
    const axis = new T.Vector3(1, 0, 0).project(camera).sub(new T.Vector3().project(camera));
    return 1000 * (dx * axis.x + dy * axis.y) / Math.max(0.002, axis.x ** 2 + axis.y ** 2);
  }
  function dispose() {
    release();
    for (const material of materials.values()) {
      material.map?.dispose();
      material.dispose();
    }
    sun.shadow.dispose();
    renderer.dispose?.();
  }
  return {
    software: !context,
    select, rebuild, pick, toggle, move, displacement, moduleAt, png, kitchenPlan,
    isOpen: type => parts().filter(p => p.userData.type === type).every(p => settings.open.has(p.name)),
    draw,
    reset,
    size,
    dispose,
    rotate: (dx, dy) => {
      yaw = Math.max(-1.44, Math.min(1.54, yaw + dx));
      pitch = Math.max(0, Math.min(Math.PI / 2 - 0.00001, pitch + dy));
      draw();
    },
    sun,
    sky,
  };
}
window.createViewer = viewer;
