export interface CompressedImageResult {
  mimeType: 'image/webp' | 'image/jpeg';
  dataBase64: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

function loadFileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode selected image'));
    };
    img.src = objectUrl;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const b64 = dataUrl.split(',')[1] || '';
  return Math.floor((b64.length * 3) / 4);
}

/**
 * Automatically resizes and compresses high-resolution phone camera photos
 * (e.g. Samsung Galaxy S23 Ultra 4-12 MB photos) to ~40-110 KB WebP before upload.
 */
export async function compressMobileImage(
  file: File,
  maxDimension = 1000
): Promise<CompressedImageResult> {
  const img = await loadFileToImage(file);

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW > maxDimension || targetH > maxDimension) {
    const scale = maxDimension / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported on this device');

  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Prefer WebP; fall back to JPEG if browser cannot encode WebP
  let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  let quality = 0.82;
  let dataUrl = canvas.toDataURL(mimeType, quality);

  if (!dataUrl.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  // Step down quality gently if still above 420 KB so Firestore storage stays lean
  while (estimateBase64Bytes(dataUrl) > 420 * 1024 && quality > 0.45) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  const cleanBase64 = dataUrl.split(',')[1] || '';
  return {
    mimeType,
    dataBase64: cleanBase64,
    originalBytes: file.size,
    compressedBytes: estimateBase64Bytes(dataUrl),
    width: targetW,
    height: targetH,
  };
}
