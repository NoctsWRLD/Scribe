/** How many cards one note may produce; more is a wall nobody revises. */
export const MAX_AI_CARDS = 15;

export function cardsPrompt(language, options = {}) {
  const count = Math.max(1, Math.min(MAX_AI_CARDS, Number(options.count) || 10));
  const types = Array.isArray(options.types) && options.types.length ? options.types.join(', ') : 'definition';
  const difficulty = ['easy', 'balanced', 'exam'].includes(options.difficulty) ? options.difficulty : 'balanced';
  return `You write flashcards for a school student from their notes. Write in ${language}. Return ONLY a JSON array, no other text, like [{"q":"question","a":"short answer","kind":"definition","source":"exact note excerpt","difficulty":"medium"}]. Make exactly ${count} cards. Use these card kinds: ${types}. Difficulty: ${difficulty}. Cover important facts, terms, definitions and connections. One fact per card. Answers under 40 words. Add a short exact source excerpt from the notes. Do not test the same fact more than once, even with different wording. Write formulas in plain text (CO2, x^2, a/b), never LaTeX.`;
}

function normalizeText(text) {
  return text.normalize('NFKC').replace(/\s+/g, ' ').trim();
}

function normalizeQuestion(text) {
  return text.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();
}

/** Keep only cards with a verifiable source quote and one copy of each question. */
export function validateGeneratedCards(cards, source) {
  const normalizedSource = normalizeText(source);
  const seenQuestions = new Set();
  const seenConcepts = new Set();
  let unsupported = 0;
  let duplicates = 0;
  const valid = [];

  for (const card of cards) {
    const citation = normalizeText(card.source || '');
    if (citation.length < 12 || !normalizedSource.includes(citation)) {
      unsupported += 1;
      continue;
    }
    const question = normalizeQuestion(card.front);
    const concept = `${normalizeText(card.source).toLowerCase()}\u0000${normalizeQuestion(card.back)}`;
    if (seenQuestions.has(question) || seenConcepts.has(concept)) {
      duplicates += 1;
      continue;
    }
    seenQuestions.add(question);
    seenConcepts.add(concept);
    valid.push(card);
  }
  return { cards: valid, unsupported, duplicates };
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

export function adaptiveQuizDifficulty(attempts, subjectId) {
  const recent = attempts
    .filter((attempt) => attempt.subjectId === subjectId && attempt.total > 0)
    .slice(0, 3);
  if (!recent.length) return 'balanced';
  const accuracy = recent.reduce((sum, attempt) => sum + attempt.score / attempt.total, 0) / recent.length;
  if (accuracy < 0.55) return 'guided';
  if (accuracy >= 0.85) return 'challenging';
  return 'balanced';
}

export function quizPrompt(language, difficulty = 'balanced', focusQuestions = []) {
  const level = ['guided', 'balanced', 'challenging'].includes(difficulty) ? difficulty : 'balanced';
  const difficultyRule = level === 'guided'
    ? 'Start with foundational questions and clear wording; build confidence before applying concepts.'
    : level === 'challenging'
      ? 'Use more application and comparison questions; avoid testing the same fact with simple recall.'
      : 'Mix direct recall and application questions.';
  const focus = focusQuestions.length
    ? ` Give extra attention to these concepts from recent mistakes, while writing new questions: ${focusQuestions.slice(0, 5).map((question) => `"${String(question).slice(0, 160)}"`).join('; ')}.`
    : '';
  return `You write a practice test for a school student from their notes. Write in ${language}. Return ONLY a JSON array, no other text, like [{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-sentence explanation"}]. Make ${QUIZ_LENGTH} multiple-choice questions about the most important facts and ideas, each with 4 options and exactly one correct option; "answer" is the index of the correct option. ${difficultyRule}${focus} Write formulas in plain text (CO2, x^2, a/b), never LaTeX.`;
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
