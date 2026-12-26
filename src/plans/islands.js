// Острова стоят в пределах одной линии перед кухней. Оставляем проход
// у пеналов и зазор между столешницами. При предельной ширине кухни
// (6000 мм) помещаются не более двух островов шириной от 1600 мм.
const gap = 100;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function islandPlan(s, left, right, tower) {
  const start = left + tower + 360, end = right - 160;
  const width = right - left;
  const ids = s.noBlock ? [] : s.blocks ?? ['block'];
  const pair = ids.length === 2;
  const widths = ids.map(id => pair ? s[id].width :
    clamp(s[id]?.width ?? 2670, 1600, Math.min(3200, width - 2050)));
  const minWidth = pair ? width - (end - start) + widths[0] + gap + widths[1] : 0;
  const limit = Math.floor((end - start - gap) / 2);
  const position = id => s[id]?.center ?? s.center ?? 37 + (4760 - Math.min(4760, width)) / 4;
  const units = [];
  for (const [i, id] of ids.entries()) {
    const w = widths[i];
    const min = i ? units[0].center + widths[0] / 2 + gap : start;
    const max = pair && !i ? end - widths[1] - gap : end;
    const center = clamp(position(id), min + w / 2, max - w / 2);
    units.push({ id, w, center, min: min + w / 2, max: max - w / 2,
      maxWidth: pair ? Math.min(3200, w + width - minWidth) : Math.min(3200, width - 2050) });
  }
  if (pair) units[0].max = units[1].center - widths[1] / 2 - gap - widths[0] / 2;
  function duplicate() {
    if (ids.length !== 1) return null;
    const { id, w, center } = units[0];
    if (w > limit) return null;
    const counter = (s.counter ?? 0) + 1;
    const selected = 'island-' + counter;
    const x = Math.min(center, end - 1.5 * w - gap);
    return { selected, data: { ...s, counter, blocks: [id, selected],
      [id]: { ...s[id], width: w, center: x },
      [selected]: { ...s[id], width: w, center: x + w + gap } } };
  }
  return { units, minWidth, duplicate, limit };
}
