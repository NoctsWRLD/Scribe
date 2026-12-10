/**
 * Behavioural check of `firestore.rules` against the Firestore emulator.
 *
 * `npm test` stays fast and offline, so the rules are not part of it: this
 * script is the separate, slower check. It seeds two accounts as admin, then
 * makes the requests a hostile client would make and asserts the answer.
 *
 *   npm run rules:check
 *
 * Needs Java and the Firestore emulator (downloaded on first run by
 * `firebase-tools`). Nothing here touches a real project: the emulator uses the
 * `demo-scribe` project id, which is local only.
 */
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  console.error('This script is meant to run inside `firebase emulators:exec`. Use `npm run rules:check`.');
  process.exit(1);
}

const base = `http://${host}/v1/projects/demo-scribe/databases/(default)/documents`;
const documentRoot = 'projects/demo-scribe/databases/(default)/documents';

/** An unsigned token is enough: the emulator does not verify signatures. */
function token(uid) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, iat: now, exp: now + 3600 })}.`;
}

async function call(method, path, { uid, body, mask } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (uid === 'admin') headers.Authorization = 'Bearer owner';
  else if (uid) headers.Authorization = `Bearer ${token(uid)}`;

  const query = mask ? `?${mask.map((field) => `updateMask.fieldPaths=${field}`).join('&')}` : '';
  const response = await fetch(`${base}${path}${query}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, text: await response.text() };
}

async function commit(uid, writes) {
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` };
  const response = await fetch(`${base}:commit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ writes }),
  });
  return { status: response.status, text: await response.text() };
}

const results = [];
function check(name, actual, expected, detail = '') {
  const passed = actual === expected;
  results.push(`${passed ? 'PASS' : 'FAIL'}  ${name} — got ${actual}, expected ${expected}${passed || !detail ? '' : `; ${detail}`}`);
}

const string = (value) => ({ stringValue: value });
const timestamp = new Date().toISOString();

// A request with no token must be refused. If it is not, the emulator is
// running without the rules file and every check below would pass for the
// wrong reason.
const anonymous = await call('GET', '/users/nobody');
if (anonymous.status !== 403) {
  console.error(
    `Refusing to report: an unauthenticated read answered ${anonymous.status} instead of 403.\n`
    + 'The emulator is not running firestore.rules — check "firestore.rules" in firebase.emulator.json.',
  );
  process.exit(1);
}

function account(uid, code) {
  return {
    fields: {
      displayName: string(uid),
      email: string(`${uid}@example.com`),
      school: string('Gimnazija'),
      photoURL: string(''),
      createdAt: { timestampValue: timestamp },
      ...(code ? { friendCode: string(code) } : {}),
    },
  };
}

// ── Seed: two accounts, and one code already owned by the second ─────────────
await call('PATCH', '/users/A', { uid: 'admin', body: account('A', 'AAAAAA') });
await call('PATCH', '/users/B', { uid: 'admin', body: account('B', 'BBBBBB') });
for (const uid of ['A', 'B']) {
  await call('PATCH', `/publicProfiles/${uid}`, {
    uid: 'admin',
    body: { fields: { displayName: string(uid), searchName: string(uid.toLowerCase()), photoURL: string(''), createdAt: { timestampValue: timestamp } } },
  });
}
for (const [code, uid] of [['AAAAAA', 'A'], ['BBBBBB', 'B']]) {
  await call('PATCH', `/userCodes/${code}`, {
    uid: 'admin',
    body: { fields: { uid: string(uid), createdAt: { timestampValue: timestamp } } },
  });
}
for (const uid of ['A', 'B']) {
  await call('PATCH', `/subjects/subject${uid}`, {
    uid: 'admin',
    body: {
      fields: {
        name: string('Biology'),
        colorIndex: { integerValue: '0' },
        uid: string(uid),
        createdAt: { timestampValue: timestamp },
      },
    },
  });
}
await call('PATCH', '/classes/ABC234', {
  uid: 'admin',
  body: {
    fields: {
      name: string('8.b'),
      ownerUid: string('A'),
      members: { arrayValue: { values: [string('A')] } },
      createdAt: { timestampValue: timestamp },
    },
  },
});

