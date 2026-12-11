const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const url = 'https://qiongfangliang-hash.github.io/AI-Look-Landing-Page/?idea=1&palette=original';
const outputDir = path.resolve(__dirname, '../../exports');
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1400 }, deviceScaleFactor: 2 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    await page.locator('#libraryTipsLink').waitFor({ state: 'attached' });
    await page.locator('#screen1 .open-upload').first().click();
    await page.locator('#photoTips').waitFor({ state: 'visible' });
    await page.evaluate(async () => {
      const images = [...document.querySelectorAll('#uploadSheet img')];
      for (const image of images) image.loading = 'eager';
      await Promise.all(images.map(image => image.decode().catch(() => {})));
      await document.fonts.ready;
    });
    // Export the phone content without the desktop presentation frame.
    await page.addStyleTag({ content: '#phone{border-radius:0!important;box-shadow:none!important}' });
    const phone = page.locator('#phone');
    const rect = await phone.boundingBox();
    if (!rect || Math.round(rect.width) !== 390 || Math.round(rect.height) !== 844) {
      throw new Error(`Unexpected phone size: ${JSON.stringify(rect)}`);
    }
    await fs.mkdir(outputDir, { recursive: true });
    const tipsPath = path.join(outputDir, 'photo-selection-tips-current-hd.png');
    await phone.screenshot({ path: tipsPath, animations: 'disabled' });
    await page.locator('#photoTipsClose').click();
    await page.locator('#photoTips').waitFor({ state: 'hidden' });
    const libraryPath = path.join(outputDir, 'photo-library-current-hd.png');
    await phone.screenshot({ path: libraryPath, animations: 'disabled' });
    console.log(`Saved ${tipsPath}`);
    console.log(`Saved ${libraryPath}`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
