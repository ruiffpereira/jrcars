// Esconde a barra de baixo enquanto o teclado do telemóvel está aberto,
// para não tapar o campo nem o que se escreve.
export function hideDockWhenTyping() {
  const typing = 'input:not([type=range]), textarea';
  document.addEventListener('focusin', (e) => {
    if (e.target.matches(typing)) document.documentElement.classList.add('teclado');
  });
  document.addEventListener('focusout', () => {
    document.documentElement.classList.remove('teclado');
  });
}
