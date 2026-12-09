/**
 * Catálogo de produtos.
 *
 * Regras:
 * - Todo produto pertence a um "item genérico" (ex.: "Arroz branco"). A lista de
 *   compras pode pedir o genérico (qualquer marca) ou um produto específico.
 * - Cada genérico tem uma unidade de referência (kg, L ou un). Comparações entre
 *   embalagens diferentes usam o preço nessa unidade (R$/kg, R$/L, R$/un).
 * - Produto com código de barras (EAN) é identificado por ele; hortifrúti e granel
 *   não têm EAN e são vendidos direto na unidade de referência (size = 1).
 */

export type Category =
  | 'mercearia'
  | 'hortifruti'
  | 'acougue'
  | 'laticinios'
  | 'padaria'
  | 'bebidas'
  | 'limpeza'
  | 'higiene';

export type RefUnit = 'kg' | 'L' | 'un';
export type PackUnit = 'kg' | 'g' | 'L' | 'ml' | 'un';

export interface GenericItem {
  key: string;
  label: string;
  category: Category;
  refUnit: RefUnit;
  /** Quantidade sugerida ao adicionar o genérico à lista, na unidade de referência. */
  defaultQty: number;
  /** Preço de referência por unidade de referência, usado só para gerar a base de demonstração. */
  basePrice: number;
}

export interface Product {
  id: string;
  genericKey: string;
  name: string;
  brand?: string;
  ean?: string;
  size: number;
  unit: PackUnit;
}

export const CATEGORIES: Record<Category, { label: string; code: string }> = {
  mercearia: { label: 'Mercearia', code: 'MRC' },
  hortifruti: { label: 'Hortifrúti', code: 'HRT' },
  acougue: { label: 'Açougue', code: 'ACG' },
  laticinios: { label: 'Laticínios & Frios', code: 'LAT' },
  padaria: { label: 'Padaria', code: 'PAD' },
  bebidas: { label: 'Bebidas', code: 'BEB' },
  limpeza: { label: 'Limpeza', code: 'LMP' },
  higiene: { label: 'Higiene', code: 'HIG' },
};

export const CATEGORY_ORDER: Category[] = [
  'hortifruti',
  'acougue',
  'laticinios',
  'padaria',
  'mercearia',
  'bebidas',
  'limpeza',
  'higiene',
];

