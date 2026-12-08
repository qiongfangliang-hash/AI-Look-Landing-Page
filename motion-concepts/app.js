/* AI Look · motion concepts prototype with refreshed model and product images. */
const CONCEPTS = {
  b: {
    kicker: 'CONCEPT B · 动效方向', title: '逐件上身',
    desc: '成片先以模糊状态“显影”，每飞来一件单品，就点亮对应的身体区域：上衣 → 裤子 → 鞋。用户能直观看到每件商品穿在了哪里。',
    steps: [
      { s: 1, t: '识别照片：自拍 + 扫描框' },
      { s: 2, t: '自拍缩小、飞到成片中脸的位置（“这就是你”）' },
      { s: 3, t: '上衣飞入，扫描线点亮上半身' },
      { s: 4, t: '裤子飞入，点亮腿部' },
      { s: 6, t: '鞋子飞入，成片完整呈现' },
      { s: 8, t: '品牌渐变描边，状态变为 Look ready' },
    ],
    why: [
      '用动效本身讲清楚功能：每件商品对应身体的一个区域，不需要额外解释。',
      '模糊 → 清晰的显影，比白闪更像 AI 生成，也更克制。',
      '进度文案放在 look 正中央：没有胶囊底板，只用柔光衬底；小字号 + 闪烁的 ✦ + 渐变色计数（2/3）+ 3 段进度条。文案随步骤变化，可直接复用到真实生成的 loading；完成时淡出，由渐变描边表示 Look ready。',
      '保留现有粉橙渐变和衬线标题，改动最小、最容易落地。',
    ],
    timeline: [[200, 1], [1300, 2], [2050, 3], [2800, 4], [3300, 5], [4000, 6], [4500, 7], [5400, 8]], end: 8800,
  },
  c: {
    kicker: 'CONCEPT C · 品牌 / 情绪方向', title: '风格等式',
    desc: '用大字讲出公式：You + Pick For You = Fashion Look。单品像发牌一样展开，合成一张卡片后翻面揭晓成片，两侧是同一位模特的其他 Look。深色背景让照片和品牌渐变更突出。',
    steps: [
      { s: 1, t: '“You”：自拍出现' },
      { s: 2, t: '“+ Pick For You”：标题行出现 3 个商品小图，3 张单品卡发牌展开' },
      { s: 3, t: '自拍和单品合成一张卡' },
      { s: 4, t: '“= Fashion Look”：卡片 3D 翻面揭晓成片，两侧露出同一模特的另外 2 套 Look' },
      { s: 5, t: '底部出现 “ITEMS IN THIS LOOK” 单品清单（纯展示，无按钮样式）' },
    ],
    why: [
      '大字公式一眼讲清功能，标题本身就是动画的一部分。',
      '发牌 + 翻牌有“开奖”感，适合做分享和投放素材。',
      '深色背景显得高级，照片和渐变在暗底上更亮。',
      '结尾用一条克制的单品清单交代“这套 Look 用了哪 3 件”，不用胶囊和箭头，不会被误认为按钮。',
    ],
    timeline: [[200, 1], [1000, 2], [2500, 3], [3300, 4], [4500, 5]], end: 8400,
  },
};
const assetSrc = p => p;
const MODELS = { female: { lookName: 'Sunday Café' }, male: { lookName: 'City Chic' } };
const B_CHIP = { 1: ['Reading your photo…', ''], 2: ['Matching a top', '1/3'], 4: ['Matching pants', '2/3'], 6: ['Matching shoes', '3/3'], 8: ['Your look is ready', ''] };

const phone = document.getElementById('phone');
const canvas = document.getElementById('canvas');
const sheet = document.getElementById('uploadSheet');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const isEmbedded = params.get('embed') === '1';
const paletteNames = ['original', 'aurora', 'sunset', 'spring', 'summer-blue', 'teal-cream'];
let hostActive = !isEmbedded;
document.documentElement.dataset.palette = paletteNames.includes(params.get('palette')) ? params.get('palette') : 'original';
let concept = CONCEPTS[params.get('concept')] ? params.get('concept') : 'b';
let modelMode = ['female', 'male'].includes(params.get('model')) ? params.get('model') : 'auto';
let model = modelMode === 'auto' ? (concept === 'b' ? 'male' : 'female') : modelMode;
let timers = [];
let currentStep = 0;
let lastSampleSwipeAt = 0;

/* ---------- scale the 390×844 canvas to the phone ---------- */
const fit = () => canvas.style.setProperty('--s', phone.clientWidth / 390);
new ResizeObserver(fit).observe(phone);
fit();

