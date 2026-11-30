import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BookmarkItem,
  ChatMessage,
  ConversationSummary,
  DEFAULT_PREFERENCES,
  UserPreferences,
} from '../types/wearly';
import { db, handleFirestoreError, OperationType } from './firebase';
import { BLUEPRINT_LIMITS, clampString, sanitizeTagList, stripUndefinedDeep } from './validation';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export interface StoredUserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  region: string;
  ageConfirmed18Plus: boolean;
}

const ensureProfileInFlight = new Map<string, Promise<StoredUserProfile>>();

export async function ensureUserProfile(
  user: User,
  regionCode: string,
  ageConfirmed18Plus: boolean
): Promise<StoredUserProfile> {
  const existingPromise = ensureProfileInFlight.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<StoredUserProfile> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const prefRef = doc(db, 'users', user.uid, 'preferences', 'profile');
    const safeRegion = BLUEPRINT_LIMITS.REGION_PATTERN.test(regionCode) ? regionCode : 'US';
    const fallbackEmail = `${user.uid.slice(0, 64)}@users.wearly.invalid`;

    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const emailValue = clampString(user.email, BLUEPRINT_LIMITS.MAX_EMAIL, fallbackEmail);
        const payload = stripUndefinedDeep({
          uid: user.uid,
          displayName: clampString(user.displayName, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME, 'Wearly Member'),
          email: emailValue.length >= 3 ? emailValue : fallbackEmail,
          photoURL: user.photoURL ? clampString(user.photoURL, BLUEPRINT_LIMITS.MAX_URL) : undefined,
          region: safeRegion,
          ageConfirmed18Plus: Boolean(ageConfirmed18Plus),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(ref, payload);

        // Initialize default preference document if absent
        const prefSnap = await getDoc(prefRef);
        if (!prefSnap.exists()) {
          await setDoc(prefRef, {
            userId: user.uid,
            ...DEFAULT_PREFERENCES,
            updatedAt: serverTimestamp(),
          });
        }

        return {
          uid: user.uid,
          displayName: payload.displayName,
          email: payload.email,
          photoURL: payload.photoURL,
          region: safeRegion,
          ageConfirmed18Plus: Boolean(ageConfirmed18Plus),
        };
      } else {
        const prefSnap = await getDoc(prefRef);
        if (!prefSnap.exists()) {
          await setDoc(prefRef, {
            userId: user.uid,
            ...DEFAULT_PREFERENCES,
            updatedAt: serverTimestamp(),
          });
        }

        const data = snap.data();
        return {
          uid: String(data.uid),
          displayName: String(data.displayName || 'Wearly Member'),
          email: String(data.email || ''),
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
          region: String(data.region || safeRegion),
          ageConfirmed18Plus: Boolean(data.ageConfirmed18Plus),
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      ensureProfileInFlight.delete(user.uid);
    }
  })();

  ensureProfileInFlight.set(user.uid, run);
  return run;
}

export async function updateUserProfileSettings(
  uid: string,
  updates: { region?: string; ageConfirmed18Plus?: boolean; displayName?: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.region && BLUEPRINT_LIMITS.REGION_PATTERN.test(updates.region)) {
      payload.region = updates.region;
    }
    if (typeof updates.ageConfirmed18Plus === 'boolean') {
      payload.ageConfirmed18Plus = updates.ageConfirmed18Plus;
    }
    if (updates.displayName) {
      payload.displayName = clampString(updates.displayName, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME, 'Wearly Member');
    }
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeUserPreferences(
  uid: string,
  onData: (prefs: UserPreferences) => void
): () => void {
  const path = `users/${uid}/preferences/profile`;
  const ref = doc(db, 'users', uid, 'preferences', 'profile');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_PREFERENCES);
        return;
      }
      const d = snap.data();
      onData({
        preferredStyles: Array.isArray(d.preferredStyles) ? d.preferredStyles : [],
        preferredColors: Array.isArray(d.preferredColors) ? d.preferredColors : [],
        likedBrands: Array.isArray(d.likedBrands) ? d.likedBrands : [],
        dislikedBrands: Array.isArray(d.dislikedBrands) ? d.dislikedBrands : [],
        genderFocus: d.genderFocus || 'all',
        lifestyle: typeof d.lifestyle === 'string' ? d.lifestyle : '',
        budgetTier: d.budgetTier || 'flexible',
        notes: typeof d.notes === 'string' ? d.notes : '',
      });
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