export const GENERICS: GenericItem[] = [
  // Mercearia
  { key: 'arroz', label: 'Arroz branco tipo 1', category: 'mercearia', refUnit: 'kg', defaultQty: 5, basePrice: 5.4 },
  { key: 'feijao', label: 'Feijão preto', category: 'mercearia', refUnit: 'kg', defaultQty: 1, basePrice: 7.9 },
  { key: 'acucar', label: 'Açúcar refinado', category: 'mercearia', refUnit: 'kg', defaultQty: 2, basePrice: 4.6 },
  { key: 'cafe', label: 'Café torrado e moído', category: 'mercearia', refUnit: 'kg', defaultQty: 0.5, basePrice: 52 },
  { key: 'oleo', label: 'Óleo de soja', category: 'mercearia', refUnit: 'L', defaultQty: 0.9, basePrice: 8.2 },
  { key: 'macarrao', label: 'Macarrão espaguete', category: 'mercearia', refUnit: 'kg', defaultQty: 0.5, basePrice: 9.8 },
  { key: 'farinha', label: 'Farinha de trigo', category: 'mercearia', refUnit: 'kg', defaultQty: 1, basePrice: 5.2 },
  { key: 'sal', label: 'Sal refinado', category: 'mercearia', refUnit: 'kg', defaultQty: 1, basePrice: 2.9 },
  { key: 'molho-tomate', label: 'Molho de tomate', category: 'mercearia', refUnit: 'kg', defaultQty: 0.34, basePrice: 11.5 },
  { key: 'erva-mate', label: 'Erva-mate', category: 'mercearia', refUnit: 'kg', defaultQty: 1, basePrice: 21 },
  // Hortifrúti
  { key: 'banana', label: 'Banana prata', category: 'hortifruti', refUnit: 'kg', defaultQty: 1, basePrice: 6.5 },
  { key: 'batata', label: 'Batata inglesa', category: 'hortifruti', refUnit: 'kg', defaultQty: 2, basePrice: 5.9 },
  { key: 'tomate', label: 'Tomate', category: 'hortifruti', refUnit: 'kg', defaultQty: 1, basePrice: 8.4 },
  { key: 'cebola', label: 'Cebola', category: 'hortifruti', refUnit: 'kg', defaultQty: 1, basePrice: 5.2 },
  { key: 'alface', label: 'Alface crespa', category: 'hortifruti', refUnit: 'un', defaultQty: 1, basePrice: 3.5 },
  // Açougue
  { key: 'frango', label: 'Peito de frango', category: 'acougue', refUnit: 'kg', defaultQty: 1, basePrice: 18.9 },
  { key: 'carne-moida', label: 'Carne moída (patinho)', category: 'acougue', refUnit: 'kg', defaultQty: 1, basePrice: 42 },
  { key: 'ovos', label: 'Ovos brancos', category: 'acougue', refUnit: 'un', defaultQty: 12, basePrice: 0.75 },
  // Laticínios
  { key: 'leite', label: 'Leite integral UHT', category: 'laticinios', refUnit: 'L', defaultQty: 6, basePrice: 5.2 },
  { key: 'manteiga', label: 'Manteiga com sal', category: 'laticinios', refUnit: 'kg', defaultQty: 0.2, basePrice: 64 },
  { key: 'queijo', label: 'Queijo mussarela fatiado', category: 'laticinios', refUnit: 'kg', defaultQty: 0.3, basePrice: 54 },
  { key: 'iogurte', label: 'Iogurte natural', category: 'laticinios', refUnit: 'kg', defaultQty: 0.17, basePrice: 18 },
  // Padaria
  { key: 'pao-forma', label: 'Pão de forma', category: 'padaria', refUnit: 'un', defaultQty: 1, basePrice: 9.9 },
  { key: 'pao-frances', label: 'Pão francês', category: 'padaria', refUnit: 'kg', defaultQty: 0.5, basePrice: 16.9 },
  // Bebidas
  { key: 'refrigerante', label: 'Refrigerante cola', category: 'bebidas', refUnit: 'L', defaultQty: 2, basePrice: 4.9 },
  { key: 'agua', label: 'Água mineral sem gás', category: 'bebidas', refUnit: 'L', defaultQty: 1.5, basePrice: 1.9 },
  // Limpeza
  { key: 'detergente', label: 'Detergente líquido', category: 'limpeza', refUnit: 'L', defaultQty: 0.5, basePrice: 5.4 },
  { key: 'sabao-po', label: 'Sabão em pó', category: 'limpeza', refUnit: 'kg', defaultQty: 1.6, basePrice: 14.5 },
  { key: 'agua-sanitaria', label: 'Água sanitária', category: 'limpeza', refUnit: 'L', defaultQty: 2, basePrice: 3.6 },
  // Higiene
  { key: 'papel-higienico', label: 'Papel higiênico (rolo)', category: 'higiene', refUnit: 'un', defaultQty: 12, basePrice: 1.6 },
  { key: 'creme-dental', label: 'Creme dental', category: 'higiene', refUnit: 'un', defaultQty: 1, basePrice: 4.9 },
  { key: 'sabonete', label: 'Sabonete em barra', category: 'higiene', refUnit: 'un', defaultQty: 4, basePrice: 2.4 },
];

