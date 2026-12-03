import { MAX_AVATAR_LENGTH } from './safeUrl';

const SIZE = 128;

/**
 * Turn a chosen photo into a small square JPEG data URL (a few KB), so it can
 * live on the profile document without a separate file store. Re-encoding
 * through a canvas also drops anything the original file carried (EXIF, GPS).
 */
/**
 * The source square to cut for a crop: zoom 1 is the largest centred square,
 * x and y (0–1) slide it across whatever is left over.
 */
export function cropSquare(width, height, { zoom = 1, x = 0.5, y = 0.5 } = {}) {
  const side = Math.min(width, height) / zoom;
  return [(width - side) * x, (height - side) * y, side];
}

export async function makeAvatar(file, crop) {
  if (!file?.type?.startsWith('image/')) throw new Error('not-image');
  if (file.size > 10 * 1024 * 1024) throw new Error('too-big');
  const bitmap = await createImageBitmap(file);
  const [sx, sy, side] = cropSquare(bitmap.width, bitmap.height, crop);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext('2d').drawImage(
    bitmap,
    sx, sy, side, side,
    0, 0, SIZE, SIZE,
  );
  bitmap.close?.();
  for (const quality of [0.85, 0.7, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_AVATAR_LENGTH) return url;
  }
  throw new Error('too-big');
}
