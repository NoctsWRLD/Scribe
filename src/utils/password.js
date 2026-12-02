/**
 * The password rule, in one place.
 *
 * At least 8 characters with a lower-case letter, a capital and a digit. The
 * same check runs on registration and on a password change. Firebase's own
 * minimum is 6 characters and cannot be raised from the client — set the same
 * policy in the Firebase console too (Authentication → Settings → Password
 * policy), or a determined caller can still create a weaker account via the API.
 */
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 256;

/** Each rule with its Slovenian label (a translation key). */
export const PASSWORD_RULES = [
  { id: 'length', label: 'Vsaj 8 znakov', test: (value) => value.length >= MIN_PASSWORD_LENGTH },
  { id: 'lower', label: 'Mala črka', test: (value) => /\p{Ll}/u.test(value) },
  { id: 'upper', label: 'Velika črka', test: (value) => /\p{Lu}/u.test(value) },
  { id: 'digit', label: 'Številka', test: (value) => /\d/.test(value) },
];

export function passwordChecks(password) {
  const value = typeof password === 'string' ? password : '';
  return PASSWORD_RULES.map((rule) => ({ ...rule, ok: rule.test(value) }));
}

export function validatePassword(password) {
  const value = typeof password === 'string' ? password : '';
  if (value.length > MAX_PASSWORD_LENGTH) return { ok: false, reason: 'long' };
  const failed = passwordChecks(value).find((check) => !check.ok);
  return failed ? { ok: false, reason: failed.id } : { ok: true, reason: null };
}
