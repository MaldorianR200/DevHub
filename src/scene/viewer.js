import { wardrobePlan } from '../plans/wardrobe.js';
import * as T from 'three';
import { makeRoom } from './models.js';
import { softwareRenderer } from './software.js';
import { dimensionLines } from './measurements.js';
import { kitchenPlan } from '../plans/kitchen.js';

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
  const ortho = new T.OrthographicCamera(-3.45, 3.45, 2.76, -2.76, 0.1, 40);
  const perspective = new T.PerspectiveCamera(52, 1.25, 0.1, 40);
  const halfView = Math.tan(T.MathUtils.degToRad(perspective.fov / 2)) * perspective.aspect;
  let camera = ortho;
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
  // fraction меняется от 0 до 1. Для распашной двери это доля угла поворота,
  // для раздвижной двери и ящика доля пути по направляющей. Смещение ящика
  // раскладываем по осям X и Z с учётом поворота секции.
  function applyPose(part, fraction) {
    const { type, origin, travel, angle = 0 } = part.userData;
    if (part.userData.slide) part.position.x = origin[0] + travel * fraction;
    else if (part.userData.fold) part.rotation.x = travel * fraction;
    else if (type === 'door') part.rotation.y = angle + travel * fraction;
    if (type === 'drawer') {
      part.position.x = origin[0] + Math.sin(angle) * travel * fraction;
      part.position.z = origin[2] + Math.cos(angle) * travel * fraction;
    }
    if (type === 'move') part.position.x = settings.shift / 1000;
    part.userData.fraction = fraction;
  }
  const editing = () => kind === 'wardrobe' && !!framing.module;
  // Скрываем ряды, которые заслоняют выбранную секцию в углу. При виде сверху оставляем все ряды.
  function visibleRow(m) {
    if (pitch > 1.2 || m.id === framing.module) return true;
    return !m.side || -m.side * yaw > 0.28;
  }
  const selectedMaterial = new T.MeshBasicMaterial({ color: 0x397aff });
  const activeCase = new T.MeshStandardMaterial({ color: 0x95bafd });
  materials.set('selected', selectedMaterial);
  materials.set('activeCase', activeCase);
  function showContents() {
    const edit = editing();
    // Когда камера выходит за край прохода, ближний ряд заслоняет дальний.
    const { modules, inset } = model.userData.plan;
    const outside = camera === perspective
      ? Math.abs(camera.position.x) > (settings.width / 2 - inset) / 1000
      : Math.abs(yaw) > 0.1;
    const cut = settings.layout === 'walkin' && pitch < 1.2 && outside ? Math.sign(yaw) : 0;
    for (const group of parts()) {
      const { type, moduleId, item } = group.userData;
      const m = modules[moduleId];
      group.visible = edit ? !!m && visibleRow(m) && !['door', 'panel', 'decor'].includes(type)
        : !cut || (m?.side !== cut && group.name !== 'ceiling');
      if (type === 'case') {
        for (const mesh of group.children) {
          mesh.userData.original ??= mesh.material;
          mesh.material = edit && !framing.measure && moduleId === framing.module ? activeCase : mesh.userData.original;
        }
      }
      if (!item) continue;
      if (type === 'drawer') {
        const fraction = group.userData.fraction;
        applyPose(group, edit ? 0 : fraction);
        group.userData.fraction = fraction;
      }
      for (const mesh of group.children) {
        mesh.userData.original ??= mesh.material;
        mesh.material = edit && item.id === framing.item ? selectedMaterial : mesh.userData.original;
      }
    }
  }
  function draw() {
    // Из прохода видны обе боковые стенки. Для чертежей и перетаскивания
    // секций оставляем ортографическую проекцию с постоянным масштабом.
    const interior = settings.layout === 'walkin' && !editing() && !framing.measure &&
      framing.view !== 'front' && framing.view !== 'top';
    camera = interior ? perspective : ortho;
    // На чертеже нужен больший наклон, чтобы поместилась подпись глубины.
    const elevation = settings.layout === 'walkin' && framing.measure && framing.view === 'default'
      ? 0.23 : pitch;
    const { min, max } = model.userData.plan.overall;
    const height = interior ? max[1] * 0.45 : kind === 'kitchen' ? 1.31 : 1.29;
    const linear = settings.layout === 'linear';
    const centerZ = linear ? -0.86 : 0;
    const scale = linear ? 1.14 : kind === 'kitchen' ? 1
      : ['corner', 'walkin'].includes(settings.layout) ? 1.02 : 1.16;
    // Плавно меняем масштаб вблизи вида спереди и сверху, чтобы при повороте камера не прыгала.
    const flat = Math.max(0, 1 - elevation / 0.28, (elevation - 1) / (Math.PI / 2 - 1));
    const oblique = scale / (1 + Math.max(0, elevation - 0.415) * 0.42);
    ortho.zoom = framing.scale * T.MathUtils.lerp(oblique, kind === 'kitchen' ? 1.23 : 1.31, flat);
    if (kind === 'kitchen') {
      const k = Math.max(1, (max[0] - min[0]) / 4.84, max[1] / 2.8, (max[2] - min[2]) / 3.3);
      camera.zoom /= k;
    }
    if (framing.measure) camera.zoom *= 0.84;
    for (const child of model.children) if (child.name === 'pendant') child.visible = pitch < 1.25;
    // У входа кадр ограничивают фасады боковых секций. При повороте
    // отводим камеру, чтобы показать комнату целиком и не пройти сквозь шкаф.
    const overview = Math.max(T.MathUtils.smoothstep(Math.abs(yaw), 0, 0.8),
      T.MathUtils.smoothstep(pitch, 0.1, 0.75));
    let distance = 10;
    if (interior) {
      const halfAisle = max[0] - model.userData.plan.inset / 1000;
      // Оставляем по 12 см за краями фасадов и включаем в кадр пол под ящиками.
      const halfWidth = Math.max(halfAisle + 0.12, height * perspective.aspect);
      const entrance = max[2] + halfWidth / halfView;
      distance = T.MathUtils.lerp(entrance / Math.min(1, framing.scale), 6, overview);
    }
    camera.position.set(
      distance * Math.sin(yaw) * Math.cos(elevation),
      height + distance * Math.sin(elevation),
      centerZ + distance * Math.cos(yaw) * Math.cos(elevation),
    );
    camera.lookAt(0, height, centerZ);
    if (kind === 'wardrobe') showContents();
    if (interior) camera.zoom = framing.scale;
    if (interior && overview > 0) {
      // В перспективе ближайший угол пола при повороте может выйти за кадр.
      camera.zoom = 1;
      camera.clearViewOffset();
      camera.updateMatrixWorld();
      const p = new T.Vector3();
      let extent = 0;
      const { min, max } = model.userData.bounds;
      for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) for (const y of [min.y, max.y]) {
        p.set(x, y, z).project(camera);
        extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
      }
      camera.zoom = framing.scale * T.MathUtils.lerp(1, 0.96 / extent, overview);
    }
    // Сдвиг задаём в тех же координатах, что и луч выбора детали.
    const viewWidth = interior ? 2.5 : 2;
    camera.setViewOffset(viewWidth, 2, -framing.x * viewWidth / 2, framing.y, viewWidth, 2);
    renderer.render(scene, camera);
    if (overlay) {
      overlay.hidden = !framing.measure && !framing.drop;
      if (!overlay.hidden) {
        if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
          overlay.width = canvas.width;
          overlay.height = canvas.height;
        }
        const plan = model.userData.plan;
        const selected = plan.modules?.[framing.module];
        if (framing.measure) dimensionLines(overlay, camera, selected ?? plan.overall, !!selected,
          exportingImage ? 640 : Math.max(160, canvas.parentElement.clientWidth));
        if (framing.drop) drawDrop();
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
    if (settings.layout === 'walkin') { yaw = 0; pitch = 0; }
    if (framing.view === 'front') { yaw = 0; pitch = 0; }
    if (framing.view === 'top') { yaw = 0; pitch = Math.PI / 2 - 0.00001; }
  }
  // При пересборке меняются геометрии деталей. Общие материалы и текстуры
  // нужны следующей модели, поэтому освобождаем их только в dispose().
  function release() {
    cancelAnimationFrame(animation);
    if (!model) return;
    scene.remove(model);
    model.traverse(child => child.geometry?.dispose());
  }
  function rebuild() {
    release();
    model = makeRoom(kind, settings, materials, !context);
    if (settings.layout === 'walkin') model.userData.bounds = new T.Box3().setFromObject(model);
    scene.add(model);
    const names = new Set(parts().map(p => p.name));
    for (const name of settings.open) if (!names.has(name)) settings.open.delete(name);
    for (const name of Object.keys(settings.accents ?? {})) {
      // После перестановки у угла вместо двери может появиться глухой фасад.
      // Сохраняем цвет, пока сам модуль остаётся в плане.
      const retained = kind === 'kitchen' && Object.keys(model.userData.plan.modules)
        .some(id => name.startsWith('door-' + id + '-') || name.startsWith('drawer-' + id + '-'));
      if (!names.has(name) && !retained) delete settings.accents[name];
    }
    for (const part of parts()) {
      if (part.userData.type === 'panel') settings.open.delete(part.name);
      if (part.userData.type === 'drawer' && settings.open.has(part.name)) {
        const door = 'door-' + part.userData.moduleId;
        if (kind === 'wardrobe' && names.has(door)) settings.open.add(door);
      }
    }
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
    const parent = ray.intersectObject(model, true)
      .find(hit => hit.object.visible && hit.object.parent.visible)?.object.parent;
    if (kind === 'kitchen' && framing.module && parent?.userData.type === 'case') return parent;
    if (!editing() && ['case', 'decor', 'shelf', 'rail', 'panel'].includes(parent?.userData.type)) return null;
    return parent?.userData.type ? parent : null;
  }
  // Пересекаем луч с плоскостями фасадов и выбираем ближайшую видимую секцию.
  // Для тонких полок и штанг расширяем зону попадания на экране с учётом масштаба камеры.
  function sectionAt(x, y, moving = false) {
    ray.setFromCamera({ x, y }, camera);
    const { origin, direction } = ray.ray;
    let result, closest = Infinity;
    const tolerance = 1000 * 6.9 * 10 / (canvas.clientWidth * camera.zoom);
    for (const m of Object.values(model.userData.plan.modules)) {
      if (!visibleRow(m)) continue;
      const lateral = m.side !== 0;
      const axis = lateral ? 'x' : 'z', across = lateral ? 'z' : 'x';
      const i = lateral ? 2 : 0;
      const plane = lateral ? (m.side < 0 ? m.max[0] : m.min[0]) : m.max[2];
      if (Math.abs(direction[axis]) < 0.05) continue;
      const distance = (plane - origin[axis]) / direction[axis];
      const pos = origin[across] + distance * direction[across];
      const height = 1000 * (origin.y + distance * direction.y);
      if (distance >= closest || pos < m.min[i] || pos > m.max[i] ||
          (!moving && (height < 0 || height > m.height))) continue;
      closest = distance;
      let gap = Infinity, item;
      for (const part of m.items) {
        const delta = Math.abs(height - part.y);
        if (delta < gap && delta <= Math.max(tolerance, part.h / 2)) {
          gap = delta;
          item = part;
        }
      }
      result = { id: m.id, height, item };
    }
    if (!moving) {
      const hit = pick(x, y)?.userData;
      if (hit?.item) return { id: hit.moduleId, item: hit.item, height: result?.height ?? hit.item.y };
      if (!result && hit?.moduleId) return { id: hit.moduleId };
    }
    return result;
  }
  function focusSection(id) {
    const { side } = model.userData.plan.modules[id];
    yaw = side ? -side * 1.44 : settings.layout === 'walkin' ? 0 : 0.15;
    pitch = 0.12;
  }
  // В списке можно выбрать и тот фасад, который сейчас обращён от камеры.
  // Оставляем вид сверху и уже видимые ряды в выбранном пользователем ракурсе.
  function turnToFront(id) {
    if (pitch > 1.2) return 0;
    const { key } = model.userData.plan.modules[id];
    if (key === 'right' && yaw > -0.25) return -0.72 - yaw;
    if ((key === 'left' || key === 'tall') && yaw < 0.25) return 0.72 - yaw;
    return 0;
  }
  function moduleAt(x, y) {
    const part = pick(x, y);
    if (part?.userData.moduleId) return part.userData.moduleId;
    let closest = Infinity, result;
    const box = new T.Box3(), hit = new T.Vector3();
    for (const [id, bounds] of Object.entries(model.userData.plan.modules ?? {})) {
      if (editing() && !visibleRow(bounds)) continue;
      box.min.fromArray(bounds.min);
      box.max.fromArray(bounds.max);
      if (!ray.ray.intersectBox(box, hit)) continue;
      const distance = hit.distanceTo(ray.ray.origin);
      if (distance < closest) { result = id; closest = distance; }
    }
    return result;
  }
  function dropTarget(id, start, current) {
    const { modules, rows } = model.userData.plan;
    const m = modules[id];
    const dx = current[0] - start[0], dy = current[1] - start[1];
    if (!m.key) {
      const delta = Math.round(displacement(dx, dy));
      if (m.fields.tower) return Math.abs(delta) > 120 ? delta : null;
      const { value, min, max } = m.fields.center;
      return T.MathUtils.clamp(value + delta, min, max) - value;
    }
    const hit = moduleAt(...current);
    if (hit && modules[hit].key === m.key) return hit;
    // Указатель может пройти над низким корпусом. Проецируем движение на ось ряда,
    // чтобы можно было поменять местами соседей разной высоты.
    const axis = ['main', 'upper', 'base'].includes(m.key) ? 0 : 2;
    const vector = new T.Vector3().setComponent(axis, 1).project(camera).sub(new T.Vector3().project(camera));
    const delta = (dx * vector.x + dy * vector.y) / Math.max(0.002, vector.x ** 2 + vector.y ** 2);
    const at = (m.min[axis] + m.max[axis]) / 2 + delta;
    return rows[m.key].ids.find(key => at >= modules[key].min[axis] && at <= modules[key].max[axis]);
  }
  function drawDrop() {
    const { modules, overall } = model.userData.plan;
    const target = modules[framing.drop] ?? modules[framing.module];
    const offset = target.fields.tower
      ? (framing.drop > 0 ? overall.max[0] - target.max[0] : overall.min[0] - target.min[0])
      : target.fields.center ? framing.drop / 1000 : 0;
    const ctx = overlay.getContext('2d');
    ctx.save();
    ctx.resetTransform();
    if (!framing.measure) ctx.clearRect(0, 0, overlay.width, overlay.height);
    const points = Array.from({ length: 8 }, (_, i) => {
      const p = new T.Vector3(...target.min.map((n, j) => i & (1 << j) ? target.max[j] : n));
      p.x += offset;
      p.project(camera);
      return [(1 + p.x) * overlay.width / 2, (1 - p.y) * overlay.height / 2];
    });
    ctx.lineWidth = 2 * overlay.width / canvas.clientWidth;
    ctx.strokeStyle = '#08745a';
    ctx.fillStyle = '#29dba944';
    for (const face of [[4, 5, 7, 6], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) {
      ctx.beginPath();
      for (const i of face) ctx.lineTo(...points[i]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  // Размеры рисуются поверх сцены на втором холсте. Объединяем слои
  // только для снимка, оставляя исходный WebGL-контекст без изменений.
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
    // У каждого ящика есть своя дверца, в том числе в боковых секциях.
    // При выдвижении открываем её, а при закрытии сначала задвигаем ящики.
    const leaves = parts().filter(p => p.userData.type === 'door' && kind === 'wardrobe');
    for (const leaf of leaves) {
      const drawers = parts().filter(p => p.userData.type === 'drawer' &&
        p.userData.moduleId === leaf.userData.moduleId);
      if (open && drawers.some(p => items.includes(p))) settings.open.add(leaf.name);
      if (!open && items.includes(leaf)) for (const p of drawers) settings.open.delete(p.name);
    }
    cancelAnimationFrame(animation);
    const start = performance.now();
    const changes = parts().filter(p => p.userData.type !== 'move')
      .map(p => ({ p, from: p.userData.fraction, to: Number(settings.open.has(p.name)) }))
      .filter(({ from, to }) => from !== to);
    // При совместном движении отводим по 420 мс на каждую фазу. При повторном
    // нажатии начинаем с текущей позиции детали, чтобы избежать скачка.
    const staged = changes.some(c => leaves.includes(c.p)) && changes.some(c => c.p.userData.type === 'drawer');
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
  // При движении внутри секции меняется только высота детали. Обновляем план
  // и положение группы. Перенос в другую секцию требует пересборки геометрии.
  function reposition() {
    const plan = model.userData.plan = wardrobePlan(settings);
    const group = parts().find(p => p.userData.item?.id === framing.item);
    const item = plan.modules[framing.module].items.find(i => i.id === framing.item);
    group.userData.item = item;
    group.position.y = group.userData.origin[1] = item.y / 1000;
    draw();
  }
  function move() {
    applyPose(parts().find(p => p.userData.type === 'move'), 0);
    draw();
  }
  // Проецируем метровый отрезок оси X на экран. По нему переводим движение
  // указателя в миллиметры с учётом текущего ракурса и масштаба.
  function displacement(dx, dy) {
    const origin = camera === perspective ? parts().find(p => p.userData.type === 'move').position.clone()
      : new T.Vector3();
    const axis = new T.Vector3(1, 0, 0).add(origin).project(camera).sub(origin.project(camera));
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
    select, rebuild, pick, toggle, move, displacement, moduleAt, dropTarget, png, kitchenPlan,
    wardrobePlan, sectionAt, focusSection, turnToFront, reposition,
    isOpen(type) {
      const group = parts().filter(p => p.userData.type === type);
      return group.length > 0 && group.every(p => settings.open.has(p.name));
    },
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
