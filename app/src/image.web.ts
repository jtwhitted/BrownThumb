// Browser version of image.ts: resizes photos with a canvas instead of expo-image-manipulator.

function load(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the photograph.'));
    img.src = uri;
  });
}

/** Resizes a photo to at most `width` pixels wide and returns it as a JPEG data URL. */
export async function toDataUrlJpeg(uri: string, width: number, quality = 0.8): Promise<string> {
  const img = await load(uri);
  const scale = Math.min(1, width / img.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the photograph.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/** Same contract as the native version: a base64 JPEG with no "data:" prefix. */
export async function toBase64Jpeg(uri: string, width: number, compress = 0.8): Promise<string> {
  const dataUrl = await toDataUrlJpeg(uri, width, compress);
  const base64 = dataUrl.split(',')[1];
  if (!base64) throw new Error('Could not prepare the photograph.');
  return base64;
}
