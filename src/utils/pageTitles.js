/** Page titles for the signed-in app, keyed by route. */
export const PAGE_TITLES = {
  '/dashboard': 'Domov',
  '/tasks': 'Naloge',
  '/subjects': 'Predmeti',
  '/exams': 'Preverjanja',
  '/plan': 'Načrt',
  '/classes': 'Razred',
  '/duels': 'Dvoboj',
  '/grades': 'Ocene',
  '/flashcards': 'Kartice',
  '/schedule': 'Koledar',
  '/timetable': 'Urnik',
  '/notes': 'Zapiski',
  '/assistant': 'Asistent',
  '/chat': 'Klepet',
  '/friends': 'Prijatelji',
  '/profile': 'Moj profil',
  '/settings': 'Nastavitve',
};

export function getPageTitle(pathname) {
  return PAGE_TITLES[pathname] || 'Scribe';
}
