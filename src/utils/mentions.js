/**
 * @mentions in chat, Discord-style: typing "@" offers names, the chosen name
 * is written into the text as "@Name", and the message carries the uids of
 * everyone whose "@Name" is still in it when it is sent.
 */

/** The "@que" being typed right before the caret, or null. */
export function mentionQuery(text, caret) {
  const before = text.slice(0, caret);
  const match = before.match(/(^|\s)@([\p{L}\p{N}._-]{0,30})$/u);
  return match ? { query: match[2], start: before.length - match[2].length - 1 } : null;
}

/** People whose name (or any word of it) starts with the query. */
export function suggestPeople(people, query, limit = 6) {
  const q = query.toLocaleLowerCase('sl');
  return people
    .filter((person) => person.name && person.name.toLocaleLowerCase('sl').split(/\s+/).some((word) => word.startsWith(q)))
    .slice(0, limit);
}

/** Replace the "@que" at `start`…`caret` with "@Name " and return the new text and caret. */
export function insertMention(text, start, caret, name) {
  const inserted = `@${name} `;
  return { text: text.slice(0, start) + inserted + text.slice(caret), caret: start + inserted.length };
}

function escape(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The uids of the people whose "@Name" appears in the text (at most 10). */
export function mentionedUids(text, people) {
  const lower = text.toLocaleLowerCase('sl');
  return [...new Set(people
    .filter((person) => person.name && new RegExp(`(^|\\s)@${escape(person.name.toLocaleLowerCase('sl'))}(?=$|[\\s.,!?:;])`, 'u').test(lower))
    .map((person) => person.uid))].slice(0, 10);
}

/** Split a message into plain text and "@Name" parts for the given names, longest names first. */
export function splitMentions(text, names) {
  const unique = [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!unique.length || !text.includes('@')) return [{ text, mention: false }];
  const pattern = new RegExp(`@(?:${unique.map(escape).join('|')})(?=$|[\\s.,!?:;])`, 'giu');
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), mention: false });
    parts.push({ text: match[0], mention: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), mention: false });
  return parts;
}
