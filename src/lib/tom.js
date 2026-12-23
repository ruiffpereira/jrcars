// O vidro é sempre igual (DEC-119); só o texto e os ícones mudam: escuros ou brancos, os que derem melhor contraste com o que está por trás.
// Mede-se a cor real debaixo do vidro (elementsFromPoint + cor de fundo; nas fotos, uma amostra de 16x16 da própria foto).
// Uma foto a carregar ou que não abriu não conta: vê-se o que está por baixo. A mudança de tom é rara e espera que o fundo novo dure.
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
// Passar de texto branco a escuro (ou o contrário) muda o volume da barra toda: só se muda com um fundo claramente diferente,
// e só se esse fundo durar um instante (fotos a passar não contam). O contraste é o do texto, porque a barra tem texto.
const CONTRASTE_DO_TEXTO = 4.5;
const FUNDO_NOVO_DURA_MS = 300;
const VOLTAR_A_MEDIR_MS = FUNDO_NOVO_DURA_MS + 20;
// O tempo da troca (--troca-de-tom, global.css): a seguinte só começa depois, para a barra nunca voltar para trás a meio.
const TROCA_DE_TOM_MS = 450;
const COMPUTADOR = '(min-width: 768px)';
const O_PROPRIO_VIDRO = '#dock, .dd-list, .tag-glass, .skip-link';

const amostras = new WeakMap();
const tonsEmEspera = new WeakMap();
const ultimasTrocas = new WeakMap();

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

// Foto ainda a carregar ou que não abriu: não há píxeis para ver, vê-se o que está por baixo dela.
function fotoSemPixeis(img) {
  return !img.complete || img.naturalWidth === 0;
}

// A cor da foto no ponto x,y do ecrã; `desconhecida` se a foto se vê mas não se consegue ler (tem de se assumir o pior).
function corDaImagem(img, x, y) {
  if (fotoSemPixeis(img)) return null;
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
  const cor = { r: dados.data[i], g: dados.data[i + 1], b: dados.data[i + 2], a: dados.data[i + 3] / 255 };
  if (img.closest('.montra-fotos')) return comEscurecidoDaMontra(cor);
  return cor;
}

// As fotos do topo levam por cima um escurecido (.montra::before, global.css) que o elementsFromPoint não vê: sem ele,
// um carro branco dava fundo claro e o texto escuro ficava sobre um fundo quase preto. Usa-se o ponto mais fraco do escurecido (62%).
const ESCURECIDO_DA_MONTRA = 0.62;
function comEscurecidoDaMontra(cor) {
  return {
    r: cor.r * (1 - ESCURECIDO_DA_MONTRA) + 11 * ESCURECIDO_DA_MONTRA,
    g: cor.g * (1 - ESCURECIDO_DA_MONTRA) + 11 * ESCURECIDO_DA_MONTRA,
    b: cor.b * (1 - ESCURECIDO_DA_MONTRA) + 13 * ESCURECIDO_DA_MONTRA,
    a: cor.a,
  };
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

function algumaDesconhecida(cores) {
  return cores.some((cor) => cor.desconhecida);
}

function contrasteComBranco(cor) {
  return contraste(1, luminancia(comBranco(cor, VEU_E_BOLHA)));
}

function contrasteComEscuro(cor) {
  return contraste(LUZ_DO_TEXTO_ESCURO, luminancia(comBranco(cor, VEU)));
}

// Escolhe a cor do texto com melhor contraste no pior ponto. Sem saber o que está por trás fica branco: o site é escuro.
function escolherTom(cores) {
  if (algumaDesconhecida(cores)) return 'escuro';
  let piorComBranco = Infinity;
  let piorComEscuro = Infinity;
  for (const cor of cores) {
    piorComBranco = Math.min(piorComBranco, contrasteComBranco(cor));
    piorComEscuro = Math.min(piorComEscuro, contrasteComEscuro(cor));
  }
  if (piorComEscuro > piorComBranco) return 'claro';
  return 'escuro';
}

function pontosQueFalham(cores, contrasteDoTom) {
  return cores.filter((cor) => contrasteDoTom(cor) < CONTRASTE_DO_TEXTO).length;
}

// O tom a usar, dado o que a barra já tem. Só se troca se o outro falhar em metade ou menos dos pontos em que o actual falha:
// num fundo uniforme o actual falha em todos e o outro em nenhum, e troca; numa foto meio clara e meio escura falham os dois, e fica como está.
// A metade conta: com 3 linhas de pontos, a fronteira entre dois blocos dá 1/3 contra 2/3, e o texto não pode ficar sobre os 2/3 onde não se lê.
function escolherTomComFolga(cores, tomActual) {
  if (!tomActual || algumaDesconhecida(cores)) return escolherTom(cores);
  const falhamBrancos = pontosQueFalham(cores, contrasteComBranco);
  const falhamEscuros = pontosQueFalham(cores, contrasteComEscuro);
  // Nenhum dos dois chega lá em nenhum ponto (a faixa estreita de cinzentos): fica o que perde menos.
  if (falhamBrancos === cores.length && falhamEscuros === cores.length) return escolherTom(cores);
  if (tomActual === 'escuro') {
    if (falhamBrancos > 0 && falhamEscuros * 2 <= falhamBrancos) return 'claro';
    return 'escuro';
  }
  if (falhamEscuros > 0 && falhamBrancos * 2 <= falhamEscuros) return 'escuro';
  return 'claro';
}

// Muda o tom da barra só se o fundo novo durar. A primeira medida entra logo: ainda não há tom nenhum à vista.
function aplicarTom(barra, cores) {
  const actual = barra.dataset.tom;
  const novo = escolherTomComFolga(cores, actual);
  if (novo === actual) {
    tonsEmEspera.delete(barra);
    return;
  }
  if (!actual) {
    barra.dataset.tom = novo;
    return;
  }
  const agora = performance.now();
  const emEspera = tonsEmEspera.get(barra);
  if (emEspera?.tom !== novo) {
    tonsEmEspera.set(barra, { tom: novo, desde: agora });
    setTimeout(medirVidro, VOLTAR_A_MEDIR_MS);
    return;
  }
  if (agora - emEspera.desde < FUNDO_NOVO_DURA_MS) return;
  const ultimaTroca = ultimasTrocas.get(barra);
  if (ultimaTroca !== undefined && agora - ultimaTroca < TROCA_DE_TOM_MS) {
    setTimeout(medirVidro, ultimaTroca + TROCA_DE_TOM_MS + 20 - agora);
    return;
  }
  tonsEmEspera.delete(barra);
  ultimasTrocas.set(barra, agora);
  barra.dataset.tom = novo;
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
  aplicarTom(dock, cores);
  const activo = escolherActivo(cores, dock.dataset.tom ?? 'escuro');
  if (dock.dataset.activo !== activo) dock.dataset.activo = activo;
}

function medirVidro() {
  // As etiquetas, as listas abertas e a folha de filtros têm sempre texto branco: nada a medir.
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
    // No computador a barra de baixo não se vê: não se mede nada. Ao estreitar a janela, o resize volta a pedir.
    if (matchMedia(COMPUTADOR).matches) return;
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
