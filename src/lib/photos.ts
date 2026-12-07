const MAX_DIM = 1400;

async function draw(file: File, maxDim: number): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Não foi possível abrir a imagem. Use um arquivo JPG ou PNG.');
  }
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Não foi possível processar a imagem.');
    ctx.drawImage(bitmap, 0, 0, width, height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

/** Converte um arquivo de imagem em JPEG, limitando o maior lado a "maxDim" pixels. */
export async function fileToBlob(file: File, maxDim = MAX_DIM): Promise<Blob> {
  const canvas = await draw(file, maxDim);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Não foi possível processar a imagem.'))), 'image/jpeg', 0.86),
  );
}

/** Mesma conversão, em data URL. Usada só quando o aparelho não tem IndexedDB. */
export async function fileToDataUrl(file: File, maxDim = MAX_DIM): Promise<string> {
  const canvas = await draw(file, maxDim);
  return canvas.toDataURL('image/jpeg', 0.86);
}
