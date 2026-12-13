const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function prepareImage(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, or WebP photo.');
  }
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose an image smaller than 12 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let quality = 0.84;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  while (dataUrl.length * 0.75 > MAX_IMAGE_BYTES && quality > 0.42) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/webp', quality);
  }
  if (dataUrl.length * 0.75 > MAX_IMAGE_BYTES) throw new Error('That photo is too large after compression. Choose another image.');
  return dataUrl;
}
