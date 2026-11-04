// Listas à medida no lugar dos <select> do sistema.
// O <select> real fica no HTML (funciona sem JavaScript, e é daqui que o catálogo lê os
// valores); aqui escondemo-lo e pomos por cima duas apresentações em sincronia:
//  - computador: botão + lista (listbox) que abre por baixo, ou por cima se não couber;
//  - telemóvel (dentro da folha): cápsulas numa linha que desliza (o CSS escolhe qual se vê).
let openList = null; // só uma lista aberta de cada vez

function closeOpenList() {
  if (openList) openList.close(false);
}

// A cápsula escolhida nunca fica fora da linha que desliza: põe-na ao meio.
function showCap(cap) {
  const row = cap.parentElement;
  row.scrollLeft = cap.offsetLeft - row.offsetLeft - (row.clientWidth - cap.offsetWidth) / 2;
}

// Ao abrir a folha, cada linha mostra o que está escolhido.
export function showChosenCaps(root) {
  root.querySelectorAll('.cap[aria-pressed="true"]').forEach(showCap);
}

function makeList(select) {
  const label = document.querySelector(`label[for="${select.id}"]`);
  const options = [...select.options];

  // ── computador: botão + lista ──
  const wrap = document.createElement('div');
  wrap.className = 'dd';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dd-btn';
  button.id = select.id + 'Btn';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  const buttonText = document.createElement('span');
  button.append(buttonText);
  const list = document.createElement('ul');
  list.className = 'dd-list glass';
  list.id = select.id + 'List';
  list.setAttribute('role', 'listbox');
  list.tabIndex = -1;
  list.hidden = true;
  const items = options.map((option, i) => {
    const li = document.createElement('li');
    li.id = `${select.id}Opt${i}`;
    li.className = 'dd-opt';
    li.setAttribute('role', 'option');
    li.textContent = option.textContent;
    list.append(li);
    return li;
  });
  wrap.append(button, list);

  // ── telemóvel: cápsulas ──
  const caps = document.createElement('div');
  caps.className = 'caps';
  caps.setAttribute('role', 'group');
  const capButtons = options.map((option) => {
    const cap = document.createElement('button');
    cap.type = 'button';
    cap.className = 'cap';
    cap.textContent = option.textContent;
    caps.append(cap);
    return cap;
  });

  if (label) {
    label.setAttribute('for', button.id);
    label.id = select.id + 'Label';
    button.setAttribute('aria-labelledby', `${label.id} ${button.id}`);
    list.setAttribute('aria-labelledby', label.id);
    caps.setAttribute('aria-labelledby', label.id);
  }

  select.classList.add('sel-js');
  select.after(wrap, caps);

  let active = 0; // opção em destaque na lista aberta
  let typed = '';
  let typedTimer = 0;
  let lastChosen = select.selectedIndex;

  function refresh() {
    const chosen = select.selectedIndex;
    buttonText.textContent = options[chosen].textContent;
    items.forEach((li, i) => {
      li.setAttribute('aria-selected', String(i === chosen));
    });
    capButtons.forEach((cap, i) => cap.setAttribute('aria-pressed', String(i === chosen)));
    // só quando a escolha muda: mexer noutro filtro não mexe nesta linha
    if (chosen !== lastChosen) showCap(capButtons[chosen]);
    lastChosen = chosen;
  }

  function highlight(i) {
    active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((li, n) => li.classList.toggle('on', n === active));
    list.setAttribute('aria-activedescendant', items[active].id);
    items[active].scrollIntoView({ block: 'nearest' });
  }

  function choose(i) {
    if (select.selectedIndex !== i) {
      select.selectedIndex = i;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    refresh();
  }

  function open() {
    closeOpenList();
    list.style.maxHeight = '';
    list.hidden = false;
    // abre por baixo; se não couber, para cima (a maior folga ganha) e nunca sai do ecrã
    const box = button.getBoundingClientRect();
    const below = window.innerHeight - box.bottom - 12;
    const above = box.top - 12;
    const goUp = list.offsetHeight > below && above > below;
    wrap.classList.toggle('up', goUp);
    list.style.maxHeight = Math.min(280, goUp ? above : below) + 'px';
    button.setAttribute('aria-expanded', 'true');
    highlight(select.selectedIndex);
    list.focus({ preventScroll: true });
    openList = { close };
  }

  function close(giveFocusBack = true) {
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    list.removeAttribute('aria-activedescendant');
    if (openList && openList.close === close) openList = null;
    if (giveFocusBack) button.focus();
  }

  // Escrever uma letra salta para a opção que começa por ela.
  function jumpTo(letter) {
    typed += letter.toLowerCase();
    clearTimeout(typedTimer);
    typedTimer = setTimeout(() => { typed = ''; }, 600);
    const names = options.map((option) => option.textContent.trim().toLowerCase());
    const from = typed.length === 1 ? active + 1 : active;
    const order = [...names.keys()].map((n) => (n + from) % names.length);
    const found = order.find((n) => names[n].startsWith(typed));
    if (found !== undefined) highlight(found);
  }

  button.addEventListener('click', () => (list.hidden ? open() : close()));
  button.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) open();
    }
  });
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') highlight(active + 1);
    else if (e.key === 'ArrowUp') highlight(active - 1);
    else if (e.key === 'Home') highlight(0);
    else if (e.key === 'End') highlight(items.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') { choose(active); close(); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'Tab') { close(false); return; }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) jumpTo(e.key);
    else return;
    e.preventDefault();
  });
  items.forEach((li, i) => {
    li.addEventListener('click', () => { choose(i); close(); });
  });
  capButtons.forEach((cap, i) => {
    cap.addEventListener('click', () => choose(i));
    // a andar com o teclado, a cápsula com o foco nunca fica no esbatido
    cap.addEventListener('focus', () => {
      if (cap.matches(':focus-visible')) showCap(cap);
    });
  });

  refresh();
  return refresh;
}

// Fecha ao clicar fora (um só ouvinte para todas as listas).
document.addEventListener('pointerdown', (e) => {
  if (openList && !e.target.closest('.dd')) closeOpenList();
});

// Troca todos os <select class="sel"> de uma zona; devolve a função que os volta a ler.
export function makeLists(root) {
  const refreshers = [...root.querySelectorAll('select.sel')].map(makeList);
  return () => refreshers.forEach((refresh) => refresh());
}
