import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from './firebase';
import type {
  SupportConversation,
  SupportConversationStatus,
  SupportMessage,
  UserProfile,
} from '../types';

function makeSupportId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

function sortByLastMessageDesc(items: SupportConversation[]): SupportConversation[] {
  return [...items].sort((a, b) => {
    const ta = new Date(a.lastMessageAt || a.createdAt || 0).getTime();
    const tb = new Date(b.lastMessageAt || b.createdAt || 0).getTime();
    return tb - ta;
  });
}

function previewText(text: string): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  return singleLine.slice(0, 240);
}

/**
 * Verifies administrator authority on the Express backend using a cryptographic
 * Firebase ID token checked against the server-side admin allowlist.
 */
export async function verifySupportAdminAccess(): Promise<void> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in with an authorized admin account.');
  }
  let idToken = '';
  try {
    idToken = await currentUser.getIdToken();
  } catch {
    throw new Error('Could not verify your login session. Please sign in again.');
  }
  const res = await fetch('/api/support/admin-auth', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
  });
  const data = (await res.json().catch(() => ({}))) as { authorized?: boolean; error?: string };
  if (!res.ok || !data.authorized) {
    throw new Error(data.error || 'Admin authorization denied by the server.');
  }
}

export function subscribeUserConversations(
  userId: string,
  onUpdate: (conversations: SupportConversation[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db || !userId) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'supportConversations'),
    where('userId', '==', userId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as SupportConversation),
        id: d.id,
      }));
      onUpdate(sortByLastMessageDesc(list));
    },
    (err) => {
      console.error('Support conversations listener error:', err);
      onError?.(err instanceof Error ? err : new Error('Could not load support conversations.'));
    }
  );
}

export function subscribeAdminConversations(
  onUpdate: (conversations: SupportConversation[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onUpdate([]);
    return () => {};
  }
  const q = query(collection(db, 'supportConversations'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as SupportConversation),
        id: d.id,
      }));
      onUpdate(sortByLastMessageDesc(list));
    },
    (err) => {
      console.error('Admin support conversations listener error:', err);
      onError?.(err instanceof Error ? err : new Error('Could not load support conversations.'));
    }
  );
}

export function subscribeConversationMessages(
  conversationId: string,
  onUpdate: (messages: SupportMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db || !conversationId) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'supportConversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as SupportMessage),
        id: d.id,
      }));
      onUpdate(list);
    },
    (err) => {
      console.error('Support messages listener error:', err);
      onError?.(err instanceof Error ? err : new Error('Could not load messages.'));
    }
  );
}

export async function createSupportConversation(params: {
  user: UserProfile;
  subject: string;
  text: string;
}): Promise<SupportConversation> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error('Please sign in to contact support.');
  }
  const uid = auth.currentUser.uid;
  if (uid !== params.user.uid) {
    throw new Error('Session mismatch. Please refresh and sign in again.');
  }

  const cleanedText = params.text.trim().slice(0, 2000);
  if (!cleanedText) {
    throw new Error('Please enter a message before sending.');
  }
  const cleanedSubject = (params.subject.trim() || 'General Support').slice(0, 120);
  const safeName = (params.user.displayName?.trim() || 'Skill Flix Learner').slice(0, 100);
  const safeEmail = (params.user.email?.trim() || auth.currentUser.email || '').slice(0, 160);
  if (!safeEmail) {
    throw new Error('Your account email is required to open a support conversation.');
  }

  const now = new Date().toISOString();
  const conversationId = makeSupportId('sup');
  const messageId = makeSupportId('msg');

  const conversation: SupportConversation = {
    id: conversationId,
    userId: uid,
    userName: safeName,
    userEmail: safeEmail,
    subject: cleanedSubject,
    status: 'open',
    lastMessageText: previewText(cleanedText),
    lastMessageSender: 'user',
    lastMessageAt: now,
    userUnreadCount: 0,
    adminUnreadCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  const message: SupportMessage = {
    id: messageId,
    conversationId,
    senderId: uid,
    senderRole: 'user',
    senderName: safeName,
    text: cleanedText,
    status: 'delivered',
    createdAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'supportConversations', conversationId), conversation);
  batch.set(doc(db, 'supportConversations', conversationId, 'messages', messageId), message);

  try {
    await batch.commit();
    return conversation;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `supportConversations/${conversationId}`);
  }
}

export async function sendUserSupportMessage(params: {
  conversationId: string;
  user: UserProfile;
  text: string;
}): Promise<SupportMessage> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error('Please sign in to send messages.');
  }
  const uid = auth.currentUser.uid;
  const cleanedText = params.text.trim().slice(0, 2000);
  if (!cleanedText) {
    throw new Error('Please enter a message before sending.');
  }
  const safeName = (params.user.displayName?.trim() || 'Skill Flix Learner').slice(0, 100);
  const now = new Date().toISOString();
  const messageId = makeSupportId('msg');

  const message: SupportMessage = {
    id: messageId,
    conversationId: params.conversationId,
    senderId: uid,
    senderRole: 'user',
    senderName: safeName,
    text: cleanedText,
    status: 'delivered',
    createdAt: now,
  };

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'supportConversations', params.conversationId, 'messages', messageId),
    message
  );
  batch.update(doc(db, 'supportConversations', params.conversationId), {
    lastMessageText: previewText(cleanedText),
    lastMessageSender: 'user',
    lastMessageAt: now,
    adminUnreadCount: increment(1),
    userUnreadCount: 0,
    updatedAt: now,
  });

  try {
    await batch.commit();
    return message;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `supportConversations/${params.conversationId}/messages/${messageId}`
    );
  }
}

