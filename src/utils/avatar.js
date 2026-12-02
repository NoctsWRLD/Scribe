import { MAX_AVATAR_LENGTH } from './safeUrl';

const SIZE = 128;

/**
 * Turn a chosen photo into a small square JPEG data URL (a few KB), so it can
 * live on the profile document without a separate file store. Re-encoding
 * through a canvas also drops anything the original file carried (EXIF, GPS).
 */
export async function makeAvatar(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('not-image');
  if (file.size > 10 * 1024 * 1024) throw new Error('too-big');
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext('2d').drawImage(
    bitmap,
    (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
    0, 0, SIZE, SIZE,
  );
  bitmap.close?.();
  for (const quality of [0.85, 0.7, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_AVATAR_LENGTH) return url;
  }
  throw new Error('too-big');
}
