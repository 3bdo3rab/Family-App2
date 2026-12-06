export interface CompressImageOptions {
  maxDim?: number;
  maxBytes?: number;
}

/**
 * Compresses an uploaded image File into a compact JPEG Data URL so it fits
 * comfortably inside both localStorage and Firestore domain documents.
 */
export function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<string> {
  const maxDim = options.maxDim ?? 640;
  const maxBytes = options.maxBytes ?? 65000;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const rawUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }

        let currentWidth = width;
        let currentHeight = height;
        let result = rawUrl;

        for (const quality of [0.72, 0.55, 0.42, 0.3]) {
          canvas.width = currentWidth;
          canvas.height = currentHeight;
          ctx.clearRect(0, 0, currentWidth, currentHeight);
          ctx.drawImage(img, 0, 0, currentWidth, currentHeight);
          result = canvas.toDataURL('image/jpeg', quality);
          if (result.length <= maxBytes) {
            break;
          }
          currentWidth = Math.max(120, Math.round(currentWidth * 0.8));
          currentHeight = Math.max(120, Math.round(currentHeight * 0.8));
        }

        resolve(result);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
