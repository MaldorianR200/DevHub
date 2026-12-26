// Dimensions are stored in whole millimetres. Only the scene uses metres.
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const field = (label, value, min, max) => ({ label, value, min, max });

// Share the difference between neighbours, stopping at their individual limits.
// Assign the rounding remainder to the next cabinet so each run closes exactly.
function distribute(total, widths, minimum, locked, limit) {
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

// An id belongs to a cabinet, not to its current slot. History snapshots
// share old arrays, so edits always return new order and width arrays.
const sum = values => values.reduce((a, b) => a + b, 0);
export function cabinetRows(saved, maxWidth) {
  const rows = {};
  function define(key, count, total, limits, minCount = 1) {
    const ids = saved.order?.[key] ?? Array.from({ length: count }, (_, i) => key + i);
    const n = ids.length, minimum = limits(ids);
    // A short row can contain a single wide cabinet.
    const capacity = count => total > count * maxWidth ? Math.ceil(total / count) + 200 : maxWidth;
    const limit = capacity(n);
    const initial = saved[key] ?? Array(n).fill(Math.floor(total / n));
    const widths = distribute(total, initial.map(v => Math.min(limit, v)), minimum, -1, limit);
    const required = sum(minimum);
    function range(i) {
      return [Math.max(minimum[i], total - limit * (n - 1)), Math.min(limit, total - required + minimum[i])];
    }
    function resize(i, value) {
      const next = widths.slice();
      next[i] = value;
      return { ...saved, [key]: distribute(total, next, minimum, i, limit) };
    }
    function arrange(id, action, target) {
      const index = ids.indexOf(id);
      const order = ids.slice(), sizes = widths.slice();
      const data = { ...saved };
      let selected = id;
      if (action === 'add') {
        data.counter = (saved.counter ?? 0) + 1;
        selected = key + '-' + data.counter;
        order.splice(index + 1, 0, selected);
        sizes.splice(index + 1, 0, Math.round(total / (n + 1)));
      } else if (action === 'remove') {
        if (n <= minCount) return null;
        order.splice(index, 1);
        sizes.splice(index, 1);
        delete data[id];
        selected = order[Math.min(index, order.length - 1)];
      } else {
        const dest = ids.indexOf(target);
        if (dest < 0 || dest === index) return null;
        order.splice(dest, 0, ...order.splice(index, 1));
        sizes.splice(dest, 0, ...sizes.splice(index, 1));
      }
      const mins = limits(order);
      if (sum(mins) > total) return null;
      const cap = capacity(order.length);
      data.order = { ...saved.order, [key]: order };
      data[key] = distribute(total, sizes.map(v => Math.min(v, cap)), mins, -1, cap);
      return { data, selected };
    }
    return rows[key] = { ids, widths, required, range, resize, arrange, minCount };
  }
  return { define, rows };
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
  const tower = linear ? (s.noTower ? 0 : s.tower ?? 748) : 668;
  const left = (linear ? -7 : 33) - width / 2, right = left + width;
  const back = -1754, front = back + depth;
  const fields = {
    width: field('Ширина', width, island ? 4260 : 3600, 6000),
    height: field('Высота', height, 2300, 3100),
    depth: field('Глубина столешницы', depth, 600, 850),
  };
  if (!linear) fields.length = field(island ? 'Длина ряда пеналов' : 'Длина крыла', length, 2700, 3900);
  const modules = {};
  const bounds = (x, y, z, w, h, d) => ({
    min: [x, y, z].map(v => v / 1000), max: [x + w, y + h, z + d].map(v => v / 1000),
  });
  const { define, rows } = cabinetRows(s, 1100);
  function row(key, title, n, total, start, build) {
    const run = define(key, n, total, ids => ids.map((id, i) => {
      if (uShape && key === 'base' && i === ids.length - 1) return 710;
      if (id === 'left2' || id === 'tall3') return 600;
      return key === 'tall' && i < 2 ? 440 : 400;
    }));
    let pos = start;
    run.widths.forEach((w, i) => {
      const id = run.ids[i];
      const item = build(pos, w, s[id] ?? {});
      const label = id === 'left2' || id === 'tall3' ? ' · духовка' : '';
      modules[id] = { id, title: title + ' ' + (i + 1) + label, key, index: i, ...item,
        fields: { width: field('Ширина', w, ...run.range(i)), ...item.fields } };
      pos += w;
    });
  }
  const rowStart = linear && s.towerRight ? left : left + tower;
  row('base', 'Тумба', 6, width - tower, rowStart, (x, w, custom) => {
    // Keep the countertop continuous. A lower cabinet sits on a taller plinth.
    const h = custom.height ?? 790;
    const d = clamp(custom.depth ?? depth - 75, depth - 155, depth - 40);
    return { ...bounds(x, 880 - h, back, w, h, d), fields: {
      height: field('Высота корпуса', h, 680, 830),
      depth: field('Глубина корпуса', d, depth - 155, depth - 40),
    } };
  });
  row('upper', 'Навесной шкаф', 6, width - tower, rowStart, (x, w, custom) => {
    const h = Math.min(custom.height ?? height - 1618, height - 1460);
    const d = custom.depth ?? 470;
    return { ...bounds(x, height - h, back, w, h, d), fields: {
      height: field('Высота', h, 550, height - 1460), depth: field('Глубина', d, 320, 550),
    } };
  });
  if (linear) {
    const h = Math.min(height, s.tall?.height ?? height);
    const d = Math.min(depth, s.tall?.depth ?? depth - 50);
    if (tower) modules.tall = { id: 'tall', title: 'Пенал с духовками', ...bounds(s.towerRight ? right - tower : left, 0, back, tower, h, d),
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
    const center = clamp(s.center ?? 37 + (4760 - Math.min(4760, width)) / 4, left + tower + 360 + w / 2, right - 160 - w / 2);
    if (!s.noBlock) modules.block = { id: 'block', title: 'Остров', ...bounds(center - w / 2, 0, 661 - d / 2, w, h, d),
      fields: { center: field('Положение по ширине', Math.round(center - left), Math.ceil(tower + 360 + w / 2), Math.floor(width - 160 - w / 2)),
        width: field('Ширина', w, 1600, Math.min(3200, width - 2050)),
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
  const onCounter = x => rowStart + (x + 1679) * span / 4092;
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
    if (key === 'center') return { ...s, center: next + left };
    if (!item || key === 'tower') return { ...s, [key]: next };
    if (item.key && key === 'width') return rows[item.key].resize(item.index, next);
    return { ...s, [id]: { ...s[id], [key]: next } };
  }
  const spanMin = Math.max(rows.base.required, rows.upper.required);
  fields.width.min = Math.max(fields.width.min, tower + spanMin);
  if (linear) {
    if (tower) modules.tall.fields.tower.max = Math.min(900, width - spanMin);
  } else if (island) fields.length.min = Math.max(fields.length.min, rows.tall.required);
  else {
    const wingMin = Math.max(rows.left.required, rows.right?.required ?? 0);
    fields.length.min = Math.max(fields.length.min, depth + wingMin);
    fields.depth.max = Math.min(fields.depth.max, length - wingMin);
  }
  return { fields, change, modules, rows, overall, minShift, maxShift, spanMin };
}
