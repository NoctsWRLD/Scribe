import { addDaysToDateKey } from './dates';

/** Days until the next review after 1, 2, 3 … right answers in a row. */
export const INTERVALS = [1, 3, 7, 14, 30, 60];

/** A card with no review date yet (new, or from before the schedule) is due now. */
export function isDue(card, today) {
  return !card.due || card.due <= today;
}

/** Due cards, the longest-waiting first. */
export function dueCards(cards, today) {
  return cards.filter((card) => isDue(card, today)).sort((a, b) => (a.due || '').localeCompare(b.due || ''));
}

/** The fields to save after an answer: right moves the card up a box, wrong sends it back to tomorrow. */
export function nextReview(card, known, today) {
  if (known === false || known === 'again') return { known: false, box: 0, due: addDaysToDateKey(today, 1), lastReviewed: today };
  const boxOffset = known === 'easy' ? 2 : known === 'hard' ? 0 : 1;
  const box = known === true
    ? Math.min((card.box || 0) + 1, INTERVALS.length)
    : Math.min(Math.max((card.box || 0) + boxOffset, 1), INTERVALS.length);
  return { known: known !== 'hard' && known !== 'again', box, due: addDaysToDateKey(today, INTERVALS[box - 1]), lastReviewed: today };
}

function normalize(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = row;
  }
  return previous[b.length];
}

/**
 * Compare a typed answer with the card. Small typos, case, accents and
 * punctuation do not count. Long answers can be said in many ways, so for
 * those the student judges (null).
 */
export function checkAnswer(typed, answer) {
  const given = normalize(typed);
  const wanted = normalize(answer);
  if (!given) return false;
  if (wanted.length > 60) return null;
  return distance(given, wanted) <= Math.floor(wanted.length * 0.2);
}
