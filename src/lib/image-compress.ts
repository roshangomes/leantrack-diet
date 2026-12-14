/**
 * Resize and compress browser images to a lightweight JPEG data URL
 * so mobile camera photos stay well below serverless request limits.
 */
export async function fileToCompressedDataUrl(
  file: File,
  maxDimension = 1024,
  quality = 0.82
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    return await readAsDataUrl(file);
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImage(objectUrl);
      const scale = Math.min(
        1,
        maxDimension / Math.max(img.width || 1, img.height || 1)
      );
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return await readAsDataUrl(file);
      }
      ctx.drawImage(img, 0, 0, width, height);
      return canvas.toDataURL("image/jpeg", quality);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return await readAsDataUrl(file);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file"));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
