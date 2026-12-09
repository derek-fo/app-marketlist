import { getGeneric, getProduct, normalizeText, PRODUCTS, type PackUnit, type Product, type RefUnit } from '../catalog';
import { cnpjRoot } from '../stores';
import type { ParsedNfceItem } from './parse';

/**
 * Reconhecimento dos itens da nota no catálogo.
 *
 * A nota quase nunca diz o produto de forma padronizada: cada mercado abrevia
 * do seu jeito ("PAO CACETINHO ZAF", "AG MINERAL ... 5L"). Regras:
 * - Código de barras (EAN/GTIN válido) igual ao de um produto conhecido → AUTO.
 * - Produto já confirmado antes (mesmo código no mesmo mercado, ou mesmo EAN) → AUTO.
 * - Palavras-chave do item genérico, sem palavras de exclusão nem de variante,
 *   e com tamanho compatível → AUTO.
 * - Achou o genérico mas é variante (ex.: açúcar MASCAVO, leite SEMIDESNATADO)
 *   ou sem tamanho → CONFIRMAR (sugestão pré-selecionada, o usuário decide).
 * - Nada encontrado → SEM CORRESPONDÊNCIA (o usuário escolhe ou ignora).
 * Itens ignorados não viram preço.
 */

export type MatchStatus = 'auto' | 'confirm' | 'none';

export interface ItemMatch {
  status: MatchStatus;
  genericKey?: string;
  /** Tamanho da embalagem na unidade `packUnit` (KG vendido a granel → 1 kg). */
  size?: number;
  packUnit?: PackUnit;
  /** Produto existente reconhecido (catálogo ou aprendido). */
  productId?: string;
  reason: string;
}

interface Rule {
  key: string;
  include: RegExp;
  exclude?: RegExp;
  /** Palavras que indicam variante do genérico → pede confirmação. */
  variant?: RegExp;
}

