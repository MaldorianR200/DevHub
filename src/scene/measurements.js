import { Vector3 } from 'three';

// Проецируем восемь углов закрытого корпуса. Открытые дверцы не меняют его габариты.
// Толщину линий задаём в CSS-пикселях. Масштаб контекста учитывает разрешение экрана или снимка.
export function dimensionLines(canvas, camera, bounds, selected, logicalWidth) {
  const ctx = canvas.getContext('2d');
  const w = logicalWidth, h = w * 0.8, ratio = canvas.width / w;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  function project(xyz) {
    const p = new Vector3(...xyz).project(camera);
    return [(1 + p.x) * w / 2, (1 - p.y) * h / 2];
  }
  // Каждый бит индекса выбирает минимум или максимум по одной оси.
  // Пара индексов, отличающихся одним битом, задаёт ребро корпуса.
  const corners = Array.from({ length: 8 }, (_, bits) =>
    project(bounds.min.map((v, i) => bits & (1 << i) ? bounds.max[i] : v)));
  const line = (a, b) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
  };
  const color = '#164ddd';
  const small = w < 420;
  const offset = small ? 12 : 20;
  const labels = [];
  ctx.lineCap = 'round';
  for (const axis of [0, 1, 2]) {
    const bit = 1 << axis;
    const dx = corners[bit][0] - corners[0][0], dy = corners[bit][1] - corners[0][1];
    const length = Math.hypot(dx, dy);
    if (length < 5) continue; // Ребро почти перпендикулярно экрану, подпись не поместится.
    let nx = -dy / length, ny = dx / length;
    // Выбираем крайнее ребро по нормали к проекции. Ширину выносим вниз, высоту влево, глубину вправо.
    if ((axis === 0 && ny < 0) || (axis === 1 && nx > 0) || (axis === 2 && nx < 0)) {
      nx = -nx;
      ny = -ny;
    }
    let edge, best = -Infinity;
    corners.forEach(([x, y], i) => {
      if (i & bit) return;
      if (selected) {
        ctx.strokeStyle = '#3467ffaa';
        ctx.lineWidth = 1;
        line(corners[i], corners[i + bit]);
      }
      if (nx * x + ny * y > best) {
        best = nx * x + ny * y;
        edge = i;
      }
    });
    const a = corners[edge], b = corners[edge + bit];
    const move = ([x, y], n) => [x + nx * n, y + ny * n];
    const from = move(a, offset), to = move(b, offset);
    // Белая подложка сохраняет контраст линий на тёмном дереве и в тёмной теме.
    for (const [stroke, thickness] of [['#ffffffcf', 3], [color, 1.3]]) {
      ctx.lineWidth = thickness;
      ctx.strokeStyle = stroke;
      line(from, to);
      for (const p of [a, b]) line(move(p, 2), move(p, offset + 4));
    }
    const mm = Math.round((bounds.max[axis] - bounds.min[axis]) * 1000);
    labels.push({ text: mm + ' мм', x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2 });
  }
  if (bounds.detail) {
    const { start, depth } = bounds.detail;
    const a = project(start), b = project([start[0], start[1], start[2] + depth / 1000]);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    if (length > 5) {
      const nx = dy / length, ny = -dx / length;
      for (const [stroke, thickness] of [['#ffffffcf', 3], [color, 1.3]]) {
        ctx.lineWidth = thickness;
        ctx.strokeStyle = stroke;
        line(a, b);
        for (const [x, y] of [a, b])
          line([x - nx * 4, y - ny * 4], [x + nx * 4, y + ny * 4]);
      }
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
      const p = [x + nx * (offset + 20), y + ny * (offset + 20)];
      line([x, y], p);
      labels.push({ text: depth + ' мм', x: p[0], y: p[1], detail: true });
    }
  }
  // Сначала пробуем поставить подпись у середины линии. Если место занято,
  // ищем свободную строку выше или ниже и соединяем смещённую подпись с линией.
  const used = [];
  const height = small ? 19 : 23;
  ctx.font = '600 ' + (small ? 11 : 13) + 'px Onest, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (const label of labels) {
    const width = Math.ceil(ctx.measureText(label.text).width) + (small ? 10 : 14);
    const clamp = (v, size, max) => Math.max(size / 2 + 2, Math.min(max - size / 2 - 2, v));
    const x = clamp(label.x, width, w);
    let y = clamp(label.y, height, h);
    const crowded = cy => used.some(p =>
      Math.abs(cy - p.y) < height + 2 && Math.abs(x - p.x) < (width + p.width) / 2 + 3);
    for (const shift of [1, -1, 2, -2]) {
      if (!crowded(y)) break;
      y = clamp(label.y + shift * (height + 3), height, h);
    }
    used.push({ x, y, width });
    if (Math.abs(y - label.y) > height / 2 || Math.abs(x - label.x) > width / 2)
      line([label.x, label.y], [x, y]);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - width / 2, y - height / 2, width, height, 6);
    else ctx.rect(x - width / 2, y - height / 2, width, height);
    ctx.fillStyle = label.detail ? 'white' : color;
    ctx.fill();
    ctx.strokeStyle = label.detail ? color : 'white';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = label.detail ? color : 'white';
    ctx.fillText(label.text, x, y + 0.5);
    ctx.strokeStyle = color;
  }
  canvas.setAttribute('aria-label', labels.map(l => l.text).join(', '));
}
