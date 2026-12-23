// O topo da página: a foto do destaque que troca sozinha (ou com o dedo) e a pesquisa com contagem ao vivo.
// O botão leva à lista (catalogo.js) já filtrada, com o evento «filtrar».
import { NO_FILTER, matchesFilters } from './filtro.js';

const TROCA_MS = 6000;
const byId = (id) => document.getElementById(id);
const euros = (n) => n.toLocaleString('pt-PT') + ' €';

function startDestaques(data) {
  const fotos = byId('montraFotos');
  const pontos = [...document.querySelectorAll('.ponto:not(.pausa)')];
  if (!fotos || data.featured.length < 2) return;
  const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  let atual = 0;
  let timer = 0;
  let pausado = false;
  const botaoPausa = byId('pausaDestaques');

  function mostrarTexto(i) {
    const destaque = data.featured[i];
    byId('destaqueNome').textContent = destaque.name;
    byId('destaqueDetalhes').textContent = destaque.details;
    byId('destaqueSr').textContent = ', ' + destaque.price;
    byId('destaquePreco').textContent = destaque.price;
    byId('destaqueLink').href = destaque.href;
    pontos.forEach((ponto, n) => ponto.setAttribute('aria-pressed', String(n === i)));
  }

  function irPara(i, suave = true) {
    fotos.scrollTo({ left: i * fotos.clientWidth, behavior: suave && !reduzMovimento.matches ? 'smooth' : 'auto' });
  }

  function proximo() {
    irPara((atual + 1) % data.featured.length);
  }

  function ligarRelogio() {
    clearInterval(timer);
    if (pausado || reduzMovimento.matches || document.hidden) return;
    timer = setInterval(proximo, TROCA_MS);
  }

  // Quem desliza (ou escolhe um ponto) manda: o relógio recomeça do zero.
  fotos.addEventListener('scroll', () => {
    const i = Math.round(fotos.scrollLeft / fotos.clientWidth);
    if (i === atual) return;
    atual = i;
    mostrarTexto(i);
  }, { passive: true });
  pontos.forEach((ponto) => {
    ponto.addEventListener('click', () => {
      irPara(+ponto.dataset.i);
      ligarRelogio();
    });
  });
  // 2.2.2: quem não quer a troca automática pára-a, e fica parada até a pedir de novo.
  botaoPausa?.addEventListener('click', () => {
    pausado = !pausado;
    botaoPausa.classList.toggle('parado', pausado);
    botaoPausa.setAttribute('aria-label', pausado ? 'Retomar a troca automática dos destaques' : 'Parar a troca automática dos destaques');
    ligarRelogio();
  });
  fotos.addEventListener('pointerdown', ligarRelogio);
  addEventListener('resize', () => irPara(atual, false));
  document.addEventListener('visibilitychange', ligarRelogio);
  reduzMovimento.addEventListener('change', ligarRelogio);
  // Parado enquanto se mexe na pesquisa ou no cartão (teclado ou rato).
  const montra = byId('inicio');
  montra.addEventListener('focusin', () => clearInterval(timer));
  montra.addEventListener('focusout', ligarRelogio);
  byId('destaque').addEventListener('pointerenter', () => clearInterval(timer));
  byId('destaque').addEventListener('pointerleave', ligarRelogio);
  ligarRelogio();
}

