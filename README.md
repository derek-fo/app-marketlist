# Radar 053

Lista de compras com comparação de preços dos mercados de Pelotas-RS.

## Stack

- Expo SDK 58 + Expo Router (rotas em `src/app`)
- React Native 0.88 / TypeScript
- NativeWind 4 (Tailwind 3) — cores em `src/theme/palettes.js` (fonte única)
- AsyncStorage para sessão, configurações e listas (modo local)
- expo-location (só em primeiro plano; permissão pedida apenas ao ligar o GPS em Ajustes)

## Rodando

```bash
npm install
npx expo start        # a = Android, w = web
npx tsc --noEmit
npx expo lint
```

## Estrutura

```
src/
  app/                 rotas (Expo Router)
    (auth)/login       entrar / criar conta / modo demo
    (tabs)/            Radar (home), Listas, Perfil, Ajustes
    list/[id]/         lista (index) e comparação de mercados (compare)
    nfce/              leitor (scan), revisão da nota (review), detalhe ([chave])
    item/[key]         histórico de preço de um item genérico
    trip/              Modo Mercado: compra em andamento (index) e resumo ([id])
    api/nfce+api.ts    ponte web → SEFAZ-RS (o navegador não tem CORS para a SEFAZ)
  components/ui/       design system (CyberPanel, CyberButton, CyberInput...)
  context/             AppSessionContext (sessão + ajustes), NfceContext (notas), TripContext (Modo Mercado), LocationContext (GPS), ShoppingContext (listas + preços)
  domain/              regras de negócio puras (sem React)
  features/auth/       AuthService (contrato) + implementação local + validações
  hooks/               useBasketComparison
```

## Regras de negócio (`src/domain`)

| Arquivo | Regras |
|---|---|
| `catalog.ts` | Item genérico × produto de marca; unidade de referência (kg/L/un); busca por texto ou EAN |
| `units.ts` | Preço por kg/L/un; embalagens arredondadas para cima |
| `stores.ts` | Loja identificada por CNPJ (rede = raiz do CNPJ); horário por dia da semana |
| `prices.ts` | Vale o preço mais recente; quarentena de preço absurdo (< 40% ou > 250% da mediana); validade 3/7/14 dias marca "desatualizado" |
| `lists.ts` | Nome 1–40 chars; até 20 listas e 80 itens; item repetido soma quantidade; comprados saem da comparação; sugestões por histórico |
| `geo.ts` | Origem = bairro do perfil (padrão) ou GPS, se ligado; GPS só vale com precisão ≤ 1000 m, idade ≤ 15 min e até 20 km do centro de Pelotas, senão volta ao bairro e mostra o motivo; posição só em memória, arredondada a ~100 m, nunca gravada; a ≤ 250 m de um mercado, "você está nele" |
| `compare.ts` | Raio a partir da origem (GPS ou bairro); só abertos (opcional); genérico usa a opção mais barata do mercado; faltante estimado pela mediana; cobertura mínima 50%; prioridades total / equilíbrio (R$ 0,75/km ida e volta) / distância |

### Inteligência de preços

| Arquivo | Regras |
|---|---|
| `history.ts` | Série de 21 dias em R$/kg·L·un (menor e mediana por dia, quarentena fora, dia sem dado fica vazio); tendência = mediana 7 dias vs. 7 anteriores |
| `alerts.ts` | Só itens pendentes das listas e mercados no raio; QUEDA ≥ 8% vs. preço anterior no mesmo mercado; OFERTA ≥ 15% abaixo da mediana da cidade; preço de até 3 dias; 1 por item+mercado; máx. 6; dispensado não volta |
| `compare.ts` (split) | Testa pares no raio, item vai ao mais barato do par, rota casa→A→B→casa; sugere só se economizar ≥ R$ 5 e ≥ 3% vs. melhor mercado único, ambos com deslocamento |

### Modo Mercado (`src/domain/trip.ts`)

| Regra | Detalhe |
|---|---|
| Início | Uma compra ativa por vez, num mercado escolhido na comparação; é uma foto dos itens pendentes da lista |
| Preço esperado | Preço vigente do mercado; sem registro, mediana da cidade (marcado "estimativa") |
| Peguei | Usa o esperado ou o preço digitado da gôndola (R$ 0,01 a R$ 2.000 por embalagem); sem preço conhecido, exige digitar |
| Em falta | Sai do total e continua pendente na lista |
| Orçamento | Opcional; aviso com 90% gasto ou projeção acima; "estourou" quando o gasto passa |
| Finalizar | Exige 1 item pego; pegos ficam marcados na lista; cada preço vira observação `manual` do mercado, exceto os da quarentena (aviso já na tela) |
| Outros | Compra aberta há mais de 12 h aparece como esquecida; cancelar não grava nada; histórico das últimas 30; excluir do histórico remove os preços gravados por ela |

### NFC-e (`src/domain/nfce`)

| Arquivo | Regras |
|---|---|
| `chave.ts` | Chave de 44 posições (CNPJ alfanumérico aceito), DV módulo 11, só RS (43), só modelo 65, QR de homologação recusado; aceita link do QR v2/v3 ou só a chave |
| `parse.ts` | Lê o HTML público do portal SVRS (itens, emitente, emissão, total, desconto). **O bloco do consumidor (CPF) nunca é lido** |
| `match.ts` | Código de barras do catálogo ou já confirmado → auto; palavras-chave → auto; variante (mascavo, semidesnatado...) ou sem tamanho → confirmar; resto → ignorado |
| `receipts.ts` | Só mercados de Pelotas; nota repetida e nota com mais de 30 dias recusadas; preço gravado = Vl. Unit. da nota (a peso → R$/kg); economia vs. mediana da cidade em R$/kg·L·un |

Busca da nota: no **celular** o app consulta direto `dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce`;
na **web** passa por `/api/nfce` (rota de API do Expo Router — exige `web.output: "static"` +
`apiRoutes`; em produção web precisa de servidor, ex.: EAS Hosting). A rota só aceita `p=` no
formato de chave de NFC-e. "Testar com uma nota de exemplo" gera uma nota fictícia de Pelotas
no mesmo formato da SEFAZ.

A base de mercados e preços é **fictícia** (gerada de forma determinística em
`prices.ts`); os preços das notas lidas somam-se a ela e ficam no aparelho.

## Tema

As paletas ficam em `src/theme/palettes.js`, lidas pelo Tailwind e pelo
`PALETTE` (ícones/SVG). Ativa: **Signal Paper** (tema claro: branco, preto, cinzas e vermelho).
Para trocar de tema, adicione a paleta em `palettes.js`, mude `ACTIVE_THEME` e rode `npx expo start -c`.

## Autenticação

`src/features/auth/auth-service.ts` define a interface `AuthService`. Hoje roda a
implementação **local** (sem servidor e sem verificar senha). Ela já recusa e-mail
repetido no cadastro e @handle em uso. Para ligar o Supabase, crie outra
implementação e passe-a para `<AppSessionProvider service={...}>`.