// ── The language preference ──────────────────────────────────────────────────
let response = await call('PATCH', '/users/A', {
  uid: 'A',
  body: { fields: { locale: string('en') } },
  mask: ['locale'],
});
check('a supported language is saved', response.status, 200);

response = await call('PATCH', '/users/A', {
  uid: 'A',
  body: { fields: { locale: string('xx') } },
  mask: ['locale'],
});
check('an unknown language is refused', response.status, 403);

response = await call('PATCH', '/users/B', {
  uid: 'A',
  body: { fields: { locale: string('en') } },
  mask: ['locale'],
});
check("another account's profile cannot be edited", response.status, 403);

// ── Friend-code ownership ────────────────────────────────────────────────────
response = await call('PATCH', '/users/A', {
  uid: 'A',
  body: { fields: { friendCode: string('BBBBBB') } },
  mask: ['friendCode'],
});
check("a code owned by another account cannot be displayed", response.status, 403);

response = await call('PATCH', '/users/A', {
  uid: 'A',
  body: { fields: { friendCode: string('A2B3C4') } },
  mask: ['friendCode'],
});
check('an unused code can be taken', response.status, 200);

// â”€â”€ Calendar events are private and validate timestamps â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
response = await commit('A', [{
  update: {
    name: `${documentRoot}/scheduleEvents/eventA`,
    fields: {
      title: string('Study group'), date: string('2026-11-05'), startTime: string('16:00'),
      description: string(''), uid: string('A'),
    },
  },
  updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
}]);
check('an owner can create a schedule event', response.status, 200, response.text);
response = await call('GET', '/scheduleEvents/eventA', { uid: 'B' });
check('another account cannot read a schedule event', response.status, 403);

// â”€â”€ Messages require an atomic, rate-limited sender marker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const messageWrite = (id, text) => ({
  update: {
    name: `${documentRoot}/chats/general/messages/${id}`,
    fields: { text: string(text), senderId: string('A'), senderName: string('A'), senderInitial: string('A') },
  },
  currentDocument: { exists: false },
  updateTransforms: [{ fieldPath: 'timestamp', setToServerValue: 'REQUEST_TIME' }],
});
const senderCreate = (id) => ({
  update: {
    name: `${documentRoot}/chats/general/senders/A`,
    fields: { uid: string('A'), messageId: string(id) },
  },
  currentDocument: { exists: false },
  updateTransforms: [{ fieldPath: 'lastSentAt', setToServerValue: 'REQUEST_TIME' }],
});
response = await commit('A', [messageWrite('first', 'Hello'), senderCreate('first')]);
check('a message and its sender gate can be created atomically', response.status, 200, response.text);
response = await commit('A', [messageWrite('without-gate', 'No gate')]);
check('a message without a sender gate is refused', response.status, 403, response.text);
response = await commit('A', [
  messageWrite('too-soon', 'Spam'),
  {
    update: {
      name: `${documentRoot}/chats/general/senders/A`,
      fields: { uid: string('A'), messageId: string('too-soon') },
    },
    updateTransforms: [{ fieldPath: 'lastSentAt', setToServerValue: 'REQUEST_TIME' }],
  },
]);
check('a message sent inside the cooldown is refused', response.status, 403, response.text);

// ── Generated flashcards store only bounded, validated AI metadata ────────────
function cardWrite(id, uid, subjectId, metadata = {}) {
  return {
    update: {
      name: `${documentRoot}/flashcards/${id}`,
      fields: {
        subjectId: string(subjectId),
        front: string('What do mitochondria produce?'),
        back: string('Energy for the cell.'),
        known: { booleanValue: false },
        uid: string(uid),
        ...Object.fromEntries(Object.entries(metadata).map(([key, value]) => [key, string(value)])),
      },
    },
    currentDocument: { exists: false },
    updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
  };
}
response = await commit('A', [cardWrite('generated', 'A', 'subjectA', {
  noteId: 'note-a',
  kind: 'comprehension',
  difficulty: 'medium',
  source: 'Mitochondria produce energy for the cell.',
})]);
check('generated cards with bounded source metadata can be saved', response.status, 200, response.text);
response = await commit('A', [cardWrite('bad-source', 'A', 'subjectA', {
  source: 'x'.repeat(501),
})]);
check('an oversized card source is refused', response.status, 403, response.text);
response = await commit('A', [cardWrite('foreign-subject', 'A', 'subjectB')]);
check("a card cannot be attached to another user's subject", response.status, 403, response.text);

