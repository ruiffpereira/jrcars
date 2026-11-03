// Catálogo da página inicial: pesquisa, atalhos, filtros, ordenação, «Ver mais» e a
// escolha de 1 ou 2 carros por linha. Os cartões já vêm no HTML; aqui só se mostram
// e escondem (24 de cada vez), por isso funciona bem com centenas de carros.
import { makeLists } from './lista.js';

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
  // Troca os <select> por listas à medida (o <select> continua a ser a fonte dos valores).
  const refreshLists = makeLists(byId('filters'));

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

  // Anúncio para leitores de ecrã: um só, depois de uma pausa (não a cada letra escrita).
  const statusLine = byId('status');
  let statusTimer = 0;
  let firstRender = true;
  function announce(n) {
    if (firstRender) {
      firstRender = false;
      return;
    }
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      if (n === 0) statusLine.textContent = 'Nenhum carro corresponde à sua pesquisa.';
      else statusLine.textContent = n + (n === 1 ? ' carro encontrado' : ' carros encontrados');
    }, 500);
  }

  function showNumbers(found) {
    const n = found.length;
    announce(n);
    byId('count').textContent = n + (n === 1 ? ' carro' : ' carros');
    byId('empty').hidden = n > 0;
    byId('more').hidden = n <= state.shown;
    byId('showing').textContent = 'A mostrar ' + Math.min(state.shown, n) + ' de ' + n;
    const active = activeFilters();
    ['filtersBadge', 'dockBadge'].forEach((id) => {
      const badge = byId(id);
      badge.hidden = active === 0;
      badge.textContent = String(active);
    });
    const dockSearch = byId('dockSearch');
    if (active > 0) dockSearch.setAttribute('aria-label', 'Procurar, ' + active + (active === 1 ? ' filtro ativo' : ' filtros ativos'));
    else dockSearch.removeAttribute('aria-label');
    byId('sheetApply').textContent = 'Ver ' + n + (n === 1 ? ' carro' : ' carros');
  }

  function syncControls() {
    filterKeys.forEach((key) => { if (selects[key]) selects[key].value = state[key]; });
    byId('fSort').value = state.sort;
    refreshLists();
    // a pesquisa existe em dois campos (página e folha): mantêm-se iguais
    ['q', 'qSheet'].forEach((id) => {
      if (byId(id).value !== state.q) byId(id).value = state.q;
    });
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
    byId('qSheet').value = '';
    state.shown = pageSize;
    render();
  }

  filterKeys.forEach((key) => selects[key]?.addEventListener('change', () => change(key, selects[key].value)));
  byId('fSort').addEventListener('change', (e) => change('sort', e.target.value));
  byId('q').addEventListener('input', (e) => change('q', e.target.value));
  byId('qSheet').addEventListener('input', (e) => change('q', e.target.value));
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const wasOn = chip.getAttribute('aria-pressed') === 'true';
      change(chip.dataset.filter, wasOn ? NO_FILTER : chip.dataset.value);
    });
  });
  byId('fClear').addEventListener('click', clearFilters);
  byId('emptyClear').addEventListener('click', clearFilters);

  byId('moreBtn').addEventListener('click', () => {
    state.shown += pageSize;
    render();
  });

  // ── Folha de filtros (telemóvel; no computador os filtros estão sempre à vista) ──
  const sheet = byId('filters');
  const backdrop = byId('sheetBackdrop');
  const toggle = byId('filtersToggle');
  const phone = window.matchMedia('(max-width: 767px)');
  let opener = null;

  function sheetIsOpen() {
    return sheet.classList.contains('open');
  }

  // Foco preso dentro da folha: Tab dá a volta.
  function keepFocusInside(e) {
    const focusable = [...sheet.querySelectorAll('button, input')].filter((el) => el.getClientRects().length > 0);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!sheet.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function onSheetKey(e) {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Tab') keepFocusInside(e);
  }

  // Tudo o que está fora da folha fica inerte (leitores de ecrã e Tab ignoram-no); o fundo
  // que fecha ao tocar e o aviso de «N carros» ficam de fora (data-keep).
  let madeInert = [];
  function setBackgroundInert(on) {
    if (!on) {
      madeInert.forEach((el) => { el.inert = false; });
      madeInert = [];
      return;
    }
    let node = sheet;
    while (node !== document.body) {
      [...node.parentElement.children].forEach((sibling) => {
        if (sibling === node || sibling.hasAttribute('data-keep') || sibling.tagName === 'SCRIPT') return;
        sibling.inert = true;
        madeInert.push(sibling);
      });
      node = node.parentElement;
    }
  }

  function openSheet() {
    if (sheetIsOpen()) return;
    opener = document.activeElement;
    sheet.classList.add('open');
    backdrop.classList.add('open');
    document.documentElement.classList.add('sheet-open');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-labelledby', 'sheetTitle');
    toggle.setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', onSheetKey);
    setBackgroundInert(true);
    // o foco vai para a folha e não para o campo: o teclado do telemóvel só abre quando se toca nele
    sheet.tabIndex = -1;
    sheet.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('sheet', { detail: { open: true } }));
  }

  function closeSheet(giveFocusBack = true) {
    if (!sheetIsOpen()) return;
    sheet.classList.remove('open', 'dragging');
    sheet.style.transform = '';
    backdrop.classList.remove('open');
    document.documentElement.classList.remove('sheet-open');
    sheet.setAttribute('role', 'group');
    sheet.removeAttribute('aria-modal');
    sheet.removeAttribute('aria-labelledby');
    setBackgroundInert(false);
    toggle.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', onSheetKey);
    document.dispatchEvent(new CustomEvent('sheet', { detail: { open: false } }));
    if (!giveFocusBack) return;
    // sair do campo primeiro: a barra de baixo volta a aparecer (some enquanto se escreve)
    document.activeElement.blur();
    const back = opener && opener.isConnected ? opener : toggle;
    back.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => (sheetIsOpen() ? closeSheet() : openSheet()));
  byId('sheetClose').addEventListener('click', () => closeSheet());
  backdrop.addEventListener('click', () => closeSheet());
  byId('sheetApply').addEventListener('click', () => {
    closeSheet();
    byId('catalogo').scrollIntoView();
  });
  // Se o ecrã passa a computador com a folha aberta, fecha-a.
  phone.addEventListener('change', () => closeSheet(false));
  byId('qSheet').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') byId('qSheet').blur();
  });

  // Deslizar para baixo pela pega fecha a folha.
  const head = sheet.querySelector('.sheet-head');
  let dragFrom = null;
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.sheet-x')) return;
    dragFrom = e.clientY;
    sheet.classList.add('dragging');
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove', (e) => {
    if (dragFrom === null) return;
    sheet.style.transform = 'translateY(' + Math.max(0, e.clientY - dragFrom) + 'px)';
  });
  function endDrag(e) {
    if (dragFrom === null) return;
    const moved = e.clientY - dragFrom;
    dragFrom = null;
    if (moved > 90) {
      closeSheet();
      return;
    }
    sheet.classList.remove('dragging');
    sheet.style.transform = '';
  }
  head.addEventListener('pointerup', endDrag);
  head.addEventListener('pointercancel', endDrag);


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

  // «Procurar»: no telemóvel abre a folha com o cursor na pesquisa; no computador foca a
  // pesquisa do topo da página.
  function goSearch() {
    if (phone.matches) {
      openSheet();
      return;
    }
    window.scrollTo({ top: 0 });
    byId('q').focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-search]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      goSearch();
    });
  });
  byId('dockSearch').setAttribute('aria-haspopup', 'dialog');
  if (location.hash === '#pesquisa') goSearch();

  render();
}
