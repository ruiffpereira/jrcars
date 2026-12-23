// Lê o HTML público do StandVirtual (página da loja e página de cada anúncio) e monta o `Car` do site.
// Só funções puras, sem rede nem ficheiros: é o que os testes (test/) provam.
// Nunca se copiam telefones nem dados do vendedor: o `Car` só leva os campos escolhidos abaixo (DEC-148).

const NEXT_DATA = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/;

export function readNextData(html) {
  const found = NEXT_DATA.exec(String(html ?? ''));
  if (!found) return null;
  try {
    return JSON.parse(found[1]);
  } catch {
    return null;
  }
}

// Página da loja: os anúncios vêm dentro de `urqlState` (cada valor tem um JSON em texto).
export function parseInventory(html) {
  const data = readNextData(html);
  const pageProps = data?.props?.pageProps;
  if (!pageProps) return null;
  let found = null;
  for (const entry of Object.values(pageProps.urqlState ?? {})) {
    let parsed = null;
    try {
      parsed = JSON.parse(entry.data);
    } catch {
      continue;
    }
    if (Array.isArray(parsed?.publishedAds?.ads)) found = parsed.publishedAds;
  }
  if (!found) return null;
  return {
    activeCount: Number(pageProps.numberOfActiveAdverts) || 0,
    total: Number(found.total) || found.ads.length,
    ads: found.ads.filter((ad) => ad.__typename === 'Ad' || ad.id),
  };
}

// Página de um anúncio: `props.pageProps.advert`.
export function parseAdvert(html) {
  const advert = readNextData(html)?.props?.pageProps?.advert;
  if (!advert || !advert.id) return null;
  return advert;
}

// As fotos do CDN aceitam o sufixo ";s=LxA". Usa-se o tamanho que o site mostra, sem pedir maiores.
export const PHOTO_SIZE = '1080x720';
export function photoAtSize(url, size = PHOTO_SIZE) {
  if (typeof url !== 'string' || !url) return undefined;
  if (url.includes(';s=')) return url.replace(/;s=\d+x\d+/, `;s=${size}`);
  return `${url};s=${size}`;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// A descrição vem em HTML: passa a texto simples com quebras de linha (o site escreve-a como texto, nunca como HTML).
export function descriptionToText(html) {
  let text = String(html ?? '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<[^>]*>/g, '');
  text = text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
  return text
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const PRICE_LABELS = {
  'ad-page-negotiable-tag': 'Preço negociável',
};

function priceLabels(labels) {
  return (labels ?? [])
    .map((label) => PRICE_LABELS[label] ?? label)
    .filter((label) => typeof label === 'string' && label && !label.startsWith('ad-page-'));
}

// Seminovo: o anúncio diz «Novo», ou tem até 2 anos e entre 1 e 30 000 km (0 km = desconhecido, não conta).
export function isSemi(conditionLabel, year, km, currentYear = new Date().getFullYear()) {
  if (String(conditionLabel ?? '').toLowerCase() === 'novo') return true;
  return Number(year) >= currentYear - 2 && Number(km) > 0 && Number(km) <= 30000;
}

const SKIPPED_DETAILS = ['catalog_urn'];

// `listAd`: o anúncio da página da loja; `advert`: a página do anúncio (pode faltar: fica só o que a loja diz).
export function buildCar(listAd, advert, currentYear = new Date().getFullYear()) {
  const attr = Object.fromEntries((listAd.attributes ?? []).map((a) => [a.key, a]));
  const detailOf = (key) => (advert?.details ?? []).find((d) => d.key === key)?.value;
  const year = Number(attr.first_registration_year?.value) || undefined;
  const km = Number(attr.mileage?.value) || 0;
  const listPrice = Math.round((listAd.price?.grossMinorAmount ?? 0) / 100);
  const price = Math.round(Number(advert?.price?.value)) || listPrice;

  const photoUrls = (advert?.images?.photos ?? []).map((p) => p.url ?? p.id).filter(Boolean);
  const photos = (photoUrls.length > 0 ? photoUrls : listAd.photos ?? []).map((url) => photoAtSize(url));

  const groupLabels = Object.fromEntries((advert?.detailsGroups ?? []).map((g) => [g.key, g.label]));
  const details = (advert?.details ?? [])
    .filter((d) => d.label && d.value && !SKIPPED_DETAILS.includes(d.key))
    .map((d) => ({ group: groupLabels[d.group] ?? '', label: d.label, value: String(d.value) }));
  const equipment = (advert?.equipment ?? [])
    .map((g) => ({ group: g.label, items: (g.values ?? []).map((v) => v.label).filter(Boolean) }))
    .filter((g) => g.group && g.items.length > 0);

  const model = attr.model?.valueLabel || attr.model?.value || undefined;
  return {
    id: `sv-${listAd.id}`,
    semi: isSemi(attr.new_used?.valueLabel, year, km, currentYear),
    brand: attr.make?.valueLabel ?? attr.make?.value ?? '',
    model,
    name: String(listAd.title ?? advert?.title ?? '').trim(),
    fuel: attr.fuel_type?.valueLabel ?? '',
    body: attr.body_type?.valueLabel || undefined,
    year,
    km,
    price,
    img: photos[0],
    imgLarge: photos[0],
    photos,
    url: listAd.url,
    createdAt: advert?.createdAt ?? listAd.createdAt ?? '',
    gearbox: detailOf('gearbox') ?? attr.gearbox?.valueLabel,
    power: detailOf('engine_power') ?? (attr.engine_power ? `${attr.engine_power.value} ${attr.engine_power.valueSuffix}`.trim() : undefined),
    color: detailOf('color') ?? attr.color?.valueLabel,
    priceLabels: priceLabels(advert?.price?.labels),
    description: descriptionToText(advert?.description),
    details,
    equipment,
  };
}
