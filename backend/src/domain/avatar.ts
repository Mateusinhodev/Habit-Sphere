/** Tamanho máximo da foto de avatar (data URL em texto). O navegador reduz a foto para 256 px, então ~30 kB é o normal. */
export const MAX_PHOTO_CHARS = 100_000;

const PREFIX = /^data:image\/(jpeg|png|webp);base64,/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Confere os primeiros bytes (assinatura do arquivo) para o conteúdo bater com o tipo declarado. */
function signatureMatches(type: string, bytes: Buffer): boolean {
  if (type === 'jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
}

/** Devolve um motivo em português se a foto não serve, ou null se estiver tudo certo. Só aceita JPEG, PNG e WebP (nunca SVG). */
export function photoProblem(dataUrl: string): string | null {
  if (dataUrl.length > MAX_PHOTO_CHARS) return 'A foto é grande demais. Escolha outra imagem.';
  const m = PREFIX.exec(dataUrl);
  if (!m) return 'Formato de imagem não aceito. Use JPEG, PNG ou WebP.';
  const body = dataUrl.slice(m[0].length);
  if (!BASE64.test(body)) return 'Imagem inválida.';
  if (!signatureMatches(m[1], Buffer.from(body.slice(0, 32), 'base64'))) return 'O arquivo não é uma imagem do tipo informado.';
  return null;
}
