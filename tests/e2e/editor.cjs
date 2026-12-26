const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

async function checkEditor(browser, url = pathToFileURL('index.html').href, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 860 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const press = target => mobile ? page.tap(target) : page.click(target);
  // Ждём завершения отложенной пересборки. Сравниваем кадры внутри одного
  // браузера, чтобы результат не зависел от различий между видеокартами.
  const shot = () => page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const canvas = document.querySelector('canvas');
    if (canvas.hidden) throw new Error('Inactive canvas');
    return canvas.toDataURL('image/jpeg', 0.6);
  });
  const accents = () => page.evaluate(() => Object.keys(DevHub.state[DevHub.session.kind].accents).length);
  await page.goto(url);
  await press('#enlarge');
  await page.waitForSelector('canvas:visible');
  assert.ok(await page.isDisabled('#undo'));
  for (const scene of ['kitchen', 'wardrobe']) {
    await press('[data-scene=' + scene + ']');
    const original = await shot();
    const views = new Set([original]);
    for (const view of ['top', 'front']) {
      await page.selectOption('#view', view);
      views.add(await shot());
    }
    assert.equal(views.size, 3);
    await press('#zoom-in');
    assert.equal(await page.innerText('#zoom-value'), '120%');
    await press('#reset');
    assert.equal(await page.inputValue('#view'), 'default');
    assert.ok(original === await shot());
    await press('[data-paint=one]');
    await press('[data-finish=sage]');
    const r = await page.locator('#model').boundingBox();
    const [dx, dy] = scene === 'kitchen' ? [0.708, 0.29] : [0.396, 0.626];
    const clickFront = () => (mobile ? page.touchscreen.tap.bind(page.touchscreen) : page.mouse.click.bind(page.mouse))
      (r.x + dx * r.width, r.y + dy * r.height);
    await clickFront();
    assert.equal(await accents(), 1);
    assert.equal(await page.evaluate(() => DevHub.state[DevHub.session.kind].open.size), 0);
    const painted = await shot();
    assert.ok(painted !== original);
    await press('#undo');
    assert.ok(await shot() === original);
    await press('#redo');
    assert.ok(await shot() === painted);
    await clickFront();
    assert.equal(await accents(), 0);
    await press('#paint-done');
    assert.equal(await page.getAttribute('[data-paint=all]', 'aria-pressed'), 'true');
    if (scene === 'kitchen') {
      await page.selectOption('#backsplash', 'graphite');
      assert.ok(original !== await shot());
      await page.selectOption('#backsplash', 'match');
      await press('[data-worktop=granite]');
      await press('#restore-scene');
      await press('#undo');
      assert.equal(await page.inputValue('#backsplash'), 'match');
      assert.equal(await page.innerText('#worktop-name'), 'Гранит');
    } else {
      const images = new Set([original]);
      for (const n of [4, 2]) {
        await press('[data-drawers="' + n + '"]');
        images.add(await shot());
        await press('[data-part=drawer]');
        assert.equal(await page.evaluate(() => DevHub.state.wardrobe.open.size), n);
        await press('[data-part=drawer]');
      }
      assert.equal(images.size, 3);
      await press('[data-layout=sliding]');
      await press('[data-drawers="4"]');
      await press('[data-part=drawer]');
      assert.equal(await page.evaluate(() => DevHub.state.wardrobe.open.size), 5);
      await press('[data-drawers="2"]');
      await shot();
      assert.equal(await page.evaluate(() => DevHub.state.wardrobe.open.size), 3);
      await page.keyboard.press('Control+z');
      assert.equal(await page.evaluate(() => DevHub.state.wardrobe.open.size), 5);
      await press('[data-layout=straight]');
      assert.equal(await page.evaluate(() => DevHub.state.wardrobe.drawers), 2);
    }
  }
  await press('[data-scene=kitchen]');
  await press('#redo');
  assert.equal(await page.inputValue('#backsplash'), 'light');
  if (!mobile) {
    const r = await page.locator('#model').boundingBox();
    await press('#zoom-in');
    const before = await shot();
    await page.keyboard.down('Shift');
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2 + 35, r.y + r.height / 2 - 18, { steps: 3 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    assert.ok(before !== await shot());
    assert.ok(await page.evaluate(() => DevHub.framing.x > 0 && DevHub.framing.y > 0));
    await press('#reset');
  }
  const download = page.waitForEvent('download');
  await press('#snapshot');
  const file = await download;
  assert.equal(file.suggestedFilename(), 'DevHub-island.png');
  const png = await fs.readFile(await file.path());
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.ok(png.length > 10000);
  const width = await page.evaluate(() => DevHub.session.viewer.software ? 1000 : 1500);
  assert.equal(png.readUInt32BE(16), width);
  assert.equal(png.readUInt32BE(20), width * 0.8);
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await page.locator('#large').evaluate(el => {
      if (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight) return false;
      return [...el.querySelectorAll('.scene-tools button, #view, .close')].every(button => {
        const rect = button.getBoundingClientRect();
        return !rect.width || button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      });
    }), 'Toolbar overlap at ' + width);
  }
  assert.deepEqual(errors, []);
  console.log('Editor OK', mobile ? 'touch' : 'mouse', png.readUInt32BE(16), png.readUInt32BE(20));
  await page.close();
}
module.exports = { checkEditor };
