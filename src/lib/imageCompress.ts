export interface CompressedImageResult {
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

function loadImageFromSource(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    img.src = src;
  });
}

function estimateDataUrlStoredBytes(dataUrl: string): number {
  return dataUrl.length;
}

function renderCompressedCanvas(
  img: HTMLImageElement,
  maxDimension: number,
  targetMaxBytes: number,
): { dataUrl: string; mimeType: 'image/webp' | 'image/jpeg'; width: number; height: number } {
  const srcW = img.naturalWidth || img.width || 1024;
  const srcH = img.naturalHeight || img.height || 768;
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const width = Math.max(64, Math.round(srcW * scale));
  const height = Math.max(64, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Navegador sem suporte a compressão de imagem.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Prefer WebP when supported by the browser, otherwise fallback to JPEG
  let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  const probe = canvas.toDataURL('image/webp', 0.8);
  if (!probe.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
  }

  let quality = 0.82;
  let dataUrl = canvas.toDataURL(mimeType, quality);
  while (estimateDataUrlStoredBytes(dataUrl) > targetMaxBytes && quality > 0.42) {
    quality = Number((quality - 0.1).toFixed(2));
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  return { dataUrl, mimeType, width, height };
}

/**
 * Compresses an uploaded File (e.g. up to 1 MB) into a crisp ~180-320 KB WebP/JPEG data URL
 * so reference photos stay lightweight for both Gemini and database storage.
 */
export async function compressImageFile(
  file: File,
  opts: { maxInputBytes: number; maxDimension?: number; targetMaxBytes?: number },
): Promise<CompressedImageResult> {
  if (!file.type || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
    throw new Error('Formato não suportado. Use uma foto JPG, PNG ou WebP.');
  }
  if (file.size > opts.maxInputBytes) {
    const maxKb = Math.round(opts.maxInputBytes / 1024);
    const label = maxKb >= 1024 ? `${(maxKb / 1024).toFixed(1).replace('.0', '')} MB` : `${maxKb} KB`;
    throw new Error(`A imagem excede o limite de ${label}. Escolha uma foto mais leve.`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromSource(objectUrl);
    const result = renderCompressedCanvas(
      img,
      opts.maxDimension ?? 1280,
      opts.targetMaxBytes ?? 340 * 1024,
    );
    return {
      ...result,
      originalBytes: file.size,
      compressedBytes: estimateDataUrlStoredBytes(result.dataUrl),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Compresses an AI-generated PNG data URL into a crisp ~220-350 KB WebP/JPEG data URL
 * for long-term database storage while keeping full quality for instant download.
 */
export async function compressImageDataUrlForStorage(
  sourceDataUrl: string,
  opts?: { maxDimension?: number; targetMaxBytes?: number },
): Promise<CompressedImageResult> {
  const img = await loadImageFromSource(sourceDataUrl);
  const result = renderCompressedCanvas(
    img,
    opts?.maxDimension ?? 1280,
    opts?.targetMaxBytes ?? 340 * 1024,
  );
  return {
    ...result,
    originalBytes: sourceDataUrl.length,
    compressedBytes: estimateDataUrlStoredBytes(result.dataUrl),
  };
}
