const asset = name => `assets/${name}.webp`;
const pickAsset = file => window.AI_LOOK_PICK_ASSETS?.[file] || `assets/figma-picks/${file}`;

const galleryThemes = [
  { name: 'SUNLIT STYLE', looks: ['escape-1', 'male-sunlit', 'escape-3'] },
  { name: 'CITY CHIC', looks: ['city-chic', 'male-chic', 'urban-2'] },
  { name: 'STREET FASHION', looks: ['male-street', 'sweet-3', 'urban-3'] },
];
const styleThemes = [
  { chip: 'SUNLIT', label: 'Sunlit Style', looks: galleryThemes[0].looks },
  { chip: 'CHIC', label: 'City Chic', looks: galleryThemes[1].looks },
  { chip: 'STREET', label: 'Street Fashion', looks: galleryThemes[2].looks },
];
const notes = {
  1: ['Theme Gallery', 'Swipe sideways to switch styles, then tap one of the four cards below the selected style.'],
  2: ['Style Switch', 'Each style rotates through three looks. Tap a style or swipe to browse.'],
  3: ['Layer by Layer', 'Your photo and each fashion pick come together piece by piece. Tap the look to replay.'],
  4: ['Style Equation', 'Swipe between female and male samples, or watch them alternate automatically.'],
  5: ['Style Feed', 'Swipe sideways to switch styles, choose a look below, then scroll for more shoppable looks.'],
  6: ['Look Discovery', 'See how your photo becomes a look, then tap either outfit to try it on.'],
};

const tabs = [...document.querySelectorAll('.concept-tab')];
const paletteButtons = [...document.querySelectorAll('.palette-choice')];
const screens = [1, 2, 3, 4, 5, 6].map(i => document.getElementById(`screen${i}`));
const motionFrames = new Map([[3, document.getElementById('motionFrame3')], [4, document.getElementById('motionFrame4')]]);
const initialParams = new URLSearchParams(window.location.search);
document.documentElement.classList.toggle('media-capture', ['1', '2', '3'].includes(initialParams.get('capture')));
document.documentElement.classList.toggle('media-capture-hd', initialParams.get('capture') === '2');
document.documentElement.classList.toggle('media-capture-x3', initialParams.get('capture') === '3');
const stillPreview = initialParams.get('still') === '1';
let currentSheetVariant = initialParams.get('sheet') === 'gallery' ? 'gallery' : 'buttons';
let currentIdea = 1;
let currentPalette = 'original';
let galleryThemeIndex = 0;
let galleryLookIndex = 0;
let idea4ThemeIndex = 0;
let idea4LookIndex = 0;
let styleIndex = 0;
let styleLookIndex = 0;
let wheelLockedUntil = 0;
let pointerStartY = null;
let pointerStartX = null;
let stylePointerStartX = null;
let previousFocus = null;
let previewUrl = null;
let toastTimer = null;
let carouselTimer = null;
let gallerySelectedButton = null;
const CAROUSEL_DELAY = 4200;

function syncMotionFrames() {
  for (const [idea, frame] of motionFrames) {
    frame.contentWindow?.postMessage({ type: 'ai-look-sync', palette: currentPalette, active: currentIdea === idea && document.getElementById('uploadSheet').hidden && !document.hidden }, '*');
  }
}

function scheduleCarousel() {
  clearTimeout(carouselTimer);
  if (stillPreview || currentIdea === 3 || currentIdea === 4 || currentIdea === 6 || document.hidden || !document.getElementById('uploadSheet').hidden) return;
  carouselTimer = setTimeout(() => {
    if (currentIdea === 1) advanceGalleryLook(1);
    if (currentIdea === 2) advanceStyleLook(1);
    if (currentIdea === 5) advanceIdea4Look(1);
  }, CAROUSEL_DELAY);
}

function syncPreviewUrl() {
  const url = new URL(window.location.href);
  url.searchParams.set('idea', currentIdea);
  url.searchParams.set('palette', currentPalette);
  url.searchParams.set('sheet', currentSheetVariant);
  try { window.history.replaceState(null, '', url); } catch (_) { /* file URL previews still work without history access */ }
}

function setGalleryExpanded(expanded) {
  const sheet = document.getElementById('uploadSheet');
  sheet.classList.toggle('is-gallery-expanded', expanded);
  if (!expanded && sheet.dataset.variant === 'gallery') {
    sheet.classList.remove('has-selection');
    document.getElementById('selectedPhoto').hidden = true;
  }
  const toggle = document.getElementById('galleryExpand');
  toggle.setAttribute('aria-expanded', String(expanded));
  document.getElementById('galleryExpandLabel').textContent = expanded ? 'View Examples' : 'Expand Library';
  if (expanded) sheet.scrollTop = 0;
}

