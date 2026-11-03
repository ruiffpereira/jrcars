// Lente da barra de baixo: uma cápsula clara que desliza para o item activo.
// Activo = o que se toca/foca; em repouso, a secção que se está a ver (ou «Procurar»
// enquanto a folha de filtros está aberta). O movimento é do CSS (e desliga-se com
// «reduzir movimento»).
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

  // O único sítio que decide onde está a lente.
  function update() {
    let item = sectionItem;
    if (sheetOpen) item = SEARCH_ITEM;
    if (hovered >= 0) item = hovered;
    if (pinned >= 0) item = pinned;
    dock.classList.toggle('has-lens', item >= 0);
    if (item >= 0) dock.style.setProperty('--lens-i', String(item));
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
    link.addEventListener('pointerdown', () => {
      pinned = item;
      update();
    });
    link.addEventListener('pointercancel', unpin);
    link.addEventListener('click', () => {
      if (hasSection) unpinWhenScrollStops(600);
      // sem secção (Procurar, WhatsApp): liberta o evento 'sheet' ou o regresso à página
    });
  });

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