// ── Private adaptive-practice history ────────────────────────────────────────
const quizMistake = {
  mapValue: {
    fields: {
      question: string('What do mitochondria produce?'),
      answer: string('Energy for the cell.'),
      chosen: string('Protein.'),
    },
  },
};
const quizAttemptWrite = (id, uid, subjectId, missed = [quizMistake]) => ({
  update: {
    name: `${documentRoot}/quizAttempts/${id}`,
    fields: {
      subjectId: string(subjectId),
      title: string('Cell biology'),
      score: { integerValue: '7' },
      total: { integerValue: '8' },
      missed: { arrayValue: { values: missed } },
      uid: string(uid),
    },
  },
  currentDocument: { exists: false },
  updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
});
response = await commit('A', [quizAttemptWrite('attempt', 'A', 'subjectA')]);
check('an owner can save private quiz history', response.status, 200, response.text);
response = await commit('A', [quizAttemptWrite('foreign-attempt', 'A', 'subjectB')]);
check("quiz history cannot reference another user's subject", response.status, 403, response.text);
response = await commit('A', [quizAttemptWrite('bad-attempt', 'A', 'subjectA', [{
  mapValue: { fields: { question: string('Q'), answer: string('A'), chosen: string('B'), uid: string('B') } },
}])]);
check('quiz mistakes reject unexpected fields', response.status, 403, response.text);
response = await call('GET', '/quizAttempts/attempt', { uid: 'B' });
check("another account cannot read a student's quiz history", response.status, 403);

// ── Push tokens are private device credentials ────────────────────────────────
response = await commit('A', [{
  update: {
    name: `${documentRoot}/pushTokens/deviceA`,
    fields: {
      uid: string('A'),
      token: string('x'.repeat(40)),
      timezone: string('Europe/Ljubljana'),
      warningDays: { integerValue: '3' },
      locale: string('sl'),
      enabled: { booleanValue: true },
    },
  },
  currentDocument: { exists: false },
  updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
}]);
check('an owner can register a bounded push token', response.status, 200, response.text);
response = await call('GET', '/pushTokens/deviceA', { uid: 'B' });
check("another account cannot read a device's push token", response.status, 403);

// ── Study packs are shared only inside their class ───────────────────────────
const packCard = (front, back) => ({
  mapValue: { fields: { front: string(front), back: string(back) } },
});
const classPackWrite = (id, cards) => ({
  update: {
    name: `${documentRoot}/classes/ABC234/items/${id}`,
    fields: {
      kind: string('studyPack'),
      title: string('Cell biology'),
      subject: string('Biology'),
      date: string('2026-12-03'),
      authorUid: string('A'),
      authorName: string('A'),
      cards: { arrayValue: { values: cards } },
    },
  },
  currentDocument: { exists: false },
  updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
});
response = await commit('A', [classPackWrite('pack', [packCard('Question', 'Answer')])]);
check('a class member can publish a bounded study pack', response.status, 200, response.text);
response = await commit('A', [classPackWrite('oversized-pack', [packCard('x'.repeat(501), 'Answer')])]);
check('study packs reject oversized card text', response.status, 403, response.text);
response = await call('GET', '/classes/ABC234/items/pack', { uid: 'B' });
check('a study pack is unreadable outside its class', response.status, 403);

// ── The default deny ─────────────────────────────────────────────────────────
response = await call('DELETE', '/users/A', { uid: 'B' });
check("another account's profile cannot be deleted", response.status, 403);

response = await call('DELETE', '/users/A', { uid: 'A' });
check('an own profile can be deleted', response.status, 200);

response = await call('GET', '/users/C', { uid: 'A' });
check('an unseeded profile is not readable', response.status, 403);

console.log(results.join('\n'));
process.exitCode = results.some((line) => line.startsWith('FAIL')) ? 1 : 0;
