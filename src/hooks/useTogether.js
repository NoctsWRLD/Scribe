import { useEffect, useState } from 'react';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs,
  onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../firebaseDb';
import { useAuth } from '../contexts/AuthContext';
import { generateCode, normalizeCode } from '../utils/friendCode';

/** The name other students see; the rules require it to match the public profile. */
async function publicName(uid) {
  const snapshot = await getDoc(doc(db, 'publicProfiles', uid));
  return snapshot.data()?.displayName || 'Učenec';
}

/** A fresh code that no class or duel uses yet. */
async function freeCode(collectionName) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = generateCode();
    if (!(await getDoc(doc(db, collectionName, code))).exists()) return code;
  }
  throw new Error('no-free-code');
}

/* Razredi: { name, ownerUid, members: [uid], createdAt }, id = join code */
export function useClasses() {
  const { currentUser } = useAuth();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!currentUser) return undefined;
    return onSnapshot(
      query(collection(db, 'classes'), where('members', 'array-contains', currentUser.uid)),
      // A class shows only once the server has it: its posts are guarded by
      // membership on the server, so listening earlier is refused for good.
      { includeMetadataChanges: true },
      (snapshot) => {
        setClasses(snapshot.docs
          .filter((item) => !item.metadata.hasPendingWrites)
          .map((item) => ({ id: item.id, ...item.data() }))
          .sort((a, b) => a.name.localeCompare(b.name)));
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.error('classes error:', err);
        setError('Podatki se naložijo z napako. Preveri povezavo in poskusi znova.');
        setLoading(false);
      },
    );
  }, [currentUser]);

  async function createClass(name) {
    const code = await freeCode('classes');
    await setDoc(doc(db, 'classes', code), {
      name: name.trim().slice(0, 60), ownerUid: currentUser.uid, members: [currentUser.uid], createdAt: serverTimestamp(),
    });
    return code;
  }

  /** Returns the class id, or an error key the page can show. */
  async function joinClass(rawCode) {
    const code = normalizeCode(rawCode);
    const snapshot = code.length === 6 ? await getDoc(doc(db, 'classes', code)) : null;
    if (!snapshot?.exists()) return { error: 'Razreda s to kodo ni. Preveri kodo.' };
    if (snapshot.data().members.includes(currentUser.uid)) return { id: code };
    if (snapshot.data().members.length >= 60) return { error: 'Razred je poln (največ 60 članov).' };
    await updateDoc(doc(db, 'classes', code), { members: arrayUnion(currentUser.uid) });
    return { id: code };
  }

  async function leaveClass(code) {
    await updateDoc(doc(db, 'classes', code), { members: arrayRemove(currentUser.uid) });
  }

  /** Only the owner: the posts go first, because a class without its document can no longer be cleaned up. */
  async function deleteClass(code) {
    const items = await getDocs(collection(db, 'classes', code, 'items'));
    for (let start = 0; start < items.docs.length; start += 450) {
      const batch = writeBatch(db);
      items.docs.slice(start, start + 450).forEach((item) => batch.delete(item.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'classes', code));
  }

  return { classes, loading, error, createClass, joinClass, leaveClass, deleteClass };
}

/* Objave v razredu: { kind: 'exam'|'task', title, subject, date, authorUid, authorName, createdAt } */
export function useClassItems(code) {
  const { currentUser } = useAuth();
  const [items, setItems] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!currentUser || !code) return undefined;
    return onSnapshot(
      query(collection(db, 'classes', code, 'items'), orderBy('date')),
      (snapshot) => {
        setItems(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
        setError(null);
        setLoadedFor(code);
      },
      (err) => {
        console.error('class items error:', err);
        setError('Podatki se naložijo z napako. Preveri povezavo in poskusi znova.');
        setLoadedFor(code);
      },
    );
  }, [currentUser, code]);

  async function postItems(list) {
    if (!code || !list.length) return;
    const authorName = await publicName(currentUser.uid);
    const batch = writeBatch(db);
    for (const data of list) {
      batch.set(doc(collection(db, 'classes', code, 'items')), {
        ...data, authorUid: currentUser.uid, authorName, createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  async function postItem(data) { return postItems([data]); }

  async function deleteItem(id) {
    await deleteDoc(doc(db, 'classes', code, 'items', id));
  }

  return { items: loadedFor === code ? items : [], loading: loadedFor !== code, error: loadedFor === code ? error : null, postItem, postItems, deleteItem };
}

/* Dvoboj: { hostUid, title, questions, state, startedAt, players: { uid: { name, score, answered } }, createdAt } */
export function useDuel(code) {
  const [duel, setDuel] = useState(null);
  const [state, setState] = useState({ code: null, missing: false });

  useEffect(() => {
    if (!code) return undefined;
    return onSnapshot(
      doc(db, 'duels', code),
      (snapshot) => {
        setDuel(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
        setState({ code, missing: !snapshot.exists() });
      },
      (err) => {
        console.error('duel error:', err);
        setState({ code, missing: true });
      },
    );
  }, [code]);

  const current = state.code === code;
  return { duel: current ? duel : null, loading: Boolean(code) && !current, missing: current && state.missing };
}

export async function createDuel(uid, title, questions) {
  const code = await freeCode('duels');
  await setDoc(doc(db, 'duels', code), {
    hostUid: uid,
    title: title.slice(0, 120),
    questions,
    state: 'lobby',
    startedAt: null,
    players: { [uid]: { name: await publicName(uid), score: 0, answered: 0 } },
    createdAt: serverTimestamp(),
  });
  return code;
}

/** Returns an error key, or null when the player is in. */
export async function joinDuel(uid, rawCode) {
  const code = normalizeCode(rawCode);
  const snapshot = code.length === 6 ? await getDoc(doc(db, 'duels', code)) : null;
  if (!snapshot?.exists()) return { error: 'Dvoboja s to kodo ni. Preveri kodo.' };
  const data = snapshot.data();
  if (data.players?.[uid]) return { code };
  if (data.state !== 'lobby') return { error: 'Ta dvoboj se je že začel.' };
  await updateDoc(doc(db, 'duels', code), { [`players.${uid}`]: { name: await publicName(uid), score: 0, answered: 0 } });
  return { code };
}

export async function recordAnswer(code, uid, entry) {
  await updateDoc(doc(db, 'duels', code), { [`players.${uid}`]: entry });
}

export async function setDuelState(code, nextState) {
  await updateDoc(doc(db, 'duels', code), nextState === 'playing'
    ? { state: 'playing', startedAt: serverTimestamp() }
    : { state: nextState });
}

export async function deleteDuel(code) {
  await deleteDoc(doc(db, 'duels', code));
}