function startPesquisa(data) {
  const marca = byId('pMarca');
  const modelo = byId('pModelo');
  const comb = byId('pComb');
  const tipo = byId('pTipo');
  const slider = (idDe, idAte, idCheio, idValor, formato) => {
    const de = byId(idDe);
    const ate = byId(idAte);
    if (!de || !ate) return null;
    return { de, ate, cheio: byId(idCheio), valor: byId(idValor), formato };
  };
  const preco = slider('pPrecoDe', 'pPrecoAte', 'cheioPreco', 'vPreco', euros);
  const ano = slider('pAnoDe', 'pAnoAte', 'cheioAno', 'vAno', String);

  // Os dois botões do deslizador nunca se cruzam; o de cima é o que ainda tem para onde andar.
  function atualizarSlider(s, mexeu) {
    if (mexeu === 'de' && +s.de.value > +s.ate.value) s.de.value = s.ate.value;
    if (mexeu === 'ate' && +s.ate.value < +s.de.value) s.ate.value = s.de.value;
    const min = +s.de.min;
    const largura = +s.de.max - min;
    const de = (+s.de.value - min) / largura;
    const ate = (+s.ate.value - min) / largura;
    s.cheio.style.left = de * 100 + '%';
    s.cheio.style.right = (1 - ate) * 100 + '%';
    s.de.classList.toggle('sobre', de > 0.5);
    s.valor.textContent = s.formato(+s.de.value) + ' – ' + s.formato(+s.ate.value);
    s.de.setAttribute('aria-valuetext', 'mínimo ' + s.formato(+s.de.value));
    s.ate.setAttribute('aria-valuetext', 'máximo ' + s.formato(+s.ate.value));
  }

  // Um deslizador nas pontas do stock não filtra nada.
  function limite(s, qual) {
    const input = qual === 'de' ? s.de : s.ate;
    const naPonta = qual === 'de' ? input.value === input.min : input.value === input.max;
    return naPonta ? NO_FILTER : input.value;
  }

  function filtros() {
    return {
      brand: marca.value,
      model: modelo.value,
      fuel: comb.value,
      body: tipo ? tipo.value : NO_FILTER,
      priceFrom: preco ? limite(preco, 'de') : NO_FILTER,
      priceTo: preco ? limite(preco, 'ate') : NO_FILTER,
      yearFrom: ano ? limite(ano, 'de') : NO_FILTER,
      yearTo: ano ? limite(ano, 'ate') : NO_FILTER,
    };
  }

  function atualizarContagem() {
    const state = filtros();
    const n = data.cars.filter((car) => matchesFilters(car, state)).length;
    const ver = byId('pVer');
    byId('pConta').textContent = String(n);
    byId('pContaTexto').textContent = n === 1 ? 'viatura encontrada' : 'viaturas encontradas';
    if (n === 0) ver.textContent = 'Sem viaturas';
    else ver.textContent = n === 1 ? 'Ver a viatura' : 'Ver as ' + n + ' viaturas';
    ver.toggleAttribute('aria-disabled', n === 0);
  }

  // O modelo depende da marca.
  function atualizarModelos() {
    const modelos = data.modelsByBrand[marca.value] ?? [];
    modelo.replaceChildren(new Option('Todos', NO_FILTER));
    modelos.forEach((m) => modelo.append(new Option(m, m)));
    modelo.disabled = modelos.length === 0;
  }

  marca.addEventListener('change', () => {
    atualizarModelos();
    atualizarContagem();
  });
  [modelo, comb, tipo].forEach((campo) => campo?.addEventListener('change', atualizarContagem));
  [preco, ano].forEach((s) => {
    if (!s) return;
    s.de.addEventListener('input', () => { atualizarSlider(s, 'de'); atualizarContagem(); });
    s.ate.addEventListener('input', () => { atualizarSlider(s, 'ate'); atualizarContagem(); });
    atualizarSlider(s);
  });

  byId('pVer').addEventListener('click', (e) => {
    e.preventDefault();
    if (byId('pVer').hasAttribute('aria-disabled')) return;
    document.dispatchEvent(new CustomEvent('filtrar', { detail: filtros() }));
  });
  byId('pesquisa').addEventListener('submit', (e) => {
    e.preventDefault();
    byId('pVer').click();
  });
  atualizarContagem();
}

export function startMontra() {
  const dados = byId('montraDados');
  if (!dados) return;
  const data = JSON.parse(dados.textContent);
  startDestaques(data);
  startPesquisa(data);
}