export async function markConversationReadByUser(
  conversation: SupportConversation,
  messages: SupportMessage[]
): Promise<void> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) return;
  const firestore = db;
  const unreadAdminMessages = messages.filter(
    (m) => m.senderRole === 'admin' && m.status !== 'read'
  );
  if (conversation.userUnreadCount === 0 && unreadAdminMessages.length === 0) return;

  const now = new Date().toISOString();
  const batch = writeBatch(firestore);
  if (conversation.userUnreadCount > 0) {
    batch.update(doc(firestore, 'supportConversations', conversation.id), {
      userUnreadCount: 0,
      updatedAt: now,
    });
  }
  unreadAdminMessages.slice(0, 50).forEach((m) => {
    batch.update(doc(firestore, 'supportConversations', conversation.id, 'messages', m.id), {
      status: 'read',
      readAt: now,
    });
  });

  try {
    await batch.commit();
  } catch {
    // Non-blocking read receipt sync
  }
}

export async function sendAdminSupportReply(params: {
  conversationId: string;
  adminName: string;
  text: string;
}): Promise<SupportMessage> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error('Please sign in with an authorized admin account.');
  }
  await verifySupportAdminAccess();

  const cleanedText = params.text.trim().slice(0, 2000);
  if (!cleanedText) {
    throw new Error('Please enter a reply before sending.');
  }
  const safeAdminName = (params.adminName.trim() || 'SkillFlix Support').slice(0, 100);
  const now = new Date().toISOString();
  const messageId = makeSupportId('msg');

  const message: SupportMessage = {
    id: messageId,
    conversationId: params.conversationId,
    senderId: auth.currentUser.uid,
    senderRole: 'admin',
    senderName: safeAdminName,
    text: cleanedText,
    status: 'delivered',
    createdAt: now,
  };

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'supportConversations', params.conversationId, 'messages', messageId),
    message
  );
  batch.update(doc(db, 'supportConversations', params.conversationId), {
    lastMessageText: previewText(cleanedText),
    lastMessageSender: 'admin',
    lastMessageAt: now,
    userUnreadCount: increment(1),
    adminUnreadCount: 0,
    updatedAt: now,
  });

  try {
    await batch.commit();
    return message;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `supportConversations/${params.conversationId}/messages/${messageId}`
    );
  }
}

export async function markConversationReadByAdmin(
  conversation: SupportConversation,
  messages: SupportMessage[]
): Promise<void> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) return;
  const firestore = db;
  const unreadUserMessages = messages.filter(
    (m) => m.senderRole === 'user' && m.status !== 'read'
  );
  if (conversation.adminUnreadCount === 0 && unreadUserMessages.length === 0) return;

  const now = new Date().toISOString();
  const batch = writeBatch(firestore);
  if (conversation.adminUnreadCount > 0) {
    batch.update(doc(firestore, 'supportConversations', conversation.id), {
      adminUnreadCount: 0,
      updatedAt: now,
    });
  }
  unreadUserMessages.slice(0, 50).forEach((m) => {
    batch.update(doc(firestore, 'supportConversations', conversation.id, 'messages', m.id), {
      status: 'read',
      readAt: now,
    });
  });

  try {
    await batch.commit();
  } catch {
    // Non-blocking read receipt sync
  }
}

export async function updateSupportConversationStatus(params: {
  conversationId: string;
  status: SupportConversationStatus;
  adminEmail: string;
}): Promise<void> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error('Please sign in with an authorized admin account.');
  }
  await verifySupportAdminAccess();

  const now = new Date().toISOString();
  const payload: Record<string, string> = {
    status: params.status,
    updatedAt: now,
  };
  if (params.status === 'closed') {
    payload.closedBy = (params.adminEmail || auth.currentUser.email || 'admin').slice(0, 160);
    payload.closedAt = now;
  } else {
    payload.closedBy = '';
    payload.closedAt = '';
  }

  try {
    await updateDoc(doc(db, 'supportConversations', params.conversationId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `supportConversations/${params.conversationId}`);
  }
}

export async function setAdminConversationReadState(params: {
  conversationId: string;
  unread: boolean;
}): Promise<void> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error('Please sign in with an authorized admin account.');
  }
  await verifySupportAdminAccess();

  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'supportConversations', params.conversationId), {
      adminUnreadCount: params.unread ? 1 : 0,
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `supportConversations/${params.conversationId}`);
  }
}
