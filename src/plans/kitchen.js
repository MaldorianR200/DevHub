import { islandPlan } from './islands.js';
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
  // В прямой кухне пеналы могут стоять по обе стороны от рабочих рядов.
  const order = s.towers ?? (s.towerRight ? ['run', 'tall'] : ['tall', 'run']);
  const towers = linear && !s.noTower ? order.filter(id => id !== 'run') : [];
  const towerWidth = id => s[id]?.tower ?? s.tower ?? 748;
  const tower = linear ? towers.reduce((sum, id) => sum + towerWidth(id), 0) : 668;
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
      // Смешанная отделка пеналов и декор верхнего ряда зависят от позиции
      // в исходном проекте. При копировании сохраняем их вместе с корпусом.
      item.style = s[id]?.style ?? i;
      modules[id] = { id, title: title + ' ' + (i + 1) + ' · ' + label, key, index: i,
        variant, variants: optionsFor(key), fixed, onCounter: variant === 'sink' || variant === 'hob', ...item,
        fields: { width: field('Ширина', w, ...run.range(i)), ...item.fields } };
      pos += w;
    });
  }
  const rowStart = linear ? towers.reduce((x, id) =>
    order.indexOf(id) < order.indexOf('run') ? x + towerWidth(id) : x, left) : left + tower;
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
  const islands = island ? islandPlan(s, left, right, tower) : null;
  if (linear) {
    let x = left;
    for (const id of s.noTower ? [] : order) {
      if (id === 'run') { x += width - tower; continue; }
      const w = towerWidth(id);
      const h = Math.min(height, s[id]?.height ?? height);
      const d = Math.min(depth, s[id]?.depth ?? depth - 50);
      const variant = variantFor('tall', id, s, island);
      const index = order.indexOf(id);
      const label = kitchenTypes[variant].label;
      modules[id] = { id, title: towers.length === 1 ? label : label + ' · ' + (towers.indexOf(id) + 1),
        variant, variants: optionsFor('tall'), index, last: index === order.length - 1, ...bounds(x, 0, back, w, h, d),
        fields: { tower: field('Ширина', w, 600, 900),
          height: field('Высота', h, 2100, height), depth: field('Глубина', d, 550, depth) } };
      x += w;
    }
  } else if (island) {
    row('tall', 'Пенал', 5, length, back, (z, w, custom) => {
      const h = Math.min(custom.height ?? height, height), d = custom.depth ?? tower;
      return { ...bounds(left, 0, z, d, h, w), fields: {
        height: field('Высота', h, 2100, height), depth: field('Глубина', d, 580, tower),
      } };
    });
    fields.width.min = Math.max(fields.width.min, islands.minWidth);
    for (const [i, unit] of islands.units.entries()) {
      const { id, w, center, min, max, maxWidth } = unit;
      const h = s[id]?.height ?? 1010, d = s[id]?.depth ?? 1110;
      modules[id] = { id, title: islands.units.length === 1 ? 'Остров' : 'Остров ' + (i + 1),
        ...bounds(center - w / 2, 0, 661 - d / 2, w, h, d),
        fields: { center: field('Положение по ширине', Math.round(center - left), Math.round(min - left), Math.round(max - left)),
          width: field('Ширина', w, 1600, maxWidth),
          height: field('Высота', h, 850, 1150), depth: field('Глубина', d, 850, 1300) } };
    }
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
  const blocks = island ? islands.units.map(unit => unit.id) : [];
  const block = modules[blocks[0]];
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
    if (key === 'center') return { ...s, [id]: { ...s[id], center: next + left } };
    if (!item) return { ...s, [key]: next };
    if (item.key && key === 'width') return rows[item.key].resize(item.index, next);
    return { ...s, [id]: { ...s[id], [key]: next } };
  }
  // Верхний и нижний ряды делят одну стену. Для ширины кухни берём
  // более строгое из двух ограничений и отдельно учитываем место пенала.
  const spanMin = Math.max(rows.base.required, rows.upper.required);
  fields.width.min = Math.max(fields.width.min, tower + spanMin);
  if (linear) {
    for (const id of towers) modules[id].fields.tower.max = Math.min(900, width - tower - spanMin + towerWidth(id));
  } else if (island) fields.length.min = Math.max(fields.length.min, rows.tall.required);
  else {
    const wingMin = Math.max(rows.left.required, rows.right?.required ?? 0);
    fields.length.min = Math.max(fields.length.min, depth + wingMin);
    fields.depth.max = Math.min(fields.depth.max, length - wingMin);
  }
  function configure(id, action, variant) {
    const m = modules[id];
    if (!m || !['add', 'replace'].includes(action) || !m.variants?.includes(variant)) return null;
    if (m.fields.tower) {
      if (action !== 'replace') return null;
      return { selected: id, data: { ...s, [id]: { ...s[id], variant } } };
    }
    return rows[m.key].arrange(id, action, null, { variant });
  }
  function duplicate(id) {
    const m = modules[id];
    if (!m || m.fixed) return null;
    if (m.fields.center) return islands.duplicate();
    const properties = { ...s[id], variant: m.variant, style: m.style };
    let result;
    if (m.fields.tower) {
      if (tower + towerWidth(id) + spanMin > width) return null;
      const counter = (s.counter ?? 0) + 1;
      const selected = 'tower-' + counter;
      const next = order.slice();
      next.splice(m.index + 1, 0, selected);
      result = { selected, data: { ...s, counter, towers: next, [selected]: properties } };
    } else {
      result = rows[m.key].arrange(id, 'duplicate', { width: m.fields.width.value }, properties);
      if (!result) return null;
      result.data[id] = { ...s[id], style: m.style };
    }
    const accents = { ...settings.accents };
    for (const [name, finish] of Object.entries(accents)) {
      for (const type of ['door', 'drawer']) {
        const prefix = type + '-' + id + '-';
        if (name.startsWith(prefix)) accents[type + '-' + result.selected + '-' + name.slice(prefix.length)] = finish;
      }
    }
    return { ...result, accents };
  }

  function arrangeSeparate(id, action, target) {
    if (action === 'restore') {
      const selected = s.noTower ? order.find(key => key !== 'run') : (s.blocks ?? ['block'])[0];
      if (s.noTower && spanMin + towerWidth(selected) > width) return null;
      return { selected, data: { ...s, noBlock: false, noTower: false } };
    }
    const m = modules[id];
    const isIsland = !!m.fields.center;
    if (action === 'remove') {
      const ids = isIsland ? blocks : towers;
      const data = { ...s };
      if (ids.length === 1) {
        data[isIsland ? 'noBlock' : 'noTower'] = true;
        return { selected: rows.base.ids[0], data };
      }
      data[isIsland ? 'blocks' : 'towers'] = (isIsland ? blocks : order).filter(key => key !== id);
      delete data[id];
      return { selected: ids.find(key => key !== id), data };
    }
    if (isIsland) {
      const center = m.fields.center;
      const value = clamp(center.value + (action === 'step' ? 100 * target : target), center.min, center.max);
      if (value === center.value) return null;
      return { selected: id, data: change(id, 'center', value) };
    }
    // Перетаскивание показывает край кухни, стрелка сдвигает на одно место.
    const dest = action === 'move' ? (target > 0 ? order.length - 1 : 0) : m.index + Math.sign(target);
    if (!order[dest] || dest === m.index) return null;
    const next = order.slice();
    next.splice(dest, 0, ...next.splice(m.index, 1));
    return { selected: id, data: { ...s, towers: next } };
  }
  return { fields, change, configure, duplicate, arrangeSeparate, towers, blocks, islandLimit: islands?.limit,
    modules, rows, overall,
    minShift, maxShift, hasBowl, spanMin };
}
