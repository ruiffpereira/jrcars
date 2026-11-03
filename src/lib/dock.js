// Barra de baixo: marca (aria-current) o item da secção que se está a ver. Sem movimento:
// o CSS dá-lhe só um fundo suave.
const SECTIONS = [['catalogo', 0], ['contacto', 3]];

export function startDock() {
  const dock = document.getElementById('dock');
  if (!dock) return;
  const links = [...dock.querySelectorAll('a')];

  function mark(item) {
    links.forEach((link, i) => {
      if (i === item) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }

  let current = -1;
  // a secção que passa pelo meio do ecrã
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const found = SECTIONS.find(([id]) => id === entry.target.id);
      if (entry.isIntersecting) current = found[1];
      else if (current === found[1]) current = -1;
    });
    mark(current);
  }, { rootMargin: '-45% 0px -45% 0px' });
  SECTIONS.forEach(([id]) => {
    const section = document.getElementById(id);
    if (section) watcher.observe(section);
  });
}