// Marcas fictícias — a base é de demonstração até a leitura de NFC-e existir.
export const PRODUCTS: Product[] = [
  { id: 'arroz-sulino-5', genericKey: 'arroz', name: 'Arroz Sulino T1 5kg', brand: 'Sulino', ean: '7890000000011', size: 5, unit: 'kg' },
  { id: 'arroz-sulino-1', genericKey: 'arroz', name: 'Arroz Sulino T1 1kg', brand: 'Sulino', ean: '7890000000028', size: 1, unit: 'kg' },
  { id: 'arroz-lagoa-5', genericKey: 'arroz', name: 'Arroz Lagoa Mirim T1 5kg', brand: 'Lagoa Mirim', ean: '7890000000035', size: 5, unit: 'kg' },
  { id: 'feijao-pampa-1', genericKey: 'feijao', name: 'Feijão Preto Pampa 1kg', brand: 'Pampa', ean: '7890000000042', size: 1, unit: 'kg' },
  { id: 'feijao-campeiro-1', genericKey: 'feijao', name: 'Feijão Preto Campeiro 1kg', brand: 'Campeiro', ean: '7890000000059', size: 1, unit: 'kg' },
  { id: 'acucar-doce-5', genericKey: 'acucar', name: 'Açúcar Refinado Doce Sul 5kg', brand: 'Doce Sul', ean: '7890000000066', size: 5, unit: 'kg' },
  { id: 'acucar-doce-1', genericKey: 'acucar', name: 'Açúcar Refinado Doce Sul 1kg', brand: 'Doce Sul', ean: '7890000000073', size: 1, unit: 'kg' },
  { id: 'cafe-tropeiro-500', genericKey: 'cafe', name: 'Café Tropeiro Tradicional 500g', brand: 'Tropeiro', ean: '7890000000080', size: 500, unit: 'g' },
  { id: 'cafe-serra-250', genericKey: 'cafe', name: 'Café Serra Alta 250g', brand: 'Serra Alta', ean: '7890000000097', size: 250, unit: 'g' },
  { id: 'oleo-campo-900', genericKey: 'oleo', name: 'Óleo de Soja Campo Bom 900ml', brand: 'Campo Bom', ean: '7890000000103', size: 900, unit: 'ml' },
  { id: 'macarrao-nonna-500', genericKey: 'macarrao', name: 'Espaguete Nonna 500g', brand: 'Nonna', ean: '7890000000110', size: 500, unit: 'g' },
  { id: 'macarrao-colonia-1', genericKey: 'macarrao', name: 'Espaguete Colônia 1kg', brand: 'Colônia', ean: '7890000000127', size: 1, unit: 'kg' },
  { id: 'farinha-moinho-1', genericKey: 'farinha', name: 'Farinha de Trigo Moinho Sul 1kg', brand: 'Moinho Sul', ean: '7890000000134', size: 1, unit: 'kg' },
  { id: 'farinha-moinho-5', genericKey: 'farinha', name: 'Farinha de Trigo Moinho Sul 5kg', brand: 'Moinho Sul', ean: '7890000000141', size: 5, unit: 'kg' },
  { id: 'sal-marinho-1', genericKey: 'sal', name: 'Sal Refinado Marinho 1kg', brand: 'Marinho', ean: '7890000000158', size: 1, unit: 'kg' },
  { id: 'molho-nonna-340', genericKey: 'molho-tomate', name: 'Molho de Tomate Nonna 340g', brand: 'Nonna', ean: '7890000000165', size: 340, unit: 'g' },
  { id: 'erva-gaucha-1', genericKey: 'erva-mate', name: 'Erva-Mate Gaúcha Pura Folha 1kg', brand: 'Gaúcha', ean: '7890000000172', size: 1, unit: 'kg' },
  { id: 'erva-gaucha-500', genericKey: 'erva-mate', name: 'Erva-Mate Gaúcha Pura Folha 500g', brand: 'Gaúcha', ean: '7890000000189', size: 500, unit: 'g' },
  { id: 'banana-kg', genericKey: 'banana', name: 'Banana Prata (kg)', size: 1, unit: 'kg' },
  { id: 'batata-kg', genericKey: 'batata', name: 'Batata Inglesa (kg)', size: 1, unit: 'kg' },
  { id: 'tomate-kg', genericKey: 'tomate', name: 'Tomate (kg)', size: 1, unit: 'kg' },
  { id: 'cebola-kg', genericKey: 'cebola', name: 'Cebola (kg)', size: 1, unit: 'kg' },
  { id: 'alface-un', genericKey: 'alface', name: 'Alface Crespa (un)', size: 1, unit: 'un' },
  { id: 'frango-kg', genericKey: 'frango', name: 'Peito de Frango Resfriado (kg)', size: 1, unit: 'kg' },
  { id: 'carne-moida-kg', genericKey: 'carne-moida', name: 'Carne Moída Patinho (kg)', size: 1, unit: 'kg' },
  { id: 'ovos-granja-12', genericKey: 'ovos', name: 'Ovos Brancos Granja Sol 12un', brand: 'Granja Sol', ean: '7890000000196', size: 12, unit: 'un' },
  { id: 'ovos-granja-30', genericKey: 'ovos', name: 'Ovos Brancos Granja Sol 30un', brand: 'Granja Sol', ean: '7890000000202', size: 30, unit: 'un' },
  { id: 'leite-coxilha-1', genericKey: 'leite', name: 'Leite Integral Coxilha 1L', brand: 'Coxilha', ean: '7890000000219', size: 1, unit: 'L' },
  { id: 'leite-vale-1', genericKey: 'leite', name: 'Leite Integral Vale Verde 1L', brand: 'Vale Verde', ean: '7890000000226', size: 1, unit: 'L' },
  { id: 'manteiga-coxilha-200', genericKey: 'manteiga', name: 'Manteiga com Sal Coxilha 200g', brand: 'Coxilha', ean: '7890000000233', size: 200, unit: 'g' },
  { id: 'queijo-coxilha-150', genericKey: 'queijo', name: 'Mussarela Fatiada Coxilha 150g', brand: 'Coxilha', ean: '7890000000240', size: 150, unit: 'g' },
  { id: 'iogurte-vale-170', genericKey: 'iogurte', name: 'Iogurte Natural Vale Verde 170g', brand: 'Vale Verde', ean: '7890000000257', size: 170, unit: 'g' },
  { id: 'pao-forma-trigal', genericKey: 'pao-forma', name: 'Pão de Forma Trigal 500g', brand: 'Trigal', ean: '7890000000264', size: 1, unit: 'un' },
  { id: 'pao-frances-kg', genericKey: 'pao-frances', name: 'Pão Francês (kg)', size: 1, unit: 'kg' },
  { id: 'refri-cola-2', genericKey: 'refrigerante', name: 'Refrigerante Cola Sul 2L', brand: 'Cola Sul', ean: '7890000000271', size: 2, unit: 'L' },
  { id: 'agua-fonte-15', genericKey: 'agua', name: 'Água Mineral Fonte Clara 1,5L', brand: 'Fonte Clara', ean: '7890000000288', size: 1.5, unit: 'L' },
  { id: 'detergente-brilho-500', genericKey: 'detergente', name: 'Detergente Brilho 500ml', brand: 'Brilho', ean: '7890000000295', size: 500, unit: 'ml' },
  { id: 'sabao-brilho-16', genericKey: 'sabao-po', name: 'Sabão em Pó Brilho 1,6kg', brand: 'Brilho', ean: '7890000000301', size: 1.6, unit: 'kg' },
  { id: 'sanitaria-brilho-2', genericKey: 'agua-sanitaria', name: 'Água Sanitária Brilho 2L', brand: 'Brilho', ean: '7890000000318', size: 2, unit: 'L' },
  { id: 'papel-macio-12', genericKey: 'papel-higienico', name: 'Papel Higiênico Macio 12 rolos', brand: 'Macio', ean: '7890000000325', size: 12, unit: 'un' },
  { id: 'papel-macio-4', genericKey: 'papel-higienico', name: 'Papel Higiênico Macio 4 rolos', brand: 'Macio', ean: '7890000000332', size: 4, unit: 'un' },
  { id: 'creme-sorriso-90', genericKey: 'creme-dental', name: 'Creme Dental Sorriso 90g', brand: 'Sorriso', ean: '7890000000349', size: 1, unit: 'un' },
  { id: 'sabonete-flor-1', genericKey: 'sabonete', name: 'Sabonete Flor do Campo 85g', brand: 'Flor do Campo', ean: '7890000000356', size: 1, unit: 'un' },
];

