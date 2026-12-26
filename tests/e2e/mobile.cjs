const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function checkMobile(browser, url = pathToFileURL('index.html').href) {
  const page = await browser.newPage({
    viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 2, reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  // Отключаем WebGL ещё до запуска приложения. Первый запрос скрипта
  // прерываем отдельно, чтобы проверить повторную загрузку и переход на Canvas 2D.
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name.includes('webgl') ? null : original.call(this, name, ...args);
    };
  });
  await page.route('**/assets/js/viewer.js*', route => route.abort(), { times: 1 });
  await page.goto(url);
  await page.tap('#enlarge');
  await page.waitForSelector('#home .hint:has-text("не загрузилась")');
  await page.tap('#enlarge');
  await page.waitForSelector('canvas:visible');
  assert.ok(await page.evaluate(() => DevHub.session.viewer.software));
  const snapshot = () => page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const canvas = document.querySelector('canvas');
    if (!canvas || canvas.hidden) throw new Error('Missing drawing');
    return canvas.toDataURL('image/jpeg', 0.5);
  });
  async function change(selector, fraction) {
    const before = await snapshot();
    const control = page.locator(selector);
    if (fraction) {
      const { width, height } = await control.boundingBox();
      await control.tap({ position: { x: width * fraction, y: height / 2 } });
    } else await control.tap();
    assert.ok(before !== await snapshot(), 'No visible change on tap ' + selector);
  }
  const room = await page.locator('#model').boundingBox();
  await page.touchscreen.tap(room.x + room.width * 0.708, room.y + room.height * 0.29);
  await page.waitForFunction(() => DevHub.state.kitchen.open.size === 1);
  await change('#restore-scene');
  await page.waitForFunction(() => DevHub.state.kitchen.open.size === 0);
  for (const layout of ['linear', 'lshape', 'ushape', 'island']) {
    await change('[data-layout=' + layout + ']');
    await change('[data-finish=sage]');
    await change('[data-worktop=granite]');
  }
  await change('#shift', 0.2);
  await change('[data-part=door]');
  await change('[data-part=drawer]');
  await page.screenshot({ path: 'checks/mobile-kitchen.png' });
  await change('[data-scene=wardrobe]');
  for (const layout of ['corner', 'walkin', 'sliding', 'straight']) {
    await change('[data-layout=' + layout + ']');
    await change('#width', 0.23);
  }
  await change('#height', 0.5);
  await change('#depth', 0.35);
  await change('[data-finish=walnut]');
  await change('#shift', 0.32);
  await change('[data-part=door]');
  await change('[data-part=drawer]');
  await page.screenshot({ path: 'checks/mobile-wardrobe.png' });
  await page.setViewportSize({ width: 844, height: 390 });
  await change('#restore-scene');
  await change('[data-scene=kitchen]');
  assert.equal(await page.innerText('#finish-name'), 'Шалфей');
  assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('drawer')));
  await change('[data-worktop=oak]');
  await page.tap('#large .close');
  await page.waitForSelector('#home #enlarge:visible');
  assert.equal((await page.innerText('#enlarge')).trim(), 'Настроить');
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Mobile editor without WebGL OK');
}
module.exports = { checkMobile };
