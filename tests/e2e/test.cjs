const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
const { checkMobile } = require('./mobile.cjs');
const { checkZoom } = require('./zoom.cjs');
const { checkEditor } = require('./editor.cjs');
const { checkDimensions } = require('./dimensions.cjs');
const { checkSections } = require('./sections.cjs');
const { checkRows } = require('./rows.cjs');
const { checkTypes } = require('./types.cjs');
const { checkWardrobeTypes } = require('./wardrobe-types.cjs');
const { checkDuplicates } = require('./duplicate.cjs');
async function checkRain(page) {
  const stream = page.locator('#rain span').first();
  const state = () => stream.evaluate(el => getComputedStyle(el).animationPlayState);
  assert.equal(await state(), 'paused');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert.equal(await state(), 'running');
  const time = await stream.evaluate(el => el.getAnimations()[0].currentTime);
  await page.waitForFunction(start => document.querySelector('#rain span').getAnimations()[0].currentTime > start, time);
  await page.click('#rain-toggle');
  assert.equal(await state(), 'paused');
  await page.click('#rain-toggle');
  assert.equal(await state(), 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await state(), 'paused');
  console.log('Background animation OK');
}

async function checkFurniture(page, scene) {
  await page.waitForSelector('canvas:visible');
  const image = () => page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.4));
  // Ищем видимую точку детали рядом с её проекцией. Затем нажимаем мышью,
  // чтобы проверить всю цепочку событий от указателя до изменения модели.
  async function target(type) {
    const points = scene === 'kitchen'
      ? { move: [0.524, 0.59], drawer: [0.837, 0.646], door: [0.708, 0.29] }
      : { move: [0.552, 0.795], drawer: [0.396, 0.626], door: [0.26, 0.44] };
    return page.evaluate(({ type, point }) => {
      const r = document.querySelector('#model').getBoundingClientRect();
      for (const dx of [0, 0.02, -0.02, 0.04, -0.04])
        for (const dy of [0, 0.02, -0.02, 0.04, -0.04]) {
          const x = point[0] + dx, y = point[1] + dy;
          if (DevHub.session.viewer.pick(2 * x - 1, 1 - 2 * y)?.userData.type === type)
            return [r.x + x * r.width, r.y + y * r.height];
        }
      throw new Error('No visible ' + type);
    }, { type, point: points[type] });
  }
  const shift = await page.inputValue('#shift');
  const [x, y] = await target('move');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 58, y, { steps: 3 });
  await page.mouse.up();
  await page.waitForFunction(old => document.querySelector('#shift').value !== old, shift);
  assert.equal(await page.isVisible('#reset'), false);
  for (const type of ['door', 'drawer']) {
    const before = await image();
    await page.mouse.click(...await target(type));
    await page.waitForFunction(type => [...DevHub.state[DevHub.session.kind].open].some(id => id.startsWith(type)), type);
    assert.ok(before !== await image(), type + ' did not move');
    await page.click('[data-part="' + type + '"]');
    assert.equal(await page.evaluate(t => DevHub.session.viewer.isOpen(t), type), true);
  }
  if (scene === 'wardrobe') {
    for (const id of ['width', 'height', 'depth']) {
      const before = await image();
      await page.locator('#' + id).press('Home');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.ok(before !== await image(), id + ' did not change');
      await page.locator('#' + id).press('End');
    }
    await page.click('[data-finish="sage"]');
    assert.equal(await page.innerText('#finish-name'), 'Шалфей');
    await page.locator('#width').press('ArrowLeft');
    await page.locator('#shift').press('Home');
    await page.evaluate(() => document.activeElement.blur());
    await page.screenshot({ path: 'checks/closet-open.jpg', quality: 90 });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: 'checks/closet-mobile.jpg' });
    for (const [width, height] of [[390, 844], [320, 568], [667, 375]]) {
      await page.setViewportSize({ width, height });
      assert.ok(await page.locator('#large').evaluate(el => el.scrollWidth <= el.clientWidth));
      await page.locator('#restore-scene').scrollIntoViewIfNeeded();
      assert.ok(await page.locator('#restore-scene').evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }), 'Reset unreachable at ' + width);
    }
    await page.setViewportSize({ width: 1280, height: 860 });
  } else {
    await page.evaluate(() => document.activeElement.blur());
    await page.screenshot({ path: 'checks/kitchen-open.jpg', quality: 90 });
  }
  for (const type of ['door', 'drawer']) await page.click('[data-part="' + type + '"]');
  assert.equal(await page.evaluate(() => DevHub.state[DevHub.session.kind].open.size), 0);
  console.log(scene, 'controls OK');
}

