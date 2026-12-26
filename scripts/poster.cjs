const { chromium } = require('playwright-core');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    page.on('console', (m) => console.log(m.text().slice(0, 160)));
    await page.setContent('<canvas></canvas>');
    await page.addScriptTag({ path: 'assets/js/viewer.js' });
    // При одном проходе сохраняем пробный PNG отдельно от обложек сайта.
    // Для WebP усредняем кадры с разными положениями света, смягчая тени.
    fs.mkdirSync('checks', { recursive: true });
    const num = Number(process.argv[2]) || 1;
    const scenes = ['kitchen', 'linear', 'lshape', 'ushape', 'wardrobe', 'corner', 'sliding', 'walkin'];
    for (const id of scenes.filter(name => !process.argv[3] || process.argv.slice(3).includes(name))) {
      const data = await page.evaluate(
        async ({ id, num }) => {
          const canvas = document.createElement('canvas');
          const viewer = window.createViewer(canvas);
          viewer.size(num === 1 ? 800 : 1500);
          if (id === 'kitchen' || id === 'wardrobe') viewer.select(id);
          else if (['linear', 'lshape', 'ushape'].includes(id)) {
            viewer.select('kitchen', { layout: id, shift: 40, open: new Set() });
          } else viewer.select('wardrobe', {
            layout: id, width: 3650, height: 2700, depth: id === 'walkin' ? 680 : 800,
            finish: id === 'walkin' ? 'linen' : 'graphite', shift: id === 'walkin' ? 0 : 800, open: new Set(),
          });
          if (num === 1) return canvas.toDataURL();
          const { sun, sky } = viewer;
          const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          const w = (ctx.canvas.width = canvas.width),
            h = (ctx.canvas.height = canvas.height);
          const sum = new Float32Array(w * h * 4);
          sky.intensity = 0.71;
          for (let i = 0; i < num; i++) {
            const a = i * 2.39996;
            const up = (i + 0.5) / num;
            const r = Math.sqrt(1 - up * up);
            sun.position.set(7 * r * Math.cos(a) + 2.8, 7 * up + 1.1, 7 * r * Math.sin(a) + 3.7);
            sun.intensity = 3.76;
            viewer.draw();
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(canvas, 0, 0);
            const p = ctx.getImageData(0, 0, w, h).data;
            for (let j = 0; j < p.length; j++) sum[j] += p[j];
            if (i % 10 === 0) console.log(id, i);
          }
          const out = ctx.createImageData(w, h);
          for (let i = 0; i < sum.length; i++) out.data[i] = sum[i] / num;
          ctx.putImageData(out, 0, 0);
          viewer.dispose();
          return ctx.canvas.toDataURL('image/webp', 0.965);
        },
        { id, num },
      );
      fs.writeFileSync(
        num === 1 ? 'checks/' + id + '.png' : 'assets/posters/' + id + '.webp',
        Buffer.from(data.split(',')[1], 'base64'),
      );
    }
  } finally {
    await browser.close();
  }
})();
