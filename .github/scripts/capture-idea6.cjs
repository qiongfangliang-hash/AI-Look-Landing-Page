const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const url = 'https://qiongfangliang-hash.github.io/AI-Look-Landing-Page/?idea=6&palette=original';
const output = path.resolve(__dirname, '../../exports/idea6-original-browser-mac.png');
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1400 }, deviceScaleFactor: 2 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    await page.locator('#screen6').waitFor({ state: 'visible' });
    await page.evaluate(async () => {
      const images = [...document.querySelectorAll('#screen6 img')];
      for (const image of images) image.loading = 'eager';
      await Promise.all(images.map(image => image.decode().catch(() => {})));
      const product = document.querySelector('.six-product-image');
      const background = product && getComputedStyle(product).backgroundImage.match(/url\(["']?(.*?)["']?\)/);
      if (background) {
        const sheet = new Image();
        sheet.src = background[1];
        await sheet.decode();
      }
      await document.fonts.ready;
    });
    // Remove only the presentation frame. Preserve the desktop layout and Mac font rendering.
    await page.addStyleTag({ content: '#phone{border-radius:0!important;box-shadow:none!important}' });
    await fs.mkdir(path.dirname(output), { recursive: true });
    const rect = await page.locator('#phone').boundingBox();
    if (!rect || Math.round(rect.width) !== 390 || Math.round(rect.height) !== 844) {
      throw new Error(`Unexpected phone size: ${JSON.stringify(rect)}`);
    }
    await page.locator('#phone').screenshot({ path: output, animations: 'disabled' });
    console.log(`Saved ${output}`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