const VALID_GENDER_FOCUS = new Set(['all', 'menswear', 'womenswear', 'unisex']);
const VALID_BUDGET_TIER = new Set(['budget', 'mid-range', 'premium', 'luxury', 'flexible']);

export async function saveUserPreferences(uid: string, prefs: UserPreferences): Promise<void> {
  const path = `users/${uid}/preferences/profile`;
  const ref = doc(db, 'users', uid, 'preferences', 'profile');
  const sanitized = {
    userId: uid,
    preferredStyles: sanitizeTagList(prefs.preferredStyles, BLUEPRINT_LIMITS.MAX_PREF_ARRAY, BLUEPRINT_LIMITS.MAX_PREF_STYLE_LEN),
    preferredColors: sanitizeTagList(prefs.preferredColors, BLUEPRINT_LIMITS.MAX_PREF_ARRAY, BLUEPRINT_LIMITS.MAX_PREF_COLOR_LEN),
    likedBrands: sanitizeTagList(prefs.likedBrands, BLUEPRINT_LIMITS.MAX_PREF_ARRAY, BLUEPRINT_LIMITS.MAX_PREF_BRAND_LEN),
    dislikedBrands: sanitizeTagList(prefs.dislikedBrands, BLUEPRINT_LIMITS.MAX_PREF_ARRAY, BLUEPRINT_LIMITS.MAX_PREF_BRAND_LEN),
    genderFocus: VALID_GENDER_FOCUS.has(prefs.genderFocus) ? prefs.genderFocus : 'all',
    lifestyle: clampString(prefs.lifestyle, BLUEPRINT_LIMITS.MAX_LIFESTYLE_LEN),
    budgetTier: VALID_BUDGET_TIER.has(prefs.budgetTier) ? prefs.budgetTier : 'flexible',
    notes: clampString(prefs.notes, BLUEPRINT_LIMITS.MAX_NOTES_LEN),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, sanitized);
    } else {
      await setDoc(ref, sanitized);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeConversations(
  uid: string,
  onData: (conversations: ConversationSummary[]) => void
): () => void {
  const path = `users/${uid}/conversations`;
  const q = query(
    collection(db, 'users', uid, 'conversations'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ConversationSummary[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            title: String(data.title || 'Styling Conversation'),
            lastMessagePreview: String(data.lastMessagePreview || ''),
            messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createConversationRecord(
  uid: string,
  convId: string,
  title: string,
  lastMessagePreview: string,
  messageCount: number
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', convId), {
      id: convId,
      userId: uid,
      title: clampString(title, BLUEPRINT_LIMITS.MAX_CONV_TITLE, 'New Styling Session'),
      lastMessagePreview: clampString(lastMessagePreview, BLUEPRINT_LIMITS.MAX_PREVIEW),
      messageCount: Math.floor(Math.min(500, Math.max(0, messageCount))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateConversationRecord(
  uid: string,
  convId: string,
  updates: { title?: string; lastMessagePreview: string; messageCount: number }
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    const payload: Record<string, unknown> = {
      lastMessagePreview: clampString(updates.lastMessagePreview, BLUEPRINT_LIMITS.MAX_PREVIEW),
      messageCount: Math.floor(Math.min(500, Math.max(0, updates.messageCount))),
      updatedAt: serverTimestamp(),
    };
    if (updates.title) {
      payload.title = clampString(updates.title, BLUEPRINT_LIMITS.MAX_CONV_TITLE, 'Styling Session');
    }
    await updateDoc(doc(db, 'users', uid, 'conversations', convId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteConversationRecord(uid: string, convId: string): Promise<void> {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    const msgSnap = await getDocs(
      query(collection(db, 'users', uid, 'conversations', convId, 'messages'), where('userId', '==', uid))
    );
    const batch = writeBatch(db);
    msgSnap.docs.forEach((m) => batch.delete(m.ref));
    batch.delete(doc(db, 'users', uid, 'conversations', convId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeMessages(
  uid: string,
  convId: string,
  onData: (messages: ChatMessage[]) => void
): () => void {
  const path = `users/${uid}/conversations/${convId}/messages`;
  const q = query(
    collection(db, 'users', uid, 'conversations', convId, 'messages'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            conversationId: String(data.conversationId || convId),
            role: (data.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: String(data.content || ''),
            createdAtMs: tsToMs(data.createdAt),
            hasImageAnalysis: Boolean(data.hasImageAnalysis),
            estimatedTotalText: typeof data.estimatedTotalText === 'string' ? data.estimatedTotalText : null,
            outfitBreakdown: Array.isArray(data.outfitBreakdown) ? data.outfitBreakdown : undefined,
            products: Array.isArray(data.products) ? data.products : undefined,
            groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : undefined,
            feedbackApplied: typeof data.feedbackApplied === 'string' ? data.feedbackApplied : undefined,
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveMessageRecord(uid: string, convId: string, msg: ChatMessage): Promise<void> {
  const path = `users/${uid}/conversations/${convId}/messages/${msg.id}`;
  const payload = stripUndefinedDeep({
    id: msg.id,
    conversationId: convId,
    userId: uid,
    role: msg.role,
    content: clampString(msg.content, BLUEPRINT_LIMITS.MAX_MESSAGE_CONTENT, '...'),
    hasImageAnalysis: Boolean(msg.hasImageAnalysis),
    estimatedTotalText: msg.estimatedTotalText ? clampString(msg.estimatedTotalText, 64) : undefined,
    outfitBreakdown: msg.outfitBreakdown?.slice(0, BLUEPRINT_LIMITS.MAX_OUTFIT_ITEMS),
    products: msg.products?.slice(0, BLUEPRINT_LIMITS.MAX_PRODUCTS),
    groundingSources: msg.groundingSources?.slice(0, BLUEPRINT_LIMITS.MAX_GROUNDING_SOURCES),
    feedbackApplied: msg.feedbackApplied ? clampString(msg.feedbackApplied, 80) : undefined,
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', convId, 'messages', msg.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markMessageFeedbackRecord(
  uid: string,
  convId: string,
  msgId: string,
  feedback: string
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}/messages/${msgId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', convId, 'messages', msgId), {
      feedbackApplied: clampString(feedback, 80),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeBookmarks(
  uid: string,
  onData: (bookmarks: BookmarkItem[]) => void
): () => void {
  const path = `users/${uid}/bookmarks`;
  const q = query(
    collection(db, 'users', uid, 'bookmarks'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: BookmarkItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            type: (data.type === 'outfit' ? 'outfit' : 'product') as 'product' | 'outfit',
            title: String(data.title || 'Saved Item'),
            subtitle: String(data.subtitle || ''),
            priceText: String(data.priceText || ''),
            imageUrl: String(data.imageUrl || ''),
            productUrl: String(data.productUrl || ''),
            retailer: String(data.retailer || ''),
            brand: String(data.brand || ''),
            isAffiliate: Boolean(data.isAffiliate),
            outfitItems: Array.isArray(data.outfitItems) ? data.outfitItems : undefined,
            createdAtMs: tsToMs(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveBookmarkRecord(uid: string, bm: BookmarkItem): Promise<void> {
  const path = `users/${uid}/bookmarks/${bm.id}`;
  const payload = stripUndefinedDeep({
    id: bm.id,
    userId: uid,
    type: bm.type,
    title: clampString(bm.title, BLUEPRINT_LIMITS.MAX_BOOKMARK_TITLE, 'Saved Style Item'),
    subtitle: clampString(bm.subtitle, BLUEPRINT_LIMITS.MAX_BOOKMARK_SUBTITLE),
    priceText: clampString(bm.priceText, 64),
    imageUrl: clampString(bm.imageUrl, BLUEPRINT_LIMITS.MAX_URL),
    productUrl: clampString(bm.productUrl, BLUEPRINT_LIMITS.MAX_URL),
    retailer: clampString(bm.retailer, 100),
    brand: clampString(bm.brand, 100),
    isAffiliate: Boolean(bm.isAffiliate),
    outfitItems: bm.outfitItems?.slice(0, BLUEPRINT_LIMITS.MAX_OUTFIT_ITEMS),
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'users', uid, 'bookmarks', bm.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteBookmarkRecord(uid: string, bookmarkId: string): Promise<void> {
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', bookmarkId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function migrateGuestSessionToAccount(
  uid: string,
  guestData: {
    preferences: UserPreferences;
    conversations: Array<{ summary: ConversationSummary; messages: ChatMessage[] }>;
    bookmarks: BookmarkItem[];
  }
): Promise<void> {
  // Merge preferences if guest set any
  const hasPrefs =
    guestData.preferences.preferredStyles.length > 0 ||
    guestData.preferences.preferredColors.length > 0 ||
    guestData.preferences.likedBrands.length > 0 ||
    guestData.preferences.dislikedBrands.length > 0 ||
    guestData.preferences.lifestyle.trim().length > 0 ||
    guestData.preferences.notes.trim().length > 0 ||
    guestData.preferences.genderFocus !== 'all' ||
    guestData.preferences.budgetTier !== 'flexible';

  if (hasPrefs) {
    await saveUserPreferences(uid, guestData.preferences);
  }

  for (const conv of guestData.conversations) {
    if (conv.messages.length === 0) continue;
    await createConversationRecord(
      uid,
      conv.summary.id,
      conv.summary.title,
      conv.summary.lastMessagePreview,
      conv.messages.length
    );
    for (const msg of conv.messages) {
      await saveMessageRecord(uid, conv.summary.id, msg);
    }
  }

  for (const bm of guestData.bookmarks) {
    await saveBookmarkRecord(uid, bm);
  }
}

export async function exportAllUserData(uid: string): Promise<Record<string, unknown>> {
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    const prefSnap = await getDoc(doc(db, 'users', uid, 'preferences', 'profile'));
    const convSnap = await getDocs(
      query(collection(db, 'users', uid, 'conversations'), where('userId', '==', uid))
    );
    const bmSnap = await getDocs(
      query(collection(db, 'users', uid, 'bookmarks'), where('userId', '==', uid))
    );

    const conversations = [];
    for (const c of convSnap.docs) {
      const msgSnap = await getDocs(
        query(collection(db, 'users', uid, 'conversations', c.id, 'messages'), where('userId', '==', uid))
      );
      conversations.push({
        ...c.data(),
        messages: msgSnap.docs.map((m) => m.data()),
      });
    }

    return {
      exportedAt: new Date().toISOString(),
      service: 'Wearly',
      profile: profileSnap.exists() ? profileSnap.data() : null,
      preferences: prefSnap.exists() ? prefSnap.data() : null,
      conversations,
      bookmarks: bmSnap.docs.map((b) => b.data()),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  try {
    const convSnap = await getDocs(
      query(collection(db, 'users', uid, 'conversations'), where('userId', '==', uid))
    );
    for (const c of convSnap.docs) {
      await deleteConversationRecord(uid, c.id);
    }

    const bmSnap = await getDocs(
      query(collection(db, 'users', uid, 'bookmarks'), where('userId', '==', uid))
    );
    const batch = writeBatch(db);
    bmSnap.docs.forEach((b) => batch.delete(b.ref));
    batch.delete(doc(db, 'users', uid, 'preferences', 'profile'));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
