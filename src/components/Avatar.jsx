import { safeAvatarUrl } from '../utils/safeUrl';

/** A round picture, or the first letter of the name when there is none. */
export default function Avatar({ name = '', photoURL, size = 32, className = '' }) {
  const src = safeAvatarUrl(photoURL);
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (src) {
    return <img src={src} alt="" width={size} height={size} style={style} className={`shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span style={style} className={`grid shrink-0 place-items-center rounded-full bg-rp-mark font-semibold text-rp-mark-ink ${className}`} aria-hidden="true">
      {name.trim().charAt(0).toLocaleUpperCase() || '?'}
    </span>
  );
}
