import { describe, expect, it } from 'vitest';
import { isChatUnread, notificationItems } from './notifications';

const today = '2026-12-03';
const todayStart = 1_000_000;

describe('notifications', () => {
  it('marks a chat unread only for newer messages from others', () => {
    expect(isChatUnread({ senderId: 'x', at: 50 }, 40, 'me')).toBe(true);
    expect(isChatUnread({ senderId: 'x', at: 30 }, 40, 'me')).toBe(false);
    expect(isChatUnread({ senderId: 'me', at: 50 }, 40, 'me')).toBe(false);
    expect(isChatUnread(null, 0, 'me')).toBe(false);
  });

  it('lists mentions, messages, requests, class posts and warnings, unread first', () => {
    const items = notificationItems({
      uid: 'me',
      today,
      todayStart,
      reads: { chats: { general: 2_000_000 }, seenAt: 1_500_000 },
      mentions: [
        { id: 'm1', chatId: 'general', senderId: 'x', senderName: 'Ana', text: '@Me hej', at: 3_000_000 },
        { id: 'm2', chatId: 'general', senderId: 'x', senderName: 'Ana', text: 'staro', at: 1_000 },
        { id: 'm3', chatId: 'general', senderId: 'me', senderName: 'Me', text: 'self', at: 9_000_000 },
      ],
      dms: [{ chatId: 'a_me', name: 'Bor', latest: { id: 'd1', senderId: 'a', text: 'živjo', at: 2_500_000 } }],
      requests: [{ id: 'r1', fromName: 'Cene', createdAt: 1_200_000 }],
      classPosts: [{ id: 'p1', classId: 'K', className: '8.b', title: 'Test', authorUid: 'z', authorName: 'Zala', date: '2026-12-07', createdAt: 1_600_000 }],
      exams: [{ id: 'e1', title: 'Biologija', date: '2026-12-05' }, { id: 'e2', title: 'Daleč', date: '2026-12-30' }],
      tasks: [{ id: 't1', title: 'DN', dueDate: '2026-12-02', completed: false }, { id: 't2', title: 'Jutri', dueDate: '2026-12-04', completed: false }, { id: 't3', title: 'Narejeno', dueDate: '2026-12-03', completed: true }],
      warningDays: 3,
    });
    const summary = items.map((item) => `${item.kind}:${item.unread ? 'new' : 'old'}`);
    expect(summary).toEqual(['mention:new', 'dm:new', 'class:new', 'friend:old', 'exam:old', 'late:old', 'task:old', 'mention:old']);
    expect(items.find((item) => item.kind === 'late').days).toBe(-1);
  });
});