const genericByKey = new Map(GENERICS.map((g) => [g.key, g]));
const productById = new Map(PRODUCTS.map((p) => [p.id, p]));

/**
 * Produtos aprendidos nas notas (NFC-e) do usuário. Registrados pelo
 * NfceProvider quando carrega/atualiza; somam-se ao catálogo base.
 */
let learned: Product[] = [];
let learnedById = new Map<string, Product>();

export function registerLearnedProducts(products: Product[]) {
  learned = products.filter((p) => !productById.has(p.id));
  learnedById = new Map(learned.map((p) => [p.id, p]));
}

export function allProducts(): Product[] {
  return learned.length ? [...PRODUCTS, ...learned] : PRODUCTS;
}

export function getGeneric(key: string): GenericItem | undefined {
  return genericByKey.get(key);
}

export function getProduct(id: string): Product | undefined {
  return productById.get(id) ?? learnedById.get(id);
}

export function productsOfGeneric(key: string): Product[] {
  return allProducts().filter((p) => p.genericKey === key);
}

/** Remove acentos e caixa para busca textual. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export type CatalogHit =
  | { kind: 'generic'; generic: GenericItem }
  | { kind: 'product'; product: Product; generic: GenericItem };

/**
 * Busca no catálogo: genéricos primeiro (o caso comum), depois produtos de marca.
 * Aceita código de barras completo para achar o produto exato.
 */
export function searchCatalog(query: string, limit = 12): CatalogHit[] {
  const q = normalizeText(query);
  if (!q) return [];

  if (/^\d{8,14}$/.test(q)) {
    const byEan = allProducts().find((p) => p.ean === q);
    return byEan ? [{ kind: 'product', product: byEan, generic: genericByKey.get(byEan.genericKey)! }] : [];
  }

  const terms = q.split(/\s+/);
  const matches = (text: string) => {
    const t = normalizeText(text);
    return terms.every((term) => t.includes(term));
  };

  const generics: CatalogHit[] = GENERICS.filter((g) => matches(g.label)).map((generic) => ({
    kind: 'generic',
    generic,
  }));
  const products: CatalogHit[] = allProducts().filter((p) => matches(`${p.name} ${p.brand ?? ''}`)).map(
    (product) => ({ kind: 'product', product, generic: genericByKey.get(product.genericKey)! })
  );

  return [...generics, ...products].slice(0, limit);
}
