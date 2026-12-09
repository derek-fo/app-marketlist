import { Platform } from 'react-native';
import { NfceError, type QrInfo } from '@/domain/nfce/chave';
import { buildDemoNfceHtml, isDemoChave } from '@/domain/nfce/demo';
import { parseNfceHtml, type ParsedNfce } from '@/domain/nfce/parse';
import { svrsUrl } from './sefaz';

/**
 * Busca e lê a nota na SEFAZ-RS.
 * - Nativo (Android/iOS): direto no portal SVRS (RN não aplica CORS).
 * - Web: pela rota de API do próprio app (/api/nfce), que faz a ponte.
 * - Nota de demonstração: gerada localmente, sem rede.
 */
export async function fetchNfce(qr: QrInfo): Promise<ParsedNfce> {
  if (isDemoChave(qr.chave)) return parseNfceHtml(buildDemoNfceHtml());

  const url = Platform.OS === 'web' ? `/api/nfce?p=${encodeURIComponent(qr.p)}` : svrsUrl(qr.p);
  let html: string;
  // Timeout manual (AbortSignal.timeout não existe em todos os motores JS).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    html = await res.text();
    if (!res.ok) {
      let message = `Falha na consulta (${res.status}).`;
      try {
        message = JSON.parse(html).error ?? message;
      } catch {
        // resposta não-JSON
      }
      throw new NfceError(message, 'network');
    }
  } catch (err) {
    if (err instanceof NfceError) throw err;
    throw new NfceError('Sem conexão com a SEFAZ-RS. Verifique a internet e tente de novo.', 'network');
  } finally {
    clearTimeout(timer);
  }
  return parseNfceHtml(html);
}