// Descrição já normalizada (minúscula, sem acento).
const RULES: Rule[] = [
  { key: 'arroz', include: /\b(arroz|arz)\b/, exclude: /\b(doce|pudim|biscoito|bisc|farinha)\b/, variant: /\b(integral|parboilizado|parb|arboreo|jasmim|7 grao|preto)\b/ },
  { key: 'feijao', include: /\bfeij/, exclude: /\b(tropeiro pronto|enlatado)\b/, variant: /\b(carioca|branco|fradinho|vermelho)\b/ },
  { key: 'acucar', include: /\b(acucar|acuc|acu)\b/, variant: /\b(mascavo|masc|cristal|demerara|organico|org|light|confeiteiro)\b/ },
  { key: 'cafe', include: /\bcafe\b/, exclude: /\b(capsula|caps|cappuccino|soluvel|filtro|pao|biscoito|bisc)\b/, variant: /\b(extra forte|gourmet|descafeinado)\b/ },
  { key: 'oleo', include: /\boleo\b/, exclude: /\b(motor|corporal|peroba)\b/, variant: /\b(milho|girassol|canola|composto)\b/ },
  { key: 'macarrao', include: /\b(macarrao|macar|espaguete|espag|spaghetti|massa)\b/, exclude: /\b(instantaneo|lamen|miojo|pizza)\b/, variant: /\b(parafuso|penne|integral|ovos|talharim|lasanha|fusilli)\b/ },
  { key: 'farinha', include: /\b(farinha|far)\b.*\b(trigo|trig)\b|\bfarinha de trigo\b/, variant: /\b(integral|com fermento|c fermento)\b/ },
  { key: 'sal', include: /\bsal\b/, exclude: /\b(salgad|salsicha|biscoito|bisc|sal grosso)\b/, variant: /\b(light|marinho|rosa|grosso)\b/ },
  { key: 'molho-tomate', include: /\b(molho|mol)\b.*\b(tomate|tom)\b|\bextrato\b.*\b(tomate|tom)\b/, variant: /\b(extrato|pizza|bolonhesa|manjericao)\b/ },
  { key: 'erva-mate', include: /\berva\b.*\bmate\b|\berva mate\b/, variant: /\b(tere|chimarrao composta|moida grossa)\b/ },
  { key: 'banana', include: /\bbanana\b/, exclude: /\b(chips|doce|passa|bananada)\b/, variant: /\b(caturra|nanica|terra|maca)\b/ },
  { key: 'batata', include: /\bbatata\b/, exclude: /\b(palha|chips|frita|doce|congelada|pre frita)\b/ },
  { key: 'tomate', include: /\btomate\b/, exclude: /\b(molho|extrato|seco|pelado|ketchup|catchup)\b/, variant: /\b(cereja|italiano|grape)\b/ },
  { key: 'cebola', include: /\bcebola\b/, exclude: /\b(frita|desidratada|em po)\b/, variant: /\b(roxa)\b/ },
  { key: 'alface', include: /\balface\b/, variant: /\b(americana|roxa|mimosa|romana)\b/ },
  { key: 'frango', include: /\b(frango|fgo|frg)\b/, exclude: /\b(empanado|nuggets|caldo|salsicha|tempero)\b/, variant: /\b(coxa|sobrecoxa|asa|inteiro|file|filezinho|sassami)\b/ },
  { key: 'carne-moida', include: /\b(moida|moido)\b|\bcarne moi/, exclude: /\b(cafe|pimenta)\b/, variant: /\b(acem|segunda|paleta)\b/ },
  { key: 'ovos', include: /\b(ovos?|ovo)\b/, exclude: /\b(pascoa|chocolate|macarrao|massa)\b/, variant: /\b(vermelho|caipira|codorna|organico)\b/ },
  { key: 'leite', include: /\b(leite|lte)\b/, exclude: /\b(creme|cond|condensado|po|fermentado|coco|achocolatado|doce de)\b/, variant: /\b(desn|desnatado|semi|zero lactose|s lactose|sem lactose)\b/ },
  { key: 'manteiga', include: /\b(manteiga|mant)\b/, exclude: /\b(biscoito|bisc|pipoca)\b/, variant: /\b(sem sal|s sal)\b/ },
  { key: 'queijo', include: /\b(queijo|qjo|mussarela|mucarela|muss)\b/, exclude: /\b(pao de queijo|biscoito|bisc|ralado)\b/, variant: /\b(prato|colonial|minas|parmesao|cheddar)\b/ },
  { key: 'iogurte', include: /\b(iogurte|iog|yogurte)\b/, variant: /\b(morango|polpa|grego|liquido|frutas)\b/ },
  { key: 'pao-forma', include: /\bpao\b.*\bforma\b|\bpao de forma\b/, variant: /\b(integral|graos|sem casca|brioche)\b/ },
  { key: 'pao-frances', include: /\b(cacetinho|pao frances|pao fr)\b/, variant: /\b(integral)\b/ },
  { key: 'refrigerante', include: /\b(refrigerante|refrig|refri|coca|guarana|soda)\b/, exclude: /\b(ref po|po)\b/, variant: /\b(zero|diet|laranja|uva|limao|guarana)\b/ },
  { key: 'agua', include: /\b(agua|ag)\b.*\bmineral\b|\bagua mineral\b/, exclude: /\b(sanitaria|tonica|coco|biscoito|bisc)\b/, variant: /\b(c gas|com gas|gaseificada)\b/ },
  { key: 'detergente', include: /\b(detergente|deterg|det)\b/, exclude: /\b(roupa|po)\b/ },
  { key: 'sabao-po', include: /\b(sabao|lava roupa|lava roupas)\b.*\bpo\b|\bsabao em po\b/, variant: /\b(liquido|liq)\b/ },
  { key: 'agua-sanitaria', include: /\b(agua sanitaria|ag sanit|sanitaria|candida|q boa)\b/ },
  { key: 'papel-higienico', include: /\b(papel|pap)\b.*\b(hig|higienico)\b|\bp hig\b/, variant: /\b(folha dupla|fd|neutro|perfumado)\b/ },
  { key: 'creme-dental', include: /\b(creme dental|cr dental|dental|dent)\b/, exclude: /\b(escova|fio|enxaguante)\b/ },
  { key: 'sabonete', include: /\b(sabonete|sab|sabon)\b/, exclude: /\b(sabao|liq|liquido|intimo)\b/, variant: /\b(antibacteriano|infantil)\b/ },
];

const SIZE_RE = /(\d+(?:[.,]\d+)?)\s*(kg|kgs|g|gr|grs|l|lt|lts|ml|un|und|unid|unidades|rolos?|rl)\b/g;

function normalizeUnit(raw: string): PackUnit | undefined {
  if (/^kgs?$/.test(raw)) return 'kg';
  if (/^(g|gr|grs)$/.test(raw)) return 'g';
  if (/^(l|lt|lts)$/.test(raw)) return 'L';
  if (raw === 'ml') return 'ml';
  if (/^(un|und|unid|unidades|rolos?|rl)$/.test(raw)) return 'un';
  return undefined;
}

