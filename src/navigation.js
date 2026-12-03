/** One source of truth for the signed-in app's sidebar destinations. */
export const PRIMARY_LINKS = [
  { to: '/dashboard', label: 'Domov', icon: 'home' },
  { to: '/tasks', label: 'Naloge', icon: 'task' },
];

/**
 * The sidebar folders. Only one is open at a time, so the list never grows
 * past the screen; the folder of the current page opens by itself.
 */
export const NAV_GROUPS = [
  {
    id: 'plan',
    label: 'Načrtovanje',
    links: [
      { to: '/plan', label: 'Načrt', icon: 'route' },
      { to: '/schedule', label: 'Koledar', icon: 'calendar' },
      { to: '/exams', label: 'Preverjanja', icon: 'exam' },
    ],
  },
  {
    id: 'study',
    label: 'Učenje',
    links: [
      { to: '/flashcards', label: 'Kartice', icon: 'card' },
      { to: '/notes', label: 'Zapiski', icon: 'note' },
      { to: '/assistant', label: 'Asistent', icon: 'spark' },
    ],
  },
  {
    id: 'school',
    label: 'Šola',
    links: [
      { to: '/subjects', label: 'Predmeti', icon: 'book' },
      { to: '/timetable', label: 'Urnik', icon: 'clock' },
      { to: '/grades', label: 'Ocene', icon: 'grade' },
    ],
  },
  {
    id: 'together',
    label: 'Skupaj',
    links: [
      { to: '/classes', label: 'Razred', icon: 'school' },
      { to: '/duels', label: 'Dvoboj', icon: 'bolt' },
      { to: '/chat', label: 'Klepet', icon: 'chat' },
      { to: '/friends', label: 'Prijatelji', icon: 'users' },
    ],
  },
];

/** Pages that only make sense once the student has a subject. */
export const NEEDS_SUBJECT = ['/tasks', '/plan', '/exams', '/flashcards', '/grades'];

export const ACCOUNT_LINKS = [
  { to: '/profile', label: 'Moj profil', icon: 'user' },
  { to: '/settings', label: 'Nastavitve', icon: 'gear' },
];

export function isPathActive(pathname, to) {
  if (to === '/dashboard') return pathname === '/dashboard';
  return pathname === to || pathname.startsWith(`${to}/`);
}
