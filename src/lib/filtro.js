// A regra de filtrar viaturas, a mesma na pesquisa do topo (contagem ao vivo) e na lista (catálogo).
export const NO_FILTER = 'all';

// Sem maiúsculas nem acentos, para «elétrico» encontrar «Elétrico» e «eletrico».
export const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

const isOn = (value) => value !== undefined && value !== NO_FILTER;

// `item`: { brand, model, fuel, body, price, km, year, text }. `state`: os filtros; o que falta ou é «all» não filtra.
export function matchesFilters(item, state) {
  const words = plain(state.q ?? '').split(' ').filter(Boolean);
  if (!words.every((word) => (item.text ?? '').includes(word))) return false;
  if (isOn(state.brand) && item.brand !== state.brand) return false;
  if (isOn(state.model) && item.model !== state.model) return false;
  if (isOn(state.fuel) && item.fuel !== state.fuel) return false;
  if (isOn(state.body) && item.body !== state.body) return false;
  if (isOn(state.maxPrice) && item.price > +state.maxPrice) return false;
  if (isOn(state.priceFrom) && item.price < +state.priceFrom) return false;
  if (isOn(state.priceTo) && item.price > +state.priceTo) return false;
  if (isOn(state.maxKm) && item.km > +state.maxKm) return false;
  if (isOn(state.yearFrom) && item.year < +state.yearFrom) return false;
  if (isOn(state.yearTo) && item.year > +state.yearTo) return false;
  return true;
}
