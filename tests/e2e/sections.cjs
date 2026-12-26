const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function checkSections(browser, url = pathToFileURL('index.html').href, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 860 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  async function press(selector) {
    if (mobile) {
      await page.tap(selector);
      await settled();
    } else await page.click(selector);
  }
  const settled = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  // Считываем план и выделение за один вызов, чтобы не сравнить данные
  // из разных кадров во время переноса детали между секциями.
  const read = () => page.evaluate(() => {
    const { modules } = DevHub.session.viewer.wardrobePlan(DevHub.state.wardrobe);
    return { modules, id: DevHub.framing.module, selected: DevHub.framing.item, open: [...DevHub.state.wardrobe.open] };
  });
  async function set(selector, value) {
    await page.fill(selector, String(value));
    await page.press(selector, 'Enter');
    await settled();
    assert.equal(await page.inputValue(selector), String(value));
  }
  await page.goto(url);
  await press('[data-scene=wardrobe]');
  await press('#enlarge');
  await page.waitForSelector('#model canvas:visible');
  await press('#kitchen-size summary');
  await page.waitForSelector('#section-tools:visible');
  await page.selectOption('#view', 'front');
  const r = await page.locator('#model').boundingBox();
  const point = (x, y) => ({
    x: r.x + r.width * (0.5 + x * 1.31 * 0.84 / 6.9),
    y: r.y + r.height * (0.5 + (1.29 - y) * 1.31 * 0.84 / 5.52),
  });
  const client = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  const tap = ({ x, y }) => mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const before = await read();
  const shelf = before.modules.main2.items[1];
  const start = point(0.12, shelf.y / 1000);
  await tap(start);
  assert.equal((await read()).selected, shelf.id);
  const end = point(-0.8, 1.55);
  if (mobile) {
    await touch('touchStart', [start]);
    await touch('touchMove', [point(-0.45, 1.22)]);
    await touch('touchMove', [end]);
    await touch('touchEnd', []);
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 4 });
    await page.mouse.up();
  }
  await settled();
  const moved = await read();
  assert.equal(moved.id, 'main1');
  assert.ok(moved.modules.main1.items.some(i => i.id === shelf.id && Math.abs(i.y - 1550) < 40));
  assert.ok(!moved.modules.main2.items.some(i => i.id === shelf.id));
  await press('#undo');
  assert.deepEqual((await read()).modules, before.modules);
  await press('#redo');
  assert.deepEqual((await read()).modules, moved.modules);
  await set('#item-mm', 1420);
  await press('#remove-item');
  assert.equal((await read()).modules.main1.items.length, before.modules.main1.items.length);
  for (const [layout, section, count] of [
    ['straight', 'main2', 4], ['corner', 'left1', 7], ['sliding', 'main1', 4], ['walkin', 'right1', 10],
  ]) {
    if (layout !== 'straight') {
      await press('[data-layout=' + layout + ']');
      await press('#kitchen-size summary');
      await page.waitForSelector('#section-tools:visible');
    }
    if (layout === 'walkin') {
      // Крайняя секция и её соседка должны открываться в одном ракурсе.
      // Проверяем обе половины каждой секции с левой и правой стороны.
      for (const [row, sign] of [['left', -1], ['right', 1]]) {
        for (const index of [1, 2]) {
          await page.selectOption('#module-list', row + index);
          const hits = await page.evaluate(sign => [0, 0.1, 0.2, 0.3].map(x =>
            DevHub.session.viewer.pick(sign * x, 0)?.userData.moduleId), sign);
          assert.deepEqual(hits, [row + 1, row + 1, row + 2, row + 2]);
        }
      }
    }
    await page.selectOption('#module-list', section);
    assert.equal(Object.keys((await read()).modules).length, count);
    for (const [key, value] of [['width', 780], ['height', 2300], ['depth', 620]])
      await set('#size-rows input[type=number][data-size=' + key + ']', value);
    const m = (await read()).modules[section];
    assert.deepEqual([m.width, m.height, m.depth], [780, 2300, 620]);
    if (m.side) {
      await page.selectOption('#view', 'front');
      await press('#measure');
      const visible = await page.evaluate(id => {
        const { min, max } = DevHub.session.viewer.wardrobePlan(DevHub.state.wardrobe).modules[id];
        const x = (min[0] + max[0]) * 1.31 / 6.9;
        return DevHub.session.viewer.pick(x, 0)?.userData.moduleId;
      }, section);
      assert.equal(visible, section);
      await press('#measure');
      await page.selectOption('#module-list', 'main1');
      await page.selectOption('#module-list', section);
    }
    for (const type of ['shelf', 'rail', 'drawer']) {
      await press('[data-add=' + type + ']');
      await settled();
      const added = await read();
      assert.ok(added.modules[section].items.some(i => i.id === added.selected && i.type === type));
      await page.selectOption('#transfer', 'main3');
      const transferred = await read();
      assert.ok(transferred.modules.main3.items.some(i => i.id === added.selected));
      await press('#remove-item');
      assert.equal((await read()).selected, null);
      await page.selectOption('#module-list', section);
    }
    await press('[data-add=drawer]');
    await settled();
    await press('#module-done');
    await press('[data-part=drawer]');
    assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('drawer')));
    await press('[data-part=drawer]');
    console.log(layout, 'section sizes and contents OK');
  }
  await press('[data-layout=straight]');
  assert.equal((await read()).modules.main2.width, 780);
  await press('#restore-scene');
  assert.deepEqual((await read()).modules, before.modules);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Section editing and drag OK', mobile ? 'touch' : 'mouse');
}

module.exports = { checkSections };
