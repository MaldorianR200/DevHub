import * as T from 'three';

// Кэш материалов живёт столько же, сколько и просмотрщик. При смене планировки
// переиспользуем готовые текстуры. Для дерева ключом служит цвет основы,
// для камня название отделки, так как рисунок зависит ещё и от прожилок.
export function createTextures(materials, rand) {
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

  // Для каждой отделки столешницы один раз рисуем каменную крошку и прожилки на общей текстуре.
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

  return { wood, stone };
}
