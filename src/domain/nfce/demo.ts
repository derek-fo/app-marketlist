import { checkDigit } from './chave';

/**
 * Nota de demonstração no MESMO formato HTML do portal SVRS, emitida pelo
 * mercado fictício "Super Farol Centro" (CNPJ fictício da base demo).
 * Serve para testar o fluxo sem um cupom real (e no navegador sem câmera).
 * Gera uma chave válida por dia — ler duas vezes no mesmo dia cai na regra de
 * nota repetida.
 */

export const DEMO_CNPJ = '11111111000101';

const pad = (n: number, len: number) => String(n).padStart(len, '0');

export function demoChave(now: Date = new Date()): string {
  const aamm = `${pad(now.getFullYear() % 100, 2)}${pad(now.getMonth() + 1, 2)}`;
  const dayNumber = pad(now.getDate() * 100 + 53, 9);
  const first43 = `43${aamm}${DEMO_CNPJ}65001${dayNumber}1${pad(5305300 + now.getDate(), 8)}`;
  return first43 + checkDigit(first43);
}

export const isDemoChave = (chave: string) => chave.slice(6, 20) === DEMO_CNPJ;

const ITEMS: { d: string; code: string; qty: string; un: string; unit: string }[] = [
  { d: 'ARROZ SULINO T1 5KG', code: '7890000000011', qty: '1', un: 'UN', unit: '24,49' },
  { d: 'FEIJAO PRETO CAMPEIRO 1KG', code: '7890000000059', qty: '2', un: 'UN', unit: '7,79' },
  { d: 'LEITE UHT INTEGRAL COXILHA 1L', code: '7890000000219', qty: '6', un: 'UN', unit: '4,99' },
  { d: 'PAO CACETINHO KG', code: '2350010000003', qty: '0,612', un: 'KG', unit: '15,90' },
  { d: 'BANANA PRATA KG', code: '2009700000004', qty: '1,234', un: 'KG', unit: '6,29' },
  { d: 'DETERG LIQ BRILHO NEUTRO 500ML', code: '7890000000295', qty: '2', un: 'UN', unit: '2,59' },
  { d: 'ACUCAR CRISTAL DOCE SUL 5KG', code: '7899999000017', qty: '1', un: 'UN', unit: '21,90' },
  { d: 'BISC RECH CHOC 140G', code: '7899999000024', qty: '1', un: 'UN', unit: '3,49' },
];

export function buildDemoNfceHtml(now: Date = new Date()): string {
  const chave = demoChave(now);
  const yesterday = new Date(now.getTime() - 20 * 60 * 60 * 1000);
  const date = `${pad(yesterday.getDate(), 2)}/${pad(yesterday.getMonth() + 1, 2)}/${yesterday.getFullYear()} 18:42:07`;

  let total = 0;
  const rows = ITEMS.map((it, i) => {
    const q = Number(it.qty.replace(',', '.'));
    const u = Number(it.unit.replace(',', '.'));
    const t = Math.round(q * u * 100) / 100;
    total += t;
    return `<tr id="Item + ${i + 1}"><td valign="top"><span class="txtTit">${it.d}</span><span class="RCod">
      (Código:
      ${it.code}
      )
    </span><br /><span class="Rqtd"><strong>Qtde.:</strong>${it.qty}</span><span class="RUN"><strong>UN: </strong>${it.un}</span><span class="RvlUnit"><strong>Vl. Unit.:</strong>
      &nbsp;
      ${it.unit}</span></td><td align="right" valign="top" class="txtTit noWrap">
    Vl. Total
    <br /><span class="valor">${t.toFixed(2).replace('.', ',')}</span></td></tr>`;
  }).join('');
  const discount = 1.5;
  const toPay = (total - discount).toFixed(2).replace('.', ',');

  return `<div data-role="content"><div id="conteudo"><div class="txtCenter"><div id="u20" class="txtTopo">SUPER FAROL COMERCIO DE ALIMENTOS LTDA</div><div class="text">
    CNPJ:
    11.111.111/0001-01</div><div class="text">RUA XV DE NOVEMBRO
    ,
    600
    ,
    ,
    CENTRO
    ,
    PELOTAS
    ,
    RS</div></div><table border="0" align="center" cellpadding="0" cellspacing="0" id="tabResult" data-filter="true">${rows}</table><div id="totalNota" class="txtRight"><div id="linhaTotal"><label>Qtd. total de itens:</label><span class="totalNumb">${ITEMS.length}</span></div><div id="linhaTotal"><label>Valor total R$:</label><span class="totalNumb">${total.toFixed(2).replace('.', ',')}</span></div><div id="linhaTotal"><label>Descontos R$:</label><span class="totalNumb">1,50</span></div><div id="linhaTotal" class="linhaShade"><label>Valor a pagar R$:</label><span class="totalNumb txtMax">${toPay}</span></div></div></div><div id="infos" class="txtCenter"><div data-role="collapsible"><h4>Informações gerais da Nota</h4><ul data-role="listview"><li><strong>EMISSÃO NORMAL</strong><br /><br /><strong>Número: </strong>${Number(chave.slice(25, 34))}<strong> Série: </strong>1<strong> Emissão: </strong>${date}
    - Via Consumidor 2</li></ul></div><div data-role="collapsible"><h4>Chave de acesso</h4><ul data-role="listview"><li><strong>Chave de acesso:</strong><br /><span class="chave">${chave.replace(/(.{4})/g, '$1 ').trim()}</span></li></ul></div><div data-role="collapsible"><h4>Consumidor</h4><ul data-role="listview"><li><strong>CPF: </strong>000.000.000-00</li><li><strong>Nome: </strong></li></ul></div></div></div>`;
}
