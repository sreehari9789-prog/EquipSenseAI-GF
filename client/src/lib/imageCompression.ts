/**
 * Compress large PNG/JPG/WEBP images client-side on a canvas before multipart upload.
 * Falls back cleanly to the original File when Canvas is unavailable (e.g. unit tests)
 * or if the compressed output is larger than the input.
 */
export async function compressImageFile(file: File, maxDimension = 1440, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/') || typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }

  // Validate extension / MIME before processing
  const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
  if (!allowedMimes.has(file.type.toLowerCase())) {
    throw new Error(`Unsupported image format "${file.type}". Use PNG, JPG, JPEG, or WEBP.`);
  }

  // Skip small files (< 350 KB)
  if (file.size <= 350 * 1024) {
    return file;
  }

  return new Promise(resolve => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outType = file.type === 'image/png' ? 'image/jpeg' : file.type;
        canvas.toBlob(
          blob => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const cleanBase = file.name.replace(/\.[^.]+$/, '');
            const ext = outType === 'image/webp' ? '.webp' : '.jpg';
            resolve(new File([blob], `${cleanBase}${ext}`, { type: outType, lastModified: Date.now() }));
          },
          outType,
          quality,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}
