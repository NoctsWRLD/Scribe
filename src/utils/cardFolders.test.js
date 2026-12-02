import { describe, expect, it } from 'vitest';
import { cardFolders } from './cardFolders';

describe('cardFolders', () => {
  it('puts cards under their subject, then under the note they came from', () => {
    const subjects = [{ id: 'bio' }, { id: 'mat' }];
    const notes = [{ id: 'n1', title: 'Celica' }, { id: 'n2', title: 'ATP' }];
    const cards = [
      { id: 'a', subjectId: 'bio', noteId: 'n1' },
      { id: 'b', subjectId: 'bio' },
      { id: 'c', subjectId: 'bio', noteId: 'n2' },
      { id: 'd', subjectId: 'bio', noteId: 'gone' },
      { id: 'e', subjectId: 'bio', noteId: 'n1' },
      { id: 'f', subjectId: 'mat' },
    ];
    const [bio, mat] = cardFolders(subjects, cards, notes);
    expect(bio.cards).toHaveLength(5);
    expect(bio.subfolders.map((group) => [group.kind, group.title, group.cards.map((card) => card.id)])).toEqual([
      ['note', 'ATP', ['c']],
      ['note', 'Celica', ['a', 'e']],
      ['deleted', null, ['d']],
      ['manual', null, ['b']],
    ]);
    expect(mat.subfolders).toEqual([{ id: 'manual', kind: 'manual', title: null, cards: [cards[5]] }]);
  });
});
