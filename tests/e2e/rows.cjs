const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function checkRows(browser, url = pathToFileURL('index.html').href, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 860 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const wait = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  async function press(selector) {
    if (mobile) await page.tap(selector);
    else await page.click(selector);
    await wait();
  }
  const selected = () => page.inputValue('#module-list');
  const ids = key => page.evaluate(key => DevHub.currentPlan().rows[key].ids, key);
  const module = id => page.evaluate(id => DevHub.currentPlan().modules[id], id);
  const choose = id => page.selectOption('#module-list', id);
  const client = await page.context().newCDPSession(page);
  // В виде спереди проецируем центры корпусов на экран. До отпускания
  // проверяем подсветку, после него проверяем порядок и сохранение выбора.
  async function drag(from, to, height) {
    const box = await page.locator('#model').boundingBox();
    const kitchen = await page.evaluate(() => DevHub.session.kind === 'kitchen');
    const zoom = 0.84 * (kitchen ? 1.23 : 1.31);
    const point = m => ({
      x: box.x + box.width * (0.5 + (m.min[0] + m.max[0]) / 2 * zoom / 6.9),
      y: box.y + box.height * (0.5 + ((kitchen ? 1.31 : 1.29) - height) * zoom / 5.52),
    });
    const start = point(await module(from)), end = point(await module(to));
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    if (mobile) {
      await touch('touchStart', [start]);
      await touch('touchMove', [end]);
    } else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 3 });
    }
    await wait();
    assert.equal(await page.evaluate(() => DevHub.framing.drop), to, 'drop preview for ' + from);
    if (mobile) await touch('touchEnd', []);
    else await page.mouse.up();
    await wait();
    assert.equal(await selected(), from);
  }
  async function insertAndRemove(key, after) {
    await choose(after);
    const original = await ids(key);
    await press('#add-unit');
    if (await page.isVisible('#type-picker')) {
      await press('#type-grid button:enabled >> nth=0');
    }
    const id = await selected();
    const index = original.indexOf(after) + 1;
    assert.equal((await ids(key))[index], id);
    assert.equal((await ids(key)).length, original.length + 1);
    await press('#unit-prev');
    assert.equal((await ids(key))[index - 1], id);
    await press('#remove-unit');
    assert.deepEqual(await ids(key), original);
    await press('#undo');
    assert.ok(await module(id));
    await press('#redo');
    assert.equal(await module(id), undefined);
  }
  try {
    await page.goto(url);
    await press('#enlarge');
    await page.waitForSelector('#model canvas:visible');
    await press('#kitchen-size summary');
    await press('#size-one');
    await page.selectOption('#view', 'front');
    await drag('upper1', 'upper4', 2.1);
    assert.equal((await ids('upper'))[4], 'upper1');
    await press('#undo');
    assert.equal((await ids('upper'))[1], 'upper1');
    await insertAndRemove('base', 'base1');
    await insertAndRemove('tall', 'tall2');
    await choose('block');
    const x = (await module('block')).min[0];
    await press('#unit-next');
    assert.ok((await module('block')).min[0] > x);
    await press('#remove-unit');
    assert.equal(await module('block'), undefined);
    await press('#restore-unit');
    assert.ok(await module('block'));
    await press('[data-layout=linear]');
    await press('#size-one');
    await choose('tall');
    await press('#unit-next');
    assert.ok((await module('tall')).min[0] > 0);
    await press('#remove-unit');
    assert.equal(await module('tall'), undefined);
    await press('#restore-unit');
    assert.ok(await module('tall'));
    await press('[data-layout=ushape]');
    await press('#size-one');
    await insertAndRemove('left', 'left1');
    await insertAndRemove('right', 'right2');
    await press('[data-scene=wardrobe]');
    await press('#kitchen-size summary');
    await page.waitForSelector('#row-tools:visible');
    await page.selectOption('#view', 'front');
    await press('[data-add=rail]');
    const before = await module('main1');
    await drag('main1', 'main3', 1.08);
    assert.equal((await ids('main'))[3], 'main1');
    assert.deepEqual((await module('main1')).items, before.items);
    await press('#remove-unit');
    assert.equal(await module('main1'), undefined);
    await press('#undo');
    assert.deepEqual((await module('main1')).items, before.items);
    await insertAndRemove('main', 'main0');
    await press('[data-layout=walkin]');
    await press('#kitchen-size summary');
    await page.waitForSelector('#row-tools:visible');
    await insertAndRemove('right', 'right0');
    await insertAndRemove('left', 'left0');
    assert.deepEqual(errors, []);
    console.log('Cabinet insert, drag, step, delete, undo and redo OK', mobile ? 'touch' : 'mouse');
  } finally {
    await page.close();
  }
}
module.exports = { checkRows };
