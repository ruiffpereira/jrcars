// Stock de viaturas. Com o StandVirtual configurado (ver .env.example), o stock
// real do stand é carregado automaticamente em cada build a partir dos anúncios
// ativos da conta; sem configuração usa-se a lista de demonstração abaixo.
// As páginas e o JSON-LD (SEO) são geradas a partir de `cars`.
import { loadStandvirtualStock } from './standvirtual.js';

/** @type {import('./standvirtual.js').Car[]} */
const demoCars = [
  { id: 'porsche-911-carrera-s',  semi: true,  brand: 'Porsche',       name: 'Porsche 911 Carrera S', fuel: 'Gasolina', year: 2021, km: 18000, price: 118900, img: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=700&q=80' },
  { id: 'bmw-m4-competition',     semi: false, brand: 'BMW',           name: 'BMW M4 Competition',    fuel: 'Gasolina', year: 2022, km: 12400, price: 96500,  img: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=700&q=80' },
  { id: 'mercedes-gle-400d',      semi: false, brand: 'Mercedes-Benz', name: 'Mercedes GLE 400d',     fuel: 'Diesel',   year: 2020, km: 62000, price: 68900,  img: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=700&q=80' },
  { id: 'audi-q4-etron-45',       semi: true,  brand: 'Audi',          name: 'Audi Q4 e-tron 45',     fuel: 'Elétrico', year: 2024, km: 29667, price: 44500,  img: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=700&q=80' },
  { id: 'audi-rs6-avant',         semi: false, brand: 'Audi',          name: 'Audi RS6 Avant',        fuel: 'Gasolina', year: 2021, km: 31000, price: 102000, img: 'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=700&q=80' },
  { id: 'bmw-320d-touring',       semi: false, brand: 'BMW',           name: 'BMW 320d Touring',      fuel: 'Diesel',   year: 2019, km: 78000, price: 32900,  img: 'https://images.unsplash.com/photo-1556189250-72ba954cfc2b?w=700&q=80' },
  { id: 'mercedes-a-250e',        semi: true,  brand: 'Mercedes-Benz', name: 'Mercedes A 250 e',      fuel: 'Híbrido',  year: 2022, km: 24000, price: 38500,  img: 'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=900&q=85' },
  { id: 'vw-golf-gti',            semi: false, brand: 'Volkswagen',    name: 'VW Golf GTI',           fuel: 'Gasolina', year: 2020, km: 45000, price: 34900,  img: 'https://images.unsplash.com/photo-1606152421802-db97b9c7a11b?w=700&q=80' },
  { id: 'tesla-model-3',          semi: true,  brand: 'Tesla',         name: 'Tesla Model 3',         fuel: 'Elétrico', year: 2023, km: 19000, price: 39900,  img: 'https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=700&q=80' },
  { id: 'vw-troc-20-tdi',         semi: false, brand: 'Volkswagen',    name: 'VW T-Roc 2.0 TDI',      fuel: 'Diesel',   year: 2021, km: 54000, price: 28900,  img: 'https://images.unsplash.com/photo-1581540222194-0def2dda95b8?w=700&q=80' },
  { id: 'bmw-ix3-m-sport',        semi: true,  brand: 'BMW',           name: 'BMW iX3 M Sport',       fuel: 'Elétrico', year: 2023, km: 21000, price: 59900,  img: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=700&q=80' },
  { id: 'mercedes-c-220d',        semi: false, brand: 'Mercedes-Benz', name: 'Mercedes C 220 d',      fuel: 'Diesel',   year: 2022, km: 38000, price: 46900,  img: 'https://images.unsplash.com/photo-1563720223185-11003d516935?w=700&q=80' },
];

const liveCars = await loadStandvirtualStock();
if (!liveCars) {
  console.warn('[standvirtual] Sem credenciais configuradas — a usar viaturas de demonstração (ver .env.example).');
}

// O endereço de cada carro vem do id (que não muda), nunca do título: assim o link
// continua o mesmo se o stand editar o anúncio. Se dois ids dessem o mesmo texto, o
// segundo leva -2, -3…
const toSlug = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function addSlugs(list) {
  const used = new Set();
  return list.map((car) => {
    const base = toSlug(car.id) || 'viatura';
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    return { ...car, slug };
  });
}

// O modelo (para o filtro da pesquisa): o título sem a marca à frente, e só a primeira palavra
// («911 Carrera S» → «911»); letras soltas e «Model» levam a palavra seguinte («A 250», «Model 3»).
const BRAND_ALIASES = { vw: 'volkswagen' };
function modelOf(car) {
  if (car.model) return car.model;
  const words = String(car.name).split(/\s+/).filter(Boolean);
  const first = (words[0] ?? '').toLowerCase();
  const brand = car.brand.toLowerCase();
  const startsWithBrand = brand.startsWith(first) || BRAND_ALIASES[first] === brand;
  if (startsWithBrand && words.length > 1) words.shift();
  if (words.length > 1 && (words[0].length === 1 || words[0].toLowerCase() === 'model')) return `${words[0]} ${words[1]}`;
  return words[0] ?? car.name;
}

export const cars = addSlugs(liveCars ?? demoCars).map((car) => ({ ...car, model: modelOf(car) }));

// Destaques do topo e da secção «Viaturas em destaque»: os marcados com `destaque`, ou os 4 primeiros.
const marked = cars.filter((c) => c.destaque);
export const featured = (marked.length > 0 ? marked : cars).slice(0, 4);

export const brands = [...new Set(cars.map(c => c.brand))].sort();
export const fuels  = [...new Set(cars.map(c => c.fuel))].sort();
// Carroçaria (SUV, Carrinha…): o StandVirtual ainda não a traz, por isso hoje é vazio
// e não há atalho «SUV». Quando o campo `body` existir nos carros, aparece sozinho.
export const bodies = [...new Set(cars.map(c => c.body).filter(Boolean))].sort();

export { fmt, fmtPrice } from '../lib/financing.js';

// Degraus dos filtros de preço e quilómetros: só os que separam os carros que existem
// (um degrau que não deixa nenhum carro, ou que os deixa todos, não aparece).
const PRICE_STEPS = [15000, 20000, 30000, 40000, 60000, 100000];
const KM_STEPS = [20000, 50000, 100000, 150000];

function usefulSteps(steps, field) {
  return steps.filter((step) => {
    const count = cars.filter((c) => c[field] <= step).length;
    return count > 0 && count < cars.length;
  });
}
export const priceSteps = usefulSteps(PRICE_STEPS, 'price');
export const kmSteps = usefulSteps(KM_STEPS, 'km');

// Carros parecidos: mesma marca primeiro, depois o preço mais próximo.
export function similarCars(car, howMany = 4) {
  const others = cars.filter((c) => c.slug !== car.slug);
  const distance = (c) => (c.brand === car.brand ? 0 : 1_000_000) + Math.abs(c.price - car.price);
  return others.sort((a, b) => distance(a) - distance(b)).slice(0, howMany);
}

// Dados da empresa — usados em contactos e SEO (JSON-LD).
export const company = {
  name: 'JRCARS',
  legalName: 'JRCARS — Comércio de Automóveis',
  description: 'Stand de automóveis usados e seminovos em Ponte de Lima. Confiança, transparência e qualidade.',
  motto: ['Confiança', 'Transparência', 'Qualidade'],
  instagram: 'https://www.instagram.com/jrcars_stand/',
  // Um só interruptor do financiamento (secção, simuladores, menu, palavras-chave).
  // Desligado: o dono não confirmou condições nem TAEG. Para ligar de novo: true.
  financing: true,
  url: 'https://jrcars.rufvision.com',
  phone: '+351964023733',
  // WhatsApp do stand, só dígitos com indicativo (formato do wa.me); troca-se aqui, e só aqui (DEC-117).
  whatsapp: '351964023733',
  // Vazio = não se mostra (nem no JSON-LD): o dono ainda não confirmou o email.
  email: '',
  locations: [
    { city: 'Ponte de Lima', street: 'Rua do Senhor de Pias, N.º 1414', postal: '4990-351', phones: ['+351964023733', '+351912542792'] },
  ],
};

// Horário do stand: texto para o Contacto e o mesmo horário para o JSON-LD (SEO).
export const hours = [
  { days: 'Segunda a sexta', time: '9h30–12h30 · 14h30–19h00' },
  { days: 'Sábado', time: '10h00–17h00' },
  { days: 'Domingo', time: 'Sob marcação' },
];
export const openingHoursLd = [
  { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:30', closes: '12:30' },
  { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '14:30', closes: '19:00' },
  { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '10:00', closes: '17:00' },
];

// As fotos guardadas no site começam por «/»; o SEO e as partilhas precisam do endereço completo.
export const absoluteUrl = (path) => (String(path).startsWith('/') ? `${company.url}${path}` : path);

// Mensagem do «Vender o seu carro»: o cliente preenche os pontos no WhatsApp.
export const sellMessage = 'Olá! Quero vender o meu carro. Marca: … Modelo: … Ano: … Quilómetros: …';

// Ligação para abrir o WhatsApp do stand com a mensagem já escrita.
export const whatsappLink = (message) =>
  `https://wa.me/${company.whatsapp}?text=${encodeURIComponent(message)}`;