function setSheetVariant(variant) {
  if (!['buttons', 'gallery'].includes(variant)) return;
  if (variant !== 'gallery') setGalleryExpanded(false);
  currentSheetVariant = variant;
  document.getElementById('uploadSheet').dataset.variant = variant;
  document.getElementById('galleryPicker').hidden = variant !== 'gallery';
  document.querySelectorAll('.upload-variant-choice').forEach(button => {
    const active = button.dataset.sheetVariant === variant;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  syncPreviewUrl();
}

function setPalette(palette) {
  if (!['original', 'aurora', 'sunset', 'spring', 'summer-blue', 'teal-cream'].includes(palette)) return;
  currentPalette = palette;
  document.getElementById('phone').dataset.palette = palette;
  syncMotionFrames();
  paletteButtons.forEach(button => {
    const active = button.dataset.palette === palette;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  syncPreviewUrl();
}

function setIdea(idea) {
  const next = Number(idea);
  if (![1, 2, 3, 4, 5, 6].includes(next)) return;
  closeSheet(false);
  currentIdea = next;
  tabs.forEach(tab => {
    const active = Number(tab.dataset.idea) === next;
    tab.classList.toggle('is-active', active);
    if (active) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  screens.forEach((screen, i) => { screen.hidden = i + 1 !== next; });
  document.getElementById('sideTitle').textContent = notes[next][0];
  document.getElementById('sideDescription').textContent = notes[next][1];
  syncMotionFrames();
  if (next === 5) requestAnimationFrame(updateIdea4Floating);
  scheduleCarousel();
  syncPreviewUrl();
}

function animateImage(image, src, alt, className) {
  image.src = asset(src);
  image.alt = alt;
  image.classList.remove(className);
  void image.offsetWidth;
  image.classList.add(className);
}

function animateGalleryCard(frame) {
  frame.classList.remove('is-changing');
  void frame.offsetWidth;
  frame.classList.add('is-changing');
}

const productSets = {
  'escape-2': ['product-top-v2', 'product-pants-v2', 'product-shoes-v2'],
  'escape-1': ['product-escape-1-top', 'product-escape-1-bottom', 'product-escape-1-shoes'],
  'escape-3': ['product-escape-3-top', 'product-escape-3-bottom', 'product-escape-3-shoes'],
  'city-chic': ['product-city-chic-top', 'product-city-chic-bottom', 'product-city-chic-shoes'],
  'idea3-final-look': ['idea3-jacket', 'idea3-pants', 'idea3-sneakers'],
  'urban-2': ['product-urban-2-top', 'product-urban-2-bottom', 'product-urban-2-shoes'],
  'urban-3': ['product-urban-3-top', 'product-urban-3-bottom', 'product-urban-3-shoes'],
  'sweet-3': ['product-sweet-3-top', 'product-sweet-3-bottom', 'product-sweet-3-shoes'],
  'sweet-2': ['product-sweet-2-top', 'product-sweet-2-bottom', 'product-sweet-2-shoes'],
  'male-sunlit': ['product-male-sunlit-top', 'product-male-sunlit-bottom', 'product-male-sunlit-shoes'],
  'male-chic': ['product-male-chic-top', 'product-male-chic-bottom', 'product-male-chic-shoes'],
  'male-street': ['product-male-street-top', 'product-male-street-bottom', 'product-male-street-shoes'],
};
function sourcePortrait(photo) {
  return `portrait-${photo}`;
}
function matchingProducts(photo) {
  const labels = ['Top', 'Bottom', 'Shoes'];
  return productSets[photo].map((name, i) => `<img class="${name.endsWith('-v2') || name.startsWith('product-male-') ? 'seamless-product' : ''}" src="${asset(name)}" alt="Matching ${labels[i].toLowerCase()} product">`).join('');
}

function updateStyleCarousel(prefix, activeIndex) {
  const previous = galleryThemes[(activeIndex - 1 + galleryThemes.length) % galleryThemes.length];
  const next = galleryThemes[(activeIndex + 1) % galleryThemes.length];
  document.getElementById(`${prefix}StyleName`).textContent = galleryThemes[activeIndex].name;
  document.getElementById(`${prefix}PrevPreview`).src = asset(previous.looks[0]);
  document.getElementById(`${prefix}NextPreview`).src = asset(next.looks[0]);
  document.getElementById(`${prefix}PrevStyle`).setAttribute('aria-label', `Switch to ${previous.name}`);
  document.getElementById(`${prefix}NextStyle`).setAttribute('aria-label', `Switch to ${next.name}`);
}

function renderGallery() {
  const theme = galleryThemes[galleryThemeIndex];
  const isInvite = galleryLookIndex === theme.looks.length;
  const imageName = theme.looks[isInvite ? 0 : galleryLookIndex];
  const hero = document.getElementById('galleryHero');
  hero.src = asset(imageName);
  hero.alt = `${theme.name} look ${isInvite ? 1 : galleryLookIndex + 1}`;
  updateStyleCarousel('gallery', galleryThemeIndex);
  document.getElementById('themeName').textContent = isInvite ? `YOUR ${theme.name} LOOK` : `${theme.name} 0${galleryLookIndex + 1}/0${theme.looks.length}`;
  document.getElementById('galleryInvite').hidden = !isInvite;
  document.getElementById('galleryInputs').hidden = isInvite;
  document.getElementById('galleryFrame')?.classList.toggle('is-invite', isInvite);
  document.getElementById('gallerySource').src = asset(sourcePortrait(imageName));
  document.getElementById('galleryProducts').innerHTML = matchingProducts(imageName);
  document.getElementById('lookThumbs').setAttribute('aria-label', `${theme.name} looks`);
  document.getElementById('lookThumbs').innerHTML = theme.looks.map((look, index) =>
    `<button type="button" class="${index === galleryLookIndex ? 'is-active' : ''}" data-look="${index}" aria-label="Show ${theme.name} look ${index + 1} of ${theme.looks.length}" aria-pressed="${index === galleryLookIndex}"><img src="${asset(look)}" alt=""><small>0${index + 1}</small></button>`
  ).join('') + `<button type="button" class="invite-thumb ${isInvite ? 'is-active' : ''}" data-look="${theme.looks.length}" aria-label="Try this look on yourself" aria-pressed="${isInvite}"><span>YOU</span><small>↗</small></button>`;
  animateGalleryCard(document.getElementById('galleryFrame'));
}

function changeGalleryTheme(delta) {
  galleryThemeIndex = (galleryThemeIndex + delta + galleryThemes.length) % galleryThemes.length;
  galleryLookIndex = 0;
  renderGallery();
  scheduleCarousel();
}

function advanceGalleryLook(delta) {
  const count = galleryThemes[galleryThemeIndex].looks.length + 1;
  galleryLookIndex = (galleryLookIndex + delta + count) % count;
  renderGallery();
  scheduleCarousel();
}

function renderIdea4Gallery() {
  const theme = galleryThemes[idea4ThemeIndex];
  const isInvite = idea4LookIndex === theme.looks.length;
  const imageName = theme.looks[isInvite ? 0 : idea4LookIndex];
  const hero = document.getElementById('idea4GalleryHero');
  hero.src = asset(imageName);
  hero.alt = `${theme.name} look ${isInvite ? 1 : idea4LookIndex + 1}`;
  updateStyleCarousel('idea4', idea4ThemeIndex);
  document.getElementById('idea4ThemeName').textContent = isInvite ? `YOUR ${theme.name} LOOK` : `${theme.name} 0${idea4LookIndex + 1}/0${theme.looks.length}`;
  document.getElementById('idea4GalleryInvite').hidden = !isInvite;
  document.getElementById('idea4GalleryInputs').hidden = isInvite;
  document.getElementById('idea4GalleryFrame').classList.toggle('is-invite', isInvite);
  document.getElementById('idea4GallerySource').src = asset(sourcePortrait(imageName));
  document.getElementById('idea4GalleryProducts').innerHTML = matchingProducts(imageName);
  document.getElementById('idea4LookThumbs').setAttribute('aria-label', `${theme.name} looks`);
  document.getElementById('idea4LookThumbs').innerHTML = theme.looks.map((look, index) =>
    `<button type="button" class="${index === idea4LookIndex ? 'is-active' : ''}" data-idea4-look="${index}" aria-label="Show ${theme.name} look ${index + 1} of ${theme.looks.length}" aria-pressed="${index === idea4LookIndex}"><img src="${asset(look)}" alt=""><small>0${index + 1}</small></button>`
  ).join('') + `<button type="button" class="invite-thumb ${isInvite ? 'is-active' : ''}" data-idea4-look="${theme.looks.length}" aria-label="Try this look on yourself" aria-pressed="${isInvite}"><span>YOU</span><small>↗</small></button>`;
  animateGalleryCard(document.getElementById('idea4GalleryFrame'));
}

function advanceIdea4Look(delta) {
  const count = galleryThemes[idea4ThemeIndex].looks.length + 1;
  idea4LookIndex = (idea4LookIndex + delta + count) % count;
  renderIdea4Gallery();
  scheduleCarousel();
}

function changeIdea4Theme(delta) {
  idea4ThemeIndex = (idea4ThemeIndex + delta + galleryThemes.length) % galleryThemes.length;
  idea4LookIndex = 0;
  renderIdea4Gallery();
  scheduleCarousel();
}

const pickTag = type => `<span class="pick-tag ${type === 'SIMILAR' ? 'is-similar' : ''}">${type}</span>`;
const pickTryOn = (icon, label = false) => `<button class="pick-tryon ${label ? 'is-labeled' : ''} open-upload" type="button" aria-label="Try on this look"><img src="${pickAsset(icon)}" alt="">${label ? '<span>Try On</span>' : ''}</button>`;
const pickProductMeta = (image, type = 'EXACT', brand = 'Chérie Lane') => `<div class="pick-product-meta"><img src="${pickAsset(image)}" alt="Matching fashion pick" loading="lazy"><div>${pickTag(type)}<span>${brand}</span><b>$35</b></div></div>`;
const pickGridCard = (hero, product, type, icon, alt) => `<article class="pick-grid-card"><div class="pick-grid-photo"><img src="${pickAsset(hero)}" alt="${alt}" loading="lazy">${pickTryOn(icon)}</div>${pickProductMeta(product, type)}</article>`;
const topProduct = image => `<div class="top-pick-product"><img src="${pickAsset(image)}" alt="Matching fashion product" loading="lazy">${pickTag('EXACT')}<span>Fabrique</span><b>$35</b></div>`;

function renderIdea4Feed() {
  document.getElementById('idea4Feed').innerHTML = `
    <section class="pick-section pick-top-section" aria-labelledby="pickTopTitle">
      <h2 id="pickTopTitle">LOOKS PICKED FOR YOU</h2>
      <p class="pick-scroll-cue"><span>SCROLL TO EXPLORE</span><span class="pick-scroll-arrow" aria-hidden="true">↓</span></p>
      <div class="top-picks-scroller" aria-label="Looks picked for you. Swipe horizontally to browse" tabindex="0">
        <article class="top-pick-card"><div class="top-pick-photo"><img src="${pickAsset('top-02.png')}" alt="Fashion look in a teal jacket at a gym" loading="lazy">${pickTryOn('top-09.svg', true)}</div><div class="top-pick-rail">${topProduct('top-03.png')}<img class="top-pick-divider" src="${pickAsset('top-10.svg')}" alt="">${topProduct('top-04.png')}<img class="top-pick-divider" src="${pickAsset('top-10.svg')}" alt="">${topProduct('top-05.png')}</div></article>
        <article class="top-pick-card"><div class="top-pick-photo"><img src="${pickAsset('top-06.png')}" alt="Second curated fashion look" loading="lazy"><button class="pick-heart" type="button" aria-label="Save this look" aria-pressed="false"><img src="${pickAsset('top-11.svg')}" alt=""></button></div><div class="top-pick-rail">${topProduct('top-07.png')}<img class="top-pick-divider" src="${pickAsset('top-10.svg')}" alt="">${topProduct('top-08.png')}</div></article>
      </div>
    </section>
    <section class="pick-section pick-section-gray pick-after" aria-labelledby="pickAfterTitle">
      <h2 id="pickAfterTitle">AFTER HOURS</h2>
      <div class="pick-after-layout"><div class="pick-after-photo"><img src="${pickAsset('after-01.png')}" alt="Evening look in a rose dress" loading="lazy">${pickTryOn('after-04.svg', true)}</div><p>Soft pink elegance for romantic evenings and city charm.</p><div class="pick-after-product is-first"><img src="${pickAsset('after-02.png')}" alt="Rose dress" loading="lazy">${pickTag('EXACT')}<span>Chérie Lane</span><b>$35</b></div><div class="pick-after-product is-second"><img src="${pickAsset('after-03.png')}" alt="Heeled shoes" loading="lazy">${pickTag('EXACT')}<span>Chérie Lane</span><b>$35</b></div></div>
      <div class="pick-pagination" aria-label="First of three looks"><span class="is-active"></span><span></span><span></span></div>
    </section>
    <section class="pick-section pick-salt" aria-labelledby="pickSaltTitle">
      <h2 id="pickSaltTitle">SALT AIR</h2><p class="pick-description">Sun-bleached cotton, espadrille, raffia. Built for hot tile and hotter sand.</p>
      <div id="saltScroller" class="pick-horizontal-cards" aria-label="Salt Air looks. Swipe horizontally to browse" tabindex="0">
        <article class="pick-horizontal-card"><div class="pick-horizontal-photo"><img src="${pickAsset('salt-02.png')}" alt="Blue beach shirt dress" loading="lazy">${pickTryOn('salt-01.svg')}</div>${pickProductMeta('salt-03.png')}</article>
        <article class="pick-horizontal-card"><div class="pick-horizontal-photo"><img src="${pickAsset('salt-04.png')}" alt="Blue printed beach dress" loading="lazy">${pickTryOn('salt-01.svg')}</div>${pickProductMeta('salt-05.png', 'SIMILAR')}</article>
        <article class="pick-horizontal-card"><div class="pick-horizontal-photo"><img src="${pickAsset('salt-06.png')}" alt="Another coastal outfit" loading="lazy"><button class="pick-heart" type="button" aria-label="Save this look" aria-pressed="false"><img src="${pickAsset('salt-07.svg')}" alt=""></button></div>${pickProductMeta('salt-05.png')}</article>
      </div>
      <button id="saltViewAll" class="pick-view-all" type="button">View All <img src="${pickAsset('salt-08.svg')}" alt=""></button>
    </section>
    <section class="pick-section pick-section-gray pick-grid-section" aria-labelledby="pickQuietTitle">
      <h2 id="pickQuietTitle">QUIET POWER</h2><p class="pick-description">Hot, humid evenings this week – easy layers cover the swings.</p>
      <div class="pick-grid">
        ${pickGridCard('quiet-02.png','quiet-03.png','EXACT','quiet-01.svg','Burgundy blazer evening look')}
        ${pickGridCard('quiet-04.png','quiet-05.png','SIMILAR','quiet-01.svg','Black tailored suit look')}
        ${pickGridCard('quiet-06.png','quiet-07.png','EXACT','quiet-01.svg','Light blue tailored suit look')}
        ${pickGridCard('quiet-08.png','quiet-09.png','SIMILAR','quiet-01.svg','White blazer and skirt look')}
      </div>
    </section>
    <section class="pick-section pick-recommend pick-grid-section" aria-labelledby="pickRecommendTitle">
      <h2 id="pickRecommendTitle">RECOMMENDED FOR YOU</h2>
      <div class="pick-grid">
        ${pickGridCard('recommend-02.png','recommend-03.png','EXACT','recommend-01.svg','Curated style recommendation one')}
        ${pickGridCard('recommend-04.png','recommend-05.png','SIMILAR','recommend-01.svg','Curated style recommendation two')}
        ${pickGridCard('recommend-06.png','recommend-07.png','EXACT','recommend-01.svg','Curated style recommendation three')}
        ${pickGridCard('recommend-08.png','recommend-09.png','SIMILAR','recommend-01.svg','Curated style recommendation four')}
      </div>
    </section>`;
}

function updateIdea4Floating() {
  const scroll = document.getElementById('idea4Scroll');
  const upload = document.getElementById('idea4Upload');
  const floating = document.getElementById('idea4Float');
  if (currentIdea !== 5) { floating.hidden = true; return; }
  floating.hidden = upload.getBoundingClientRect().bottom > scroll.getBoundingClientRect().top;
}

function renderStyle() {
  const style = styleThemes[styleIndex];
  const photo = style.looks[styleLookIndex];
  animateImage(document.getElementById('styleHero'), photo, `${style.label} look ${styleLookIndex + 1}`, 'is-changing');
  document.getElementById('styleSource').src = asset(sourcePortrait(photo));
  document.getElementById('styleProducts').innerHTML = matchingProducts(photo);
  document.getElementById('styleLookProgress').innerHTML = style.looks.map((_, index) =>
    `<button type="button" class="${index === styleLookIndex ? 'is-active' : ''}" data-style-look="${index}" aria-label="Show look ${index + 1} of 3" aria-pressed="${index === styleLookIndex}"></button>`
  ).join('');
  document.getElementById('styleChips').innerHTML = styleThemes.map((item, index) =>
    `<button type="button" class="${index === styleIndex ? 'is-active' : ''}" data-style="${index}" aria-pressed="${index === styleIndex}">${item.chip}</button>`
  ).join('');
}

function advanceStyleLook(delta) {
  styleLookIndex += delta;
  if (styleLookIndex >= styleThemes[styleIndex].looks.length) {
    styleIndex = (styleIndex + 1) % styleThemes.length;
    styleLookIndex = 0;
  } else if (styleLookIndex < 0) {
    styleIndex = (styleIndex - 1 + styleThemes.length) % styleThemes.length;
    styleLookIndex = styleThemes[styleIndex].looks.length - 1;
  }
  renderStyle();
  scheduleCarousel();
}

function openSheet() {
  clearTimeout(carouselTimer);
  previousFocus = document.activeElement;
  setSheetVariant(currentSheetVariant);
  document.getElementById('sheetBackdrop').hidden = false;
  document.getElementById('uploadSheet').hidden = false;
  document.getElementById('uploadSheet').focus({ preventScroll: true });
  syncMotionFrames();
}

function closeSheet(restoreFocus = true) {
  const sheet = document.getElementById('uploadSheet');
  const wasOpen = !sheet.hidden;
  setGalleryExpanded(false);
  sheet.hidden = true;
  document.getElementById('sheetBackdrop').hidden = true;
  if (wasOpen && restoreFocus && previousFocus?.focus) previousFocus.focus();
  if (wasOpen) syncMotionFrames();
  if (wasOpen) scheduleCarousel();
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2900);
}

function useSelectedFile(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) { showToast('Please choose an image.'); return; }
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  document.getElementById('selectedPreview').src = previewUrl;
  document.getElementById('selectedName').textContent = file.name || 'Photo selected';
  document.getElementById('selectedPhoto').hidden = false;
  document.getElementById('uploadSheet').classList.add('has-selection');
  document.getElementById('choosePhotoLabel').textContent = 'Change Photo';
  showToast('Photo selected');
  if (currentSheetVariant === 'gallery') closeSheet();
}

renderIdea4Feed();
tabs.forEach(tab => tab.addEventListener('click', () => setIdea(tab.dataset.idea)));
paletteButtons.forEach(button => button.addEventListener('click', () => setPalette(button.dataset.palette)));
document.getElementById('galleryPrevStyle').addEventListener('click', () => changeGalleryTheme(-1));
document.getElementById('galleryNextStyle').addEventListener('click', () => changeGalleryTheme(1));
document.getElementById('lookThumbs').addEventListener('click', event => {
  const button = event.target.closest('[data-look]');
  if (!button) return;
  galleryLookIndex = Number(button.dataset.look);
  renderGallery();
  scheduleCarousel();
});
document.getElementById('idea4PrevStyle').addEventListener('click', () => changeIdea4Theme(-1));
document.getElementById('idea4NextStyle').addEventListener('click', () => changeIdea4Theme(1));
document.getElementById('idea4LookThumbs').addEventListener('click', event => {
  const button = event.target.closest('[data-idea4-look]');
  if (!button) return;
  idea4LookIndex = Number(button.dataset.idea4Look);
  renderIdea4Gallery();
  scheduleCarousel();
});
document.getElementById('idea4Scroll').addEventListener('scroll', updateIdea4Floating, { passive: true });
document.getElementById('idea4BackTop').addEventListener('click', () => document.getElementById('idea4Scroll').scrollTo({ top: 0, behavior: 'auto' }));
document.getElementById('saltViewAll').addEventListener('click', () => {
  const scroller = document.getElementById('saltScroller');
  scroller.scrollTo({ left: scroller.scrollWidth, behavior: 'smooth' });
});
document.getElementById('idea4Feed').addEventListener('click', event => {
  const heart = event.target.closest('.pick-heart');
  if (!heart) return;
  const saved = heart.getAttribute('aria-pressed') !== 'true';
  heart.setAttribute('aria-pressed', String(saved));
  heart.setAttribute('aria-label', saved ? 'Remove saved look' : 'Save this look');
});
document.getElementById('styleChips').addEventListener('click', event => {
  const button = event.target.closest('[data-style]');
  if (!button) return;
  styleIndex = Number(button.dataset.style);
  styleLookIndex = 0;
  renderStyle();
  scheduleCarousel();
});
document.getElementById('styleLookProgress').addEventListener('click', event => {
  const button = event.target.closest('[data-style-look]');
  if (!button) return;
  styleLookIndex = Number(button.dataset.styleLook);
  renderStyle();
  scheduleCarousel();
});
document.querySelectorAll('.open-upload').forEach(button => button.addEventListener('click', openSheet));
document.querySelectorAll('.upload-variant-choice').forEach(button => button.addEventListener('click', () => {
  setSheetVariant(button.dataset.sheetVariant);
  openSheet();
}));
document.querySelectorAll('.six-look-card').forEach(card => {
  card.addEventListener('click', openSheet);
  card.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openSheet();
  });
});
for (const frame of motionFrames.values()) frame.addEventListener('load', syncMotionFrames);
window.addEventListener('message', event => {
  if (![...motionFrames.values()].some(frame => frame.contentWindow === event.source)) return;
  if (event.data?.type === 'ai-look-open-upload') openSheet();
});
document.getElementById('closeSheet').addEventListener('click', () => closeSheet());
document.getElementById('sheetBackdrop').addEventListener('click', () => closeSheet());
document.getElementById('choosePhoto').addEventListener('click', () => document.getElementById('photoInput').click());
document.getElementById('takePhoto').addEventListener('click', () => document.getElementById('cameraInput').click());
document.getElementById('galleryExpand').addEventListener('click', () => {
  const sheet = document.getElementById('uploadSheet');
  setGalleryExpanded(!sheet.classList.contains('is-gallery-expanded'));
});
document.getElementById('galleryCamera').addEventListener('click', () => document.getElementById('cameraInput').click());
const galleryPicker = document.getElementById('galleryPicker');
const galleryPhotoGrid = galleryPicker.querySelector('.gallery-photo-grid');
const gallerySheet = document.getElementById('uploadSheet');
let galleryDrag = null;
let gallerySuppressClickUntil = 0;
function endGalleryDrag(event) {
  if (!galleryDrag || galleryDrag.id !== event.pointerId) return;
  const deltaX = event.clientX - galleryDrag.x;
  const deltaY = event.clientY - galleryDrag.y;
  if (!galleryDrag.handled && !galleryDrag.scrolling && Math.abs(deltaY) > 35 && Math.abs(deltaY) > Math.abs(deltaX)) {
    setGalleryExpanded(deltaY < 0);
    gallerySuppressClickUntil = performance.now() + 350;
  }
  if (gallerySheet.hasPointerCapture?.(event.pointerId)) gallerySheet.releasePointerCapture(event.pointerId);
  galleryDrag = null;
}
gallerySheet.addEventListener('pointerdown', event => {
  if (gallerySheet.dataset.variant !== 'gallery' || gallerySheet.hidden || event.target.closest('#closeSheet')) return;
  if (event.button !== undefined && event.button !== 0) return;
  galleryDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, scrollTop: galleryPhotoGrid.scrollTop, handled: false, scrolling: false, inGrid: !!event.target.closest('.gallery-photo-grid') };
});
gallerySheet.addEventListener('pointermove', event => {
  if (!galleryDrag || galleryDrag.id !== event.pointerId || galleryDrag.handled) return;
  const deltaX = event.clientX - galleryDrag.x;
  const deltaY = event.clientY - galleryDrag.y;
  if (Math.abs(deltaY) < 8 || Math.abs(deltaY) <= Math.abs(deltaX)) return;
  if (event.cancelable) event.preventDefault();
  if (!gallerySheet.hasPointerCapture?.(event.pointerId)) gallerySheet.setPointerCapture(event.pointerId);
  gallerySuppressClickUntil = performance.now() + 350;
  const expanded = gallerySheet.classList.contains('is-gallery-expanded');
  if (!expanded && deltaY < -35) {
    setGalleryExpanded(true);
    galleryDrag.handled = true;
  } else if (expanded && deltaY > 35) {
    setGalleryExpanded(false);
    galleryDrag.handled = true;
  } else if (expanded && deltaY < 0 && galleryDrag.inGrid) {
    galleryDrag.scrolling = true;
    galleryPhotoGrid.scrollTop = galleryDrag.scrollTop - deltaY;
  }
});
gallerySheet.addEventListener('pointerup', endGalleryDrag);
document.addEventListener('pointerup', endGalleryDrag);
gallerySheet.addEventListener('pointercancel', event => {
  if (galleryDrag?.id === event.pointerId) galleryDrag = null;
});
gallerySheet.addEventListener('click', event => {
  if (performance.now() < gallerySuppressClickUntil) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);
galleryPicker.querySelectorAll('img').forEach(image => {
  image.draggable = false;
  image.addEventListener('dragstart', event => event.preventDefault());
});
gallerySheet.addEventListener('wheel', event => {
  if (gallerySheet.dataset.variant !== 'gallery' || gallerySheet.hidden || event.target.closest('.bad-examples')) return;
  if (Math.abs(event.deltaY) < 10) return;
  const expanded = gallerySheet.classList.contains('is-gallery-expanded');
  if (!expanded && event.deltaY > 0) setGalleryExpanded(true);
  else if (expanded && event.deltaY < 0 && galleryPhotoGrid.scrollTop <= 0) setGalleryExpanded(false);
  else if (expanded) galleryPhotoGrid.scrollTop += event.deltaY;
  event.preventDefault();
}, { passive: false });
document.querySelectorAll('.gallery-photo').forEach(button => button.addEventListener('click', () => {
  if (gallerySelectedButton) {
    gallerySelectedButton.classList.remove('is-selected');
    gallerySelectedButton.setAttribute('aria-pressed', 'false');
  }
  gallerySelectedButton = button;
  button.classList.add('is-selected');
  button.setAttribute('aria-pressed', 'true');
  const confirm = document.getElementById('galleryConfirm');
  confirm.disabled = false;
  confirm.textContent = 'Use This Photo';
}));
document.getElementById('galleryConfirm').addEventListener('click', () => {
  if (!gallerySelectedButton) return;
  document.getElementById('selectedPreview').src = gallerySelectedButton.querySelector('img').src;
  document.getElementById('selectedName').textContent = 'Photo selected from album';
  document.getElementById('selectedPhoto').hidden = false;
  document.getElementById('uploadSheet').classList.add('has-selection');
  closeSheet();
  showToast('Photo selected');
});
document.getElementById('photoInput').addEventListener('change', event => useSelectedFile(event.target.files?.[0]));
document.getElementById('cameraInput').addEventListener('change', event => useSelectedFile(event.target.files?.[0]));
setSheetVariant(currentSheetVariant);

const galleryScreen = document.getElementById('screen1');
galleryScreen.addEventListener('pointerdown', event => { pointerStartY = event.clientY; pointerStartX = event.clientX; });
galleryScreen.addEventListener('pointerup', event => {
  if (pointerStartY === null || !document.getElementById('uploadSheet').hidden) return;
  const deltaY = event.clientY - pointerStartY;
  const deltaX = event.clientX - pointerStartX;
  pointerStartY = null;
  pointerStartX = null;
  if (Math.abs(deltaX) > 42 && Math.abs(deltaX) > Math.abs(deltaY)) changeGalleryTheme(deltaX < 0 ? 1 : -1);
});
galleryScreen.addEventListener('pointercancel', () => { pointerStartY = null; pointerStartX = null; });

const idea4Gallery = document.getElementById('idea4GalleryFrame');
let idea4PointerX = null;
let idea4PointerY = null;
let idea4PointerId = null;
idea4Gallery.addEventListener('pointerdown', event => {
  if ((event.pointerType === 'mouse' && event.button !== 0) || event.target?.closest?.('button')) return;
  idea4PointerX = event.clientX;
  idea4PointerY = event.clientY;
  idea4PointerId = event.pointerId ?? null;
  if (idea4PointerId !== null) {
    try { idea4Gallery.setPointerCapture(idea4PointerId); } catch (_) { /* swipe still works if capture is unavailable */ }
  }
});
idea4Gallery.addEventListener('pointerup', event => {
  if (idea4PointerX === null || !document.getElementById('uploadSheet').hidden) return;
  const deltaX = event.clientX - idea4PointerX;
  const deltaY = event.clientY - idea4PointerY;
  if (idea4PointerId !== null && idea4Gallery.hasPointerCapture?.(idea4PointerId)) idea4Gallery.releasePointerCapture(idea4PointerId);
  idea4PointerX = null;
  idea4PointerY = null;
  idea4PointerId = null;
  if (Math.abs(deltaX) > 42 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
    event.preventDefault?.();
    changeIdea4Theme(deltaX < 0 ? 1 : -1);
  }
});
idea4Gallery.addEventListener('pointercancel', () => { idea4PointerX = null; idea4PointerY = null; idea4PointerId = null; });
idea4Gallery.addEventListener('wheel', event => {
  if (!document.getElementById('uploadSheet').hidden || Math.abs(event.deltaX) < 8) return;
  const now = Date.now();
  if (now < wheelLockedUntil) return;
  event.preventDefault();
  wheelLockedUntil = now + 650;
  changeIdea4Theme(event.deltaX > 0 ? 1 : -1);
}, { passive: false });
galleryScreen.addEventListener('wheel', event => {
  if (!document.getElementById('uploadSheet').hidden) return;
  const now = Date.now();
  if (Math.abs(event.deltaX) < 8 || now < wheelLockedUntil) return;
  event.preventDefault();
  wheelLockedUntil = now + 650;
  changeGalleryTheme(event.deltaX > 0 ? 1 : -1);
}, { passive: false });

const styleScreen = document.getElementById('screen2');
styleScreen.addEventListener('pointerdown', event => { stylePointerStartX = event.clientX; });
styleScreen.addEventListener('pointerup', event => {
  if (stylePointerStartX === null || !document.getElementById('uploadSheet').hidden) return;
  const deltaX = event.clientX - stylePointerStartX;
  stylePointerStartX = null;
  if (Math.abs(deltaX) > 42) advanceStyleLook(deltaX < 0 ? 1 : -1);
});
styleScreen.addEventListener('pointercancel', () => { stylePointerStartX = null; });

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeSheet(); return; }
  if (!document.getElementById('uploadSheet').hidden) return;
  if (initialParams.get('capture') === '3' && currentIdea === 5 && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const scroller = document.getElementById('idea4Scroll');
    scroller.scrollTop += event.key === 'ArrowDown' ? 63 : -63;
    return;
  }
  if ([1, 2].includes(currentIdea) && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    event.preventDefault();
    if (currentIdea === 1) changeGalleryTheme(event.key === 'ArrowRight' ? 1 : -1);
    else advanceStyleLook(event.key === 'ArrowRight' ? 1 : -1);
  }
  if (currentIdea === 5 && (event.key === 'ArrowRight' || event.key === 'ArrowLeft') && document.activeElement.closest('.idea-four-intro')) {
    event.preventDefault();
    changeIdea4Theme(event.key === 'ArrowRight' ? 1 : -1);
  }
});
document.addEventListener('visibilitychange', scheduleCarousel);
document.addEventListener('visibilitychange', syncMotionFrames);

renderGallery();
renderStyle();
renderIdea4Gallery();
setIdea(Number(initialParams.get('idea')) || 1);
setPalette(initialParams.get('palette') || 'original');
