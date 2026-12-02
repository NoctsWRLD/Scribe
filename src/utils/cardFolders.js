/**
 * Flashcards as folders: one folder per subject, inside it one subfolder per
 * note the cards were made from. Cards added by hand, and cards whose note
 * was deleted, get their own subfolder at the end.
 */
export function cardFolders(subjects, cards, notes) {
  const noteTitles = new Map(notes.map((note) => [note.id, note.title]));
  return subjects.map((subject) => {
    const own = cards.filter((card) => card.subjectId === subject.id);
    const groups = new Map();
    for (const card of own) {
      const known = card.noteId && noteTitles.has(card.noteId);
      const key = known ? card.noteId : card.noteId ? 'deleted' : 'manual';
      if (!groups.has(key)) groups.set(key, { id: key, kind: known ? 'note' : key, title: known ? noteTitles.get(card.noteId) : null, cards: [] });
      groups.get(key).cards.push(card);
    }
    const order = { note: 0, deleted: 1, manual: 2 };
    const subfolders = [...groups.values()].sort((a, b) => order[a.kind] - order[b.kind] || a.title?.localeCompare(b.title ?? '') || 0);
    return { subject, cards: own, subfolders };
  });
}
