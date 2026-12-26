import { wardrobePlan } from './wardrobe';
import * as T from 'three';
import { kitchenPlan } from './dimensions';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Dimensions are in metres. The front of the room faces +Z.
export function makeRoom(kind, settings, materials, lightweight = false) {
  const room = new T.Group();
  const pendants = new Map();
  let transform, moduleId;
  // Fit the local assembly including its hinge before batching. Doors still
  // swing in world space, without inheriting non-uniform scaling.
  function fit(from, to, target, id) {
    moduleId = id;
    if (!target) { transform = null; return; }
    const scale = from.map((v, i) => (target.max[i] - target.min[i]) / (to[i] - v));
    transform = { scale, offset: from.map((v, i) => target.min[i] - v * scale[i]) };
  }
  let batches = new Map();
  let seed = 27;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chalk = 0xf6f4ef,
    black = 0x222329,
    steel = 0x73777c,
    dark = 0x343840,
    milk = 0xfffefd;
  const wood = (base, grain = 1) => {
    if (materials.has(base)) return materials.get(base);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const g = canvas.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2500; i++) {
      const x = rand() * 512,
        y = rand() * 750 - 350;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 3, y + 100, x - 4, y + 200, x, y + 380);
      g.lineWidth = rand() * 2.6;
      g.strokeStyle =
        rand() > 0.44
          ? 'rgba(57,24,8,' + rand() * 0.12 * grain + ')'
          : 'rgba(255,218,172,' + rand() * 0.24 * grain + ')';
      g.stroke();
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const finish = new T.MeshStandardMaterial({ map, roughness: 0.75 });
    finish.userData.base = base;
    materials.set(base, finish);
    return finish;
  };
  const oak = wood('#bb8758'),
    walnut = wood('#97613f'),
    ash = wood('#e5cdb0', 0.68),
    birch = wood('#d3a375');
  // Fine stone chips and mineral veins share a texture across all lengths of worktop.
  function stone(key, base, grain, vein) {
    if (materials.has(key)) return materials.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const g = canvas.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 15000; i++) {
      const size = rand() ** 5 * grain + 0.48;
      g.globalAlpha = 0.06 + rand() * 0.24;
      g.fillStyle = rand() > 0.55 ? '#fff7e9' : '#271d17';
      g.fillRect(rand() * 512, rand() * 512, size, size);
    }
    if (vein) {
      g.strokeStyle = vein;
      for (let i = 0; i < 14; i++) {
        let y = rand() * 820 - 240;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 4; x <= 512; x += 4) {
          y += Math.sin(x / 22) * 2.4 + rand() * 10 - 3;
          g.lineTo(x, y);
        }
        for (const [width, alpha] of [[14, 0.05], [4, 0.1], [1.5, 0.36]]) {
          g.globalAlpha = alpha;
          g.lineWidth = width;
          g.stroke();
        }
      }
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const finish = new T.MeshStandardMaterial({ map, roughness: 0.4 });
    finish.userData.base = base;
    materials.set(key, finish);
    return finish;
  }
  const finishes = { graphite: dark, linen: chalk, oak, walnut, sage: 0x687d6c };
  // Texture generation runs only once. Keep floorboards and leaves stable on resize.
  seed = 27;
  function add(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (!mat.isMaterial) {
      if (!materials.has(mat)) materials.set(mat, new T.MeshStandardMaterial({ color: mat }));
      mat = materials.get(mat);
    }
    const shape = geo.index ? geo.toNonIndexed() : geo;
    shape.rotateX(rx);
    shape.rotateY(ry);
    shape.rotateZ(rz);
    shape.translate(x, y, z);
    if (transform) shape.scale(...transform.scale).translate(...transform.offset);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(shape);
  }
  function box(mat, x, y, z, w, h, d, r = 0.005, ry = 0, rz = 0) {
    if (lightweight && r < 0.01) r = 0;
    add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), mat, x, y, z, 0, ry, rz);
  }
  function cyl(mat, x, y, z, r, h, top = r, rx = 0, rz = 0) {
    add(new T.CylinderGeometry(top, r, h, lightweight && r < 0.1 ? 10 : 24), mat, x, y, z, rx, 0, rz);
  }
  function oval(mat, x, y, z, w, h, d, ry = 0, rz = 0) {
    add(new T.SphereGeometry(1, 14, 10).scale(w, h, d), mat, x, y, z, 0, ry, rz);
  }
  function tube(mat, points, r) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(new T.TubeGeometry(curve, points.length * (lightweight ? 2 : 3), r, lightweight ? 4 : 8, false), mat, 0, 0, 0);
  }
  function plant(x, y, z, s, pot = chalk) {
    cyl(pot, x, y + s * 0.152, z, 0.121 * s, 0.304 * s, 0.159 * s);
    cyl(0x4b3724, x, y + 0.304 * s, z, s * 0.14, 0.006);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        h = (0.35 + rand() * 0.46) * s,
        dx = Math.cos(a) * s * 0.22,
        dz = Math.sin(a) * s * 0.22;
      const b = y + s * 0.29;
      tube(
        0x42512e,
        [
          [x, b, z],
          [x + dx * 0.55, b + h * 0.7, z + dz * 0.55],
          [x + dx, b + h, z + dz],
        ],
        s * 0.005,
      );
      for (let j = 1; j <= 4; j++) {
        const f = 0.24 + j * 0.18,
          angle = a + j * 2.4,
          l = 0.12 * s;
        const leaf = new T.SphereGeometry(1, 9, 6).scale(l * 0.53, l, l * 0.16);
        leaf.rotateZ(-0.84);
        leaf.rotateY(angle);
        add(
          leaf,
          [0x364b24, 0x566b32, 0x829350, 0x405a2a][Math.floor(rand() * 4)],
          x + dx * f + Math.cos(angle) * l * 0.66,
          b + h * f + l * 0.4,
          z + dz * f - Math.sin(angle) * l * 0.66,
        );
      }
    }
  }
  if (!materials.has('light')) materials.set('light', new T.MeshBasicMaterial({ color: 0xffedbe }));
  const strip = materials.get('light');

  // Batch by material within a moving part, in coordinates relative to its hinge or rail.
  function flush(parent, source = batches) {
    const { x, y, z } = parent.position;
    for (const [material, geometries] of source) {
      const geometry = mergeGeometries(geometries).translate(-x, -y, -z);
      const mesh = new T.Mesh(geometry, material);
      if (source === pendants) mesh.name = 'pendant';
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      geometries.forEach(g => g.dispose());
    }
  }
  const partCounts = new Map();
  function part(type, origin, travel, build, name) {
    if (transform) origin = origin.map((v, i) => v * transform.scale[i] + transform.offset[i]);
    const group = new T.Group();
    const prefix = type + '-' + moduleId;
    const ordinal = partCounts.get(prefix) ?? 0;
    partCounts.set(prefix, ordinal + 1);
    group.name = name ?? prefix + '-' + ordinal;
    group.position.set(...origin);
    group.userData = { type, travel, origin, moduleId };
    const fixed = batches;
    batches = new Map();
    // Only the front takes the override. Hardware and drawer boxes keep their materials.
    build(finishes[settings.accents?.[group.name]]);
    flush(group);
    batches = fixed;
    room.add(group);
    return group;
  }
  function drawer(mat, x, y, front, w, h, depth, handle = false, name) {
    return part('drawer', [x, y, front], depth * 0.82, accent => {
      box(accent ?? mat, x, y, front, w, h, 0.03);
      if (handle) box(black, x, y + h * 0.24, front + 0.028, 0.24, 0.017, 0.03);
      const z = front - depth / 2 - 0.016;
      box(birch, x, y - h * 0.39, z, w - 0.06, 0.016, depth);
      for (const side of [-1, 1])
        box(birch, x + side * (w / 2 - 0.04), y, z, 0.018, h * 0.79, depth);
      box(birch, x, y, z - depth / 2, w - 0.06, h * 0.79, 0.018);
    }, name);
  }
  function floor(w, d, center = 0) {
    box(0xe6e5e1, 0, -0.104, center, w, 0.18, d, 0.016);
    for (let i = 0; i < 20; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / 20;
      const l = d * (0.22 + rand() * 0.57);
      for (const [z, len] of [
        [(l - d) / 2, l],
        [l / 2, d - l],
      ])
        box(ash, x, -0.008, center + z, w / 20 - 0.002, 0.016, len - 0.002, 0.001);
    }
  }
  if (kind === 'kitchen') {
    const layout = settings.layout ?? 'island';
    const island = layout === 'island', linear = layout === 'linear', uShape = layout === 'ushape';
    const facade = finishes[settings.finish];
    const worktop = settings.worktop === 'marble' ? stone('marble', '#e7e5df', 0.5, '#746c67')
      : settings.worktop === 'granite' ? stone('granite', '#38383c', 2.4, '#c2b9b4')
      : settings.worktop === 'terrazzo' ? stone('terrazzo', '#c6b5a1', 5)
      : settings.worktop === 'oak' ? oak : milk;
    seed = 27;
    const plan = room.userData.plan = kitchenPlan(settings);
    const { modules, overall, rows } = plan;
    const [left, , back] = overall.min, [right, height, end] = overall.max;
    const first = modules[rows.base.ids[0]].min[0];
    const counterEnd = modules[rows.base.ids.at(-1)].max[0], span = counterEnd - first;
    const counterDepth = plan.fields.depth.value / 1000, front = back + counterDepth;
    const floorWidth = Math.max(-left + 0.13, right + 0.06) * 2;
    const floorEnd = linear ? 0.54 : Math.max(1.88, end + 0.26);
    floor(floorWidth, floorEnd + 1.88, (floorEnd - 1.88) / 2);
    box(chalk, 0, (height + 0.08) / 2, -1.817, floorWidth, height + 0.08, 0.126);
    if (!linear) box(chalk, left - 0.065, (height + 0.08) / 2, (end + back) / 2,
      0.13, height + 0.08, end - back);

    // A side run ends flush with the worktop across the back wall.
    function sideRun(side) {
      const key = side < 0 ? 'left' : 'right';
      const xStart = side < 0 ? left : right - 0.71;
      const run = { min: [xStart, 0, front], max: [side < 0 ? first : right, 0.88, end] };
      const x0 = side < 0 ? -2.346 : 1.716, x1 = side < 0 ? -1.702 : 2.432;
      const fitRun = () => fit([x0, 0, -1.034], [x1, 0.88, 1.526], run);
      const x = side * 2.02, face = side * 1.723;
      const z0 = -1.034, step = 0.64;
      const start = side < 0 ? back : front;
      box(worktop, (run.min[0] + run.max[0]) / 2, 0.92, (start + end) / 2,
        run.max[0] - run.min[0], 0.08, end - start, 0.009);
      for (const [i, id] of rows[key].ids.entries()) {
        const z = z0 + (i + 0.5) * step;
        const item = modules[id], { min, max } = item;
        fit();
        box(dark, (min[0] + max[0]) / 2, min[1] / 2, (min[2] + max[2]) / 2,
          max[0] - min[0] - 0.12, min[1], max[2] - min[2]);
        fit([x0, 0.09, z - step / 2], [x1, 0.88, z + step / 2], item, id);
        box(oak, side * 2.313, 0.48, z, 0.05, 0.8, step);
        for (const sign of [-1, 1])
          box(facade ?? dark, x, 0.48, z + sign * 0.314, 0.55, 0.804, 0.012);
        if (id === 'left2') {
          box(black, face, 0.48, z, 0.054, 0.78, 0.63);
          box(0x15161a, face + 0.03, 0.441, z, 0.018, 0.48, 0.54);
          box(steel, face + 0.06, 0.735, z, 0.04, 0.028, 0.536);
          box(0xadcfef, face + 0.034, 0.811, z, 0.01, 0.024, 0.08);
          continue;
        }
        for (const y of [0.108, 0.477]) {
          box(birch, x, y, z, 0.54, 0.024, step - 0.028);
          for (let j = 0; j < 4; j++) cyl(chalk, x, y + 0.035 + j * 0.027, z, 0.151, 0.025, 0.174);
        }
        const door = accent => box(accent ?? facade ?? dark, face, 0.482, z, 0.034, 0.774, step - 0.009);
        // The corner filler leaves the rear drawers free to slide.
        if (i === 0) door(finishes[settings.accents?.['door-' + id + '-0']]);
        else part('door', [face - side * 0.017, 0.482, z + 0.315], side * 1.47, door);
      }
      if (side < 0) {
        fit();
        box(dark, (left + first) / 2, 0.44, (back + front) / 2, first - left, 0.88, counterDepth);
        fitRun();
        for (const y of [1.55, 2.045]) {
          box(oak, -2.179, y, 0.199, 0.341, 0.045, 2.12);
          box(strip, -2.046, y - 0.026, 0.199, 0.016, 0.01, 2);
          for (let i = 0; i < 4; i++) {
            const height = 0.15 + (i % 3) * 0.046, z = -0.62 + i * 0.277;
            cyl(i % 2 ? chalk : dark, -2.15, y + 0.023 + height / 2, z, 0.089, height);
            cyl(walnut, -2.15, y + 0.033 + height, z, 0.09, 0.02);
          }
        }
        plant(-2.17, 2.07, 0.89, 0.67);
        plant(-2.05, 0.958, 1.1, 0.64, dark);
        box(walnut, -2.3, 1.17, 0.12, 0.042, 0.427, 0.34, 0.02);
        cyl(birch, -2.249, 1.12, 0.25, 0.167, 0.047, 0.167, 0, Math.PI / 2);
      } else {
        fitRun();
        const fixed = batches;
        batches = pendants;
        box(black, 2.067, 2.842, 0.57, 0.065, 0.04, 1.21);
        for (const z of [0.19, 0.95]) {
          cyl(black, 2.067, 2.424, z, 0.009, 0.856);
          cyl(black, 2.067, 1.93, z, 0.165, 0.19, 0.056);
          cyl(strip, 2.067, 1.836, z, 0.148, 0.012);
        }
        batches = fixed;
        cyl(oak, 2.06, 0.985, 0.84, 0.24, 0.05);
        for (const z of [0.74, 0.94]) cyl(chalk, 2.066, 1.085, z, 0.07, 0.15);
      }
      fit();
    }
    if (linear && modules.tall) {
      // Oven tower aligned with the single run.
      fit([-2.436, 0, -1.754], [-1.696, 2.784, -1.095], modules.tall, 'tall');
      const x = -2.066;
      box(walnut, x, 1.423, -1.72, 0.74, 2.72, 0.055);
      for (const side of [-1, 1]) box(oak, x + side * 0.355, 1.423, -1.43, 0.028, 2.72, 0.584);
      for (const y of [0.079, 0.714, 1.98, 2.769]) box(oak, x, y, -1.43, 0.678, 0.03, 0.578);
      for (const [y, height] of [[0.397, 0.622], [2.38, 0.778]])
        part('door', [x - 0.365, y, -1.103], -1.49, accent =>
          box(accent ?? facade ?? oak, x, y, -1.12, 0.732, height, 0.032));
      for (const y of [1.034, 1.657]) {
        box(black, x, y, -1.126, 0.736, 0.613, 0.051);
        box(0x131418, x, y - 0.039, -1.095, 0.648, 0.386, 0.016);
        box(steel, x, y + 0.16, -1.05, 0.604, 0.031, 0.05);
        box(0xadcfef, x, y + 0.24, -1.094, 0.078, 0.022, 0.017);
      }
    } else if (!linear && !island) {
      sideRun(-1);
      if (uShape) sideRun(1);
    } else if (island) {
      // Tall oak cabinets and two integrated appliances.
      for (const [i, id] of rows.tall.ids.entries()) {
        const z = -1.421 + i * 0.644;
        fit([-2.35, 0, z - 0.322], [-1.697, 2.79, z + 0.322], modules[id], id);
        // The end panel replaces the last side. Keep the back, plinth
        // and shelves inside both cheeks with a small assembly clearance.
        const last = i === rows.tall.ids.length - 1;
        const innerStart = z - 0.322 + 0.016;
        const innerEnd = z + 0.322 - (last ? 0.032 : 0.016);
        const mid = (innerStart + innerEnd) / 2, clear = innerEnd - innerStart;
        box(walnut, -2.31, 1.415, mid, 0.08, 2.75, clear);
        for (const y of [0.11, 0.54, 1.07, 1.59, 2.085, 2.77])
          box(oak, -2.006, y, mid, 0.524, 0.03, clear);
        box(black, -2.065, 0.047, mid, 0.52, 0.094, clear);
        box(walnut, -2.015, 1.415, z - 0.315, 0.55, 2.75, 0.014);
        if (last) box(facade ?? oak, -2.024, 1.395, z + 0.307, 0.652, 2.79, 0.03);
        else box(walnut, -2.015, 1.415, z + 0.315, 0.55, 2.75, 0.014);
        // The worktop blocks the two corner bays. Use paired narrow leaves next to the island.
        const faceMid = last ? z - 0.015 : z, faceWidth = last ? 0.602 : 0.632;
        let frontIndex = 0;
        const sideDoor = (y, height, mat, handle = false) => {
          const finish = finishes[settings.accents?.['door-' + id + '-' + frontIndex++]];
          if (i < 2) {
            box(finish ?? facade ?? mat, -1.723, y, faceMid, 0.034, height, faceWidth);
            return;
          }
          const paired = i >= 3 && y < 2;
          for (const sign of paired ? [-1, 1] : [i === 2 ? -1 : 1]) {
            const center = paired ? faceMid + sign * faceWidth / 4 : faceMid;
            part('door', [-1.705, y, faceMid + sign * (faceWidth / 2 - 0.001)], -sign * 1.48, accent => {
              box(accent ?? facade ?? mat, -1.723, y, center, 0.034, height, paired ? faceWidth / 2 - 0.005 : faceWidth);
              if (handle) box(black, -1.69, 1.056, faceMid + sign * (paired ? 0.045 : -0.276), 0.043, 0.69, 0.018);
            });
          }
        };
        sideDoor(2.432, 0.682, i % 2 ? oak : birch);
        if (id === 'tall3') {
          for (const y of [1.08, 1.657]) {
            box(black, -1.704, y, faceMid, 0.07, 0.567, faceWidth - 0.003);
            box(0x141619, -1.663, y - 0.046, z, 0.016, 0.355, 0.527);
            box(steel, -1.622, y + 0.14, z, 0.049, 0.025, 0.544);
            for (const k of [-1, 1])
              cyl(steel, -1.66, y + 0.218, z + k * 0.208, 0.033, 0.024, 0.033, 0, Math.PI / 2);
            box(0xadcfef, -1.656, y + 0.218, z, 0.008, 0.016, 0.058);
          }
          sideDoor(0.437, 0.69, oak);
          box(facade ?? oak, -1.718, 2.016, faceMid, 0.044, 0.126, faceWidth);
        } else {
          sideDoor(1.088, 1.982, i === 1 ? birch : oak, true);
        }
      }
    }
    fit();
    // The two rows have separate joints. Each cabinet owns its panels,
    // shelves and fronts, so its hinges stay on its edge after a resize.
    const center = (first + counterEnd) / 2;
    box(worktop, center, 0.92, (back + front) / 2, span, 0.08, counterDepth, 0.009);
    const backsplash = settings.backsplash === 'match' ? worktop :
      settings.backsplash === 'graphite' ? dark : 0xede7df;
    box(backsplash, center, 1.414, -1.724, span, 1, 0.048);
    for (const [i, id] of rows.base.ids.entries()) {
      moduleId = id;
      const base = modules[moduleId];
      const [x0, plinth] = base.min, [x1, , face] = base.max;
      const x = (x0 + x1) / 2, w = x1 - x0, d = face - back;
      const h = 0.88 - plinth;
      box(black, x, plinth / 2, back + d * 0.46, w, plinth, d * 0.9);
      box(black, x, plinth + h / 2, back + 0.012, w, h, 0.024);
      for (const edge of [x0 + 0.008, x1 - 0.008])
        box(black, edge, plinth + h / 2, back + (d - 0.035) / 2, 0.016, h, d - 0.035);
      if (uShape && i === rows.base.ids.length - 1) box(facade ?? dark, x, plinth + h / 2, face - 0.015, w - 0.008, h - 0.01, 0.03);
      else {
        let bottom = plinth;
        for (const ratio of [0.42, 0.38, 0.2]) {
          drawer(facade ?? dark, x, bottom + h * ratio / 2, face - 0.015, w - 0.008, h * ratio - 0.01, d - 0.14);
          bottom += h * ratio;
        }
      }
    }
    for (const [i, id] of rows.upper.ids.entries()) {
      moduleId = id;
      const upper = modules[moduleId];
      const [a, bottom] = upper.min, [b, top, z] = upper.max;
      const mid = (a + b) / 2, y = (top + bottom) / 2, inside = z - back - 0.075;
      box(birch, mid, y, back + 0.02, b - a - 0.004, top - bottom, 0.04);
      for (const edge of [a + 0.015, b - 0.015])
        box(chalk, edge, y, back + 0.04 + inside / 2, 0.026, top - bottom, inside);
      const count = Math.max(1, Math.floor((top - bottom) / 0.29));
      for (let j = 0; j <= count; j++) {
        const level = bottom + 0.015 + (top - bottom - 0.03) * j / count;
        box(j === count ? chalk : oak, mid, level, back + 0.04 + inside / 2, b - a - 0.060, 0.027, inside - 0.002);
        if (j === count) continue;
        for (const side of [-1, 1]) {
          const jar = mid + side * (b - a) * 0.22;
          const jarH = side === 1 ? 0.21 : 0.16;
          const radius = Math.min(0.088, (b - a) * 0.17);
          cyl((i + side) % 3 ? milk : dark, jar, level + 0.014 + jarH / 2, z - 0.16, radius, jarH);
          cyl(walnut, jar, level + 0.027 + jarH, z - 0.16, radius + 0.002, 0.026);
        }
      }
      box(strip, mid, bottom - 0.005, z - 0.08, b - a - 0.02, 0.009, 0.022);
      part('door', [a + 0.005, y, z], -1.49, accent =>
        box(accent ?? facade ?? chalk, mid, y, z - 0.017, b - a - 0.008, top - bottom - 0.006, 0.034));
    }
    fit([-1.679, 0, -1.754], [2.413, 1, -1.034], {
      min: [first, 0, back], max: [counterEnd, 1, front],
    });
    const hob = island ? -0.36 : -1.065;
    box(0x191b1e, hob, 0.964, -1.385, 0.777, 0.021, 0.488);
    for (const x of [hob - 0.19, hob + 0.18])
      for (const z of [-1.49, -1.276])
        add(new T.TorusGeometry(0.088, 0.003, 5, 36), steel, x, 0.976, z, Math.PI / 2);
    if (island) {
      box(walnut, -1.29, 1.166, -1.64, 0.31, 0.426, 0.038, 0.018, 0.15);
      cyl(birch, -1.065, 1.122, -1.57, 0.176, 0.043, 0.176, Math.PI / 2);
      for (const x of [-1.19, -1.04]) {
        cyl(x === -1.19 ? chalk : black, x, 1.082, -1.29, 0.054, 0.247, 0.044);
        cyl(oak, x, 1.222, -1.29, 0.024, 0.05);
      }
    }
    box(steel, 1.108, 0.96, -1.39, 0.66, 0.017, 0.405);
    box(dark, 1.108, 0.969, -1.39, 0.605, 0.012, 0.359);
    tube(
      black,
      [
        [1.11, 0.95, -1.632],
        [1.11, 1.241, -1.632],
        [1.11, 1.324, -1.55],
        [1.11, 1.322, -1.432],
        [1.11, 1.222, -1.416],
      ],
      0.019,
    );
    plant(2.06, 0.958, -1.428, 0.54);
    cyl(chalk, 1.809, 1.041, -1.24, 0.066, 0.16);
    cyl(oak, 1.809, 1.138, -1.24, 0.068, 0.034);
    fit();
    const bowlX = modules.block ? 0.65 : 0.04, bowlY = modules.block?.max[1] ?? 0.96;
    const bowlZ = modules.block ? 0.6 : back + counterDepth * 0.6;
    part('move', [bowlX, bowlY, bowlZ], 0, () => {
      cyl(black, bowlX, bowlY + 0.054, bowlZ, 0.112, 0.112, 0.215);
      for (let i = 0; i < 6; i++)
        oval(
          i % 2 ? 0xe98921 : 0xffb634,
          bowlX + Math.cos(i * 2.3) * 0.105,
          bowlY + 0.123 + i * 0.008,
          bowlZ + Math.sin(i * 2.3) * 0.098,
          0.067,
          0.061,
          0.064,
        );
    });
    if (modules.block) {
      fit([-1.298, 0, 0.1045], [1.372, 1.009, 1.2175], modules.block, 'block');
      // Slatted island with a stone waterfall edge and two stools.
      box(walnut, 0.008, 0.47, 0.535, 2.46, 0.928, 0.799);
      for (let i = 0; i < 55; i++)
        box(facade ?? (i % 4 === 1 ? birch : oak), -1.196 + i * 0.04455, 0.475, 0.947, 0.032, 0.921, 0.04);
      box(worktop, 0.037, 0.964, 0.661, 2.67, 0.09, 1.113, 0.012);
      box(worktop, 1.326, 0.462, 0.661, 0.092, 0.925, 1.113);
      for (const x of [-0.55, 0.42]) {
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            tube(
              black,
              [
                [x + a * 0.181, 0.013, 1.36 + b * 0.163],
                [x + a * 0.12, 0.668, 1.36 + b * 0.095],
              ],
              0.016,
            );
        add(new T.TorusGeometry(0.2, 0.013, 8, 36), black, x, 0.229, 1.36, Math.PI / 2);
        cyl(walnut, x, 0.665, 1.36, 0.209, 0.05, 0.22);
        cyl(oak, x, 0.701, 1.36, 0.22, 0.025, 0.205);
      }
      plant(-0.84, 1.01, 0.559, 0.531, 0x373434);
      fit();
      const fixed = batches;
      batches = pendants;
      box(black, -0.02, 2.842, 0.479, 2.08, 0.04, 0.06);
      for (const x of [-0.831, -0.02, 0.791]) {
        cyl(black, x, 2.477, 0.479, 0.008, 0.715);
        cyl(black, x, 2.084, 0.479, 0.061, 0.143);
        cyl(black, x, 1.96, 0.479, 0.181, 0.154, 0.068);
        cyl(strip, x, 1.88, 0.479, 0.16, 0.009);
      }
      batches = fixed;
    }
    if (!uShape && !linear) plant(1.979, 0, 0.287, 1.485, 0xe7dfd0);
  } else {
    const walkIn = settings.layout === 'walkin';
    const wings = walkIn || settings.layout === 'corner';
    const sliding = settings.layout === 'sliding';
    const back = wings ? -1.66 : -1.04;
    floor(4.56, wings ? 3.86 : 2.58);
    box(chalk, 0, 1.43, back - 0.064, 4.56, 2.86, 0.112);
    const plan = room.userData.plan = wardrobePlan(settings);
    const facade = finishes[settings.finish];
    const panel = settings.finish === 'walnut' ? walnut : oak;
    const half = settings.width / 2000;
    if (walkIn) box(0xddd3c6, 0, 0.008, 0.37, 2 * half - settings.depth / 500 - 0.08, 0.012, 1.68);

    // Assemble each bay in local coordinates, then rotate the whole assembly
    // (including hinges and drawer runners) to face into the aisle.
    for (const m of Object.values(plan.modules)) {
      const { id, index, side, items, min, max } = m;
      const first = room.children.length;
      moduleId = id;
      const w = m.width / 1000, h = m.height / 1000, d = m.depth / 1000;
      const inside = d - 0.08, front = d / 2 - 0.016;
      const ids = plan.rows[m.key].ids;
      const end = index === 0 || index === ids.length - 1;
      const hinged = side ? (!walkIn && id === 'left2') :
        !walkIn && (id === 'main3' || (!wings && id === 'main0'));
      const sign = side || (index < ids.length / 2 ? -1 : 1);
      part('case', [0, 0, 0], 0, () => {
        box(walnut, 0, h / 2, -d / 2 + 0.012, w, h, 0.024);
        for (const dir of [-1, 1])
          box(panel, dir * (w / 2 - 0.01), h / 2, 0, 0.02, h, d - 0.068);
        for (const y of [0.068, h - 0.02])
          box(panel, 0, y, 0, w - 0.042, 0.04, d - 0.068);
      });
      if (sliding) {
        const z = settings.depth / 1000 - d / 2 + (end ? 0.042 : 0.102);
        // The original end panels stay fixed until they need to clear a drawer.
        const outer = plan.modules[sign < 0 ? ids[0] : ids.at(-1)];
        const movable = ids.length <= 2 || outer.items.some(i => i.type === 'drawer');
        const travel = w + (!end && movable ? outer.width / 1000 : 0);
        const leaf = part(end && !movable ? 'panel' : 'door', [0, h / 2, z], sign * travel, accent => {
          for (const y of [0.06, h - 0.022]) box(black, 0, y, z, w, 0.044, 0.056);
          box(accent ?? (end ? birch : facade), 0, h / 2 + 0.02, z, w - 0.004, h - 0.126, 0.028);
          for (const edge of [-1, 1])
            box(black, edge * (w / 2 - 0.014), h / 2 + 0.02, z, 0.024, h - 0.126, 0.046);
          if (!end) for (const y of [0.23, 0.78])
            box(birch, 0, h * y, z + 0.015, w - 0.052, 0.02, 0.008);
        }, 'door-' + id);
        leaf.userData.slide = true;
      } else if (hinged) {
        const hinge = sign * (w / 2 - 0.004);
        part('door', [hinge, h / 2, front + 0.016], sign * 1.49, accent => {
          box(accent ?? facade, 0, (h + 0.04) / 2, front, w - 0.008, h - 0.132, 0.032);
          box(birch, -sign * (w / 2 - 0.074), h * 0.48, front + 0.039, 0.024, h * 0.43, 0.047);
        }, 'door-' + id);
      }
      for (const item of items) {
        const y = item.y / 1000, name = item.type + '-' + item.id;
        const group = item.type === 'drawer'
          ? drawer(settings.finish === 'graphite' ? chalk : facade, 0, y, front - (hinged && !sliding ? 0.065 : 0),
            w - 0.058, item.h / 1000, (inside - (hinged ? 0.065 : 0)) * 0.92, true, name)
          : part(item.type, [0, y, 0], 0, () => {
            if (item.type === 'rail') cyl(steel, 0, y, 0, 0.019, w - 0.042, 0.019, 0, Math.PI / 2);
            else box(panel, 0, y, 0, w - 0.042, item.h / 1000, inside);
          }, name);
        group.userData.item = item;
      }
      // Only dress the original arrangement. Edited openings stay empty.
      if (!settings.sections?.[id]?.items) part('decor', [0, 0, 0], 0, () => {
        const top = items.at(-1).y / 1000;
        if (walkIn || side) box(strip, 0, top - 0.027, front - 0.06, w - 0.04, 0.012, 0.02);
        const rail = items.find(item => item.type === 'rail');
        if (rail) {
          const y = rail.y / 1000;
          const length = y - 0.32 - (side ? 0 : h * 0.279);
          for (let i = 0; i < 8; i++) {
            const x = (i - 3.5) * (w - 0.08) / 8;
            const color = [milk, 0x738ba0, 0xada294, 0x3a4554][i % 4];
            tube(black, [[x, y + 0.02, -0.026], [x, y, 0.044], [x, y - 0.082, 0],
              [x, y - 0.16, inside * 0.32]], 0.011);
            box(color, x, y - 0.15 - length / 2, 0, (w - 0.09) / 8, length, inside * 0.74, 0.03);
            box(color, x, y - 0.15 - length / 3, inside * 0.36,
              (w - 0.11) / 8, length * 0.67, 0.1, 0.03, 0, -0.06);
          }
        }
        const levels = rail ? [top + 0.02] : [0.088, ...items.map(item => (item.y + item.h / 2) / 1000)];
        for (const [i, y] of levels.entries()) {
          if ((levels[i + 1] ?? h - 0.04) - y < 0.28) continue;
          if (rail || i === 2 || (end && !side)) {
            box(0xd2c4b1, 0, y + 0.115, 0, w * 0.74, 0.23, inside * 0.82, 0.013);
            box(black, 0, y + 0.12, inside * 0.41, 0.13, 0.035, 0.01);
          } else for (let j = 0; j < 3; j++)
            box([0xc0b9a9, 0x637585, chalk][j], 0, y + 0.04 + j * 0.08, 0,
              w * 0.64, 0.08, inside * 0.76, 0.032);
        }
      });
      const angle = m.turned ? 0 : -side * Math.PI / 2;
      for (const group of room.children.slice(first)) {
        group.rotation.y = angle;
        group.position.applyAxisAngle(new T.Vector3(0, 1, 0), angle);
        group.position.x += (min[0] + max[0]) / 2;
        group.position.z += (min[2] + max[2]) / 2;
        Object.assign(group.userData, { angle, origin: group.position.toArray() });
      }
    }
    moduleId = null;
    if (!wings) plant(1.93, 0, -0.389, 1.45, 0xe7dfd0);
    const seat = wings ? 1.54 : 0.91;
    part('move', [0.8, 0, seat], 0, () => {
      cyl(oak, 0.8, 0.078, seat, 0.34, 0.15);
      cyl(0xd3b9a0, 0.8, 0.259, seat, 0.35, 0.267);
      oval(0xe6d3bd, 0.8, 0.378, seat, 0.353, 0.068, 0.353);
    });
  }
  flush(room);
  flush(room, pendants);
  return room;
}
