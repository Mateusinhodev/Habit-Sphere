/** Foto do avatar: o navegador recorta um quadrado central, reduz para 256 px e gera um JPEG pequeno antes de enviar. */
export const PHOTO_SIZE = 256;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
/** Limite de texto do data URL; o servidor aceita até 100 mil caracteres. */
export const MAX_PHOTO_CHARS = 70_000;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Quadrado central da imagem, na unidade da própria imagem. */
export function squareCrop(width: number, height: number): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height);
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 2), side };
}

/** Lê o arquivo e devolve o data URL (JPEG) pronto para enviar. Lança Error com a mensagem para o usuário. */
export async function photoFromFile(file: File): Promise<string> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('Use uma imagem JPEG, PNG ou WebP.');
  if (file.size > MAX_FILE_BYTES) throw new Error('A imagem é grande demais. O máximo é 15 MB.');
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); // respeita a rotação da câmera
  } catch {
    throw new Error('Não foi possível ler essa imagem. Tente outra.');
  }
  const { sx, sy, side } = squareCrop(bmp.width, bmp.height);
  const size = Math.min(PHOTO_SIZE, side);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Seu navegador não conseguiu preparar a imagem.');
  ctx.fillStyle = '#ffffff'; // PNG com transparência vira fundo branco, já que o resultado é JPEG
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, sx, sy, side, side, 0, 0, size, size);
  bmp.close();
  for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_PHOTO_CHARS) return url;
  }
  throw new Error('Não foi possível reduzir essa imagem. Tente outra.');
}