/* ---------- data binding ---------- */
function applyModel() {
  phone.dataset.model = model;
  document.querySelectorAll('[data-img]').forEach(img => {
    const src = assetSrc(`assets/${model}-${img.dataset.img}.jpg`);
    if (src && img.getAttribute('src') !== src) { img.classList.remove('is-missing'); img.src = src; }
  });
  document.querySelectorAll('[data-text="lookName"]').forEach(el => { el.textContent = MODELS[model].lookName; });
  document.querySelectorAll('[data-sample-model]').forEach(button => {
    const active = button.dataset.sampleModel === model;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

/* ---------- info panel ---------- */
function renderInfo() {
  const c = CONCEPTS[concept];
  document.getElementById('infoKicker').textContent = c.kicker;
  document.getElementById('infoTitle').textContent = c.title;
  document.getElementById('infoDesc').textContent = c.desc;
  document.getElementById('infoSteps').innerHTML = c.steps.map(st => `<li data-s="${st.s}">${st.t}</li>`).join('');
  document.getElementById('infoWhy').innerHTML = c.why.map(w => `<li>${w}</li>`).join('');
}
function highlightStep(n) {
  const items = [...document.querySelectorAll('#infoSteps li')];
  let on = null;
  items.forEach(li => { if (+li.dataset.s <= n) on = li; });
  items.forEach(li => li.classList.toggle('is-on', li === on));
}

/* ---------- timeline ---------- */
const screenEl = () => document.querySelector(`.scr[data-concept="${concept}"]`);
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function later(ms, fn) { timers.push(setTimeout(fn, ms)); }

function setStep(scr, n) {
  currentStep = n;
  for (let i = 1; i <= 8; i++) scr.classList.toggle(`s${i}`, i <= n);
  highlightStep(n);
  const chipKey = Math.max(0, ...Object.keys(B_CHIP).map(Number).filter(k => k <= n));
  if (concept === 'b' && chipKey) {
    const [label, count] = B_CHIP[chipKey];
    const line = document.getElementById('bChipLine');
    const t = document.getElementById('bChipText');
    const cnt = document.getElementById('bChipCount');
    if (t.textContent !== label || cnt.textContent !== count) {
      line.classList.add('swap');
      setTimeout(() => { t.textContent = label; cnt.textContent = count; line.classList.remove('swap'); }, 160);
    }
  }
}


function play() {
  clearTimers();
  applyModel();
  const scr = screenEl();
  const c = CONCEPTS[concept];
  scr.classList.add('no-anim');
  scr.classList.remove('is-leaving');
  setStep(scr, 0);
  if (concept === 'b') { document.getElementById('bChipText').textContent = B_CHIP[1][0]; document.getElementById('bChipCount').textContent = ''; }
  void scr.offsetWidth;
  scr.classList.remove('no-anim');

  if (reduceMotion) { const last = c.timeline.at(-1); if (last) setStep(scr, last[1]); return; }
  c.timeline.forEach(([ms, n]) => later(ms, () => setStep(scr, n)));
  later(c.end, () => {
    if (!sheet.hidden) return;
    scr.classList.add('is-leaving');
    later(340, () => {
      if (modelMode === 'auto') model = model === 'female' ? 'male' : 'female';
      play();
    });
  });
}

function selectSample(nextModel) {
  if (!MODELS[nextModel]) return;
  model = nextModel;
  modelMode = 'auto';
  document.querySelectorAll('.seg button').forEach(button => button.classList.toggle('is-active', button.dataset.model === 'auto'));
  syncUrl();
  play();
}

/* ---------- controls ---------- */
function setConcept(next) {
  concept = next;
  document.querySelectorAll('.concept-tab').forEach(b => {
    const on = b.dataset.concept === next;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('is-active', s.dataset.concept === next));
  renderInfo();
  syncUrl();
  play();
}
function syncUrl() {
  try {
    const url = new URL(location.href);
    url.searchParams.set('concept', concept);
    if (modelMode === 'auto') url.searchParams.delete('model'); else url.searchParams.set('model', modelMode);
    history.replaceState(null, '', url);
  } catch (_) { /* file:// may block history */ }
}
document.querySelectorAll('.c-ghost img').forEach(i => i.addEventListener('error', () => i.classList.add('is-missing')));
document.querySelectorAll('.concept-tab').forEach(b => b.addEventListener('click', () => setConcept(b.dataset.concept)));
document.querySelectorAll('.seg button').forEach(b => {
  b.classList.toggle('is-active', b.dataset.model === modelMode);
  b.addEventListener('click', () => {
    modelMode = b.dataset.model;
    document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('is-active', x === b));
    if (modelMode !== 'auto') model = modelMode;
    syncUrl();
    play();
  });
});
document.getElementById('replayBtn').addEventListener('click', play);
const cScreen = document.querySelector('.scr-c');
const cSampleSwitch = document.getElementById('cSampleSwitch');
cSampleSwitch.addEventListener('click', event => {
  const button = event.target.closest('[data-sample-model]');
  if (!button) return;
  event.stopPropagation();
  selectSample(button.dataset.sampleModel);
});
let sampleSwipeStart = null;
cScreen.addEventListener('pointerdown', event => {
  if ((event.pointerType === 'mouse' && event.button !== 0) || event.target.closest('.js-upload, .c-sample-switch')) return;
  sampleSwipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
});
cScreen.addEventListener('pointerup', event => {
  if (!sampleSwipeStart || event.pointerId !== sampleSwipeStart.id) return;
  const dx = event.clientX - sampleSwipeStart.x;
  const dy = event.clientY - sampleSwipeStart.y;
  sampleSwipeStart = null;
  if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.2 || !hostActive || !sheet.hidden) return;
  lastSampleSwipeAt = Date.now();
  event.preventDefault();
  selectSample(model === 'female' ? 'male' : 'female');
});
cScreen.addEventListener('pointercancel', () => { sampleSwipeStart = null; });
cScreen.addEventListener('wheel', event => {
  if (Math.abs(event.deltaX) < 16 || Math.abs(event.deltaX) < Math.abs(event.deltaY) || Date.now() - lastSampleSwipeAt < 600 || !hostActive || !sheet.hidden) return;
  event.preventDefault();
  lastSampleSwipeAt = Date.now();
  selectSample(model === 'female' ? 'male' : 'female');
}, { passive: false });
document.querySelectorAll('.scr').forEach(s => s.addEventListener('click', event => {
  if (event.target.closest('.js-upload, .c-sample-switch')) return;
  if (s === cScreen && Date.now() - lastSampleSwipeAt < 350) return;
  play();
}));

/* ---------- upload guide (same behaviour as the current version) ---------- */
let previousFocus, toastTimer, previewUrl;
function openSheet() {
  clearTimers();
  if (isEmbedded) {
    window.parent.postMessage({ type: 'ai-look-open-upload' }, '*');
    return;
  }
  previousFocus = document.activeElement;
  document.getElementById('sheetBackdrop').hidden = false;
  sheet.hidden = false;
  sheet.focus({ preventScroll: true });
}
function closeSheet() {
  if (sheet.hidden) return;
  sheet.hidden = true;
  document.getElementById('sheetBackdrop').hidden = true;
  previousFocus?.focus?.();
  play();
}
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2900);
}
function selectPhoto(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) { showToast('Please choose an image.'); return; }
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  document.getElementById('selectedPreview').src = previewUrl;
  document.getElementById('selectedName').textContent = file.name || 'Photo selected';
  document.getElementById('selectedPhoto').hidden = false;
  sheet.classList.add('has-selection');
  document.getElementById('choosePhotoLabel').textContent = 'Change Photo';
  showToast('Photo selected (demo — no look is generated)');
}
document.querySelectorAll('.js-upload').forEach(b => b.addEventListener('click', openSheet));
document.getElementById('closeSheet').addEventListener('click', closeSheet);
document.getElementById('sheetBackdrop').addEventListener('click', closeSheet);
document.getElementById('choosePhoto').addEventListener('click', () => document.getElementById('photoInput').click());
document.getElementById('takePhoto').addEventListener('click', () => document.getElementById('cameraInput').click());
document.getElementById('photoInput').addEventListener('change', e => selectPhoto(e.target.files?.[0]));
document.getElementById('cameraInput').addEventListener('change', e => selectPhoto(e.target.files?.[0]));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
document.addEventListener('visibilitychange', () => { if (document.hidden || !hostActive) clearTimers(); else if (sheet.hidden) play(); });
window.addEventListener('message', event => {
  if (!isEmbedded || event.source !== window.parent || event.data?.type !== 'ai-look-sync') return;
  if (paletteNames.includes(event.data.palette)) document.documentElement.dataset.palette = event.data.palette;
  const wasActive = hostActive;
  hostActive = Boolean(event.data.active);
  if (!hostActive) clearTimers();
  else if (!wasActive && sheet.hidden) play();
});

/* expose a tiny hook for QA screenshots: ?concept=b&step=5 freezes on a step */
const freeze = parseInt(params.get('step'), 10);
setConcept(concept);
if (!Number.isNaN(freeze)) { clearTimers(); setStep(screenEl(), freeze); }
