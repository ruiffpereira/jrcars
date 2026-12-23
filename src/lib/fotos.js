// Foto da galeria em ecrã inteiro (item 2.51): tocar abre, deslizar/setas passam, o «voltar» fecha.
// Zoom: com dois dedos é o do sistema (touch-action: pinch-zoom); no computador, roda do rato e duplo clique.
// Um arrastar na galeria é scroll do browser e não gera clique, por isso só um toque abre.
const MAX_ZOOM = 4;
const SWIPE_MIN_PX = 50;

export function startFotos() {
  const gallery = document.getElementById('gallery');
  const openButton = document.getElementById('galleryZoom');
  if (!gallery) return;
  const photos = [...gallery.querySelectorAll('img')];
  if (photos.length === 0) return;

  let root = null;
  let image = null;
  let counter = null;
  let announce = null;
  let closeButton = null;
  let prevButton = null;
  let nextButton = null;
  let current = 0;
  let openedFrom = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let dragX = 0; // quanto a foto acompanha o dedo
  let fingerStart = null;
  let fingerMoved = false;
  let mouseStart = null;
  let mouseMoved = false;

  function currentGalleryPhoto() {
    return Math.round(gallery.scrollLeft / gallery.clientWidth);
  }

  function makeButton(className, label, text) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fv-btn ' + className;
    button.setAttribute('aria-label', label);
    const symbol = document.createElement('span');
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = text;
    button.appendChild(symbol);
    return button;
  }

  function build() {
    root = document.createElement('div');
    root.className = 'fv';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', gallery.getAttribute('aria-label') || 'Fotos');

    image = document.createElement('img');
    image.className = 'fv-img';
    image.width = 1080;
    image.height = 810;
    image.draggable = false;
    root.appendChild(image);

    closeButton = makeButton('fv-close', 'Fechar fotos', '✕');
    root.appendChild(closeButton);

    if (photos.length > 1) {
      counter = document.createElement('p');
      counter.className = 'fv-count';
      counter.setAttribute('aria-hidden', 'true');
      root.appendChild(counter);
      announce = document.createElement('p');
      announce.className = 'sr-only';
      announce.setAttribute('aria-live', 'polite');
      root.appendChild(announce);
      prevButton = makeButton('fv-prev', 'Foto anterior', '‹');
      nextButton = makeButton('fv-next', 'Foto seguinte', '›');
      root.appendChild(prevButton);
      root.appendChild(nextButton);
      prevButton.addEventListener('click', () => step(-1));
      nextButton.addEventListener('click', () => step(1));
    }

    closeButton.addEventListener('click', requestClose);
    root.addEventListener('click', onRootClick);
    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchmove', onTouchMove, { passive: true });
    root.addEventListener('touchend', onTouchEnd);
    root.addEventListener('touchcancel', onTouchEnd);
    root.addEventListener('wheel', onWheel, { passive: false });
    image.addEventListener('pointerdown', onPointerDown);
    image.addEventListener('dblclick', toggleZoom);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }

  function draw() {
    image.style.transform = `translate(${panX + dragX}px, ${panY}px) scale(${zoom})`;
    image.style.cursor = zoom > 1 ? 'grab' : 'zoom-in';
  }

  function showPhoto(index, announceIt) {
    current = index;
    const source = photos[index];
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    zoom = 1;
    panX = 0;
    panY = 0;
    dragX = 0;
    draw();
    if (counter) counter.textContent = index + 1 + ' / ' + photos.length;
    if (announce && announceIt) announce.textContent = `Foto ${index + 1} de ${photos.length}`;
    // Um botão que fica desligado não pode ficar com o foco: passa para o outro.
    if (prevButton && index === 0 && document.activeElement === prevButton) nextButton.focus();
    if (nextButton && index === photos.length - 1 && document.activeElement === nextButton) prevButton.focus();
    if (prevButton) prevButton.disabled = index === 0;
    if (nextButton) nextButton.disabled = index === photos.length - 1;
    // as vizinhas ficam a caminho, para a passagem não mostrar um vazio
    for (const near of [index - 1, index + 1]) {
      if (photos[near]) new Image().src = photos[near].currentSrc || photos[near].src;
    }
  }

  function step(direction) {
    const next = current + direction;
    if (next < 0 || next >= photos.length) return;
    showPhoto(next, true);
  }

  function open() {
    if (root) return;
    openedFrom = document.activeElement;
    build();
    document.body.appendChild(root);
    document.documentElement.classList.add('foto-aberta');
    showPhoto(currentGalleryPhoto(), false);
    window.history.pushState({ jrFotos: true }, '');
    window.addEventListener('popstate', onPopState);
    document.addEventListener('keydown', onKeyDown, true);
    closeButton.focus();
  }

  // Fechar pelo ✕, fora ou Escape recua a entrada do histórico; o popstate faz o fecho a sério.
  function requestClose() {
    if (!root) return;
    if (window.history.state && window.history.state.jrFotos) {
      window.history.back();
      return;
    }
    close();
  }

  function onPopState() {
    close();
  }

  function close() {
    if (!root) return;
    window.removeEventListener('popstate', onPopState);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('keydown', onKeyDown, true);
    root.remove();
    root = null;
    document.documentElement.classList.remove('foto-aberta');
    // a galeria fica na foto que se viu por último
    gallery.scrollTo({ left: current * gallery.clientWidth, behavior: 'instant' });
    if (openedFrom && openedFrom.focus) openedFrom.focus();
    openedFrom = null;
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      requestClose();
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.stopPropagation();
      step(event.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (event.key !== 'Tab') return;
    // Tab fica dentro da janela
    const buttons = [...root.querySelectorAll('button:not([disabled])')];
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!buttons.includes(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  }

  function onRootClick(event) {
    if (fingerMoved || mouseMoved) return; // o fim de um deslize ou de um arrasto não é um toque fora
    if (event.target !== root) return;
    requestClose();
  }

  // Deslizar: só com um dedo e sem zoom do sistema (com dois dedos, o zoom do browser trabalha).
  function onTouchStart(event) {
    fingerMoved = false;
    const zoomedBySystem = window.visualViewport && window.visualViewport.scale > 1.01;
    if (event.touches.length !== 1 || zoomedBySystem) {
      fingerStart = null;
      return;
    }
    fingerStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }

  function onTouchMove(event) {
    if (!fingerStart) return;
    if (event.touches.length !== 1) {
      fingerStart = null;
      dragX = 0;
      draw();
      return;
    }
    const deltaX = event.touches[0].clientX - fingerStart.x;
    const deltaY = event.touches[0].clientY - fingerStart.y;
    if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) fingerMoved = true;
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      dragX = deltaX;
      draw();
    }
  }

  function onTouchEnd(event) {
    const start = fingerStart;
    fingerStart = null;
    dragX = 0;
    draw();
    setTimeout(() => { fingerMoved = false; }, 400); // o clique que o browser gere a seguir já passou
    if (!start || !event.changedTouches[0]) return;
    const deltaX = event.changedTouches[0].clientX - start.x;
    const deltaY = event.changedTouches[0].clientY - start.y;
    if (Math.abs(deltaX) < SWIPE_MIN_PX || Math.abs(deltaX) < Math.abs(deltaY)) return;
    step(deltaX < 0 ? 1 : -1);
  }

  // Zoom no computador
  function limitPan() {
    const limitX = (image.clientWidth * (zoom - 1)) / 2;
    const limitY = (image.clientHeight * (zoom - 1)) / 2;
    panX = Math.max(-limitX, Math.min(limitX, panX));
    panY = Math.max(-limitY, Math.min(limitY, panY));
  }

  function setZoom(value) {
    zoom = Math.max(1, Math.min(MAX_ZOOM, value));
    if (zoom === 1) {
      panX = 0;
      panY = 0;
    }
    limitPan();
    draw();
  }

  function toggleZoom() {
    setZoom(zoom > 1 ? 1 : 2.5);
  }

  function onWheel(event) {
    event.preventDefault();
    setZoom(zoom * Math.exp(-event.deltaY * 0.0015));
  }

  function onPointerDown(event) {
    if (event.pointerType !== 'mouse' || zoom === 1) return;
    mouseStart = { x: event.clientX - panX, y: event.clientY - panY };
    mouseMoved = false;
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!mouseStart) return;
    mouseMoved = true;
    panX = event.clientX - mouseStart.x;
    panY = event.clientY - mouseStart.y;
    limitPan();
    draw();
  }

  function onPointerUp() {
    if (!mouseStart) return;
    mouseStart = null;
    setTimeout(() => { mouseMoved = false; }, 0);
  }

  // Um toque (clique) numa foto abre; o arrasto da galeria é scroll e não chega aqui.
  gallery.addEventListener('click', (event) => {
    if (event.target.tagName === 'IMG') open();
  });
  if (openButton) openButton.addEventListener('click', open);
}
