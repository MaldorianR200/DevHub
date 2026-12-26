const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function checkDuplicates(browser, url = pathToFileURL('index.html').href, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 320, height: 568 } : { width: 1280, height: 860 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(12000);
  const wait = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  async function press(selector) {
    if (mobile) await page.tap(selector);
    else await page.click(selector);
    await wait();
  }
  const select = id => page.selectOption('#module-list', id);
  const module = id => page.evaluate(id => DevHub.currentPlan().modules[id], id);
  const accents = () => page.evaluate(() => DevHub.state[DevHub.session.kind].accents);
  const selected = () => page.inputValue('#module-list');
  const dim = m => [(m.fields.width ?? m.fields.tower).value, m.fields.height.value, m.fields.depth.value];
  const parts = m => m.items.map(({ type, y, h }) => [type, y, h]);
  async function duplicate() {
    const id = await selected(), before = await module(id);
    const tools = await page.locator('#row-tools').boundingBox();
    const done = await page.locator('#module-done').boundingBox();
    assert.ok(tools.x >= done.x + done.width && tools.x + tools.width <= page.viewportSize().width);
    await press('#duplicate-unit');
    const copy = await module(await selected());
    assert.notEqual(copy.id, id);
    assert.deepEqual(dim(copy), dim(before));
    assert.deepEqual(dim(await module(id)), dim(before));
    assert.equal(copy.variant, before.variant);
    return copy;
  }
  try {
    await page.goto(url);
    await press('#enlarge');
    await page.waitForSelector('#model canvas:visible');
    await press('#kitchen-size summary');
    await press('#size-one');
    await select('base0');
    await page.evaluate(() => {
      DevHub.state.kitchen.accents['drawer-base0-1'] = 'walnut';
      DevHub.session.viewer.rebuild();
    });
    const base = await duplicate();
    assert.equal((await accents())['drawer-' + base.id + '-1'], 'walnut');
    await press('#undo');
    assert.equal(await module(base.id), undefined);
    assert.deepEqual(await accents(), { 'drawer-base0-1': 'walnut' });
    await press('#redo');
    assert.equal((await accents())['drawer-' + base.id + '-1'], 'walnut');
    await select(base.id);
    await press('#change-unit');
    await press('[data-variant=shelves]');
    assert.equal((await module('base0')).variant, 'drawers');
    await select('block');
    await press('#duplicate-unit');
    assert.equal(await selected(), 'block');
    assert.match(await page.innerText('#scene-notice'), /не хватает места/);
    const width = page.locator('[type=number][data-size=width]');
    await width.fill('1600');
    await width.press('Enter');
    await wait();
    const island = await duplicate();
    assert.ok(island.min[0] > (await module('block')).max[0]);
    await press('#remove-unit');
    assert.equal(await module(island.id), undefined);
    await press('[data-layout=linear]');
    await press('#size-one');
    await select('tall');
    const tower = await duplicate();
    await press('#unit-next');
    assert.ok((await module(tower.id)).min[0] > 0);
    await press('[data-layout=ushape]');
    await press('#size-one');
    await select('base5');
    assert.equal(await page.isVisible('#duplicate-unit'), false);
    await press('[data-scene=wardrobe]');
    await press('#kitchen-size summary');
    await page.waitForSelector('#row-tools:visible');
    await press('[data-add=shelf]');
    const original = await module('main1');
    await page.evaluate(id => {
      DevHub.state.wardrobe.accents['drawer-' + id] = 'sage';
      DevHub.session.viewer.rebuild();
    }, original.items.find(i => i.type === 'drawer').id);
    const copy = await duplicate();
    assert.deepEqual(parts(copy), parts(original));
    assert.ok(copy.items.every(i => original.items.every(j => i.id !== j.id)));
    const drawer = copy.items.find(i => i.type === 'drawer');
    assert.equal((await accents())['drawer-' + drawer.id], 'sage');
    assert.equal(await page.inputValue('#item-list'), '');
    await page.selectOption('#item-list', drawer.id);
    await press('#remove-item');
    assert.deepEqual((await module(original.id)).items, original.items);
    assert.equal((await module(copy.id)).items.length, original.items.length - 1);
    await press('#undo');
    assert.deepEqual((await module(copy.id)).items, copy.items);
    await press('#undo');
    assert.equal(await module(copy.id), undefined);
    await press('#redo');
    assert.deepEqual((await module(copy.id)).items, copy.items);
    assert.deepEqual(errors, []);
    console.log('Duplicate kitchen and wardrobe OK', mobile ? 'touch' : 'mouse');
  } finally {
    await page.close();
  }
}
module.exports = { checkDuplicates };
