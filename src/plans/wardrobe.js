import { cabinetRows } from './rows.js';

// Координата y задаёт высоту центра детали над полом в миллиметрах.
// В расчётах добавляем к половине высоты по 3 мм зазора с каждой стороны.
const thickness = { shelf: 28, rail: 38, drawer: 190 };
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const radius = item => item.h / 2 + 3;
const bottom = 90, cap = 40;
const byHeight = (a, b) => a.y - b.y;
const required = items => items.reduce((n, item) => n + 2 * radius(item), bottom + cap);

export const wardrobeTypes = {
  shelves: { label: 'С полками', description: '5 полок' },
  drawers: { label: 'С ящиками', description: '4 ящика внизу' },
  rails: { label: 'Со штангами', description: '2 уровня для одежды' },
  hanging: { label: 'Для пальто', description: 'Штанга и полка' },
  storage: { label: 'Полки и ящики', description: '3 полки и 2 ящика' },
  combined: { label: 'Комбинированная', description: 'Ящики, штанга и полка' },
};
const variants = Object.keys(wardrobeTypes);
const partId = (id, index, revision = 0) => id + '-v' + revision + '-' + index;

function defaultVariant(id, walkIn) {
  if (walkIn && (id === 'main0' || id === 'main3')) return 'hanging';
  if (walkIn && (id === 'left2' || id === 'right2')) return 'storage';
  if (id === 'main1') return 'combined';
  if (id === 'left1' || id === 'right1') return 'hanging';
  return 'shelves';
}

// Пока пользователь не переместил отдельную деталь, пересчитываем раскладку
// при каждой смене высоты. В истории достаточно сохранить тип секции.
function initial(id, revision, height, variant, count) {
  const items = [];
  const add = (type, y, h = thickness[type]) =>
    items.push({ id: partId(id, items.length, revision), type, y: Math.round(y), h });
  const top = height * 0.805;
  function stack(n, step) {
    for (let i = 0; i < n; i++) add('drawer', bottom + (i + 0.5) * step, 2 * Math.floor(step / 2) - 12);
  }
  if (variant === 'drawers') {
    stack(4, Math.min(280, height * 0.17));
    return items;
  }
  if (variant === 'rails') {
    add('rail', height * 0.43);
    add('rail', height * 0.89);
    return items;
  }
  if (variant === 'combined') {
    stack(count, height * 0.279 / count);
    add('rail', top - 125);
  } else if (variant === 'hanging') {
    add('rail', top - 125);
  } else if (variant === 'storage') {
    const step = Math.min(280, height * 0.16);
    stack(2, step);
    const first = bottom + 2 * step + 22;
    add('shelf', first);
    add('shelf', (first + top) / 2);
  } else {
    for (let i = 1; i <= 4; i++) add('shelf', bottom + (top - bottom) * i / 5);
  }
  add('shelf', top, 40);
  return items;
}

// Проходим снизу вверх. Нижнюю границу задаёт предыдущая деталь, верхняя
// оставляет место всем следующим. Так при уменьшении высоты секции сохраняются
// порядок деталей и зазоры, даже если верхние полки приходится опустить.
function fitHeight(items, height) {
  let floor = bottom, ceiling = height - required(items) + bottom;
  return items.map(item => {
    const r = radius(item);
    const y = clamp(item.y, floor + r, ceiling + r);
    floor = y + r;
    ceiling += 2 * r;
    return { ...item, y };
  });
}

// При переносе ищем ближайший к указателю свободный промежуток подходящей высоты.
// Новую деталь ставим в середину самого большого проёма, не сдвигая соседей.
function place(section, item, target) {
  let floor = bottom, best = Infinity, y;
  const r = radius(item);
  const rest = section.items.filter(i => i.id !== item.id);
  // Последний проход проверяет место между верхней деталью и крышкой.
  for (const other of [...rest, null]) {
    const ceiling = other ? other.y - radius(other) : section.height - cap;
    if (ceiling - floor >= r * 2) {
      const pos = target == null ? Math.round((floor + ceiling) / 2)
        : clamp(Math.round(target), floor + r, ceiling - r);
      const cost = target == null ? floor - ceiling : Math.abs(pos - target);
      if (cost < best) { y = pos; best = cost; }
    }
    if (other) floor = other.y + radius(other);
  }
  return y == null ? null : { ...item, y };
}

