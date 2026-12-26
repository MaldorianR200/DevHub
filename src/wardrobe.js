import { distribute } from './dimensions.js';

// Item positions are centre heights above the floor, in mm. Each item keeps
// 3 mm clearance on both faces, including when a shorter section is requested.
const thickness = { shelf: 28, rail: 38, drawer: 190 };
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const radius = item => item.h / 2 + 3;
const bottom = 90, cap = 40;
const byHeight = (a, b) => a.y - b.y;
const required = items => items.reduce((n, item) => n + 2 * radius(item), bottom + cap);

function initial(id, height, count) {
  const items = [];
  const add = (type, y, h = thickness[type]) =>
    items.push({ id: id + '-' + items.length, type, y: Math.round(y), h });
  const top = height * 0.805;
  if (id === 'main1') {
    const step = height * 0.279 / count;
    for (let i = 0; i < count; i++) add('drawer', bottom + (i + 0.5) * step, 2 * Math.floor(step / 2) - 12);
    add('rail', top - 125);
  } else if (id.endsWith('1')) add('rail', top - 125);
  else for (let i = 1; i <= 4; i++) add('shelf', bottom + (top - bottom) * i / 5);
  add('shelf', top, 40);
  return items;
}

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

// Snap a dragged part to the nearest free interval. New parts go in the
// largest opening, so adding one never displaces an existing part.
function place(section, item, target) {
  let floor = bottom, best = Infinity, y;
  const r = radius(item);
  const rest = section.items.filter(i => i.id !== item.id);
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
  const wings = layout === 'walkin' || layout === 'corner';
  const back = wings ? -1660 : -1040, cx = wings ? 0 : -340;
  const left = cx - width / 2, right = cx + width / 2;
  const modules = {}, rows = {};
  let minHeight = 2000;
  const field = (label, value, min, max) => ({ label, value, min, max });
  function row(key, title, total, minimum, side) {
    const n = minimum.length;
    const widths = distribute(total, saved[key] ?? Array(n).fill(Math.floor(total / n)), minimum, -1, 1400);
    rows[key] = { widths, minimum, total };
    let start = side ? back + depth : left;
    for (const [index, w] of widths.entries()) {
      const id = key + index;
      const custom = saved[id] ?? {};
      const min = Math.max(1200, required(custom.items ?? []));
      minHeight = Math.max(minHeight, min);
      const h = clamp(custom.height ?? height, min, height);
      // The two end bays in a walk-in face the entrance. Their depth,
      // rather than their width, contributes to the length of the return.
      const turned = layout === 'walkin' && side !== 0 && index === 2;
      const d = Math.min(custom[turned ? 'width' : 'depth'] ?? depth, depth);
      const items = custom.items ? fitHeight(custom.items, h) : initial(id, h, settings.drawers ?? 3);
      const x = side ? side < 0 ? left : right - d : start;
      const z = side ? start : back;
      const maxWidth = Math.min(1400, total - minimum.reduce((a, b) => a + b) + minimum[index]);
      const along = Math.max(minimum[index], total - 1400 * (n - 1));
      modules[id] = {
        id, key, side, turned, index, title: title + ' ' + (index + 1),
        width: turned ? d : w, height: h, depth: turned ? w : d, items,
        min: [x / 1000, 0, z / 1000],
        max: [(x + (side ? d : w)) / 1000, h / 1000, (z + (side ? w : d)) / 1000],
        fields: {
          width: turned ? field('Ширина', d, 350, depth) : field('Ширина', w, along, maxWidth),
          height: field('Высота', h, min, height),
          depth: turned ? field('Глубина', w, along, maxWidth) : field('Глубина', d, 350, depth),
        },
      };
      start += w;
    }
  }
  const corner = depth + 40;
  row('main', 'Секция', width, [wings ? corner : 320, 320, 320, layout === 'walkin' ? corner : 320], 0);
  if (wings) row('left', 'Слева · секция', 2710 - depth, [320, 320, 320], -1);
  if (layout === 'walkin') row('right', 'Справа · секция', 2710 - depth, [320, 320, 320], 1);
  const all = Object.values(modules);
  const overall = {
    min: [left / 1000, 0, back / 1000],
    max: [right / 1000, Math.max(...all.map(m => m.max[1])), Math.max(...all.map(m => m.max[2]))],
  };
  if (wings) overall.detail = { start: [right / 1000, overall.max[1], back / 1000], depth };

  function change(id, key, value) {
    const m = modules[id];
    if (key !== (m.turned ? 'depth' : 'width')) return { ...saved, [id]: { ...saved[id], [key]: value } };
    const { widths, total, minimum } = rows[m.key];
    const next = widths.slice();
    next[m.index] = value;
    return { ...saved, [m.key]: distribute(total, next, minimum, m.index, 1400) };
  }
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
  return { overall, modules, change, update, create, minHeight };
}
