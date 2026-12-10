const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '../..');
const frames = path.join(root, 'exports/idea5-gif-frames');
const output = path.join(root, 'exports/idea5-original-scroll-fixed.gif');
const ideaScreenshot = path.join(root, 'exports/idea5-original-current.png');
const tipsScreenshot = path.join(root, 'exports/add-photo-tips-current.png');
const url = 'https://qiongfangliang-hash.github.io/AI-Look-Landing-Page/?idea=5&palette=original&still=1';
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const fps = 16;
const totalFrames = 120;

function progressAt(seconds) {
  if (seconds < 2) return 0;
  if (seconds >= 6.5) return 1;
  const t = Math.min(1, (seconds - 2) / 4.5);
  return t * t * (3 - 2 * t);
}

async function encode(width, colors) {
  await new Promise((resolve, reject) => {
    const filter = `[0:v]scale=${width}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a`;
    const proc = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(fps),
      '-i', path.join(frames, 'frame-%04d.png'),
      '-filter_complex', filter, '-loop', '0', output,
    ], { stdio: 'inherit' });
    proc.on('error', reject);
    proc.on('exit', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
  });
}

(async () => {
  await fs.rm(frames, { recursive: true, force: true });
  await fs.mkdir(frames, { recursive: true });
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1400 }, deviceScaleFactor: 2 });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.locator('#screen5').waitFor({ state: 'visible' });
    await page.addStyleTag({ content: '#phone{border-radius:0!important;box-shadow:none!important}.idea-four-scroll{scroll-behavior:auto!important}' });
    const dimensions = await page.evaluate(async () => {
      const images = [...document.querySelectorAll('#screen5 img')];
      images.forEach(image => { image.loading = 'eager'; });
      await Promise.all(images.map(image => image.decode().catch(() => {})));
      await document.fonts.ready;
      const scroll = document.getElementById('idea4Scroll');
      return { phone: document.getElementById('phone').getBoundingClientRect().toJSON(), maxScroll: scroll.scrollHeight - scroll.clientHeight };
    });
    if (Math.round(dimensions.phone.width) !== 390 || Math.round(dimensions.phone.height) !== 844 || dimensions.maxScroll < 500) {
      throw new Error(`Unexpected layout: ${JSON.stringify(dimensions)}`);
    }
    await page.locator('#phone').screenshot({ path: ideaScreenshot, animations: 'disabled' });
    console.log(`Capturing ${totalFrames} frames, scroll range ${dimensions.maxScroll}px`);
    for (let frame = 0; frame < totalFrames; frame++) {
      const progress = progressAt(frame / fps);
      await page.evaluate(value => {
        const scroll = document.getElementById('idea4Scroll');
        scroll.scrollTop = value * (scroll.scrollHeight - scroll.clientHeight);
      }, progress);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.locator('#phone').screenshot({ path: path.join(frames, `frame-${String(frame).padStart(4, '0')}.png`), animations: 'disabled' });
      if (frame % 32 === 0) console.log(`Frame ${frame + 1}/${totalFrames}`);
    }
    await page.locator('#idea4Float button').click();
    await page.locator('#photoTips').waitFor({ state: 'visible' });
    const badWidths = await page.locator('.tips-bad img').evaluateAll(images => images.map(image => image.naturalWidth));
    if (badWidths.length !== 6 || badWidths.some(width => width === 0)) throw new Error(`Bad example failed to load: ${badWidths}`);
    await page.locator('#phone').screenshot({ path: tipsScreenshot, animations: 'disabled' });
    console.log(`Captured popup with six loaded examples: ${badWidths.join(', ')}`);
  } finally {
    await browser.close();
  }
  await encode(780, 256);
  if ((await fs.stat(output)).size > 48 * 1024 * 1024) await encode(720, 192);
  console.log(`Saved ${output} (${(await fs.stat(output)).size} bytes)`);
})().catch(error => { console.error(error); process.exitCode = 1; });
