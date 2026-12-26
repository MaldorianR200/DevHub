const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function checkZoom(browser, url = pathToFileURL('index.html').href) {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 860 },
      isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.setDefaultTimeout(10000);
    const client = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const scale = () => page.evaluate(() => DevHub.framing.scale);
    const snapshot = () => page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.5);
    });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    for (const expanded of [false, true]) {
      if (expanded) {
        await page.click('[data-scene=wardrobe]');
        await page.click('#enlarge');
        await page.waitForSelector('canvas:visible');
      }
      const r = await page.locator('#model').boundingBox();
      const x = r.x + r.width * (expanded ? 0.35 : 0.58);
      const y = r.y + r.height * (expanded ? 0.45 : 0.41);
      const initial = await page.evaluate(() => [scrollY, visualViewport.scale, DevHub.state[DevHub.session.kind].shift]);
      async function pinch(start, end) {
        const contacts = radius => [-1, 1].map((sign, id) => ({
          x: x + (expanded ? sign * radius : 0),
          y: y + (expanded ? 0 : sign * radius), id: id + 1,
        }));
        await touch('touchStart', contacts(start));
        for (let i = 1; i <= 3; i++) await touch('touchMove', contacts(start + (end - start) * i / 3));
        await touch('touchEnd', []);
      }
      if (mobile) await pinch(30, 60);
      else {
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, -360);
      }
      await page.waitForSelector('canvas:visible');
      await page.waitForFunction(() => DevHub.framing.scale > 1.5);
      const near = await snapshot();
      assert.ok(await page.isVisible('#reset'));
      if (mobile) await pinch(80, 24);
      else await page.mouse.wheel(0, 620);
      await page.waitForFunction(() => DevHub.framing.scale < 0.9);
      const far = await snapshot();
      assert.ok(near !== far);
      assert.deepEqual(await page.evaluate(() => [scrollY, visualViewport.scale, DevHub.state[DevHub.session.kind].shift]), initial);
      assert.equal(await page.evaluate(() => DevHub.state[DevHub.session.kind].open.size), 0);
      await page.click('#reset');
      assert.equal(await scale(), 1);
      const normal = await snapshot();
      assert.ok(normal !== near && normal !== far);
      if (mobile && !expanded) {
        // После изменения масштаба жест одним пальцем снова прокручивает страницу.
        await touch('touchStart', [{ x, y, id: 1 }]);
        await touch('touchMove', [{ x, y: y - 80, id: 1 }]);
        await page.waitForFunction(() => scrollY > 0);
        await touch('touchEnd', []);
        assert.equal(await scale(), 1);
      }
      if (!mobile && !expanded) {
        // При увеличении колёсиком под курсором должна остаться та же дверца.
        const pick = () => page.evaluate(() => DevHub.session.viewer.pick(0.416, 0.42)?.name);
        const door = await pick();
        assert.match(door, /^door/);
        await page.mouse.move(r.x + r.width * 0.708, r.y + r.height * 0.29);
        await page.mouse.wheel(0, -500);
        await page.waitForFunction(() => DevHub.framing.scale > 2);
        await snapshot();
        assert.equal(await pick(), door);
        await page.click('#reset');
      }
      if (expanded) {
        await page.locator('#model').press('=');
        assert.ok(await scale() > 1);
        await page.click('[data-finish=sage]');
        assert.ok(await scale() > 1);
        await page.locator('#model').press('Home');
        assert.equal(await scale(), 1);
        assert.equal(await page.innerText('#finish-name'), 'Шалфей');
      }
      console.log(mobile ? 'Pinch' : 'Wheel', expanded ? 'editor' : 'homepage', 'OK');
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
}
module.exports = { checkZoom };
