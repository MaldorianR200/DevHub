import { cabinetRows } from './rows.js';

// Размеры в форме задаются в миллиметрах. При построении границ min и max переводим их в метры для Three.js.
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const field = (label, value, min, max) => ({ label, value, min, max });

// Тип хранится у корпуса и переезжает с ним. Старые планы без явного
// выбора получают ту же расстановку техники, что и исходная кухня.
const floorTypes = ['drawers', 'shelves', 'open', 'sink', 'hob', 'oven', 'dishwasher'];
export const kitchenTypes = {
  drawers: { label: 'С ящиками', min: 400 },
  shelves: { label: 'С полками', min: 400 },
  open: { label: 'Открытые полки', min: 400 },
  sink: { label: 'Под мойку', min: 500 },
  hob: { label: 'Варочная панель', min: 600 },
  oven: { label: 'Под духовку', min: 600 },
  dishwasher: { label: 'Посудомойка', min: 450 },
  double: { label: 'Две дверцы', min: 500 },
  pantry: { label: 'Пенал с полками', min: 400 },
  ovens: { label: 'Пенал с духовками', min: 600 },
};
const optionsFor = key => key === 'upper' ? ['shelves', 'double', 'open']
  : key === 'tall' ? ['pantry', 'ovens'] : floorTypes;

function variantFor(key, id, data, island) {
  if (data[id]?.variant) return data[id].variant;
  if (key === 'tall') return id === 'tall3' || id === 'tall' ? 'ovens' : 'pantry';
  if (key === 'base') {
    if (id === 'base4') return 'sink';
    if (id === (island ? 'base1' : 'base0')) return 'hob';
    return 'drawers';
  }
  return id === 'left2' ? 'oven' : 'shelves';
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
  // Для каждого ряда start задаёт начало вдоль стены. Функция build
  // переводит пройденное расстояние в координаты X или Z конкретного ряда.
  function row(key, title, n, total, start, build) {
    const fixedEnd = uShape && key === 'base';
    const run = define(key, n, total, (ids, data = s) => ids.map((id, i) => {
      if (fixedEnd && i === ids.length - 1) return 710;
      const variant = variantFor(key, id, data, island);
      return Math.max(kitchenTypes[variant].min, key === 'tall' && i < 2 ? 440 : 0);
    }), fixedEnd ? 2 : 1, fixedEnd);
    let pos = start;
    run.widths.forEach((w, i) => {
      const id = run.ids[i];
      const item = build(pos, w, s[id] ?? {});
      const fixed = fixedEnd && i === run.ids.length - 1;
      const variant = fixed ? 'corner' : variantFor(key, id, s, island);
      const label = fixed ? 'Угловая вставка' : kitchenTypes[variant].label;
      modules[id] = { id, title: title + ' ' + (i + 1) + ' · ' + label, key, index: i,
        variant, variants: optionsFor(key), fixed, onCounter: variant === 'sink' || variant === 'hob', ...item,
        fields: { width: field('Ширина', w, ...run.range(i)), ...item.fields } };
      pos += w;
    });
  }
  const rowStart = linear && s.towerRight ? left : left + tower;
  row('base', 'Тумба', 6, width - tower, rowStart, (x, w, custom) => {
    // Верх тумб всегда на одной высоте. Разницу в высоте корпусов компенсирует цоколь.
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
    const variant = variantFor('tall', 'tall', s, island);
    if (tower) modules.tall = { id: 'tall', title: kitchenTypes[variant].label,
      variant, variants: optionsFor('tall'), ...bounds(s.towerRight ? right - tower : left, 0, back, tower, h, d),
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
  // Чаша остаётся в свободном промежутке, когда тумбы с техникой
  // переезжают. Если места совсем нет, временно убираем её со столешницы.
  let minShift = 0, maxShift = 0, hasBowl = true;
  if (block) {
    minShift = Math.ceil((block.min[0] + 0.875) * 100) * 10;
    maxShift = Math.floor((block.max[0] - 0.28) * 100) * 10;
  } else {
    const gaps = [];
    const start = onCounter(island ? -950 : -1679);
    const end = onCounter(1735);
    let cursor = start;
    function gap(to) {
      const min = Math.ceil((cursor + 230) / 10) * 10, max = Math.floor((to - 230) / 10) * 10;
      if (max >= min) gaps.push({ min, max });
    }
    for (const id of rows.base.ids) {
      const m = modules[id];
      if (!m.onCounter) continue;
      gap(Math.min(end, m.min[0] * 1000));
      cursor = Math.max(cursor, m.max[0] * 1000);
    }
    gap(end);
    const best = gaps.find(g => g.min <= 40 && g.max >= 40)
      ?? gaps.sort((a, b) => (b.max - b.min) - (a.max - a.min))[0];
    if (!best) hasBowl = false;
    else {
      const min = Math.ceil((onCounter(-675) + 235) / 10) * 10;
      const max = Math.floor((onCounter(780) - 240) / 10) * 10;
      minShift = Math.max(min, best.min);
      maxShift = Math.min(max, best.max);
      if (maxShift <= minShift) { minShift = best.min; maxShift = best.max; }
    }
  }
  const overall = bounds(left, 0, back, width, height, length);
  // У кухни с крылом габарит по оси Z больше глубины столешницы. Передаём обе величины для размерных линий.
  if (!linear) overall.detail = { start: [right / 1000, 0.96, back / 1000], depth };
  function change(id, key, value) {
    const item = modules[id];
    const f = (item?.fields ?? fields)[key];
    const next = clamp(Math.round(value), f.min, f.max);
    // Поле показывает расстояние от левого края кухни до центра острова.
    // В настройках храним координату центра относительно начала сцены.
    if (key === 'center') return { ...s, center: next + left };
    if (!item || key === 'tower') return { ...s, [key]: next };
    if (item.key && key === 'width') return rows[item.key].resize(item.index, next);
    return { ...s, [id]: { ...s[id], [key]: next } };
  }
  // Верхний и нижний ряды делят одну стену. Для ширины кухни берём
  // более строгое из двух ограничений и отдельно учитываем место пенала.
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
  function configure(id, action, variant) {
    const m = modules[id];
    if (!m || !['add', 'replace'].includes(action) || !m.variants?.includes(variant)) return null;
    if (id === 'tall') {
      if (action !== 'replace') return null;
      return { selected: id, data: { ...s, tall: { ...s.tall, variant } } };
    }
    return rows[m.key].arrange(id, action, null, { variant });
  }
  return { fields, change, configure, modules, rows, overall, minShift, maxShift, hasBowl, spanMin };
}
