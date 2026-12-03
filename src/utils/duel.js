/** Seconds per question in a duel. */
export const QUESTION_SECONDS = 20;

/** 100 for a right answer plus up to 100 for speed; the Firestore rules cap one answer at 200. */
export function duelPoints(correct, msLeft) {
  if (!correct) return 0;
  const share = Math.min(1, Math.max(0, msLeft / (QUESTION_SECONDS * 1000)));
  return 100 + Math.round(100 * share);
}

/** Players from best to worst; ties go to whoever has answered more, then by name. */
export function ranking(players = {}) {
  return Object.entries(players)
    .map(([uid, entry]) => ({ uid, ...entry }))
    .sort((a, b) => b.score - a.score || b.answered - a.answered || a.name.localeCompare(b.name));
}
