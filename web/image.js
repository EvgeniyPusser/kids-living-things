// Shrinks a photo of a drawing in the browser before upload: at most 1280 px on the long side and 400 KB,
// WebP if the browser can make it, otherwise JPEG. Saves the free database space and the children's data plans.
export const pictureLimit = 400 * 1024;
const qualities = [0.85, 0.75, 0.65, 0.55, 0.5];

export function fitSize(w, h, max = 1280) {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}

export async function compressImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('pictureInvalid');
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error('pictureInvalid'); }
  for (const max of [1280, 960]) {
    const { w, h } = fitSize(bitmap.width, bitmap.height, max);
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.drawImage(bitmap, 0, 0, w, h);
    for (const type of ['image/webp', 'image/jpeg']) {
      for (const quality of qualities) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality));
        if (blob && blob.type === type && blob.size <= pictureLimit) return blob;
      }
    }
  }
  throw new Error('pictureTooLarge');
}
