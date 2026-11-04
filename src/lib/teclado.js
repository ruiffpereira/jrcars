// Esconde a barra de baixo enquanto o teclado do telemóvel está aberto, para não
// tapar o campo nem o que se escreve. Com o teclado fechado a barra fica, mesmo com o
// foco ainda no campo (fechar pelo botão do teclado ou pelo «voltar» no Android).
const typing = 'input:not([type=range]), textarea';

// O teclado tira sempre mais do que isto à altura visível; as barras do navegador, nunca.
const KEYBOARD_MIN_PX = 150;

export function hideDockWhenTyping() {
  const html = document.documentElement;
  const area = window.visualViewport;

  // Sem visualViewport não se consegue medir: fica escondida enquanto o campo tiver o foco.
  if (!area) {
    document.addEventListener('focusin', (e) => {
      if (e.target.matches(typing)) html.classList.add('teclado');
    });
    document.addEventListener('focusout', () => html.classList.remove('teclado'));
    return;
  }

  // A maior altura vista em cada largura: ao rodar o telemóvel a largura muda e cada posição tem a sua.
  const tallestByWidth = {};

  // A multiplicar pela escala, ampliar a página com os dedos não parece um teclado.
  function keyboardIsOpen() {
    const visible = area.height * area.scale;
    const width = Math.round(area.width * area.scale);
    const tallest = Math.max(tallestByWidth[width] || 0, window.innerHeight, visible);
    tallestByWidth[width] = tallest;
    return tallest - visible > KEYBOARD_MIN_PX;
  }

  function update() {
    const inField = document.activeElement?.matches(typing);
    html.classList.toggle('teclado', Boolean(inField) && keyboardIsOpen());
  }

  area.addEventListener('resize', update);
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', update);
}
