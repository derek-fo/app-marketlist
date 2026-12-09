/**
 * Endereço oficial de consulta da NFC-e do RS (portal SVRS). O QR Code aponta
 * para www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx, que só redireciona para cá.
 * Página HTML pública, sem captcha; não envia CORS (navegador precisa da rota de API).
 */
export const SVRS_QRCODE_URL = 'https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce';

/** Só aceita p= de NFC-e: chave de 44 posições + campos do QR (sem abrir proxy genérico). */
export const P_PARAM_RE = /^[0-9]{6}[A-Z0-9]{12}[0-9]{26}(\|[0-9A-Za-z.]{1,64}){0,8}$/;

export function svrsUrl(p: string): string {
  return `${SVRS_QRCODE_URL}?p=${p}`;
}
