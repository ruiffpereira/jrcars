// Bolha da barra de baixo: uma cápsula de vidro que se move como um líquido para o item activo.
// Activo = o que se toca/foca; em repouso, a secção que se está a ver (ou «Procurar»
// enquanto a folha de filtros está aberta). O movimento é do CSS (e desliga-se com
// «reduzir movimento»); aqui só se diz onde está, para que lado vai e se está premida.
const SECTIONS = [['catalogo', 0], ['contacto', 3]];
const SEARCH_ITEM = 1;

export function startDock() {
  const dock = document.getElementById('dock');
  if (!dock) return;
  const links = [...dock.querySelectorAll('a')];
  let sectionItem = -1;
  let sheetOpen = false;
  let pinned = -1; // item tocado/clicado: manda até a acção terminar
  let hovered = -1; // item com rato por cima ou foco de teclado
  let pinTimer = 0;
  let lastItem = -1;
  let animating = false;
  let pressItem = -1; // item onde o dedo/rato começou a premir
  let pressStartX = 0;
  let dragged = false;

  // O único sítio que decide onde está a bolha.
  function update() {
    let item = sectionItem;
    if (sheetOpen) item = SEARCH_ITEM;
    if (hovered >= 0) item = hovered;
    if (pinned >= 0) item = pinned;
    dock.classList.toggle('has-lens', item >= 0);
    links.forEach((link, i) => link.classList.toggle('on', i === item));
    if (item < 0) return;
    // a bolha estica-se para o lado para onde vai (o CSS dá tempos diferentes às duas bordas)
    if (lastItem >= 0 && item !== lastItem) dock.dataset.dir = item > lastItem ? 'right' : 'left';
    lastItem = item;
    dock.style.setProperty('--lens-i', String(item));
    startAnimating();
  }

  // A primeira posição não desliza desde o canto: a animação liga-se só depois.
  function startAnimating() {
    if (animating) return;
    animating = true;
    setTimeout(() => dock.classList.add('lens-anim'), 60);
  }

  function unpin() {
    clearTimeout(pinTimer);
    pinTimer = 0;
    pinned = -1;
    update();
  }

  // Só liberta quando a página parar de se deslocar (scrollend, ou 200 ms sem scroll).
  function unpinWhenScrollStops(delay) {
    clearTimeout(pinTimer);
    pinTimer = setTimeout(unpin, delay);
  }

  links.forEach((link, item) => {
    const hasSection = SECTIONS.some(([, sectionItemOfLink]) => sectionItemOfLink === item);
    link.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      hovered = item;
      update();
    });
    link.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      hovered = -1;
      update();
    });
    link.addEventListener('focus', () => {
      if (!link.matches(':focus-visible')) return;
      hovered = item;
      update();
    });
    link.addEventListener('blur', () => {
      hovered = -1;
      update();
    });
    link.addEventListener('pointerdown', (e) => {
      pinned = item;
      pressItem = item;
      pressStartX = e.clientX;
      dragged = false;
      dock.classList.add('pressing');
      update();
    });
    link.addEventListener('pointercancel', unpin);
    link.addEventListener('click', () => {
      if (hasSection) unpinWhenScrollStops(600);
      // sem secção (Procurar, WhatsApp): liberta o evento 'sheet' ou o regresso à página
    });
  });

  // Deslizar o dedo pela barra: a bolha segue o dedo e, ao soltar, abre o item onde ficou.
  // Um toque simples (sem mexer 10 px) não passa por aqui.
  function itemAt(x) {
    const box = dock.getBoundingClientRect();
    const slot = (box.width - 12) / links.length;
    const index = Math.floor((x - box.left - 6) / slot);
    return Math.max(0, Math.min(links.length - 1, index));
  }

  function endPress() {
    pressItem = -1;
    dragged = false;
    dock.classList.remove('pressing');
  }

  document.addEventListener('pointermove', (e) => {
    if (pressItem < 0) return;
    if (!dragged && Math.abs(e.clientX - pressStartX) < 10) return;
    const box = dock.getBoundingClientRect();
    const foraDaBarra = e.clientY < box.top - 40 || e.clientY > box.bottom + 40;
    if (foraDaBarra) {
      endPress();
      unpin();
      return;
    }
    dragged = true;
    const item = itemAt(e.clientX);
    if (item === pinned) return;
    pinned = item;
    update();
  });

  document.addEventListener('pointerup', () => {
    if (pressItem < 0) return;
    const started = pressItem;
    const wasDragged = dragged;
    endPress();
    // o toque normal já abre o item sozinho (click); só a deslizar é que o abrimos aqui
    if (wasDragged && pinned !== started) links[pinned].click();
  });

  document.addEventListener('pointercancel', endPress);

  window.addEventListener('scroll', () => {
    if (pinned >= 0 && pinTimer) unpinWhenScrollStops(200);
  }, { passive: true });
  window.addEventListener('scrollend', () => {
    if (pinned >= 0 && pinTimer) unpin();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && pinned >= 0) unpin();
  });

  document.addEventListener('sheet', (e) => {
    sheetOpen = e.detail.open;
    unpin();
  });

  // a secção que passa pelo meio do ecrã
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const found = SECTIONS.find(([id]) => id === entry.target.id);
      if (entry.isIntersecting) sectionItem = found[1];
      else if (sectionItem === found[1]) sectionItem = -1;
    });
    update();
  }, { rootMargin: '-45% 0px -45% 0px' });
  SECTIONS.forEach(([id]) => {
    const section = document.getElementById(id);
    if (section) watcher.observe(section);
  });
}
