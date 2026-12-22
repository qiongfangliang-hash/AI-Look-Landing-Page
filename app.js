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
  1: ['Theme Gallery', 'Swipe through looks and the YOU card. Choose a style below; the next style starts automatically.'],
  2: ['Style Switch', 'Each style rotates through three looks. Tap a style or swipe to browse.'],
  3: ['Layer by Layer', 'Your photo and each fashion pick come together piece by piece. Tap the look to replay.'],
  4: ['Style Equation', 'Swipe between female and male samples, or watch them alternate automatically.'],
  5: ['Style Feed', 'See how your photo becomes a shoppable look, then scroll to explore more styles.'],
  6: ['Look Discovery', 'See how your photo becomes a look, with matching fashion picks below.'],
  7: ['Fixed Style Feed', 'The same three-step story and look feed, with the create button always in reach.'],
};

const idea7Button = document.getElementById('idea4Upload').cloneNode(true);
idea7Button.removeAttribute('id');
document.getElementById('idea7FixedCta').append(idea7Button);
const idea7Intro = document.querySelector('#screen5 .idea-four-intro').cloneNode(true);
idea7Intro.classList.add('idea-seven-intro');
idea7Intro.querySelector('#idea4Upload').remove();
document.getElementById('idea7Scroll').prepend(idea7Intro);

const tabs = [...document.querySelectorAll('.concept-tab')];
const moreToggle = document.getElementById('conceptMoreToggle');
const moreMenu = document.getElementById('conceptMoreMenu');
const moreLabel = document.getElementById('conceptMoreLabel');
const paletteButtons = [...document.querySelectorAll('.palette-choice')];
const screens = [1, 2, 3, 4, 5, 6, 7].map(i => document.getElementById(`screen${i}`));
const motionFrames = new Map([[3, document.getElementById('motionFrame3')], [4, document.getElementById('motionFrame4')]]);
const initialParams = new URLSearchParams(window.location.search);
document.documentElement.classList.toggle('media-capture', ['1', '2', '3'].includes(initialParams.get('capture')));
document.documentElement.classList.toggle('media-capture-hd', initialParams.get('capture') === '2');
document.documentElement.classList.toggle('media-capture-x3', initialParams.get('capture') === '3');
const stillPreview = initialParams.get('still') === '1';
let currentSheetVariant = 'gallery';
let currentIdea = 1;
let currentPalette = 'original';
let galleryThemeIndex = 0;
let galleryLookIndex = 0;
let styleIndex = 0;
let styleLookIndex = 0;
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
  if (stillPreview || [3, 4, 6, 7].includes(currentIdea) || document.hidden || !document.getElementById('uploadSheet').hidden) return;
  carouselTimer = setTimeout(() => {
    if (currentIdea === 1) advanceGalleryLook(1);
    if (currentIdea === 2) advanceStyleLook(1);
  }, CAROUSEL_DELAY);
}

function syncPreviewUrl() {
  const url = new URL(window.location.href);
  url.searchParams.set('idea', currentIdea);
  url.searchParams.set('palette', currentPalette);
  url.searchParams.set('sheet', currentSheetVariant);
  url.searchParams.delete('icon');
  try { window.history.replaceState(null, '', url); } catch (_) { /* file URL previews still work without history access */ }
}

function showPhotoTips() {
  document.getElementById('photoTips').hidden = false;
  document.getElementById('photoTipsClose').focus({ preventScroll: true });
}

function hidePhotoTips() {
  document.getElementById('photoTips').hidden = true;
  document.getElementById('libraryTipsLink').focus({ preventScroll: true });
}

function showCamera() {
  document.getElementById('photoTips').hidden = true;
  document.getElementById('libraryPage').hidden = true;
  document.getElementById('cameraPage').hidden = false;
  document.getElementById('cameraClose').focus({ preventScroll: true });
}

