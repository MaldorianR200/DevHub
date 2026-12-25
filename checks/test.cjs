const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
(async () => {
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
    assert.equal(await page.locator('.card:visible').count(), 5);
    assert.equal(await page.isVisible('#home'), false);
    await page.emulateMedia({ media: 'screen' });
    await page.click('[data-filter="all"]');
    for (const card of await page.locator('.card').all()) {
      await card.click();
      await page.waitForSelector('#case[open]');
      assert.equal(await page.locator('#case a[href*="lesson-kit"]').count(), 0);
      console.log(await page.innerText('#case-title'));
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
    await page.focus('#model');
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('canvas:visible');
    await page.click('#enlarge');
    await page.waitForSelector('#large[open]');
    await page.screenshot({ path: 'checks/rotated.jpg' });
    await page.click('#reset');
    assert.equal(await page.isVisible('#poster'), true);
    await page.click('#large .close');
    await page.locator('.card').first().click();
    await page.click('#demo');
    await page.waitForSelector('#large[open]');
    const b = await page.locator('#model').boundingBox();
    await page.mouse.move(b.x + 160, b.y + 150);
    await page.mouse.down();
    await page.mouse.move(b.x + 240, b.y + 170, { steps: 4 });
    await page.mouse.up();
    await page.waitForSelector('canvas:visible');
    await page.keyboard.press('Escape');
    await page.click('#theme');
    await page.click('#reset');
    await page.screenshot({ path: 'checks/dark.jpg' });
    assert.equal(await page.locator('html.dark').count(), 1);
    assert.deepEqual(errors, []);
    const fallback = await browser.newPage();
    await fallback.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name.includes('webgl') ? null : original.call(this, name, ...args);
      };
    });
    await fallback.goto(pathToFileURL('index.html').href);
    await fallback.focus('#model');
    await fallback.keyboard.press('ArrowLeft');
    await fallback.waitForSelector('.hint:has-text("3D недоступно")', { timeout: 10000 });
    await fallback.click('[data-scene="wardrobe"]');
    assert.equal(await fallback.isVisible('#poster'), true);
    console.log('Fallback OK');
    console.log('OK');
  } finally {
    await browser.close();
  }
})();
