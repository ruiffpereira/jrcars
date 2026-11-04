// O vidro é sempre igual (DEC-119); só o texto e os ícones mudam: escuros ou brancos, os que derem melhor contraste com o que está por trás.
// Mede-se a cor real debaixo do vidro (elementsFromPoint + cor de fundo; nas fotos, uma amostra de 16x16 da própria foto).
// O item activo da barra tem a cor do site, se der para ler: no ícone e no texto, só no ícone (o texto pede mais contraste) ou em nenhum.
// Sem vidro (preferência do sistema, navegador sem suporte, telemóvel fraco) não se mede nada: fundo sólido e texto branco.

// A luminância do texto escuro (#08090b, global.css).
const LUZ_DO_TEXTO_ESCURO = 0.0027;
// A luminância dos dois tons do item activo (--vidro-activo, global.css): #a50c20 sobre claro e #ffa5b0 sobre escuro.
const LUZ_DO_ACTIVO_SOBRE_CLARO = 0.0837;
const LUZ_DO_ACTIVO_SOBRE_ESCURO = 0.513;
// O texto pede 4,5:1, com folga porque entre dois pontos medidos pode passar outra zona; o ícone pede 3:1 e o desfoque já suaviza os extremos.
const CONTRASTE_PARA_TEXTO_COM_COR = 5.5;
const CONTRASTE_PARA_ICONE_COM_COR = 3;
// O véu de 5% e a bolha (global.css) clareiam o que está por trás do texto: 9% sobre fundo escuro, 20% (a gota) sobre fundo claro.
const VEU = 0.05;
const VEU_E_BOLHA = 1 - 0.95 * 0.91;
const VEU_E_GOTA = 1 - 0.95 * 0.8;
const ESPERA_ENTRE_MEDIDAS_MS = 90;
const REMEDIR_DEPOIS_DE_PARAR_MS = 800;
const LADO_DA_AMOSTRA = 16;
const COMPUTADOR = '(min-width: 768px)';
const O_PROPRIO_VIDRO = '#dock, #nav, .dd-list, .tag-glass, .skip-link';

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
  // Numa página curta nem o body chega à barra: por baixo de tudo está o fundo da página, não o preto (o texto ficava branco sobre branco).
  const fundoDaPagina = corDoFundo(document.body);
  if (fundoDaPagina) {
    final.r += fundoDaPagina.r * falta;
    final.g += fundoDaPagina.g * falta;
    final.b += fundoDaPagina.b * falta;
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

function comBranco(cor, quanto) {
  return { r: cor.r + (255 - cor.r) * quanto, g: cor.g + (255 - cor.g) * quanto, b: cor.b + (255 - cor.b) * quanto };
}

function contraste(luzA, luzB) {
  return (Math.max(luzA, luzB) + 0.05) / (Math.min(luzA, luzB) + 0.05);
}

// Escolhe a cor do texto com melhor contraste no pior ponto. Sem saber o que está por trás fica branco: o site é escuro.
function escolherTom(cores) {
  let piorComBranco = Infinity;
  let piorComEscuro = Infinity;
  for (const cor of cores) {
    if (cor.desconhecida) return 'escuro';
    piorComBranco = Math.min(piorComBranco, contraste(1, luminancia(comBranco(cor, VEU_E_BOLHA))));
    piorComEscuro = Math.min(piorComEscuro, contraste(LUZ_DO_TEXTO_ESCURO, luminancia(comBranco(cor, VEU))));
  }
  if (piorComEscuro > piorComBranco) return 'claro';
  return 'escuro';
}

function medir(vidro, colunas, linhas) {
  if (!vidroLigado()) {
    vidro.removeAttribute('data-tom');
    return;
  }
  const tom = escolherTom(coresDebaixoDe(vidro.getBoundingClientRect(), colunas, linhas));
  if (vidro.dataset.tom !== tom) vidro.dataset.tom = tom;
}

// Onde o item activo pode levar a cor do site, vendo o pior ponto: 'cor' (ícone e texto), 'icone' (só o ícone) ou 'texto' (nenhum).
function escolherActivo(cores, tom) {
  const luzDoActivo = tom === 'claro' ? LUZ_DO_ACTIVO_SOBRE_CLARO : LUZ_DO_ACTIVO_SOBRE_ESCURO;
  const clareiaBolha = tom === 'claro' ? VEU_E_GOTA : VEU_E_BOLHA;
  let pior = Infinity;
  for (const cor of cores) {
    if (cor.desconhecida) return 'texto';
    pior = Math.min(pior, contraste(luzDoActivo, luminancia(comBranco(cor, clareiaBolha))));
  }
  if (pior >= CONTRASTE_PARA_TEXTO_COM_COR) return 'cor';
  if (pior >= CONTRASTE_PARA_ICONE_COM_COR) return 'icone';
  return 'texto';
}

function medirBarraDeBaixo(dock) {
  if (!vidroLigado()) {
    dock.removeAttribute('data-tom');
    dock.removeAttribute('data-activo');
    return;
  }
  const cores = coresDebaixoDe(dock.getBoundingClientRect(), 8, 3);
  const tom = escolherTom(cores);
  if (dock.dataset.tom !== tom) dock.dataset.tom = tom;
  const activo = escolherActivo(cores, tom);
  if (dock.dataset.activo !== activo) dock.dataset.activo = activo;
}

function medirVidro() {
  // As etiquetas, as listas abertas e a folha de filtros têm sempre texto branco: nada a medir.
  if (matchMedia(COMPUTADOR).matches) {
    const topo = document.getElementById('nav');
    if (topo) medir(topo, 12, 2);
    return;
  }
  const dock = document.getElementById('dock');
  if (dock) medirBarraDeBaixo(dock);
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
    medirVidro();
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
  window.visualViewport?.addEventListener('resize', pedirMedida); // a barra volta quando o teclado fecha
  addEventListener('pageshow', pedirMedida);
  document.addEventListener('click', medirDaquiAPouco); // os filtros mudam os carros que estão por trás
  document.addEventListener('keydown', pedirMedida); // os filtros também mudam com o teclado
  document.addEventListener('load', pedirMedida, true); // as fotos a acabar de carregar
  new ResizeObserver(pedirMedida).observe(document.body);
  medirDaquiAPouco();
}
