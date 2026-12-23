# JRcars — Website (Astro)
> **Lê-se:** quem instala ou corre o repo · **Verdadeiro por:** `coerencia.test.mjs` (caminhos)

Website de venda de automóveis usados certificados, construído em **Astro** com foco em **SEO** e **acessibilidade**.

## Pré-requisitos
- [Node.js](https://nodejs.org/) v18.14 ou superior

## Instalar e correr

```bash
cd jrcars-astro
npm install
npm run dev
```

Abre em `http://localhost:4321`.

## Build para produção

```bash
npm run build      # gera /dist (HTML estático, ultra-rápido)
npm run preview    # pré-visualiza o build
```

O `/dist` resultante é estático e pode ser publicado em qualquer alojamento (Netlify, Vercel, Cloudflare Pages, ou um servidor normal).

## SEO incluído

- **Meta tags** completas (título, descrição, keywords, canonical, theme-color)
- **Open Graph** + **Twitter Cards** para partilhas
- **JSON-LD / Schema.org** — `AutoDealer` com as duas localizações + `ItemList` de viaturas (`Car` + `Offer`), para resultados ricos no Google
- **Sitemap** automático (`@astrojs/sitemap`) e **robots.txt**
- **HTML semântico** renderizado no servidor — todo o catálogo é indexável
- `lang="pt-PT"`, imagens com `width`/`height` e `loading="lazy"`

> Antes de publicar, altere o domínio em `astro.config.mjs` (`site`) e em `public/robots.txt`.

## Acessibilidade incluída

- **Skip link** ("Saltar para as viaturas")
- **Labels** associadas a todos os campos (filtros, simulador, contacto)
- **ARIA**: `aria-label`, `aria-expanded`, `aria-live`, `role="dialog"` no menu mobile
- **Foco visível** (`:focus-visible`) e fecho do menu com `Esc`
- **`prefers-reduced-motion`** — desativa animações para quem o prefere
- Texto alternativo em todas as imagens

## Estrutura

```
jrcars-astro/
├── astro.config.mjs        # config + sitemap + domínio
├── public/
│   ├── favicon.svg
│   └── robots.txt
└── src/
    ├── data/cars.js        # ← edite aqui as viaturas e dados da empresa
    ├── styles/global.css
    ├── layouts/Layout.astro
    ├── components/
    │   ├── SEO.astro       # meta tags + JSON-LD
    │   ├── Nav.astro
    │   ├── Montra.astro
    │   ├── Destaques.astro
    │   ├── Catalog.astro
    │   ├── Financing.astro
    │   ├── Services.astro
    │   ├── About.astro
    │   ├── Contact.astro
    │   └── Footer.astro
    └── pages/index.astro   # página + lógica de interação
```

## Gerir o catálogo

Toda a informação das viaturas e da empresa está em **`src/data/cars.js`** — o catálogo, os filtros, o destaque do hero e o JSON-LD de SEO são gerados automaticamente a partir dela.

**Com o StandVirtual (abaixo), a lista de viaturas passa a vir automaticamente dos anúncios ativos do stand** e a lista manual de `cars.js` serve apenas de demonstração/fallback quando não há credenciais.

## Stock automático via StandVirtual

Em cada `npm run build`, `scripts/atualizar-stock.mjs` lê a **página pública do stand** (`https://jrcars.standvirtual.com/` e a página de cada anúncio; DEC-148) e guarda o resultado em `src/data/stock-standvirtual.json`: nome, preço e etiquetas do preço, ano, quilómetros, combustível, caixa, potência, cor, ficha completa, descrição (em texto), equipamento por grupos e todas as fotos. As fotos são copiadas para `public/stock/<anúncio>/` (nomes estáveis; só se descarregam as que faltam; o que já não está à venda é apagado).

- **Honesto e leve:** 1 pedido à loja + 1 por anúncio, um a seguir ao outro, com ~1 s de pausa e um User-Agent que diz quem é (`jrcars-site`). Nunca se copiam telefones nem dados do vendedor. Se a resposta não for 200 ou vier uma página de bloqueio, pára-se logo e **fica o último stock bom** (o ficheiro JSON, que se faz commit); nunca se cai nos carros de demonstração se existir um stock guardado.
- **Pode partir:** não é um acesso oficial; se o StandVirtual mudar a página, a leitura falha e o site fica com o último stock. O parser está em `src/data/standvirtual-parse.js` (testes: `npm test`, com HTML de exemplo em `test/fixtures/`).
- **API oficial (opcional, `.env.example`):** com `SV_CLIENT_ID`, `SV_CLIENT_SECRET`, `SV_USERNAME` e `SV_PASSWORD` preenchidos manda a API oficial (`src/data/standvirtual.js`) e a página pública não é lida. Com a API oficial a falhar fica o último stock guardado.
- `npm run stock` só atualiza o stock; `npm run gate` corre os testes e o build **sem rede** (usa o stock guardado).
- Seminovo: o anúncio diz «Novo», ou tem até 2 anos e entre 1 e 30 000 km; senão é Usado.

### Atualização automática

Como o site é estático, o stock só muda quando há novo build. O workflow [`.github/workflows/atualizar-stock.yml`](.github/workflows/atualizar-stock.yml) lança o `deploy.yml` na `main` **1×/dia (05:00 UTC)** e à mão, com o `GITHUB_TOKEN` (sem segredos novos). O build no Coolify corre `npm run build`, que lê primeiro a página pública do stand; se a leitura falhar, fica o último stock guardado no repo.
