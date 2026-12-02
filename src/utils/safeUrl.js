/**
 * A URL that came from another user — a chat attachment, a profile photo —
 * is only rendered when it is plain https. Anything else (`javascript:`,
 * `data:`, `http:`) is dropped, so a crafted message can neither run script
 * when clicked nor load mixed content.
 */
export function safeHttpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

const AVATAR_DATA_URL = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const MAX_AVATAR_LENGTH = 40000;

/** A profile picture: https, or the small JPEG/WebP that Scribe itself makes. */
export function safeAvatarUrl(value) {
  if (typeof value === 'string' && value.length <= MAX_AVATAR_LENGTH && AVATAR_DATA_URL.test(value)) return value;
  return safeHttpsUrl(value);
}
