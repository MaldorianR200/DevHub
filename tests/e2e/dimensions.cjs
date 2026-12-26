const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs/promises');

async function checkDimensions(browser, url = pathToFileURL('index.html').href, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 860 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  const press = selector => mobile ? page.tap(selector) : page.click(selector);
  const labels = () => page.getAttribute('#measurements', 'aria-label');
  const snapshot = () => page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const canvas = document.querySelector('#model canvas');
    if (canvas.hidden) throw new Error('Model hidden');
    return canvas.toDataURL('image/jpeg', 0.45);
  });
  const number = key => page.locator('#size-rows input[type=number][data-size=' + key + ']');
  async function change(key, value) {
    const previous = await snapshot();
    await number(key).fill(String(value));
    await number(key).press('Enter');
    assert.equal(await number(key).inputValue(), String(value));
    assert.ok(previous !== await snapshot(), 'Geometry unchanged for ' + key + ' ' + value);
  }
  await page.goto(url);
  await press('#enlarge');
  await page.waitForSelector('#model canvas:visible');
  await press('#kitchen-size summary');
  await page.waitForSelector('#measurements:visible');
  for (const [layout, moduleId] of [['island','block'], ['ushape','right1'], ['lshape','left1'], ['linear','tall']]) {
    await press('[data-layout=' + layout + ']');
    await change('width', 5150);
    await change('height', 2650);
    await change('depth', 760);
    if (layout !== 'linear') await change('length', 3450);
    assert.equal(await labels(), '5150 мм, 2650 мм, ' + (layout === 'linear' ? '760' : '3450 мм, 760') + ' мм');
    await press('#size-one');
    await change('width', 830);
    await change('height', 740);
    await change('depth', 660);
    assert.equal(await labels(), '830 мм, 740 мм, 660 мм');
    await page.selectOption('#module-list', 'upper2');
    await change('width', 815);
    await change('height', 700);
    await change('depth', 370);
    await press('#undo');
    assert.equal(await labels(), '815 мм, 700 мм, 470 мм');
    await press('#redo');
    assert.equal(await labels(), '815 мм, 700 мм, 370 мм');
    await page.selectOption('#module-list', moduleId);
    const width = layout === 'island' ? 2350 : 790;
    await change(layout === 'linear' ? 'tower' : 'width', width);
    assert.ok((await labels()).includes(width + ' мм'));
    await press('#module-done');
    await press('[data-part=drawer]');
    await press('[data-part=door]');
    assert.ok(await page.evaluate(() => DevHub.session.viewer.isOpen('door') && DevHub.session.viewer.isOpen('drawer')));
    console.log(layout, 'dimensions OK');
  }
  await press('[data-layout=island]');
  assert.equal(await number('width').inputValue(), '5150');
  await press('#size-one');
  await page.selectOption('#module-list', 'block');
  assert.equal(await number('width').inputValue(), '2350');
  await press('#restore-scene');
  await press('#size-one');
  const r = await page.locator('#model').boundingBox();
  const x = r.x + r.width * (0.5 + 0.208 * 0.84), y = r.y + r.height * (0.5 - 0.21 * 0.84);
  if (mobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  assert.match(await page.inputValue('#module-list'), /^upper/);
  assert.equal(await page.evaluate(() => DevHub.state.kitchen.open.size), 0);
  await press('#module-done');
  await page.selectOption('#view', 'front');
  assert.equal(await labels(), '4760 мм, 2780 мм');
  await page.selectOption('#view', 'top');
  assert.equal(await labels(), '4760 мм, 3260 мм, 720 мм');
  await press('#reset');
  await press('[data-scene=wardrobe]');
  assert.equal(await labels(), '3650 мм, 2700 мм, 800 мм');
  await page.locator('#width').press('Home');
  await snapshot();
  assert.equal(await labels(), '2400 мм, 2700 мм, 800 мм');
  const download = page.waitForEvent('download');
  await press('#snapshot');
  const png = await fs.readFile(await (await download).path());
  // Проверяем сам файл, который скачал пользователь. По цвету подписей
  // определяем, попал ли в PNG слой с размерами поверх модели.
  const blue = await page.evaluate(async url => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.canvas.width = img.width;
    ctx.canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] === 22 && pixels[i + 1] === 77 && pixels[i + 2] === 221) count++;
    return count;
  }, 'data:image/png;base64,' + png.toString('base64'));
  assert.ok(blue > 1000, 'PNG has no dimension labels');
  await press('#measure');
  assert.ok(await page.isHidden('#measurements'));
  assert.deepEqual(errors, []);
  await page.close();
  console.log('On-scene dimensions and annotated PNG OK', mobile ? 'touch' : 'mouse');
}

module.exports = { checkDimensions };