function showLibrary() {
  const cameraPage = document.getElementById('cameraPage');
  const returningFromCamera = !cameraPage.hidden;
  cameraPage.hidden = true;
  document.getElementById('libraryPage').hidden = false;
  if (returningFromCamera) document.getElementById('libraryCamera').focus({ preventScroll: true });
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

function setMoreOpen(open) {
  moreMenu.hidden = !open;
  moreToggle.setAttribute('aria-expanded', String(open));
}

function setIdea(idea) {
  const next = Number(idea);
  if (![1, 2, 3, 4, 5, 6, 7].includes(next)) return;
  closeSheet(false);
  currentIdea = next;
  tabs.forEach(tab => {
    const active = Number(tab.dataset.idea) === next;
    tab.classList.toggle('is-active', active);
    if (active) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  const isOther = [2, 3, 4, 5].includes(next);
  moreToggle.classList.toggle('has-selection', isOther);
  moreLabel.textContent = 'More options';
  moreToggle.setAttribute('aria-label', isOther ? `More options, selected ${notes[next][0]}` : 'More options');
  screens.forEach((screen, i) => { screen.hidden = i + 1 !== next; });
  document.getElementById('sideTitle').textContent = notes[next][0];
  document.getElementById('sideDescription').textContent = notes[next][1];
  syncMotionFrames();
  if (next === 5) requestAnimationFrame(updateIdea4Floating);
  if (next === 1) requestAnimationFrame(() => scrollGalleryTo(galleryPhysicalIndex, 'instant'));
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

// One continuous look rail: each style has three looks followed by its YOU card.
// A clone at either end lets the rail loop without travelling backwards through it.
const galleryRail = document.getElementById('galleryCarousel');
const galleryLooks = galleryThemes.flatMap((theme, themeIndex) =>
  [...theme.looks, null].map((look, lookIndex) => ({ theme, themeIndex, look, lookIndex }))
);
const galleryRailLooks = [galleryLooks.at(-1), ...galleryLooks, galleryLooks[0]];
let galleryPhysicalIndex = 1;
let gallerySettleTimer = null;
let galleryPointer = null;
let gallerySuppressClick = false;
let galleryCards = [];

function initGallery() {
  galleryRail.innerHTML = galleryRailLooks.map(({ theme, look, lookIndex }, physicalIndex) => {
    const invite = look === null;
    return `<article class="gallery-frame gallery-slide ${invite ? 'is-invite' : ''}" data-gallery-slide="${physicalIndex}" role="group" aria-roledescription="slide" aria-label="${theme.name}, ${invite ? 'YOU' : 'look ' + (lookIndex + 1)}, ${lookIndex + 1} of 4">
      <img src="${asset(look || theme.looks[0])}" alt="${invite ? '' : theme.name + ' look ' + (lookIndex + 1)}" draggable="false">
      ${invite ? `<div class="gallery-invite"><span class="gallery-you-word">YOU</span><strong>Make this look yours.</strong><button class="invite-cta open-upload" type="button">Upload Photo <span aria-hidden="true">↗</span></button></div>` : `<div class="gallery-inputs" aria-label="Your photo plus our fashion picks">
        <div class="input-stack"><img class="gallery-source" src="${asset(sourcePortrait(look))}" alt="Source portrait" draggable="false"><span class="input-label">YOUR PHOTO</span></div>
        <span class="input-plus" aria-hidden="true">+</span>
        <div class="input-stack"><div class="gallery-products" aria-label="Matching fashion products">${matchingProducts(look)}</div><span class="input-label">OUR FASHION PICKS</span></div>
      </div>`}
    </article>`;
  }).join('');
  galleryCards = [...galleryRail.children];
  document.getElementById('lookThumbs').innerHTML = galleryThemes.map((theme, index) =>
    `<button type="button" data-gallery-theme="${index}" aria-label="Show Style${index + 1}: ${theme.name}" aria-pressed="false"><img src="${asset(theme.looks[0])}" alt="" draggable="false"><span>Style${index + 1}</span></button>`
  ).join('') + `<button class="more-styles open-upload" type="button" aria-label="Upload your photo to explore more styles"><span class="more-styles-tile" aria-hidden="true"><svg viewBox="0 0 32 12"><circle cx="6" cy="6" r="2.7"/><circle cx="16" cy="6" r="2.7"/><circle cx="26" cy="6" r="2.7"/></svg><span class="more-styles-hint">With your photo</span></span><span>More styles</span></button>`;
  renderGallery();
  new ResizeObserver(() => {
    if (currentIdea === 1 && galleryRail.clientWidth && !galleryPointer) scrollGalleryTo(galleryPhysicalIndex, 'instant');
  }).observe(galleryRail);
}

function renderGallery() {
  const theme = galleryThemes[galleryThemeIndex];
  document.getElementById('galleryStyleName').textContent = theme.name;
  document.getElementById('galleryLookCount').textContent = `${String(galleryLookIndex + 1).padStart(2, '0')} / ${String(theme.looks.length + 1).padStart(2, '0')}`;
  galleryCards.forEach((card, index) => {
    const active = index === galleryPhysicalIndex;
    card.classList.toggle('is-active', active);
    card.setAttribute('aria-hidden', String(!active));
    const button = card.querySelector('button');
    if (button) { button.tabIndex = active ? 0 : -1; button.disabled = !active; }
  });
  document.querySelectorAll('[data-gallery-theme]').forEach(button => {
    const active = Number(button.dataset.galleryTheme) === galleryThemeIndex;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function selectGalleryPosition(index) {
  galleryPhysicalIndex = index;
  const selected = galleryRailLooks[index];
  galleryThemeIndex = selected.themeIndex;
  galleryLookIndex = selected.lookIndex;
  renderGallery();
}

function gallerySlideLeft(index) {
  const card = galleryCards[index];
  return card.offsetLeft - (galleryRail.clientWidth - card.offsetWidth) / 2;
}

function scrollGalleryTo(index, behavior = 'smooth') {
  clearTimeout(carouselTimer);
  if (behavior === 'instant' || !galleryRail.clientWidth) selectGalleryPosition(index);
  if (!galleryRail.clientWidth) return;
  galleryRail.scrollTo({ left: gallerySlideLeft(index), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : behavior });
  clearTimeout(gallerySettleTimer);
  gallerySettleTimer = setTimeout(settleGallery, behavior === 'instant' ? 50 : 160);
}

function nearestGallerySlide() {
  return galleryCards.reduce((nearest, _, index) =>
    Math.abs(gallerySlideLeft(index) - galleryRail.scrollLeft) < Math.abs(gallerySlideLeft(nearest) - galleryRail.scrollLeft) ? index : nearest, 0);
}

function settleGallery() {
  if (galleryPointer || currentIdea !== 1 || !galleryRail.clientWidth) return;
  let index = nearestGallerySlide();
  if (index === 0 || index === galleryCards.length - 1) {
    index = index === 0 ? galleryLooks.length : 1;
    galleryRail.scrollTo({ left: gallerySlideLeft(index), behavior: 'instant' });
  }
  selectGalleryPosition(index);
  scheduleCarousel();
}

function advanceGalleryLook(delta) {
  // The first and last clone make the final YOU → first look transition seamless.
  const current = galleryPhysicalIndex === 0 ? galleryLooks.length : galleryPhysicalIndex === galleryCards.length - 1 ? 1 : galleryPhysicalIndex;
  scrollGalleryTo(current + delta);
}

const pickTag = type => `<span class="pick-tag ${type === 'SIMILAR' ? 'is-similar' : ''}">${type}</span>`;
const tryOnSpark = '<svg class="tryon-spark" viewBox="0 0 72 68" aria-hidden="true" focusable="false"><path d="M31 5c1.5 0 2.2 1.6 2.8 3.7l4.1 14.2c1 3.7 3.1 5.8 6.8 6.8l14.2 4.1c2.1.6 3.7 1.3 3.7 2.8s-1.6 2.2-3.7 2.8l-14.2 4.1c-3.7 1-5.8 3.1-6.8 6.8l-4.1 14.2c-.6 2.1-1.3 3.7-2.8 3.7s-2.2-1.6-2.8-3.7l-4.1-14.2c-1-3.7-3.1-5.8-6.8-6.8L3.1 39.4C1 38.8-.6 38.1-.6 36.6s1.6-2.2 3.7-2.8l14.2-4.1c3.7-1 5.8-3.1 6.8-6.8l4.1-14.2C28.8 6.6 29.5 5 31 5Z"/><path d="M60 2c.7 0 1.1.9 1.4 2l1.2 4c.4 1.4 1.3 2.3 2.7 2.7l4 1.2c1.1.3 2 .7 2 1.4s-.9 1.1-2 1.4l-4 1.2c-1.4.4-2.3 1.3-2.7 2.7l-1.2 4c-.3 1.1-.7 2-1.4 2s-1.1-.9-1.4-2l-1.2-4c-.4-1.4-1.3-2.3-2.7-2.7l-4-1.2c-1.1-.3-2-.7-2-1.4s.9-1.1 2-1.4l4-1.2c1.4-.4 2.3-1.3 2.7-2.7l1.2-4c.3-1.1.7-2 1.4-2Z"/></svg>';
const pickTryOn = (_icon, label = false) => `<button class="pick-tryon ${label ? 'is-labeled' : ''} open-upload" type="button" aria-label="Try on this look">${tryOnSpark}${label ? '<span>Try On</span>' : ''}</button>`;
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
  const idea7Feed = document.getElementById('idea7Feed');
  idea7Feed.innerHTML = document.getElementById('idea4Feed').innerHTML;
  idea7Feed.querySelectorAll('[id]').forEach(element => { element.id += '7'; });
  idea7Feed.querySelectorAll('[aria-labelledby]').forEach(element => {
    element.setAttribute('aria-labelledby', element.getAttribute('aria-labelledby').split(' ').map(id => `${id}7`).join(' '));
  });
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
  if (gallerySelectedButton) {
    gallerySelectedButton.classList.remove('is-selected');
    gallerySelectedButton.setAttribute('aria-pressed', 'false');
    gallerySelectedButton = null;
  }
  document.getElementById('libraryUsePhoto').hidden = true;
  showLibrary();
  document.getElementById('uploadSheet').hidden = false;
  showPhotoTips();
  syncMotionFrames();
}

function closeSheet(restoreFocus = true) {
  const sheet = document.getElementById('uploadSheet');
  const wasOpen = !sheet.hidden;
  sheet.hidden = true;
  document.getElementById('photoTips').hidden = true;
  showLibrary();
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
  document.querySelector('.library-photo.is-uploaded')?.remove();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  showLibrary();
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'library-photo is-uploaded';
  button.setAttribute('aria-label', 'Select uploaded photo');
  const image = document.createElement('img');
  image.src = previewUrl;
  image.alt = file.name || 'Uploaded photo';
  button.append(image);
  document.getElementById('libraryGrid').prepend(button);
  button.addEventListener('click', () => selectLibraryPhoto(button));
  selectLibraryPhoto(button);
  showToast('Photo added to Library');
}

function selectLibraryPhoto(button) {
  if (gallerySelectedButton) {
    gallerySelectedButton.classList.remove('is-selected');
    gallerySelectedButton.setAttribute('aria-pressed', 'false');
  }
  gallerySelectedButton = button;
  button.classList.add('is-selected');
  button.setAttribute('aria-pressed', 'true');
  document.getElementById('libraryUsePhoto').hidden = false;
}

initGallery();
renderIdea4Feed();
tabs.forEach(tab => tab.addEventListener('click', () => { setIdea(tab.dataset.idea); setMoreOpen(false); }));
moreToggle.addEventListener('click', () => setMoreOpen(moreMenu.hidden));
document.addEventListener('click', event => {
  if (!moreMenu.hidden && !event.target.closest('.concept-more')) setMoreOpen(false);
});
paletteButtons.forEach(button => button.addEventListener('click', () => setPalette(button.dataset.palette)));
document.getElementById('lookThumbs').addEventListener('click', event => {
  const button = event.target.closest('[data-gallery-theme]');
  if (!button) return;
  const themeIndex = Number(button.dataset.galleryTheme);
  const firstLookIndex = galleryLooks.findIndex(look => look.themeIndex === themeIndex);
  scrollGalleryTo(firstLookIndex + 1, 'instant');
});
document.getElementById('idea4Scroll').addEventListener('scroll', updateIdea4Floating, { passive: true });
for (const suffix of ['', '7']) {
  document.getElementById(`saltViewAll${suffix}`).addEventListener('click', () => {
    const scroller = document.getElementById(`saltScroller${suffix}`);
    scroller.scrollTo({ left: scroller.scrollWidth, behavior: 'smooth' });
  });
  document.getElementById(`idea${suffix ? '7' : '4'}Feed`).addEventListener('click', event => {
    const heart = event.target.closest('.pick-heart');
    if (!heart) return;
    const saved = heart.getAttribute('aria-pressed') !== 'true';
    heart.setAttribute('aria-pressed', String(saved));
    heart.setAttribute('aria-label', saved ? 'Remove saved look' : 'Save this look');
  });
}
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
for (const frame of motionFrames.values()) frame.addEventListener('load', syncMotionFrames);
window.addEventListener('message', event => {
  if (![...motionFrames.values()].some(frame => frame.contentWindow === event.source)) return;
  if (event.data?.type === 'ai-look-open-upload') openSheet();
});
document.getElementById('libraryBack').addEventListener('click', () => closeSheet());
document.getElementById('libraryTipsLink').addEventListener('click', showPhotoTips);
document.getElementById('photoTipsClose').addEventListener('click', hidePhotoTips);
document.getElementById('photoTipsConfirm').addEventListener('click', hidePhotoTips);
document.getElementById('libraryCamera').addEventListener('click', showCamera);
document.getElementById('cameraClose').addEventListener('click', showLibrary);
document.getElementById('cameraLibrary').addEventListener('click', showLibrary);
document.getElementById('cameraShutter').addEventListener('click', () => document.getElementById('cameraInput').click());
document.getElementById('cameraSwitch').addEventListener('click', () => showToast('Camera switched'));
document.getElementById('cameraFlash').addEventListener('click', event => {
  const button = event.currentTarget;
  const on = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(on));
  showToast(on ? 'Flash on' : 'Flash off');
});
document.querySelectorAll('.library-photo').forEach(button => button.addEventListener('click', () => selectLibraryPhoto(button)));
document.getElementById('libraryUsePhoto').addEventListener('click', () => {
  if (!gallerySelectedButton) return;
  closeSheet();
  showToast('Photo selected — ready to create your AI Look');
});
document.getElementById('photoInput').addEventListener('change', event => useSelectedFile(event.target.files?.[0]));
document.getElementById('cameraInput').addEventListener('change', event => useSelectedFile(event.target.files?.[0]));

galleryRail.addEventListener('scroll', () => {
  clearTimeout(carouselTimer);
  const index = nearestGallerySlide();
  if (index !== galleryPhysicalIndex) selectGalleryPosition(index);
  clearTimeout(gallerySettleTimer);
  gallerySettleTimer = setTimeout(settleGallery, 150);
}, { passive: true });
galleryRail.addEventListener('scrollend', settleGallery);
galleryRail.addEventListener('dragstart', event => event.preventDefault());
galleryRail.addEventListener('pointerdown', event => {
  clearTimeout(carouselTimer);
  if (event.pointerType !== 'mouse' || event.button !== 0) return;
  galleryPointer = { id: event.pointerId, x: event.clientX, left: galleryRail.scrollLeft, index: nearestGallerySlide(), moved: false };
});
galleryRail.addEventListener('pointermove', event => {
  if (!galleryPointer || event.pointerId !== galleryPointer.id) return;
  const delta = event.clientX - galleryPointer.x;
  if (!galleryPointer.moved && Math.abs(delta) < 5) return;
  galleryPointer.moved = true;
  galleryRail.classList.add('is-dragging');
  galleryRail.setPointerCapture(event.pointerId);
  galleryRail.scrollLeft = galleryPointer.left - delta;
});
function finishGalleryDrag(event) {
  if (!galleryPointer) { gallerySettleTimer = setTimeout(settleGallery, 150); return; }
  const pointer = galleryPointer;
  galleryPointer = null;
  galleryRail.classList.remove('is-dragging');
  if (galleryRail.hasPointerCapture(pointer.id)) galleryRail.releasePointerCapture(pointer.id);
  gallerySuppressClick = pointer.moved;
  if (pointer.moved) {
    const delta = event.clientX - pointer.x;
    let index = nearestGallerySlide();
    if (index === pointer.index && Math.abs(delta) > 35) index += delta < 0 ? 1 : -1;
    scrollGalleryTo(Math.max(0, Math.min(galleryCards.length - 1, index)));
  } else scheduleCarousel();
}
galleryRail.addEventListener('pointerup', finishGalleryDrag);
galleryRail.addEventListener('pointercancel', finishGalleryDrag);
galleryRail.addEventListener('click', event => {
  if (gallerySuppressClick) { event.preventDefault(); event.stopImmediatePropagation(); gallerySuppressClick = false; return; }
  const card = event.target.closest('[data-gallery-slide]');
  if (card && Number(card.dataset.gallerySlide) !== galleryPhysicalIndex) {
    event.preventDefault(); event.stopImmediatePropagation();
    scrollGalleryTo(Number(card.dataset.gallerySlide));
  }
}, true);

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
  if (event.key === 'Escape' && !moreMenu.hidden) { setMoreOpen(false); moreToggle.focus(); return; }
  if (event.key === 'Escape' && !document.getElementById('photoTips').hidden) { hidePhotoTips(); return; }
  if (event.key === 'Escape' && !document.getElementById('cameraPage').hidden) { showLibrary(); return; }
  if (event.key === 'Escape') { closeSheet(); return; }
  if (!document.getElementById('uploadSheet').hidden) return;
  if (initialParams.get('capture') === '3' && currentIdea === 5 && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const scroller = document.getElementById('idea4Scroll');
    const requestedStep = Number(initialParams.get('captureStep'));
    const step = requestedStep >= 4 && requestedStep <= 63 ? requestedStep : 63;
    scroller.scrollTop += event.key === 'ArrowDown' ? step : -step;
    return;
  }
  if ([1, 2].includes(currentIdea) && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    event.preventDefault();
    if (currentIdea === 1) advanceGalleryLook(event.key === 'ArrowRight' ? 1 : -1);
    else advanceStyleLook(event.key === 'ArrowRight' ? 1 : -1);
  }
});
document.addEventListener('visibilitychange', scheduleCarousel);
document.addEventListener('visibilitychange', syncMotionFrames);

renderGallery();
renderStyle();
setIdea(Number(initialParams.get('idea')) || 1);
setPalette(initialParams.get('palette') || 'original');
