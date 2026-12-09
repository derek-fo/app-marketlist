/** Regras de cadastro/login — mesmas para o modo local e para o backend futuro. */

export const PASSWORD_MIN = 6;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HANDLE_RE = /^@[a-z0-9._]{3,24}$/;

export function validateEmail(value: string): string | undefined {
  if (!value.trim()) return 'Informe seu e-mail.';
  if (!EMAIL_RE.test(value.trim())) return 'E-mail inválido.';
}

export function validatePassword(value: string): string | undefined {
  if (!value) return 'Informe sua senha.';
  if (value.length < PASSWORD_MIN) return `A senha precisa ter ao menos ${PASSWORD_MIN} caracteres.`;
}

export function validateName(value: string): string | undefined {
  const name = value.trim();
  if (!name) return 'Informe seu nome ou codinome.';
  if (name.length < 2) return 'Nome muito curto.';
  if (name.length > 40) return 'Nome com no máximo 40 caracteres.';
}

/** @handle: começa com @, 3–24 caracteres entre letras minúsculas, números, ponto e _. */
export function validateHandle(value: string): string | undefined {
  if (!HANDLE_RE.test(value.trim())) return 'Use @ seguido de 3 a 24 letras minúsculas, números, ponto ou _.';
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '');
}