/** Último tamanho da descrição: "AGUA 5L" → 5 L ; "C/12 OVOS" → 12 un. */
export function parseSize(description: string): { size: number; unit: PackUnit } | undefined {
  const text = normalizeText(description).replace(/c\/\s*(\d+)/g, '$1un');
  let found: { size: number; unit: PackUnit } | undefined;
  for (const m of text.matchAll(SIZE_RE)) {
    const unit = normalizeUnit(m[2]);
    const size = Number(m[1].replace(',', '.'));
    if (unit && size > 0) found = { size, unit };
  }
  return found;
}

const compatible = (pack: PackUnit, ref: RefUnit) =>
  (ref === 'kg' && (pack === 'kg' || pack === 'g')) || (ref === 'L' && (pack === 'L' || pack === 'ml')) || (ref === 'un' && pack === 'un');

/** GTIN-8/12/13/14 válido e de produto industrial (códigos internos de balança começam com 2). */
export function isRealGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  if (/^0+$/.test(code) || /^0{5}/.test(code)) return false;
  const padded = code.padStart(14, '0');
  if (padded[1] === '2') return false; // uso interno (pesáveis da balança)
  const digits = padded.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Id estável do produto da nota: EAN real é o mesmo em qualquer mercado; código interno é por rede. */
export function productIdFor(item: ParsedNfceItem, storeCnpj: string): string {
  // Código igual ao de um produto do catálogo → é ele (mesmo que o EAN seja fictício da base demo).
  const seed = item.code ? PRODUCTS.find((p) => p.ean === item.code) : undefined;
  if (seed) return seed.id;
  if (isRealGtin(item.code)) return `ean-${item.code}`;
  const local = item.code && !/^0+$/.test(item.code) ? item.code : normalizeText(item.description).replace(/\W+/g, '-');
  return `loc-${cnpjRoot(storeCnpj)}-${local}`;
}

/** Item vendido a peso (UN: KG) → embalagem de 1 kg; preço da nota já é R$/kg. */
function packFromItem(item: ParsedNfceItem): { size: number; unit: PackUnit } | undefined {
  if (item.unit === 'KG') return { size: 1, unit: 'kg' };
  if (item.unit === 'L' || item.unit === 'LT') return { size: 1, unit: 'L' };
  return parseSize(item.description);
}

export function matchItem(item: ParsedNfceItem, storeCnpj: string): ItemMatch {
  const productId = productIdFor(item, storeCnpj);
  const known = getProduct(productId);
  if (known) {
    return {
      status: 'auto',
      genericKey: known.genericKey,
      productId: known.id,
      size: known.size,
      packUnit: known.unit,
      reason: known.ean === item.code ? 'Código de barras conhecido' : 'Confirmado em nota anterior',
    };
  }

  const text = normalizeText(item.description).replace(/[^a-z0-9 ]+/g, ' ');
  const pack = packFromItem(item);

  for (const rule of RULES) {
    if (!rule.include.test(text) || rule.exclude?.test(text)) continue;
    const generic = getGeneric(rule.key)!;
    const sizeOk = pack ? compatible(pack.unit, generic.refUnit) : generic.refUnit === 'un';
    const size = pack && sizeOk ? pack : generic.refUnit === 'un' && !pack ? { size: 1, unit: 'un' as PackUnit } : undefined;

    if (rule.variant?.test(text)) {
      return { status: 'confirm', genericKey: rule.key, size: size?.size, packUnit: size?.unit, reason: 'Parece variante — confirme' };
    }
    if (!size) {
      return { status: 'confirm', genericKey: rule.key, reason: 'Tamanho da embalagem não identificado' };
    }
    return { status: 'auto', genericKey: rule.key, size: size.size, packUnit: size.unit, reason: 'Reconhecido pela descrição' };
  }

  return { status: 'none', reason: 'Não está no catálogo', ...(pack ? { size: pack.size, packUnit: pack.unit } : {}) };
}

/** Nome legível a partir da descrição em caixa alta da nota. */
export function prettyName(description: string): string {
  return description
    .toLowerCase()
    .replace(/\*[^*]*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|\s)(\p{L})/gu, (_, sp, ch) => sp + ch.toUpperCase());
}

/** Monta o produto aprendido a partir de um item confirmado. */
export function learnedProduct(
  item: ParsedNfceItem,
  storeCnpj: string,
  genericKey: string,
  size: number,
  unit: PackUnit
): Product {
  return {
    id: productIdFor(item, storeCnpj),
    genericKey,
    name: prettyName(item.description),
    ean: isRealGtin(item.code) ? item.code : undefined,
    size,
    unit,
  };
}