async function checkKitchens(page, choose) {
  const snapshot = () => page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.4);
  });
  assert.equal(await page.locator('[data-finish]:visible').count(), 6);
  assert.equal(await page.locator('[data-worktop]:visible').count(), 5);
  const layouts = new Set();
  for (const [layout, finish, top] of [
    ['linear', 'sage', 'oak'],
    ['lshape', 'linen', 'granite'],
    ['ushape', 'oak', 'marble'],
    ['island', 'walnut', 'terrazzo'],
  ]) {
    await choose(layout);
    const before = await snapshot();
    layouts.add(before);
    await page.click('[data-finish="' + finish + '"]');
    const changed = await snapshot();
    assert.ok(changed !== before, 'Facade did not change: ' + layout);
    await page.click('[data-worktop="' + top + '"]');
    assert.ok(changed !== await snapshot(), 'Worktop did not change: ' + layout);
    assert.equal(await page.getAttribute('[data-finish][aria-pressed=true]', 'data-finish'), finish);
    await page.screenshot({ path: 'checks/' + layout + '.jpg', quality: 90 });
    await page.click('[data-part=door]');
    await page.click('[data-part=drawer]');
    assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('door') && DevHub.session.viewer.isOpen('drawer')));
    await page.locator('#shift').press('End');
    assert.equal(await page.inputValue('#shift'), layout === 'island' ? '1090' : '540');
  }
  assert.equal(layouts.size, 4);
  await choose('linear');
  assert.equal(await page.innerText('#finish-name'), 'Шалфей');
  assert.equal(await page.innerText('#worktop-name'), 'Дуб');
  assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('drawer')));
  await page.click('#restore-scene');
  assert.equal(await page.innerText('#worktop-name'), 'Белый кварц');
  assert.equal(await page.inputValue('#shift'), '40');
  assert.equal(await page.evaluate(() => DevHub.state.kitchen.open.size), 0);
  await choose('island');
  assert.equal(await page.innerText('#worktop-name'), 'Терраццо');
  await page.click('#restore-scene');
  assert.equal(await page.inputValue('#shift'), '650');
  assert.equal(await page.innerText('#finish-name'), 'Комбинированные');
  for (const [width, height] of [[390, 844], [320, 568], [667, 375]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await page.locator('#large').evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.click('[data-worktop=granite]');
    await page.click('[data-finish=linen]');
    await page.click('#restore-scene');
  }
  await page.setViewportSize({ width: 1280, height: 860 });
  console.log('Kitchen layouts and finishes OK');
}

