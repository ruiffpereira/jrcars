#!/usr/bin/env node
// Corre antes do build (`npm run build`): lê o stock da página pública do stand no StandVirtual (DEC-148),
// copia as fotos para public/stock/ e guarda o resultado em src/data/stock-standvirtual.json.
// Se a leitura falhar, não mexe em nada: o site fica com o último stock bom. Sai sempre com 0.
// Com credenciais da API oficial (SV_CLIENT_ID…) não faz nada: cars.js usa a API oficial.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchPublicStock, USER_AGENT } from '../src/data/standvirtual-publico.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const STOCK_FILE = join(root, 'src/data/stock-standvirtual.json');
const PHOTOS_DIR = join(root, 'public/stock');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Nome estável por foto: posição + 8 letras do endereço da foto (se o stand trocar a foto, o nome muda).
function photoFileName(url, position) {
  const hash = createHash('sha1').update(url.split(';')[0]).digest('hex').slice(0, 8);
  return `${position + 1}-${hash}.jpg`;
}

async function downloadPhoto(url, file, fetchFn) {
  const res = await fetchFn(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(20000) });
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length === 0) throw new Error('foto vazia');
  writeFileSync(file, bytes);
}

// Copia as fotos que ainda não existem; se uma falhar, essa fica com o URL original. Apaga o que já não faz falta.
export async function copyPhotos(cars, { fetchFn = fetch, photosDir = PHOTOS_DIR, pauseMs = 150, log = console.log } = {}) {
  mkdirSync(photosDir, { recursive: true });
  const wanted = new Map();
  const result = [];
  for (const car of cars) {
    const folder = join(photosDir, car.id);
    mkdirSync(folder, { recursive: true });
    const names = new Set();
    const photos = [];
    for (const [position, url] of car.photos.entries()) {
      const name = photoFileName(url, position);
      names.add(name);
      const file = join(folder, name);
      const publicPath = `/stock/${car.id}/${name}`;
      if (existsSync(file)) {
        photos.push(publicPath);
        continue;
      }
      try {
        await sleep(pauseMs);
        await downloadPhoto(url, file, fetchFn);
        photos.push(publicPath);
      } catch (err) {
        log(`[stock] foto ${position + 1} de ${car.id} não copiada (${err.message}); fica o endereço original.`);
        photos.push(url);
      }
    }
    wanted.set(car.id, names);
    result.push({ ...car, photos, img: photos[0], imgLarge: photos[0] });
  }
  for (const folderName of readdirSync(photosDir)) {
    const names = wanted.get(folderName);
    if (!names) {
      rmSync(join(photosDir, folderName), { recursive: true, force: true });
      continue;
    }
    for (const fileName of readdirSync(join(photosDir, folderName))) {
      if (!names.has(fileName)) rmSync(join(photosDir, folderName, fileName), { force: true });
    }
  }
  return result;
}

// Lê, copia as fotos e guarda. Se algo falhar, não toca no ficheiro do último stock bom.
export async function refreshStock({ fetchStock = fetchPublicStock, copy = copyPhotos, stockFile = STOCK_FILE, log = console.log } = {}) {
  try {
    const cars = await copy(await fetchStock());
    writeFileSync(stockFile, JSON.stringify({ updatedAt: new Date().toISOString(), cars }, null, 2) + '\n');
    log(`[stock] ${cars.length} viaturas lidas do StandVirtual e guardadas.`);
    return { ok: true, cars };
  } catch (err) {
    log(`[stock] leitura falhou (${err.message}); o site fica com o último stock bom.`);
    return { ok: false, cars: [] };
  }
}

const hasOfficial = ['SV_CLIENT_ID', 'SV_CLIENT_SECRET', 'SV_USERNAME', 'SV_PASSWORD'].every((key) => process.env[key]);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (hasOfficial) console.log('[stock] credenciais da API oficial configuradas: não se lê a página pública.');
  else await refreshStock();
}
