const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function checkTypes(browser, url = pathToFileURL('index.html').href, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 740 } : { width: 1280, height: 860 },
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
  const read = () => page.evaluate(() => {
    const id = document.querySelector('#module-list').value;
    return DevHub.currentPlan().modules[id];
  });
  const choose = id => page.selectOption('#module-list', id);
  const image = () => page.evaluate(() => document.querySelector('#model canvas').toDataURL('image/jpeg', 0.5));
  async function change(variant, add = false) {
    const old = await read(), before = await image();
    await press(add ? '#add-unit' : '#change-unit');
    await page.waitForSelector('#type-picker:visible');
    assert.ok(await page.locator('#type-picker').evaluate(el => el.scrollWidth <= el.clientWidth));
    await press('[data-variant=' + variant + ']');
    const next = await read();
    assert.equal(next.variant, variant);
    if (add) assert.notEqual(next.id, old.id);
    else assert.equal(next.id, old.id);
    assert.ok(before !== await image(), 'Сцена не изменилась для ' + variant);
    return next;
  }
  try {
    await page.goto(url);
    await press('#enlarge');
    await page.waitForSelector('#model canvas:visible');
    await press('[data-layout=linear]');
    await press('#kitchen-size summary');
    await press('#size-one');
    await choose('base2');
    const first = await read();
    await press('#add-unit');
    await press('#type-picker .close');
    assert.deepEqual(await read(), first);
    for (const type of ['open', 'shelves', 'sink', 'oven', 'dishwasher', 'hob', 'drawers']) {
      const m = await change(type);
      assert.deepEqual(m.min, first.min);
      assert.deepEqual(m.max, first.max);
    }
    await press('#undo');
    assert.equal((await read()).variant, 'hob');
    await press('#redo');
    assert.equal((await read()).variant, 'drawers');
    const added = await change('dishwasher', true);
    await press('#unit-prev');
    assert.equal((await read()).index, added.index - 1);
    assert.equal((await read()).variant, added.variant);
    await press('[data-part=door]');
    assert.ok(await page.evaluate(id => DevHub.state.kitchen.open.has('door-' + id + '-0'), added.id));
    await press('[data-part=door]');
    await choose('tall');
    await change('pantry');
    await choose('upper1');
    await change('double');
    await change('open', true);
    for (const [layout, id, type] of [['island', 'tall2', 'ovens'], ['lshape', 'left2', 'sink'], ['ushape', 'right2', 'drawers']]) {
      await press('[data-layout=' + layout + ']');
      await press('#size-one');
      await choose(id);
      await change(type);
      if (layout === 'ushape') await change('oven', true);
    }
    await press('[data-layout=linear]');
    await press('#size-one');
    await choose(added.id);
    assert.equal((await read()).variant, added.variant);
    await press('#restore-scene');
    assert.ok(!await page.evaluate(id => DevHub.currentPlan().modules[id], added.id));
    assert.deepEqual(errors, []);
    console.log('Kitchen module types OK', mobile ? 'touch' : 'mouse');
  } finally {
    await page.close();
  }
}
module.exports = { checkTypes };
