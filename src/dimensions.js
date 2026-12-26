// Dimensions are stored in whole millimetres. Only the scene uses metres.
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const field = (label, value, min, max) => ({ label, value, min, max });

// Share the difference between neighbours, stopping at their individual limits.
// Assign the rounding remainder to the next cabinet so each run closes exactly.
export function distribute(total, widths, minimum, locked = -1, limit = 1100) {
  const result = widths.map((w, i) => Math.max(w, minimum[i]));
  let rest = total - result.reduce((a, b) => a + b, 0);
  while (rest) {
    const free = result.map((_, i) => i)
      .filter(i => i !== locked && (rest > 0 ? result[i] < limit : result[i] > minimum[i]));
    if (!free.length) throw new RangeError('Invalid run length');
    free.forEach((i, j) => {
      const delta = clamp(Math.round(rest / (free.length - j)), minimum[i] - result[i], limit - result[i]);
      result[i] += delta;
      rest -= delta;
    });
  }
  return result;
}

export function kitchenPlan(settings) {
  const s = settings.sizes ?? {};
  const linear = settings.layout === 'linear';
  const island = !settings.layout || settings.layout === 'island';
  const uShape = settings.layout === 'ushape';
  const width = s.width ?? (linear ? 4840 : 4760);
  const height = s.height ?? 2780;
  const depth = s.depth ?? 720;
  const length = linear ? depth : s.length ?? (island ? 3260 : 3280);
  const tower = linear ? s.tower ?? 748 : 668;
  const left = (linear ? -7 : 33) - width / 2, right = left + width;
  const back = -1754, front = back + depth;
  const fields = {
    width: field('Ширина', width, island ? 4260 : 3600, 6000),
    height: field('Высота', height, 2300, 3100),
    depth: field('Глубина столешницы', depth, 600, 850),
  };
  if (!linear) fields.length = field(island ? 'Длина ряда пеналов' : 'Длина крыла', length, 2700, 3900);
  const modules = {};
  const rows = {};
  const bounds = (x, y, z, w, h, d) => ({
    min: [x, y, z].map(v => v / 1000), max: [x + w, y + h, z + d].map(v => v / 1000),
  });
  function row(key, title, n, total, start, build) {
    const minimum = Array(n).fill(400);
    // Keep drawers clear of the return and leave space for the built-in oven.
    if (uShape && key === 'base') minimum[5] = 710;
    if (key === 'left') minimum[2] = 600;
    if (key === 'tall') {
      minimum[0] = minimum[1] = 440;
      minimum[3] = 600;
    }
    const widths = distribute(total, s[key] ?? Array(n).fill(Math.floor(total / n)), minimum);
    rows[key] = { widths, minimum };
    let pos = start;
    widths.forEach((w, i) => {
      const id = key + i;
      const item = build(pos, w, s[id] ?? {});
      const low = Math.max(minimum[i], total - 1100 * (n - 1));
      const high = Math.min(1100, total - minimum.reduce((a, b) => a + b) + minimum[i]);
      modules[id] = { title: title + ' ' + (i + 1), key, i, ...item,
        fields: { width: field('Ширина', w, low, high), ...item.fields } };
      pos += w;
    });
  }
  row('base', 'Тумба', 6, width - tower, left + tower, (x, w, custom) => {
    // Keep the countertop continuous. A lower cabinet sits on a taller plinth.
    const h = custom.height ?? 790;
    const d = clamp(custom.depth ?? depth - 75, depth - 155, depth - 40);
    return { ...bounds(x, 880 - h, back, w, h, d), fields: {
      height: field('Высота корпуса', h, 680, 830),
      depth: field('Глубина корпуса', d, depth - 155, depth - 40),
    } };
  });
  row('upper', 'Навесной шкаф', 6, width - tower, left + tower, (x, w, custom) => {
    const h = Math.min(custom.height ?? height - 1618, height - 1460);
    const d = custom.depth ?? 470;
    return { ...bounds(x, height - h, back, w, h, d), fields: {
      height: field('Высота', h, 550, height - 1460), depth: field('Глубина', d, 320, 550),
    } };
  });
  if (linear) {
    const h = Math.min(height, s.tall?.height ?? height);
    const d = Math.min(depth, s.tall?.depth ?? depth - 50);
    modules.tall = { title: 'Пенал с духовками', ...bounds(left, 0, back, tower, h, d),
      fields: { tower: field('Ширина', tower, 600, 900),
        height: field('Высота', h, 2100, height), depth: field('Глубина', d, 550, depth) } };
  } else if (island) {
    row('tall', 'Пенал', 5, length, back, (z, w, custom) => {
      const h = Math.min(custom.height ?? height, height), d = custom.depth ?? tower;
      return { ...bounds(left, 0, z, d, h, w), fields: {
        height: field('Высота', h, 2100, height), depth: field('Глубина', d, 580, tower),
      } };
    });
    const w = clamp(s.block?.width ?? 2670, 1600, Math.min(3200, width - 2050));
    const h = s.block?.height ?? 1010, d = s.block?.depth ?? 1110;
    const center = 37 + (4760 - Math.min(4760, width)) / 4;
    modules.block = { title: 'Остров', ...bounds(center - w / 2, 0, 661 - d / 2, w, h, d),
      fields: { width: field('Ширина', w, 1600, Math.min(3200, width - 2050)),
        height: field('Высота', h, 850, 1150), depth: field('Глубина', d, 850, 1300) } };
  } else {
    for (const side of uShape ? ['left', 'right'] : ['left']) {
      row(side, side === 'left' ? 'Левое крыло ·' : 'Правое крыло ·', 4, length - depth, front,
        (z, w, custom) => {
          const limit = side === 'left' ? 645 : 710;
          const h = custom.height ?? 790, d = custom.depth ?? limit;
          return { ...bounds(side === 'left' ? left : right - d, 880 - h, z, d, h, w), fields: {
            height: field('Высота корпуса', h, 680, 830), depth: field('Глубина корпуса', d, 550, limit),
          } };
        });
    }
  }
  const block = modules.block;
  const span = width - tower;
  const onCounter = x => left + tower + (x + 1679) * span / 4092;
  // Clearance for the bowl on either side of the hob and sink, or next to the plant.
  const minShift = block ? Math.ceil((block.min[0] + 0.875) * 100) * 10 :
    Math.ceil((onCounter(-675) + 235) / 10) * 10;
  const maxShift = block ? Math.floor((block.max[0] - 0.28) * 100) * 10 :
    Math.floor((onCounter(780) - 240) / 10) * 10;
  const overall = bounds(left, 0, back, width, height, length);
  // On a return layout the total footprint differs from the worktop depth.
  if (!linear) overall.detail = { start: [right / 1000, 0.96, back / 1000], depth };
  function change(id, key, value) {
    const item = modules[id];
    const f = (item?.fields ?? fields)[key];
    const next = clamp(Math.round(value), f.min, f.max);
    if (!item || key === 'tower') return { ...s, [key]: next };
    if (item.key && key === 'width') {
      const { minimum, widths } = rows[item.key];
      const total = widths.reduce((a, b) => a + b);
      const changed = widths.map((w, i) => i === item.i ? next : w);
      return { ...s, [item.key]: distribute(total, changed, minimum, item.i) };
    }
    return { ...s, [id]: { ...s[id], [key]: next } };
  }
  return { fields, change, modules, overall, minShift, maxShift };
}
