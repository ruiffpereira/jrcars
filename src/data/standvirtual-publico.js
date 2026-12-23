// Lê a página pública do stand no StandVirtual (DEC-148): 1 pedido à loja + 1 por anúncio, um a seguir ao outro,
// com pausa entre eles e um User-Agent que diz quem somos. Nada de proxies nem de contornar protecções:
// se a resposta não for 200 ou vier página de bloqueio, pára-se logo (quem chama fica com o último stock bom).
import { parseInventory, parseAdvert, buildCar } from './standvirtual-parse.js';

export const STORE_URL = 'https://jrcars.standvirtual.com/inventory';
export const USER_AGENT = 'Mozilla/5.0 (compatible; jrcars-site/1.0; +https://jrcars.rufvision.com)';
const MAX_PAGES = 20;
const BLOCK_SIGNS = /captcha|access denied|attention required|cf-chl|unusual traffic|are you a robot/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getHtml(url, fetchFn) {
  const res = await fetchFn(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status !== 200) throw new Error(`HTTP ${res.status} em ${url}`);
  const html = await res.text();
  if (!html.includes('__NEXT_DATA__') && BLOCK_SIGNS.test(html)) throw new Error(`página de bloqueio em ${url}`);
  return html;
}

/**
 * Devolve os carros da loja (com as fotos ainda nos URLs do StandVirtual). Lança erro se alguma coisa falhar.
 * @param {{ fetchFn?: typeof fetch, pauseMs?: number, storeUrl?: string, currentYear?: number }} options
 */
export async function fetchPublicStock({ fetchFn = fetch, pauseMs = 1000, storeUrl = STORE_URL, currentYear } = {}) {
  const firstPage = parseInventory(await getHtml(storeUrl, fetchFn));
  if (!firstPage) throw new Error('a página da loja mudou: não encontrei a lista de anúncios');

  const listAds = [...firstPage.ads];
  for (let page = 2; listAds.length < firstPage.total && page <= MAX_PAGES; page++) {
    await sleep(pauseMs);
    const more = parseInventory(await getHtml(`${storeUrl}?page=${page}`, fetchFn));
    const known = new Set(listAds.map((ad) => ad.id));
    const fresh = (more?.ads ?? []).filter((ad) => !known.has(ad.id));
    if (fresh.length === 0) break;
    listAds.push(...fresh);
  }
  if (listAds.length === 0) throw new Error('a loja não devolveu nenhum anúncio');
  if (listAds.length < firstPage.total) console.warn(`[standvirtual] só li ${listAds.length} de ${firstPage.total} anúncios.`);

  const cars = [];
  for (const listAd of listAds) {
    await sleep(pauseMs);
    const advert = parseAdvert(await getHtml(listAd.url, fetchFn));
    if (!advert) throw new Error(`a página do anúncio mudou: ${listAd.url}`);
    cars.push(buildCar(listAd, advert, currentYear));
  }

  const valid = cars.filter((car) => car.name && car.price > 0 && car.img);
  if (valid.length === 0) throw new Error('nenhum anúncio com nome, preço e foto');
  valid.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return valid;
}
