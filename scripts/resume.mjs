import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.emulateMedia({ media: 'print' });
  await page.goto(pathToFileURL('index.html').href);
  // Карточки создаёт JavaScript, а метрики шрифта влияют на переносы строк.
  // Перед записью проверяем, что готовое резюме помещается на один лист.
  await page.waitForSelector('.card');
  await page.evaluate(() => document.fonts.ready);
  const pdf = await page.pdf({ preferCSSPageSize: true, tagged: true });
  if (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length !== 1) {
    throw new Error('Резюме должно помещаться на одну страницу A4.');
  }
  await writeFile(await page.locator('.resume').first().getAttribute('href'), pdf);
} finally {
  await browser.close();
}
