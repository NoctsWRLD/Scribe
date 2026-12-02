/** How many cards one note may produce; more is a wall nobody revises. */
export const MAX_AI_CARDS = 15;

export function cardsPrompt(language) {
  return `You write flashcards for a school student from their notes. Write in ${language}. Return ONLY a JSON array, no other text, like [{"q":"question","a":"short answer"}]. Make 5 to ${MAX_AI_CARDS} cards about the most important facts, terms and definitions. One fact per card. Answers under 40 words.`;
}

/**
 * Pull cards out of a model's reply. Models wrap JSON in prose or code fences
 * and sometimes use other key names, so take the first [...] block and keep
 * only entries with both sides; anything unreadable gives an empty list.
 */
export function parseCards(reply) {
  const text = typeof reply === 'string' ? reply : '';
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start < 0 || end <= start) return [];
  let items;
  try {
    items = JSON.parse(text.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      front: String(item?.q ?? item?.question ?? item?.front ?? '').trim().slice(0, 500),
      back: String(item?.a ?? item?.answer ?? item?.back ?? '').trim().slice(0, 1000),
    }))
    .filter((card) => card.front && card.back)
    .slice(0, MAX_AI_CARDS);
}
