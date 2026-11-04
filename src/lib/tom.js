// O texto da barra adapta-se ao que está por trás, como no iOS: escuro sobre fundo claro, branco sobre fundo escuro.
// Mede-se a cor real debaixo da barra (elementsFromPoint + cor de fundo; nas fotos, uma amostra de 16x16 da própria foto).
// Se o fundo varia, fica branco com o escurecimento mínimo (--brilho, só por backdrop-filter). Nunca há tinta de cor.
// Sem vidro (preferência do sistema, navegador sem suporte, telemóvel fraco) não se mede nada: fundo sólido e texto branco.

// Daqui para cima o texto escuro passa AA (4,5:1 dá 0,19; a amostra é uma média e por trás do texto pode haver pontos mais escuros).
const ESCURO_DESDE = 0.28;
// Véu de 5% + bolha de 9% clareiam o fundo; até aqui o texto branco ainda dá 4,5:1 no ponto mais claro.
const BRANCO_ATE = 0.08;
const ESPERA_ENTRE_MEDIDAS_MS = 90;
const REMEDIR_DEPOIS_DE_PARAR_MS = 800;
const LADO_DA_AMOSTRA = 16;
const COMPUTADOR = '(min-width: 768px)';
const O_PROPRIO_VIDRO = '#dock, #nav, .skip-link';

const amostras = new WeakMap();

function vidroLigado() {
  if (document.documentElement.classList.contains('vidro-solido')) return false;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return false;
  return CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
}

function canal(valor) {
  const v = valor / 255;
  if (v <= 0.03928) return v / 12.92;
  return ((v + 0.055) / 1.055) ** 2.4;
}

function luminancia(cor) {
  return 0.2126 * canal(cor.r) + 0.7152 * canal(cor.g) + 0.0722 * canal(cor.b);
}

function amostraDaImagem(img) {
  if (amostras.has(img)) return amostras.get(img);
  if (!img.complete || img.naturalWidth === 0) return null;
  const tela = document.createElement('canvas');
  tela.width = LADO_DA_AMOSTRA;
  tela.height = LADO_DA_AMOSTRA;
  const pincel = tela.getContext('2d', { willReadFrequently: true });
  let dados = null;
  try {
    pincel.drawImage(img, 0, 0, LADO_DA_AMOSTRA, LADO_DA_AMOSTRA);
    dados = pincel.getImageData(0, 0, LADO_DA_AMOSTRA, LADO_DA_AMOSTRA);
  } catch {
    dados = null; // foto de outro domínio sem CORS: o browser não deixa ler os pixeis
  }
  amostras.set(img, dados);
  return dados;
}

// A cor da foto no ponto x,y do ecrã; `desconhecida` se não se consegue ler (tem de se assumir o pior).
function corDaImagem(img, x, y) {
  const dados = amostraDaImagem(img);
  if (!dados) return { r: 255, g: 255, b: 255, a: 1, desconhecida: true };
  const caixa = img.getBoundingClientRect();
  const escala = Math.max(caixa.width / img.naturalWidth, caixa.height / img.naturalHeight); // as fotos são object-fit: cover
  const larguraMostrada = img.naturalWidth * escala;
  const alturaMostrada = img.naturalHeight * escala;
  const u = (x - caixa.left - (caixa.width - larguraMostrada) / 2) / larguraMostrada;
  const v = (y - caixa.top - (caixa.height - alturaMostrada) / 2) / alturaMostrada;
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
  const coluna = Math.floor(u * LADO_DA_AMOSTRA);
  const linha = Math.floor(v * LADO_DA_AMOSTRA);
  const i = (linha * LADO_DA_AMOSTRA + coluna) * 4;
  return { r: dados.data[i], g: dados.data[i + 1], b: dados.data[i + 2], a: dados.data[i + 3] / 255 };
}

function corDoFundo(camada) {
  const estilo = getComputedStyle(camada);
  const numeros = estilo.backgroundColor.match(/[\d.]+/g);
  if (!numeros) return null;
  const alpha = numeros.length > 3 ? Number(numeros[3]) : 1;
  if (alpha === 0) return null;
  return { r: Number(numeros[0]), g: Number(numeros[1]), b: Number(numeros[2]), a: alpha * Number(estilo.opacity) };
}

function corDaCamada(camada, x, y) {
  if (camada instanceof HTMLImageElement) return corDaImagem(camada, x, y);
  return corDoFundo(camada);
}