(async () => {
  // Снимки тестов не перезаписывают иллюстрации из документации.
  await fs.mkdir('checks', { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 140));
    });
    await page.goto(pathToFileURL('index.html').href);
    await page.evaluate(() => document.fonts.ready);
    await checkRain(page);
    assert.equal(await page.locator('.resume[download]').count(), 2);
    const file = await page.locator('.resume').first().getAttribute('href');
    assert.equal(await page.locator('#experience .resume').getAttribute('href'), file);
    assert.equal((await fs.readFile(file)).subarray(0, 5).toString(), '%PDF-');
    assert.equal(await page.locator('script[src*="viewer"]').count(), 0);
    for (const width of [1440, 1280, 1024, 900, 768, 741, 740, 430, 390, 360, 320]) {
      await page.setViewportSize({ width, height: width > 740 ? 930 : 844 });
      const overflow = await page.evaluate(() => document.body.scrollWidth - innerWidth);
      console.log(width, 'overflow', overflow);
      assert.ok(overflow <= 1);
      const buttons = await page.locator('.intro .buttons').evaluate(el => el.scrollWidth - el.clientWidth);
      assert.ok(buttons <= 1, 'Кнопки выходят за границу при ширине ' + width);
      if ([1440, 390, 768].includes(width)) await page.screenshot({ path: 'checks/' + width + '.png' });
    }
    await page.click('#toggle');
    await page.click('nav a[href="#projects"]');
    assert.equal(await page.isVisible('nav'), false);
    await page.click('[data-filter="web"]');
    assert.equal(await page.locator('.card:visible').count(), 3);
    await page.click('[data-filter="3d"]');
    assert.equal(await page.locator('.card:visible').count(), 2);
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.isVisible('#rain'), false);
    assert.equal(await page.locator('.card:visible').count(), 5);
    assert.equal(await page.isVisible('#home'), false);
    await page.emulateMedia({ media: 'screen' });
    await page.click('[data-filter="all"]');
    for (const card of await page.locator('.card').all()) {
      await card.click();
      await page.waitForSelector('#case[open]');
      assert.equal(await page.locator('#case a[href*="lesson-kit"]').count(), 0);
      const title = await page.innerText('#case-title');
      if (await card.evaluate(el => el.querySelector('.wardrobe') !== null)) {
        assert.equal(title, '3D-конфигураторы');
        assert.equal(await page.locator('#case a').getAttribute('href'), 'https://sandi.test.sitenn.pro/admin/calculator');
      }
      console.log(title);
      await page.keyboard.press('Escape');
    }
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.evaluate(async () => {
      document.activeElement.blur();
      window.scrollTo(0, 0);
      await Promise.all(
        [...document.images].map((img) => {
          img.loading = 'eager';
          return img.decode();
        }),
      );
      if (!document.fonts.check('600 20px Onest', 'Разработка')) throw new Error('No font');
    });
    await page.screenshot({ path: 'checks/full.jpg', fullPage: true, quality: 88 });
    await page.click('[data-scene="wardrobe"]');
    assert.equal(await page.locator('#layouts button:visible').count(), 4);
    await page.focus('#model');
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('canvas:visible');
    await page.click('#enlarge');
    await page.waitForSelector('#large[open]');
    await page.screenshot({ path: 'checks/rotated.jpg' });
    await page.click('#reset');
    assert.equal(await page.isVisible('#reset'), false);
    assert.equal(await page.isVisible('canvas'), true);
    await checkFurniture(page, 'wardrobe');
    await page.click('#restore-scene');
    const choose = async type => {
      await page.click('[data-layout="' + type + '"]');
      await page.waitForSelector('canvas:visible');
      assert.equal(await page.getAttribute('[data-layout][aria-pressed=true]', 'data-layout'), type);
    };
    const doors = '[data-part="door"]', drawers = '[data-part="drawer"]';
    const renders = new Set();
    for (const type of ['straight', 'corner', 'sliding', 'walkin']) {
      await choose(type);
      await page.evaluate(() => document.activeElement.blur());
      renders.add(await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.35)));
      await page.screenshot({ path: 'checks/' + type + '.jpg', quality: 90 });
      assert.equal(await page.isVisible(doors), type !== 'walkin');
      if (type === 'walkin') {
        // В начальном ракурсе с каждой стороны доступны оба ящика.
        const drawersAtEntry = await page.evaluate(() => [-0.66, 0.66].flatMap(x =>
          [-0.55, -0.8].map(y => DevHub.session.viewer.pick(x, y)?.name)));
        assert.deepEqual(drawersAtEntry, ['drawer-left2-v0-1', 'drawer-left2-v0-0',
          'drawer-right2-v0-1', 'drawer-right2-v0-0']);
      }
      if (type === 'corner') await page.click('[data-finish="walnut"]');
      if (type === 'sliding') {
        await page.click(drawers);
        assert.equal(await page.evaluate(() => DevHub.state.wardrobe.open.size), 4);
        await page.click(doors);
        assert.equal(await page.evaluate(() => DevHub.session.viewer.isOpen('door')), true);
        await page.click(doors);
        assert.equal(await page.evaluate(() => DevHub.state.wardrobe.open.size), 0);
      }
      await page.locator('#width').press('Home');
      await page.click(drawers);
      assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('drawer')));
    }
    assert.equal(renders.size, 4);
    await choose('corner');
    assert.equal(await page.innerText('#finish-name'), 'Орех');
    assert.equal(await page.inputValue('#width'), '2400');
    await page.click('#restore-scene');
    assert.equal(await page.inputValue('#width'), '3650');
    await choose('walkin');
    assert.equal(await page.inputValue('#width'), '2400');
    console.log('Wardrobe layouts OK');
    await page.click('#large .close');
    await page.locator('.card').first().click();
    await page.click('#demo');
    await page.waitForSelector('#large[open]');
    await checkFurniture(page, 'kitchen');
    await page.click('#restore-scene');
    await checkKitchens(page, choose);
    const b = await page.locator('#model').boundingBox();
    await page.mouse.move(b.x + 160, b.y + 150);
    await page.mouse.down();
    await page.mouse.move(b.x + 240, b.y + 170, { steps: 4 });
    await page.mouse.up();
    await page.waitForSelector('canvas:visible');
    await page.keyboard.press('Escape');
    await page.click('#theme');
    await page.click('#reset');
    await page.click('[data-scene="kitchen"]');
    await page.screenshot({ path: 'checks/dark.jpg' });
    assert.equal(await page.locator('html.dark').count(), 1);
    await page.click('#enlarge');
    await page.click('[data-finish=sage]');
    await page.click('[data-part=drawer]');
    assert.ok(await page.evaluate(() => !DevHub.session.viewer.software));
    await page.evaluate(() => document.querySelector('canvas').getContext('webgl2')
      .getExtension('WEBGL_lose_context').loseContext());
    await page.waitForFunction(() => DevHub.session.active && DevHub.session.viewer.software);
    assert.equal(await page.innerText('#finish-name'), 'Шалфей');
    assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('drawer')));
    await page.click('[data-part=drawer]');
    assert.ok(await page.evaluate(() => !DevHub.session.viewer.isOpen('drawer')));
    console.log('Lost WebGL context OK');
    assert.deepEqual(errors, []);
    await checkMobile(browser);
    await checkZoom(browser);
    await checkEditor(browser);
    await checkDimensions(browser);
    await checkSections(browser);
    await checkSections(browser, undefined, true);
    await checkRows(browser);
    await checkRows(browser, undefined, true);
    await checkTypes(browser);
    await checkTypes(browser, undefined, true);
    await checkWardrobeTypes(browser);
    await checkWardrobeTypes(browser, undefined, true);
    await checkDuplicates(browser);
    await checkDuplicates(browser, undefined, true);
    const fallback = await browser.newPage();
    await fallback.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name.includes('webgl') || name === '2d' ? null : original.call(this, name, ...args);
      };
    });
    await fallback.goto(pathToFileURL('index.html').href);
    await fallback.focus('#model');
    await fallback.keyboard.press('ArrowLeft');
    await fallback.waitForSelector('.hint:has-text("3D недоступно")', { timeout: 10000 });
    for (const type of ['linear', 'lshape', 'ushape', 'island']) {
      await fallback.click('[data-layout="' + type + '"]');
      await fallback.locator('#poster').evaluate(img => img.decode());
      const name = type === 'island' ? 'kitchen' : type;
      assert.equal(await fallback.getAttribute('#poster', 'src'), 'assets/posters/' + name + '.webp');
    }
    await fallback.click('[data-scene="wardrobe"]');
    assert.equal(await fallback.isVisible('#poster'), true);
    for (const type of ['corner', 'sliding', 'walkin', 'straight']) {
      await fallback.click('[data-layout="' + type + '"]');
      await fallback.locator('#poster').evaluate(img => img.decode());
      assert.ok(await fallback.isVisible('#poster'));
    }
    await fallback.click('#enlarge');
    assert.equal(await fallback.isVisible('#controls'), false);
    console.log('Fallback OK');
    console.log('OK');
  } finally {
    await browser.close();
  }
})();
