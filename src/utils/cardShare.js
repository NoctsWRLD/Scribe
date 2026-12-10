export function cardCsv(cards) {
  const cell = (value) => `"${String(value ?? '').replaceAll('"', '""').replaceAll(/\r?\n/g, ' ')}"`;
  return ['Question,Answer', ...cards.map((card) => `${cell(card.front)},${cell(card.back)}`)].join('\r\n');
}

export function parseSharedCards(text) {
  try {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data.flashcards;
    if (!Array.isArray(list)) return [];
    return list
      .map((card) => ({ front: String(card.front || card.q || '').trim(), back: String(card.back || card.a || '').trim() }))
      .filter((card) => card.front && card.back)
      .slice(0, 500);
  } catch {
    return [];
  }
}