export function wardrobePlan(settings) {
  const { layout, width, height, depth } = settings;
  const saved = settings.sections ?? {};
  const walkIn = layout === 'walkin';
  const wings = walkIn || layout === 'corner';
  const back = wings ? -1660 : -1040, cx = wings ? 0 : -340;
  const left = cx - width / 2, right = cx + width / 2;
  const modules = {};
  const { define, rows } = cabinetRows(saved, 1400);
  // В гардеробной задний ряд помещается между боковыми. В узкой комнате
  // уменьшаем глубину боковин, оставляя по 320 мм на каждую заднюю секцию.
  const minSection = 320, minDepth = 350, clearance = 40;
  const rearCount = saved.order?.main?.length ?? 4;
  const wingDepth = walkIn ? Math.min(depth, Math.floor((width - rearCount * minSection) / 2) - clearance) : depth;
  const inset = walkIn ? wingDepth + clearance : 0;
  let minHeight = 2000;
  const field = (label, value, min, max) => ({ label, value, min, max });
  function row(key, title, total, side) {
    const run = define(key, side ? 3 : 4, total, ids => ids.map((id, i) =>
      !side && layout === 'corner' && !i ? depth + clearance : minSection
    ), !side && (wings || layout === 'sliding') ? 2 : 1);
    const cross = side ? wingDepth : depth;
    let start = side ? back + depth : left + inset;
    for (const [index, w] of run.widths.entries()) {
      const id = run.ids[index];
      const custom = saved[id] ?? {};
      const min = Math.max(1200, required(custom.items ?? []));
      minHeight = Math.max(minHeight, min);
      const h = clamp(custom.height ?? height, min, height);
      const d = Math.min(custom.cross ?? cross, cross);
      const variant = custom.items ? 'custom' : custom.variant ?? defaultVariant(id, walkIn);
      const count = id === 'main1' ? settings.drawers ?? 3 : custom.drawers ?? 3;
      const items = custom.items ? fitHeight(custom.items, h)
        : initial(id, custom.revision, h, variant, count);
      const label = wardrobeTypes[variant]?.label ?? 'Своё наполнение';
      const x = side ? side < 0 ? left : right - d : start;
      const z = side ? start : back;
      const [along, maxWidth] = run.range(index);
      const end = index === 0 || index === run.ids.length - 1;
      const hinged = layout !== 'walkin' && (side ? id === 'left2' : id === 'main3' || (!wings && id === 'main0'));
      modules[id] = {
        hinged: custom.hinged ?? hinged, endFinish: custom.endFinish ?? end,
        id, key, side, index, variant, variants, title: title + ' ' + (index + 1) + ' · ' + label,
        width: w, height: h, depth: d, items,
        min: [x / 1000, 0, z / 1000],
        max: [(x + (side ? d : w)) / 1000, h / 1000, (z + (side ? w : d)) / 1000],
        fields: {
          width: field('Ширина', w, along, maxWidth),
          height: field('Высота', h, min, height),
          depth: field('Глубина', d, minDepth, cross),
        },
      };
      start += w;
    }
  }
  row('main', 'Секция', width - 2 * inset, 0);
  if (wings) row('left', 'Слева · секция', 2710 - depth, -1);
  if (layout === 'walkin') row('right', 'Справа · секция', 2710 - depth, 1);
  const all = Object.values(modules);
  const overall = {
    min: [left / 1000, 0, back / 1000],
    max: [right / 1000, Math.max(...all.map(m => m.max[1])), Math.max(...all.map(m => m.max[2]))],
  };
  if (wings) overall.detail = { start: [right / 1000, overall.max[1], back / 1000], depth };

  function configure(id, action, variant) {
    const m = modules[id];
    if (!m || !variants.includes(variant)) return null;
    if (action === 'add') return rows[m.key].arrange(id, 'add', null, { variant });
    if (action !== 'replace') return null;
    // Старая полка или ящик могли переехать в другую секцию. Не выдаём
    // новым деталям их идентификаторы, даже при возврате к прежнему типу.
    const section = { ...saved[id], variant, revision: (saved[id]?.revision ?? 0) + 1 };
    delete section.items;
    return { selected: id, data: { ...saved, [id]: section } };
  }
  function duplicate(id) {
    const m = modules[id];
    if (!m) return null;
    const properties = {
      variant: m.variant, height: m.height, cross: m.depth, hinged: m.hinged, endFinish: m.endFinish,
    };
    if (m.variant === 'combined') properties.drawers = m.items.filter(i => i.type === 'drawer').length;
    const result = rows[m.key].arrange(id, 'duplicate', { width: m.width }, properties);
    if (!result) return null;
    const { selected } = result;
    result.data[id] = { ...saved[id], endFinish: m.endFinish };
    // У перенесённых ящиков имена могут относиться к другой секции.
    // Сопоставляем их по деталям, а не по префиксу исходного корпуса.
    const accents = { ...settings.accents };
    const door = accents['door-' + id];
    if (door) accents['door-' + selected] = door;
    const items = m.items.map((item, i) => {
      const next = partId(selected, i);
      const finish = accents['drawer-' + item.id];
      if (finish) accents['drawer-' + next] = finish;
      return { ...item, id: next };
    });
    if (m.variant === 'custom') result.data[selected].items = items;
    return { ...result, accents };
  }
  function change(id, key, value) {
    const m = modules[id];
    if (key === 'width') return rows[m.key].resize(m.index, value);
    return { ...saved, [id]: { ...saved[id], [key === 'height' ? key : 'cross']: value } };
  }
  // Для добавления source пуст, для удаления пуст destination. При переносе
  // готовим обе секции в одной копии настроек. Если места нет, возвращаем null,
  // и деталь остаётся в исходной секции на прежней высоте.
  function update(source, item, destination, y) {
    const next = { ...saved };
    if (source) next[source] = { ...saved[source], items: modules[source].items.filter(i => i.id !== item.id) };
    else next.serial = (saved.serial ?? 0) + 1;
    if (destination) {
      const m = modules[destination];
      const placed = place(m, item, y);
      if (!placed || (source === destination && item.y === placed.y)) return null;
      const items = [...m.items.filter(i => i.id !== item.id), placed].sort(byHeight);
      next[destination] = { ...saved[destination], items };
    }
    return next;
  }
  const create = type => ({ type, h: thickness[type], id: 'new-' + (saved.serial ?? 0) });
  const minWidth = Math.max(2400, rows.main.required + (walkIn ? 2 * (minDepth + clearance) : 0));
  const maxDepth = wings ? Math.min(800, 2710 - Math.max(rows.left.required, rows.right?.required ?? 0),
    walkIn ? 800 : depth + width - rows.main.required) : 800;
  return { overall, modules, rows, change, configure, duplicate, update, create, minHeight, minWidth, maxDepth, inset };
}
