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

  function show(item) {
    dock.classList.toggle('has-lens', item >= 0);
    if (item >= 0) dock.style.setProperty('--lens-i', String(item));
  }
  const resting = () => (sheetOpen ? SEARCH_ITEM : sectionItem);

  links.forEach((link, item) => {
    link.addEventListener('pointerenter', () => show(item));
    link.addEventListener('pointerdown', () => show(item));
    link.addEventListener('focus', () => show(item));
    link.addEventListener('pointerleave', () => show(resting()));
    link.addEventListener('blur', () => show(resting()));
  });

  document.addEventListener('sheet', (e) => {
    sheetOpen = e.detail.open;
    show(resting());
  });

  // a secção que passa pelo meio do ecrã
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const found = SECTIONS.find(([id]) => id === entry.target.id);
      if (entry.isIntersecting) sectionItem = found[1];
      else if (sectionItem === found[1]) sectionItem = -1;
    });
    show(resting());
  }, { rootMargin: '-45% 0px -45% 0px' });
  SECTIONS.forEach(([id]) => {
    const section = document.getElementById(id);
    if (section) watcher.observe(section);
  });
}
