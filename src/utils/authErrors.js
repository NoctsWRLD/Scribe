/**
 * Firebase reports what went wrong; the interface says what to do next.
 * Every message names the next step, and none of them blame the student.
 */
const MESSAGES = {
  'auth/wrong-password': 'Geslo ni pravilno. Vpiši geslo za svoj račun.',
  'auth/invalid-credential': 'Geslo ni pravilno. Vpiši geslo za svoj račun.',
  'auth/user-mismatch': 'Ta račun je prijavljen z drugačnim geslom.',
  'auth/weak-password': 'Geslo ne izpolnjuje vseh pravil.',
  'auth/invalid-email': 'E-poštni naslov ni veljaven. Preveri, ali vsebuje @ in domeno.',
  'auth/email-already-in-use': 'Ta e-poštni naslov je že zaseden.',
  'auth/requires-recent-login': 'Zaradi varnosti se moraš znova prijaviti in nato poskusiti še enkrat.',
  'auth/too-many-requests': 'Preveč poskusov zaporedoma. Počakaj minuto in poskusi znova.',
  'auth/network-request-failed': 'Povezava ni uspela. Preveri internet in poskusi znova.',
  'auth/missing-password': 'Vpiši geslo.',
  'auth/user-disabled': 'Ta račun je onemogočen. Obrni se na upravnika.',
  'permission-denied': 'Ta zbirka ni dovoljena. Poskusi znova ali se odjavi in prijavi.',
  'app/account-delete-messages': 'Nekaterih sporočil ni bilo mogoče izbrisati, zato račun še ni izbrisan. Poskusi znova.',
  'app/account-delete-no-password': 'Za brisanje računa vpiši geslo.',
};

export function authErrorMessage(error) {
  if (!error) return 'Nekaj je šlo narobe. Poskusi znova.';
  const code = error.code || '';
  if (MESSAGES[code]) return MESSAGES[code];
  if (code === 'auth/invalid-email') return MESSAGES['auth/invalid-email'];
  if (code === 'auth/user-not-found') return 'Ta račun ne obstaja.';
  return 'Nekaj je šlo narobe. Poskusi znova.';
}

/** Google sign-in errors. `null` means the student closed the window on purpose. */
export function googleErrorMessage(error) {
  const code = error?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  if (code === 'auth/popup-blocked') return 'Brskalnik je zaprl okno za prijavo. Dovoli pojavna okna in poskusi znova.';
  if (code === 'auth/operation-not-allowed') return 'Prijava z Googlom še ni vklopljena.';
  if (code === 'auth/account-exists-with-different-credential') return 'Za ta e-poštni naslov že obstaja račun z geslom. Prijavi se z geslom.';
  if (code === 'auth/network-request-failed') return 'Povezava ni uspela. Preveri internet in poskusi znova.';
  return 'Prijava z Googlom ni uspela. Poskusi znova.';
}