// A cor que se vê em x,y por baixo do vidro: junta as camadas de cima para baixo, até uma ser opaca.
function corPorTras(x, y) {
  const final = { r: 0, g: 0, b: 0 };
  let falta = 1;
  for (const camada of document.elementsFromPoint(x, y)) {
    if (camada.closest(O_PROPRIO_VIDRO)) continue;
    const cor = corDaCamada(camada, x, y);
    if (!cor) continue;
    if (cor.desconhecida) return cor;
    final.r += cor.r * cor.a * falta;
    final.g += cor.g * cor.a * falta;
    final.b += cor.b * cor.a * falta;
    falta *= 1 - cor.a;
    if (falta < 0.03) break;
  }
  return final;
}

function coresDebaixoDe(caixa, colunas, linhas) {
  const cores = [];
  for (let linha = 0; linha < linhas; linha++) {
    for (let coluna = 0; coluna < colunas; coluna++) {
      const x = caixa.left + (caixa.width * (coluna + 0.5)) / colunas;
      const y = caixa.top + (caixa.height * (linha + 0.5)) / linhas;
      cores.push(corPorTras(x, y));
    }
  }
  return cores;
}

// O multiplicador mínimo para o texto branco passar sobre esta cor (o backdrop-filter brightness multiplica os canais).
function brilhoParaBranco(cor) {
  for (let brilho = 1; brilho > 0.3; brilho -= 0.03) {
    const escurecida = { r: cor.r * brilho, g: cor.g * brilho, b: cor.b * brilho };
    if (luminancia(escurecida) <= BRANCO_ATE) return Number(brilho.toFixed(2));
  }
  return 0.3;
}

function aplicar(vidro, tom, brilho) {
  if (vidro.dataset.tom !== tom) vidro.dataset.tom = tom;
  const texto = String(brilho);
  if (vidro.style.getPropertyValue('--brilho') !== texto) vidro.style.setProperty('--brilho', texto);
}

function decidir(vidro, cores) {
  let maisClara = cores[0];
  let maisEscura = 1;
  let desconhecida = false;
  for (const cor of cores) {
    const luz = luminancia(cor);
    if (luz > luminancia(maisClara)) maisClara = cor;
    if (luz < maisEscura) maisEscura = luz;
    if (cor.desconhecida) desconhecida = true;
  }
  if (!desconhecida && maisEscura >= ESCURO_DESDE) {
    aplicar(vidro, 'claro', 1);
    return;
  }
  if (!desconhecida && luminancia(maisClara) <= BRANCO_ATE) {
    aplicar(vidro, 'escuro', 1);
    return;
  }
  aplicar(vidro, 'misto', brilhoParaBranco(maisClara));
}

function medir(vidro, colunas, linhas) {
  if (!vidroLigado()) {
    vidro.removeAttribute('data-tom');
    vidro.style.removeProperty('--brilho');
    return;
  }
  decidir(vidro, coresDebaixoDe(vidro.getBoundingClientRect(), colunas, linhas));
}

function medirBarra() {
  if (matchMedia(COMPUTADOR).matches) {
    const topo = document.getElementById('nav');
    if (topo) medir(topo, 12, 2);
    return;
  }
  const dock = document.getElementById('dock');
  if (dock) medir(dock, 6, 2);
}

// Telemóveis fracos: vidro sólido. Só no Chromium: o Safari do iPhone diz sempre poucos núcleos, seja qual for o telemóvel.
function telemovelFraco() {
  if (!('deviceMemory' in navigator)) return false;
  return (navigator.hardwareConcurrency || 8) <= 4;
}

export function startTom() {
  if (telemovelFraco()) document.documentElement.classList.add('vidro-solido');
  let ultimaMedida = 0;
  let pedido = false;
  let remedir = 0;

  function medirSeForTempo() {
    pedido = false;
    const agora = performance.now();
    if (agora - ultimaMedida < ESPERA_ENTRE_MEDIDAS_MS) {
      pedirMedida();
      return;
    }
    ultimaMedida = agora;
    medirBarra();
  }

  function pedirMedida() {
    if (pedido) return;
    pedido = true;
    requestAnimationFrame(medirSeForTempo);
  }

  // As secções entram com uma animação: volta-se a medir quando assentam.
  function medirDaquiAPouco() {
    pedirMedida();
    clearTimeout(remedir);
    remedir = setTimeout(pedirMedida, REMEDIR_DEPOIS_DE_PARAR_MS);
  }

  // Em captura para apanhar também a galeria de fotos, que desliza sozinha.
  document.addEventListener('scroll', medirDaquiAPouco, { passive: true, capture: true });
  addEventListener('resize', pedirMedida);
  addEventListener('pageshow', pedirMedida);
  document.addEventListener('click', medirDaquiAPouco); // os filtros mudam os carros que estão por trás
  document.addEventListener('load', pedirMedida, true); // as fotos a acabar de carregar
  new ResizeObserver(pedirMedida).observe(document.body);
  medirDaquiAPouco();
}
