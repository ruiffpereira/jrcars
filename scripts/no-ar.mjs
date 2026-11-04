#!/usr/bin/env node
// `pnpm no-ar`: o que o passo «Confirmar que o site responde» do deploy.yml fazia.
// Os sites não publicam o commit: confirma-se 200 com o marcador <html (como o deploy.yml deste site; um site estático dá 200 em qualquer caminho).
// URL: SITE_URL do ambiente (por omissão, a pública; ver docs/3 - Infra/3.1 - producao.md).
const URL = (process.env.SITE_URL || "https://jrcars.rufvision.com/").replace(/\/$/, "");
const MARCADOR = "<html";

const dorme = (milissegundos) => new Promise((resolver) => setTimeout(resolver, milissegundos));

// Devolve { codigo, corpo } da página; codigo 0 se não respondeu.
async function lerTexto(endereco) {
  try {
    const resposta = await fetch(endereco, { signal: AbortSignal.timeout(15000) });
    return { codigo: resposta.status, corpo: await resposta.text() };
  } catch {
    return { codigo: 0, corpo: "" };
  }
}

async function main() {
  for (let i = 1; i <= 20; i++) {
    const pagina = await lerTexto(`${URL}/?_=${i}`);
    console.log(`[${i}] http=${pagina.codigo}`);
    if (pagina.codigo === 200 && pagina.corpo.toLowerCase().includes(MARCADOR)) {
      console.log(`✔ ${URL} responde.`);
      return;
    }
    await dorme(6000);
  }
  console.error(`${URL} não respondeu 200 com a app depois do deploy.`);
  process.exit(1);
}

main();
