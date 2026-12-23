// Testes do que lê o StandVirtual (DEC-148): `node --test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseInventory, parseAdvert, buildCar, descriptionToText, isSemi, photoAtSize } from '../src/data/standvirtual-parse.js';
import { fetchPublicStock } from '../src/data/standvirtual-publico.js';
import { refreshStock } from '../scripts/atualizar-stock.mjs';

const lojaHtml = readFileSync(new URL('./fixtures/loja.html', import.meta.url), 'utf8');
const anuncioHtml = readFileSync(new URL('./fixtures/anuncio.html', import.meta.url), 'utf8');

function carroDeExemplo() {
  const loja = parseInventory(lojaHtml);
  return buildCar(loja.ads[0], parseAdvert(anuncioHtml), 2026);
}

test('lê os anúncios da página da loja', () => {
  const loja = parseInventory(lojaHtml);
  assert.equal(loja.total, 1);
  assert.equal(loja.ads[0].title, 'Audi TT Coupé 2.0 TFSI quattro S-line S tronic');
});

test('uma página sem a lista de anúncios dá null', () => {
  assert.equal(parseInventory('<html><body>Em manutenção</body></html>'), null);
  assert.equal(parseAdvert('<html></html>'), null);
});

test('monta o carro com os campos que o site usa', () => {
  const car = carroDeExemplo();
  assert.equal(car.brand, 'Audi');
  assert.equal(car.model, 'TT Coupé');
  assert.equal(car.fuel, 'Gasolina');
  assert.equal(car.year, 2015);
  assert.equal(car.km, 155000);
  assert.equal(car.price, 24000);
  assert.equal(car.semi, false);
  assert.equal(car.gearbox, 'Automática');
  assert.equal(car.color, 'Preto');
  assert.deepEqual(car.priceLabels, ['Preço negociável', 'Aceita retoma']);
  assert.equal(car.photos.length, 3);
  assert.ok(car.photos[0].endsWith(';s=1080x720'));
  assert.equal(car.img, car.photos[0]);
});

test('guarda a ficha e o equipamento por grupos', () => {
  const car = carroDeExemplo();
  assert.ok(car.details.some((d) => d.label === 'Cor' && d.value === 'Preto'));
  assert.ok(!car.details.some((d) => d.label === 'catalog_urn'));
  assert.equal(car.equipment[0].group, 'Áudio e Multimédia');
  assert.equal(car.equipment[0].items.length, 3);
});

test('a descrição passa a texto simples, sem HTML', () => {
  const car = carroDeExemplo();
  assert.ok(car.description.startsWith('Audi TT 2.0 TFSI Quattro S-Line S Tronic'));
  assert.ok(car.description.includes('• 3 portas'));
  assert.ok(!/[<>]/.test(car.description));
  assert.equal(descriptionToText('<p>A &amp; B</p><script>x()</script><br>fim'), 'A & B\nx()\nfim');
});

test('não guarda telefones nem dados do vendedor', () => {
  const texto = JSON.stringify(carroDeExemplo()).toLowerCase();
  for (const palavra of ['phone', 'seller', 'encrypted', 'telefone']) assert.ok(!texto.includes(palavra), palavra);
});

test('seminovo: «Novo» no anúncio, ou até 2 anos e até 30 000 km', () => {
  assert.equal(isSemi('Novo', 2020, 0, 2026), true);
  assert.equal(isSemi('Usado', 2025, 12000, 2026), true);
  assert.equal(isSemi('Usado', 2025, 0, 2026), false);
  assert.equal(isSemi('Usado', 2021, 75000, 2026), false);
});

test('as fotos pedem o tamanho certo ao CDN', () => {
  assert.equal(photoAtSize('https://x/image'), 'https://x/image;s=1080x720');
  assert.equal(photoAtSize('https://x/image;s=200x100'), 'https://x/image;s=1080x720');
});

function respostas(map) {
  const pedidos = [];
  const fetchFn = async (url, options) => {
    pedidos.push({ url, userAgent: options.headers['User-Agent'] });
    const corpo = map[url];
    if (corpo === undefined) return { status: 404, text: async () => '' };
    return { status: corpo.status ?? 200, text: async () => corpo.html };
  };
  return { fetchFn, pedidos };
}

test('lê a loja e cada anúncio, um a seguir ao outro, com User-Agent honesto', async () => {
  const anuncioUrl = parseInventory(lojaHtml).ads[0].url;
  const { fetchFn, pedidos } = respostas({
    'https://loja.exemplo/inventory': { html: lojaHtml },
    [anuncioUrl]: { html: anuncioHtml },
  });
  const cars = await fetchPublicStock({ fetchFn, pauseMs: 0, storeUrl: 'https://loja.exemplo/inventory' });
  assert.equal(cars.length, 1);
  assert.equal(pedidos.length, 2);
  assert.ok(pedidos.every((p) => p.userAgent.includes('jrcars-site') && !p.userAgent.includes('Chrome')));
});

test('resposta que não é 200 pára tudo, sem repetir o pedido', async () => {
  const { fetchFn, pedidos } = respostas({ 'https://loja.exemplo/inventory': { status: 403, html: 'captcha' } });
  await assert.rejects(fetchPublicStock({ fetchFn, pauseMs: 0, storeUrl: 'https://loja.exemplo/inventory' }), /HTTP 403/);
  assert.equal(pedidos.length, 1);
});

test('página de bloqueio (200 com captcha) também pára', async () => {
  const { fetchFn } = respostas({ 'https://loja.exemplo/inventory': { html: '<html>Please solve the captcha</html>' } });
  await assert.rejects(fetchPublicStock({ fetchFn, pauseMs: 0, storeUrl: 'https://loja.exemplo/inventory' }), /bloqueio/);
});

test('falha na leitura: fica o último stock bom, intacto', async () => {
  const ficheiro = join(mkdtempSync(join(tmpdir(), 'stock-')), 'stock.json');
  const antes = JSON.stringify({ updatedAt: 'ontem', cars: [{ id: 'sv-1', name: 'Carro bom' }] });
  writeFileSync(ficheiro, antes);
  const resultado = await refreshStock({
    fetchStock: async () => {
      throw new Error('HTTP 503');
    },
    stockFile: ficheiro,
    log: () => {},
  });
  assert.equal(resultado.ok, false);
  assert.equal(readFileSync(ficheiro, 'utf8'), antes);
});

test('leitura boa: guarda o stock novo', async () => {
  const ficheiro = join(mkdtempSync(join(tmpdir(), 'stock-')), 'stock.json');
  const resultado = await refreshStock({
    fetchStock: async () => [{ id: 'sv-2', name: 'Carro novo' }],
    copy: async (cars) => cars,
    stockFile: ficheiro,
    log: () => {},
  });
  assert.equal(resultado.ok, true);
  assert.equal(JSON.parse(readFileSync(ficheiro, 'utf8')).cars[0].name, 'Carro novo');
});
