const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const url = 'https://qiongfangliang-hash.github.io/AI-Look-Landing-Page/?idea=6&palette=original';
const output = path.resolve(__dirname, '../../exports/idea6-original-live.png');
const chrome = process.env.CHROME_PATH || '/usr/bin/google-chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    await page.locator('#screen6').waitFor({ state: 'visible' });
    await page.addStyleTag({ content: `
      html,body{width:390px!important;height:844px!important;overflow:hidden!important;background:#fff!important}
      .review-header,.upload-variant-bar,.side-note{display:none!important}
      .prototype-stage{display:block!important;width:390px!important;height:844px!important;min-height:0!important;margin:0!important;padding:0!important}
      .phone{width:390px!important;height:844px!important;aspect-ratio:auto!important;border-radius:0!important;box-shadow:none!important}
    ` });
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
    await fs.mkdir(path.dirname(output), { recursive: true });
    await page.locator('#phone').screenshot({ path: output, animations: 'disabled' });
    const rect = await page.locator('#phone').boundingBox();
    if (!rect || Math.round(rect.width) !== 390 || Math.round(rect.height) !== 844) {
      throw new Error(`Unexpected phone size: ${JSON.stringify(rect)}`);
    }
    console.log(`Saved ${output}`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
