const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function checkWardrobeTypes(browser, url = pathToFileURL('index.html').href, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 320, height: 568 } : { width: 1280, height: 860 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(12000);
  async function press(selector) {
    if (mobile) await page.tap(selector);
    else await page.click(selector);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  const selected = () => page.evaluate(() =>
    DevHub.currentPlan().modules[document.querySelector('#module-list').value]);
  const image = () => page.evaluate(() => document.querySelector('#model canvas').toDataURL('image/jpeg', 0.5));
  async function choose(type, add = false) {
    await press(add ? '#add-unit' : '#change-unit');
    assert.equal(await page.locator('#type-grid button').count(), 6);
    assert.ok(await page.locator('#type-picker').evaluate(el => el.scrollWidth <= el.clientWidth));
    await press('[data-variant=' + type + ']');
    const result = await selected();
    assert.equal(result.variant, type);
    assert.equal(await page.inputValue('#item-list'), '');
    return result;
  }
  try {
    await page.goto(url);
    await press('[data-scene=wardrobe]');
    await press('#enlarge');
    await page.waitForSelector('#model canvas:visible');
    await press('#kitchen-size summary');
    await page.waitForSelector('#section-tools:visible');
    const before = await selected();
    await press('#add-unit');
    await press('#type-picker .close');
    assert.deepEqual(await selected(), before);
    const types = {
      shelves: ['shelf', 'shelf', 'shelf', 'shelf', 'shelf'],
      drawers: ['drawer', 'drawer', 'drawer', 'drawer'],
      rails: ['rail', 'rail'],
      hanging: ['rail', 'shelf'],
      storage: ['drawer', 'drawer', 'shelf', 'shelf', 'shelf'],
      combined: ['drawer', 'drawer', 'drawer', 'rail', 'shelf'],
    };
    for (const [key, parts] of Object.entries(types)) {
      const old = await image();
      const m = await choose(key);
      assert.deepEqual(m.items.map(i => i.type), parts);
      assert.deepEqual(m.min, before.min);
      assert.deepEqual(m.max, before.max);
      assert.ok(old !== await image(), key);
    }
    await press('[data-add=shelf]');
    const custom = await selected();
    assert.equal(custom.variant, 'custom');
    await choose('combined');
    await press('#undo');
    assert.deepEqual(await selected(), custom);
    await press('#redo');
    assert.equal((await selected()).variant, 'combined');
    for (const [layout, id, type] of [
      ['straight', 'main1', 'rails'], ['corner', 'left1', 'drawers'],
      ['sliding', 'main1', 'storage'], ['walkin', 'right1', 'hanging'],
    ]) {
      if (layout !== 'straight') {
        await press('[data-layout=' + layout + ']');
        await press('#kitchen-size summary');
        await page.waitForSelector('#section-tools:visible');
      }
      await page.selectOption('#module-list', id);
      const added = await choose(type, true);
      assert.notEqual(added.id, id);
      assert.deepEqual(added.items.map(i => i.type), types[type]);
      await press('#unit-prev');
      assert.equal((await selected()).index, added.index - 1);
      assert.equal((await selected()).variant, type);
      await choose(type === 'drawers' ? 'storage' : 'drawers');
      await press('#module-done');
      await press('[data-part=drawer]');
      assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('drawer')));
    }
    await press('[data-layout=straight]');
    await press('#kitchen-size summary');
    await page.waitForSelector('#section-tools:visible');
    await page.selectOption('#module-list', 'main-1');
    assert.equal((await selected()).variant, 'drawers');
    await press('[data-layout=corner]');
    await press('#kitchen-size summary');
    await page.waitForSelector('#section-tools:visible');
    await page.selectOption('#module-list', 'left1');
    for (let i = 0; i < 5; i++) {
      await press('#add-unit');
      if (await page.isVisible('#type-limit')) break;
      await press('[data-variant=shelves]');
    }
    assert.ok(await page.isVisible('#type-limit'));
    assert.match(await page.innerText('#type-limit'), /боковом ряду/);
    assert.equal(await page.locator('#type-grid button:enabled').count(), 0);
    await press('#type-picker .close');
    await choose('rails');
    assert.deepEqual(errors, []);
    console.log('Wardrobe section types OK', mobile ? 'touch' : 'mouse');
  } finally {
    await page.close();
  }
}
module.exports = { checkWardrobeTypes };
