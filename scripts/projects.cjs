const { chromium } = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (let [name, dir, prefix] of [
      ['lesson', 'EdTech/dist/workspace/browser', '/'],
      ['atom', 'AtomWorld/dist', '/AtomWorld/'],
      ['rowing', 'AdaptiveRowingLMS/dist/adaptive-rowing-lms/browser', '/'],
    ]) {
      const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      // У соседних проектов разные базовые пути. Подставляем их локальные
      // сборки по адресу localhost и блокируем запросы к внешним сайтам.
      await p.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.hostname !== 'localhost') return route.abort();
        const file = path.resolve('..', dir, url.pathname.slice(prefix.length) || 'index.html');
        if (
          file.startsWith(path.resolve('..', dir) + path.sep) &&
          fs.existsSync(file) &&
          fs.statSync(file).isFile()
        )
          return route.fulfill({ path: file });
        return route.fulfill({ status: 404, body: '' });
      });
      await p.goto('http://localhost' + prefix);
      await p.waitForTimeout(1300);
      console.log(name, (await p.locator('body').innerText()).slice(0, 280));
      await p.screenshot({ path: 'assets/images/' + name + '.jpg', quality: 93 });
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
