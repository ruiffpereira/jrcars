#!/usr/bin/env node
// `pnpm gate:completo`: o deploy.yml deste site só publica (não tem testes). Aqui prova-se o que o repo tem:
// instalar, auditoria e o build (o mesmo que `pnpm gate`). Usa npm (package-lock.json).
// Recusa com a árvore suja. Tudo verde: carimba o commit em .git/gate-completo.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

function git(...args) {
  return spawnSync("git", args, { encoding: "utf8" }).stdout || "";
}

function corre(comando, env = {}) {
  const resultado = spawnSync(comando, { shell: true, stdio: "inherit", env: { ...process.env, ...env } });
  return resultado.status === 0;
}

// No Windows, o Node 24 aborta ao sair do `astro build` (UV_HANDLE_CLOSING, código 3221226505)
// DEPOIS de escrever o site. Só aceitamos esse código se o build disse "Complete!" e o dist existe.
const CODIGO_ABORTO_WINDOWS = 3221226505;

function correBuild(comando) {
  const resultado = spawnSync(comando, { shell: true, encoding: "utf8", stdio: ["inherit", "pipe", "pipe"] });
  process.stdout.write(resultado.stdout || "");
  process.stderr.write(resultado.stderr || "");
  if (resultado.status === 0) return true;
  if (resultado.status !== CODIGO_ABORTO_WINDOWS) return false;
  const terminouBem = (resultado.stdout || "").includes("Complete!");
  if (!terminouBem || !existsSync("dist/index.html")) return false;
  console.log("(aviso: o Node abortou ao sair, mas o build terminou bem e o dist existe)");
  return true;
}

const passos = [
  { nome: "Instalar dependências", comando: "npm ci" },
  { nome: "Auditoria de dependências (críticas)", comando: "npm audit --audit-level=critical" },
  { nome: "Build", comando: "npm run build", build: true },
];

function recusa(mensagem) {
  console.error(`\nRECUSADO: ${mensagem}`);
  process.exit(1);
}

function formatarTempo(milissegundos) {
  const segundos = Math.round(milissegundos / 1000);
  if (segundos < 60) return `${segundos}s`;
  return `${Math.floor(segundos / 60)}min ${segundos % 60}s`;
}

function main() {
  const estado = git("status", "--porcelain");
  if (estado.trim() !== "") {
    console.error(estado);
    recusa("há alterações por guardar. O que se prova é o commit: faz commit e volta a correr.");
  }

  const commit = git("rev-parse", "HEAD").trim();
  console.log(`gate:completo no commit ${commit}`);

  const inicioTotal = Date.now();
  const tempos = [];
  for (const passo of passos) {
    console.log(`\n=== ${passo.nome} ===`);
    const inicio = Date.now();
    const passou = passo.build ? correBuild(passo.comando) : corre(passo.comando, passo.env);
    tempos.push(`${formatarTempo(Date.now() - inicio).padStart(8)}  ${passo.nome}`);
    if (!passou) {
      console.error(`\nFALHOU: ${passo.nome}`);
      process.exit(1);
    }
  }

  const pastaGit = git("rev-parse", "--absolute-git-dir").trim();
  writeFileSync(`${pastaGit}/gate-completo`, `${commit}\n`);
  console.log(`\n${tempos.join("\n")}`);
  console.log(`\nTUDO VERDE em ${formatarTempo(Date.now() - inicioTotal)}. Commit ${commit} carimbado.`);
}

main();
