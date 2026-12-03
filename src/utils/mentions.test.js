import { describe, expect, it } from 'vitest';
import { insertMention, mentionQuery, mentionedUids, splitMentions, suggestPeople } from './mentions';

const people = [{ uid: 'a', name: 'Ana Novak' }, { uid: 'b', name: 'Bor' }, { uid: 'c', name: 'Čarli Kos' }];

describe('mentions', () => {
  it('finds the @query before the caret', () => {
    expect(mentionQuery('hej @an', 7)).toEqual({ query: 'an', start: 4 });
    expect(mentionQuery('@', 1)).toEqual({ query: '', start: 0 });
    expect(mentionQuery('mail@x', 6)).toBe(null);
    expect(mentionQuery('hej @an kaj', 11)).toBe(null);
  });

  it('suggests by any word, with Slovenian letters', () => {
    expect(suggestPeople(people, 'no').map((p) => p.uid)).toEqual(['a']);
    expect(suggestPeople(people, 'č').map((p) => p.uid)).toEqual(['c']);
    expect(suggestPeople(people, '').length).toBe(3);
  });

  it('inserts the name and moves the caret after it', () => {
    expect(insertMention('hej @an', 4, 7, 'Ana Novak')).toEqual({ text: 'hej @Ana Novak ', caret: 15 });
  });

  it('collects mentioned uids still present in the text', () => {
    expect(mentionedUids('@Ana Novak, a ti @bor?', people)).toEqual(['a', 'b']);
    expect(mentionedUids('ana@bor.si', people)).toEqual([]);
  });

  it('splits text into plain and mention parts', () => {
    expect(splitMentions('hej @Ana Novak!', ['Ana Novak', 'Ana'])).toEqual([
      { text: 'hej ', mention: false },
      { text: '@Ana Novak', mention: true },
      { text: '!', mention: false },
    ]);
    expect(splitMentions('brez', ['Ana'])).toEqual([{ text: 'brez', mention: false }]);
  });
});
