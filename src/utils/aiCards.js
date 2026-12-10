/** How many cards one note may produce; more is a wall nobody revises. */
export const MAX_AI_CARDS = 15;

export function cardsPrompt(language, options = {}) {
  const count = Math.max(5, Math.min(MAX_AI_CARDS, Number(options.count) || 10));
  const types = Array.isArray(options.types) && options.types.length ? options.types.join(', ') : 'definition';
  const difficulty = ['easy', 'balanced', 'exam'].includes(options.difficulty) ? options.difficulty : 'balanced';
  return `You write flashcards for a school student from their notes. Write in ${language}. Return ONLY a JSON array, no other text, like [{"q":"question","a":"short answer","kind":"definition","source":"exact note excerpt","difficulty":"medium"}]. Make exactly ${count} cards. Use these card kinds: ${types}. Difficulty: ${difficulty}. Cover important facts, terms, definitions and connections. One fact per card. Answers under 40 words. Add a short exact source excerpt from the notes. Avoid duplicate ideas. Write formulas in plain text (CO2, x^2, a/b), never LaTeX.`;
}

export function hintPrompt(language) {
  return `You are helping a student recall a flashcard answer. Write in ${language}. Give exactly one short clue that points toward the answer without stating it or repeating a defining phrase from it. Do not solve the question. If the card is ambiguous, ask the student to recall the key idea.`;
}

/**
 * The first JSON array in a model's reply. Models wrap JSON in prose or code
 * fences; anything unreadable gives an empty list.
 */
export function jsonArray(reply) {
  const text = typeof reply === 'string' ? reply : '';
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start < 0 || end <= start) return [];
  const body = text.slice(start, end + 1);
  // LaTeX in an answer (\frac, \rightarrow) is not valid JSON: double the stray backslashes and try again.
  for (const candidate of [body, body.replace(/\\(?!["\\/bfnrtu])/g, '\\\\')]) {
    try {
      const items = JSON.parse(candidate);
      return Array.isArray(items) ? items : [];
    } catch {
      // Try the repaired text next.
    }
  }
  return [];
}

/** Pull cards out of a reply; models sometimes use other key names, and entries need both sides. */
export function parseCards(reply) {
  return jsonArray(reply)
    .map((item) => {
      const card = {
        front: String(item?.q ?? item?.question ?? item?.front ?? '').trim().slice(0, 500),
        back: String(item?.a ?? item?.answer ?? item?.back ?? '').trim().slice(0, 1000),
      };
      if (item?.kind) card.kind = String(item.kind).trim().slice(0, 30);
      if (item?.source) card.source = String(item.source).trim().slice(0, 500);
      if (item?.difficulty) card.difficulty = String(item.difficulty).trim().slice(0, 30);
      return card;
    })
    .filter((card) => card.front && card.back)
    .slice(0, MAX_AI_CARDS);
}

export const QUIZ_LENGTH = 8;

export function quizPrompt(language) {
  return `You write a practice test for a school student from their notes. Write in ${language}. Return ONLY a JSON array, no other text, like [{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-sentence explanation"}]. Make ${QUIZ_LENGTH} multiple-choice questions about the most important facts and ideas, each with 4 options and exactly one correct option; "answer" is the index of the correct option. Mix easy and harder questions. Write formulas in plain text (CO2, x^2, a/b), never LaTeX.`;
}

/** Questions with 2–6 options and a valid correct index; anything else is dropped. */
export function parseQuiz(reply) {
  return jsonArray(reply)
    .map((item) => ({
      question: String(item?.q ?? item?.question ?? '').trim().slice(0, 500),
      options: Array.isArray(item?.options) ? item.options.map((option) => String(option).trim().slice(0, 300)).filter(Boolean) : [],
      answer: Number(item?.answer),
      why: String(item?.why ?? item?.explanation ?? '').trim().slice(0, 600),
    }))
    .filter((item) => item.question && item.options.length >= 2 && item.options.length <= 6
      && Number.isInteger(item.answer) && item.answer >= 0 && item.answer < item.options.length)
    .slice(0, QUIZ_LENGTH);
}
