// Локальные координаты тумбы. Начало на полу посередине фасада,
// задняя стенка уходит в сторону −Z. Поворот крыла выполняет models.js.
export function lowerCabinet(m, counter, tools) {
  const { box, cyl, tube, ring, part, drawer, facade, black, birch, steel, chalk } = tools;
  const w = m.fields.width.value / 1000, d = m.fields.depth.value / 1000;
  const plinth = m.min[1], h = 0.88 - plinth;
  const y = plinth + h / 2, z = -0.015, mid = -d + counter / 2;
  box(black, 0, plinth / 2, -d * 0.54, w, plinth, d * 0.9);
  box(black, 0, y, -d + 0.012, w, h, 0.024);
  for (const sign of [-1, 1])
    box(black, sign * (w / 2 - 0.008), y, -d / 2 - 0.0175, 0.016, h, d - 0.035);
  if (m.fixed) {
    box(facade, 0, y, z, w - 0.008, h - 0.01, 0.03);
    return;
  }

  if (m.variant === 'hob') {
    const width = Math.min(w - 0.055, 0.79);
    box(0x191b1e, 0, 0.967, mid, width, 0.016, 0.48, 0.009);
    for (const x of [-1, 1]) for (const side of [-1, 1])
      ring(x * width * 0.24, 0.976, mid + side * 0.112, x === side ? 0.091 : 0.072);
  }
  if (m.variant === 'drawers' || m.variant === 'hob') {
    let bottom = plinth;
    for (const ratio of [0.42, 0.38, 0.2]) {
      drawer(facade, 0, bottom + h * ratio / 2, z, w - 0.008, h * ratio - 0.01, d - 0.14);
      bottom += h * ratio;
    }
    return;
  }

  box(birch, 0, plinth + 0.014, -d / 2, w - 0.036, 0.026, d - 0.08);
  if (m.variant === 'oven' || m.variant === 'dishwasher') {
    const oven = m.variant === 'oven';
    const panelHeight = oven ? 0.135 : 0.075;
    const bottom = plinth + 0.033, top = 0.873 - panelHeight, height = top - bottom;
    const panel = top + panelHeight / 2;
    box(oven ? black : steel, 0, panel, z, w - 0.008, panelHeight, 0.031);
    box(0x132032, 0, panel, 0.003, 0.115, 0.039, 0.008);
    box(0x89d7fb, 0, panel, 0.008, 0.068, 0.011, 0.003);
    for (const side of [-1, 1])
      cyl(oven ? steel : black, side * w * 0.32, panel, 0.01, oven ? 0.032 : 0.012, 0.025,
        oven ? 0.032 : 0.012, Math.PI / 2);
    for (const level of [bottom + 0.12, bottom + height * 0.62]) {
      box(steel, 0, level, -d / 2, w - 0.07, 0.014, d - 0.13);
      for (let i = -3; i <= 3; i++) {
        const x = i * (w - 0.12) / 7;
        if (oven) box(black, x, level + 0.009, -d / 2, 0.008, 0.005, d - 0.15);
        else cyl(chalk, x, level + 0.091, -d / 2, 0.095, 0.018, 0.082, 0, Math.PI / 2);
      }
    }
    const leaf = part('door', [0, bottom, 0], 1.43, accent => {
      box(accent ?? (oven ? black : 0xaaaeb1), 0, bottom + height / 2, z, w - 0.01, height - 0.006, 0.03);
      if (oven) {
        box(0x18202b, 0, bottom + height * 0.46, 0.004, w - 0.09, height * 0.67, 0.009);
        for (const ratio of [0.33, 0.57])
          box(0x333e49, 0, bottom + height * ratio, 0.01, w - 0.14, 0.006, 0.003);
      } else box(steel, 0, bottom + 0.052, 0.002, w - 0.02, 0.068, 0.005);
      box(oven ? steel : black, 0, top - 0.06, 0.023, w * 0.8, 0.031, 0.046);
    });
    leaf.userData.fold = true;
    return;
  }

  const sink = m.variant === 'sink';
  if (sink) {
    const width = Math.min(0.72, w - 0.07);
    box(steel, 0, 0.964, mid, width, 0.012, 0.398, 0.01);
    box(0x303943, 0, 0.972, mid, width - 0.054, 0.008, 0.345);
    cyl(steel, 0, 0.978, mid, 0.035, 0.005);
    cyl(black, 0, 0.981, mid, 0.019, 0.004);
    const tap = mid - 0.232;
    tube(black, [[0, 0.958, tap], [0, 1.23, tap], [0, 1.315, tap + 0.08],
      [0, 1.315, mid], [0, 1.212, mid]], 0.018);
    box(steel, 0, 0.806, mid, width - 0.054, 0.148, 0.345, 0.024);
    tube(steel, [[0, 0.75, mid], [0, 0.51, mid], [0, 0.51, -d + 0.024]], 0.027);
  } else {
    for (const level of [plinth + 0.035, y]) {
      if (level === y) box(birch, 0, level, -d / 2, w - 0.036, 0.024, d - 0.08);
      for (let i = 0; i < 4; i++)
        cyl(chalk, 0, level + 0.024 + i * 0.027, -d / 2, 0.135, 0.024, 0.158);
    }
    if (m.variant === 'open') return;
  }
  const paired = sink || w > 0.8;
  const sides = paired ? [-1, 1] : [m.key === 'left' ? 1 : -1];
  for (const side of sides) {
    part('door', [side * (w / 2 - 0.005), y, 0], side * 1.48, accent => {
      const center = paired ? side * w / 4 : 0;
      box(accent ?? facade, center, y, z, (paired ? w / 2 : w) - 0.007, h - 0.008, 0.03);
      box(steel, paired ? side * 0.04 : -side * (w / 2 - 0.05), 0.73, 0.012, 0.013, 0.18, 0.025);
    });
  }
}
