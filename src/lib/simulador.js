// Simulador de financiamento: usado na secção da página inicial (3 sliders) e na
// página de cada carro (valor fixo, em data-price). A conta está em financing.js.
import { fmt, simulate } from './financing.js';

export function startSimulator() {
  const box = document.getElementById('simulador');
  if (!box) return;
  const priceSlider = document.getElementById('sPrice');
  const downSlider = document.getElementById('sDown');
  const termSlider = document.getElementById('sTerm');

  function update() {
    const price = priceSlider ? +priceSlider.value : +box.dataset.price;
    const result = simulate(price, +downSlider.value, +termSlider.value);
    if (result.down !== +downSlider.value) downSlider.value = String(result.down);
    if (priceSlider) document.getElementById('vPrice').textContent = '€ ' + fmt(price);
    document.getElementById('vDown').textContent = '€ ' + fmt(result.down);
    document.getElementById('vTerm').textContent = termSlider.value + ' meses';
    document.getElementById('vMonthly').innerHTML = '€ ' + fmt(Math.round(result.monthly)) + ' <small>/mês</small>';
    document.getElementById('lFin').textContent = '€ ' + fmt(result.financed);
    document.getElementById('lTerm').textContent = termSlider.value + ' meses';
    document.getElementById('lTotal').textContent = '€ ' + fmt(Math.round(result.total));
  }

  [priceSlider, downSlider, termSlider].forEach((slider) => slider?.addEventListener('input', update));
  update();
}
