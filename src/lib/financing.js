// Contas do financiamento e formatação. Sem dados de carros: é importado no browser
// (simulador) e no servidor (páginas), por isso nunca importa `data/cars.js`.
export const TAEG = 0.089;

export const fmt = (n) => n.toLocaleString('pt-PT');
export const fmtPrice = (n) => `${fmt(n)} €`;

// Mensalidade indicativa: prestação constante com a TAEG indicativa do site.
export function simulate(price, down, term) {
  const safeDown = Math.min(down, price);
  const financed = Math.max(0, price - safeDown);
  const rate = TAEG / 12;
  const monthly = financed === 0 ? 0 : (financed * rate) / (1 - Math.pow(1 + rate, -term));
  const total = monthly * term + safeDown;
  return { down: safeDown, financed, monthly, total };
}
