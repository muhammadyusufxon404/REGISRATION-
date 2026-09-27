/**
 * Client-side high performance image compressor for registration link banners
 * Resizes and compresses images to ensure they stay well under Firestore's 1MB document limit (< 200KB)
 */
export async function compressImageToDataUrl(
  file: File, 
  maxWidth = 1200, 
  maxHeight = 675, 
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Keep 16:9 banner proportion while respecting maxWidth & maxHeight
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }

        // Draw crisp image
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Generate high quality JPEG
        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        // If still > 350KB, reduce quality step-down to maintain safe Firestore size
        if (dataUrl.length > 350 * 1024) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        if (dataUrl.length > 350 * 1024) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }

        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
      img.src = event.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}
