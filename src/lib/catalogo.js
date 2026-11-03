// Catálogo da página inicial: pesquisa, atalhos, filtros, ordenação, «Ver mais» e a
// escolha de 1 ou 2 carros por linha. Os cartões já vêm no HTML; aqui só se mostram
// e escondem (24 de cada vez), por isso funciona bem com centenas de carros.
const VIEW_KEY = 'jrcars-vista';
const NO_FILTER = 'all';

// Sem maiúsculas nem acentos, para «elétrico» encontrar «Elétrico» e «eletrico».
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

const SORTS = {
  default: (a, b) => a.order - b.order,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  'year-desc': (a, b) => b.year - a.year,
  'km-asc': (a, b) => a.km - b.km,
};

const byId = (id) => document.getElementById(id);

function readItems(grid) {
  return [...grid.querySelectorAll('.card')].map((el, order) => ({
    el,
    order,
    brand: el.dataset.brand,
    fuel: el.dataset.fuel,
    body: el.dataset.body,
    price: +el.dataset.price,
    km: +el.dataset.km,
    year: +el.dataset.year,
    text: plain(el.dataset.text),
  }));
}

export function startCatalog() {
  const grid = byId('grid');
  if (!grid) return;
  const pageSize = +grid.dataset.pageSize;
  const items = readItems(grid);

  const state = { q: '', brand: NO_FILTER, fuel: NO_FILTER, body: NO_FILTER, maxPrice: NO_FILTER, maxKm: NO_FILTER, sort: 'default', shown: pageSize };

  // Cada filtro e o select que o mostra.
  const selects = {
    brand: byId('fBrand'),
    fuel: byId('fFuel'),
    body: byId('fBody'),
    maxPrice: byId('fPrice'),
    maxKm: byId('fKm'),
  };
  const filterKeys = Object.keys(selects);

  function matches(item) {
    const words = plain(state.q).split(' ').filter(Boolean);
    if (!words.every((word) => item.text.includes(word))) return false;
    if (state.brand !== NO_FILTER && item.brand !== state.brand) return false;
    if (state.fuel !== NO_FILTER && item.fuel !== state.fuel) return false;
    if (state.body !== NO_FILTER && item.body !== state.body) return false;
    if (state.maxPrice !== NO_FILTER && item.price > +state.maxPrice) return false;
    if (state.maxKm !== NO_FILTER && item.km > +state.maxKm) return false;
    return true;
  }

  function activeFilters() {
    return filterKeys.filter((key) => state[key] !== NO_FILTER).length;
  }

  function showCards(found) {
    items.forEach((item) => { item.el.hidden = true; });
    found.slice(0, state.shown).forEach((item) => {
      item.el.hidden = false;
      grid.appendChild(item.el);
    });
  }

  function showNumbers(found) {
    const n = found.length;
    byId('count').textContent = n + (n === 1 ? ' carro' : ' carros');
    byId('empty').hidden = n > 0;
    byId('more').hidden = n <= state.shown;
    byId('showing').textContent = 'A mostrar ' + Math.min(state.shown, n) + ' de ' + n;
    const active = activeFilters();
    const badge = byId('filtersBadge');
    badge.hidden = active === 0;
    badge.textContent = String(active);
  }

  function syncControls() {
    filterKeys.forEach((key) => { if (selects[key]) selects[key].value = state[key]; });
    byId('fSort').value = state.sort;
    document.querySelectorAll('.chip').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(state[chip.dataset.filter] === chip.dataset.value));
    });
  }

  function render() {
    const found = items.filter(matches).sort(SORTS[state.sort]);
    showCards(found);
    showNumbers(found);
    syncControls();
  }

  // Qualquer mudança de filtro volta aos primeiros 24.
  function change(key, value) {
    state[key] = value;
    state.shown = pageSize;
    render();
  }

  function clearFilters() {
    filterKeys.forEach((key) => { state[key] = NO_FILTER; });
    state.q = '';
    byId('q').value = '';
    state.shown = pageSize;
    render();
  }

  filterKeys.forEach((key) => selects[key]?.addEventListener('change', () => change(key, selects[key].value)));
  byId('fSort').addEventListener('change', (e) => change('sort', e.target.value));
  byId('q').addEventListener('input', (e) => change('q', e.target.value));
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const wasOn = chip.getAttribute('aria-pressed') === 'true';
      change(chip.dataset.filter, wasOn ? NO_FILTER : chip.dataset.value);
    });
  });
  byId('fClear').addEventListener('click', clearFilters);
  byId('emptyClear').addEventListener('click', clearFilters);
  byId('filters').addEventListener('submit', (e) => e.preventDefault());

  byId('moreBtn').addEventListener('click', () => {
    state.shown += pageSize;
    render();
  });

  // Painel de filtros (telemóvel; no computador está sempre aberto).
  const toggle = byId('filtersToggle');
  toggle.addEventListener('click', () => {
    const open = byId('filters').classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // 1 ou 2 por linha. A escolha lembra-se, mas o site funciona sem localStorage.
  const viewToggle = byId('viewToggle');
  viewToggle.addEventListener('click', () => {
    const one = grid.classList.toggle('um');
    viewToggle.setAttribute('aria-pressed', String(one));
    try { localStorage.setItem(VIEW_KEY, one ? 'um' : 'dois'); } catch (e) { /* sem localStorage */ }
  });

  // Pesquisa: Enter fecha o teclado e leva aos carros.
  byId('pesquisa').addEventListener('submit', (e) => {
    e.preventDefault();
    byId('q').blur();
    byId('catalogo').scrollIntoView();
  });

  // «Procurar» da barra: foca a pesquisa (no topo da página).
  document.querySelectorAll('[data-search]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0 });
      byId('q').focus({ preventScroll: true });
    });
  });
  if (location.hash === '#pesquisa') byId('q').focus({ preventScroll: true });

  render();
}
