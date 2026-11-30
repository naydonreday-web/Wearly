import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, deleteUser, User } from 'firebase/auth';
import {
  AlertCircle,
  Bookmark,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Globe,
  ImagePlus,
  Loader2,
  Menu,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createConversationRecord,
  deleteAllUserData,
  deleteBookmarkRecord,
  deleteConversationRecord,
  ensureUserProfile,
  exportAllUserData,
  markMessageFeedbackRecord,
  migrateGuestSessionToAccount,
  saveBookmarkRecord,
  saveMessageRecord,
  saveUserPreferences,
  subscribeBookmarks,
  subscribeConversations,
  subscribeMessages,
  subscribeUserPreferences,
  updateConversationRecord,
  updateUserProfileSettings,
} from './lib/firestoreService';
import { makeSafeId } from './lib/validation';
import {
  BookmarkItem,
  ChatMessage,
  ConversationSummary,
  DEFAULT_PREFERENCES,
  NavSection,
  OutfitPiece,
  ProductRecommendation,
  RegionOption,
  SUPPORTED_REGIONS,
  UserPreferences,
} from './types/wearly';
import { Sidebar } from './components/Sidebar';
import { WearlyAvatarBadge, WearlyStarMark } from './components/WearlyLogo';
import { OutfitBreakdownCard } from './components/OutfitBreakdownCard';
import { ProductCardsSection } from './components/ProductCardsSection';
import { FeedbackBar } from './components/FeedbackBar';
import { BookmarksView, ConversationsView, PreferencesView } from './components/WorkspaceViews';
import {
  AffiliateDisclosureModal,
  AgeGateModal,
  AuthModal,
  HelpSupportModal,
  SettingsPrivacyModal,
} from './components/Modals';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const GUEST_TRIAL_SECONDS = 30 * 60; // 30 minutes per PRD §11.1
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB per PRD §6.2
const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const STORAGE_KEYS = {
  THEME: 'wearly_theme',
  REGION: 'wearly_region',
  AGE_18: 'wearly_age_18_confirmed',
  GUEST_USED_SEC: 'wearly_guest_used_seconds',
  GUEST_CONVS: 'wearly_guest_conversations',
  GUEST_MSGS: 'wearly_guest_messages_map',
  GUEST_PREFS: 'wearly_guest_preferences',
  GUEST_BOOKMARKS: 'wearly_guest_bookmarks',
};

const QUICK_PROMPTS = [
  {
    title: 'Casual dinner date',
    prompt: 'I need an outfit for a casual dinner date. Something stylish but not too formal. Budget around $200.',
  },
  {
    title: 'Smart-casual travel',
    prompt: 'Put together a comfortable smart-casual travel outfit for a weekend city trip with walking shoes.',
  },
  {
    title: 'Minimalist sneakers',
    prompt: 'Find versatile white leather sneakers under $120 with strong buyer reviews.',
  },
  {
    title: 'Layered outerwear',
    prompt: 'Suggest a complete autumn layering outfit built around a neutral camel coat or overshirt.',
  },
];

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function processImageFile(file: File): Promise<{ mimeType: string; base64Data: string; previewUrl: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Unsupported file type. Please choose a JPEG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('This image exceeds the 5 MB upload limit. Please select a smaller file.');
  }

  // Convert non-standard formats (or normalize) via canvas when needed
  if (!ACCEPTED_MIME_TYPES.has(file.type)) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to process image in this browser.');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64Data = dataUrl.split(',')[1] || '';
    return { mimeType: 'image/jpeg', base64Data, previewUrl: dataUrl };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const base64Data = dataUrl.split(',')[1] || '';
  return { mimeType: file.type, base64Data, previewUrl: dataUrl };
}

export default function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(STORAGE_KEYS.THEME) === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(STORAGE_KEYS.THEME, darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Auth & Firebase User
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Navigation & UI Modals
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showAffiliateModal, setShowAffiliateModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showAgeModal, setShowAgeModal] = useState(false);
  const [showQuickPromptsMenu, setShowQuickPromptsMenu] = useState(false);

  // Age Attestation & Region
  const [ageConfirmed, setAgeConfirmed] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.AGE_18) === 'true';
  });
  const [region, setRegion] = useState<RegionOption>(() => {
    const savedCode = localStorage.getItem(STORAGE_KEYS.REGION);
    return SUPPORTED_REGIONS.find((r) => r.code === savedCode) || SUPPORTED_REGIONS[0];
  });

  // Guest State
  const [guestUsedSeconds, setGuestUsedSeconds] = useState<number>(() => {
    const saved = Number(localStorage.getItem(STORAGE_KEYS.GUEST_USED_SEC) || '0');
    return Number.isFinite(saved) ? Math.max(0, Math.min(GUEST_TRIAL_SECONDS, saved)) : 0;
  });
  const [guestConversations, setGuestConversations] = useState<ConversationSummary[]>(() =>
    readJsonStorage(STORAGE_KEYS.GUEST_CONVS, [])
  );
  const [guestMessagesMap, setGuestMessagesMap] = useState<Record<string, ChatMessage[]>>(() =>
    readJsonStorage(STORAGE_KEYS.GUEST_MSGS, {})
  );
  const [guestPreferences, setGuestPreferences] = useState<UserPreferences>(() =>
    readJsonStorage(STORAGE_KEYS.GUEST_PREFS, DEFAULT_PREFERENCES)
  );
  const [guestBookmarks, setGuestBookmarks] = useState<BookmarkItem[]>(() =>
    readJsonStorage(STORAGE_KEYS.GUEST_BOOKMARKS, [])
  );
  const [guestPromoDismissed, setGuestPromoDismissed] = useState(false);

  // Registered Firestore State
  const [cloudConversations, setCloudConversations] = useState<ConversationSummary[]>([]);
  const [cloudMessages, setCloudMessages] = useState<ChatMessage[]>([]);
  const [cloudPreferences, setCloudPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [cloudBookmarks, setCloudBookmarks] = useState<BookmarkItem[]>([]);

  // Active Conversation & Composer
  const [activeConversationId, setActiveConversationId] = useState<string>(() => makeSafeId('conv'));
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState<{
    mimeType: string;
    base64Data: string;
    previewUrl: string;
    fileName: string;
  } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastFailedRequest, setLastFailedRequest] = useState<(() => void) | null>(null);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [pendingPromptAfterAge, setPendingPromptAfterAge] = useState<string | null>(null);
  const [openSourcesMsgId, setOpenSourcesMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Derived active lists
  const conversations = user ? cloudConversations : guestConversations;
  const preferences = user ? cloudPreferences : guestPreferences;
  const bookmarks = user ? cloudBookmarks : guestBookmarks;
  const activeMessages = useMemo(() => {
    if (user) return cloudMessages;
    return guestMessagesMap[activeConversationId] || [];
  }, [user, cloudMessages, guestMessagesMap, activeConversationId]);

  const guestRemainingSeconds = Math.max(0, GUEST_TRIAL_SECONDS - guestUsedSeconds);
  const guestTrialExpired = !user && guestRemainingSeconds <= 0;

  const hasFirstGuestRecommendation = useMemo(() => {
    if (user) return false;
    return activeMessages.some((m) => m.role === 'assistant' && ((m.products?.length ?? 0) > 0 || (m.outfitBreakdown?.length ?? 0) > 0));
  }, [user, activeMessages]);

  // Persist guest state to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GUEST_CONVS, JSON.stringify(guestConversations));
  }, [guestConversations]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GUEST_MSGS, JSON.stringify(guestMessagesMap));
  }, [guestMessagesMap]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GUEST_PREFS, JSON.stringify(guestPreferences));
  }, [guestPreferences]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GUEST_BOOKMARKS, JSON.stringify(guestBookmarks));
  }, [guestBookmarks]);

  // Health check on mount
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { aiAvailable?: boolean }) => setAiAvailable(Boolean(d.aiAvailable)))
      .catch(() => setAiAvailable(false));
  }, []);

  // Guest 30-minute timer (starts once guest interacts or sends a message, ticks while active)
  const guestHasStarted = !user && (guestUsedSeconds > 0 || guestConversations.length > 0);
  useEffect(() => {
    if (!guestHasStarted || guestTrialExpired) return;
    const id = window.setInterval(() => {
      setGuestUsedSeconds((prev) => {
        const next = Math.min(GUEST_TRIAL_SECONDS, prev + 1);
        localStorage.setItem(STORAGE_KEYS.GUEST_USED_SEC, String(next));
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [guestHasStarted, guestTrialExpired]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          const profile = await ensureUserProfile(firebaseUser, region.code, ageConfirmed);
          const matchedRegion = SUPPORTED_REGIONS.find((r) => r.code === profile.region);
          if (matchedRegion) setRegion(matchedRegion);
          if (profile.ageConfirmed18Plus) {
            setAgeConfirmed(true);
            localStorage.setItem(STORAGE_KEYS.AGE_18, 'true');
          }
        } catch (err) {
          console.error('Failed to ensure user profile:', err);
        }
      }
    });
    return () => unsub();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Firestore real-time listeners for signed-in users
  useEffect(() => {
    if (!authReady || !user) {
      setCloudConversations([]);
      setCloudBookmarks([]);
      setCloudPreferences(DEFAULT_PREFERENCES);
      return;
    }

    const unsubConvs = subscribeConversations(user.uid, (list) => {
      setCloudConversations(list);
    });
    const unsubPrefs = subscribeUserPreferences(user.uid, setCloudPreferences);
    const unsubBookmarks = subscribeBookmarks(user.uid, setCloudBookmarks);

    return () => {
      unsubConvs();
      unsubPrefs();
      unsubBookmarks();
    };
  }, [authReady, user]);

  // Listen to messages of the active conversation when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setCloudMessages([]);
      return;
    }
    const existsInCloud = cloudConversations.some((c) => c.id === activeConversationId);
    if (!existsInCloud) {
      setCloudMessages([]);
      return;
    }
    const unsub = subscribeMessages(user.uid, activeConversationId, setCloudMessages);
    return () => unsub();
  }, [authReady, user, activeConversationId, cloudConversations]);

  // Scroll to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, isSending]);

  const handleChangeRegion = useCallback(
    (next: RegionOption) => {
      setRegion(next);
      localStorage.setItem(STORAGE_KEYS.REGION, next.code);
      if (user) {
        void updateUserProfileSettings(user.uid, { region: next.code });
      }
    },
    [user]
  );

  const handleConfirmAge18 = useCallback(() => {
    setAgeConfirmed(true);
    localStorage.setItem(STORAGE_KEYS.AGE_18, 'true');
    if (user) {
      void updateUserProfileSettings(user.uid, { ageConfirmed18Plus: true });
    }
    setShowAgeModal(false);
  }, [user]);

  const handleGoogleSignIn = async (migrateGuestData: boolean) => {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(cred.user, region.code, ageConfirmed);

    if (migrateGuestData) {
      const convBundle = guestConversations.map((summary) => ({
        summary,
        messages: guestMessagesMap[summary.id] || [],
      }));
      await migrateGuestSessionToAccount(cred.user.uid, {
        preferences: guestPreferences,
        conversations: convBundle,
        bookmarks: guestBookmarks,
      });
      if (convBundle.length > 0) {
        setActiveConversationId(convBundle[0].summary.id);
      }
      // Clear local guest copies after migration
      setGuestConversations([]);
      setGuestMessagesMap({});
      setGuestBookmarks([]);
      setGuestPreferences(DEFAULT_PREFERENCES);
      localStorage.removeItem(STORAGE_KEYS.GUEST_CONVS);
      localStorage.removeItem(STORAGE_KEYS.GUEST_MSGS);
      localStorage.removeItem(STORAGE_KEYS.GUEST_BOOKMARKS);
      localStorage.removeItem(STORAGE_KEYS.GUEST_PREFS);
    }
  };

  const handleNewConversation = () => {
    const newId = makeSafeId('conv');
    setActiveConversationId(newId);
    setActiveSection('home');
    setAiError(null);
    setLastFailedRequest(null);
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageError(null);
    try {
      const processed = await processImageFile(file);
      setPendingImage({
        ...processed,
        fileName: file.name,
      });
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Unable to attach image.');
    }
  };

  const sendMessageToAI = useCallback(
    async (
      rawText: string,
      feedbackContext?: { category: string; note: string; saveAsLasting: boolean; targetMessageId?: string }
    ) => {
      const text = rawText.trim();
      if (!text && !pendingImage) return;

      if (!ageConfirmed) {
        setPendingPromptAfterAge(text || 'Analyze this outfit image');
        setShowAgeModal(true);
        return;
      }

      if (guestTrialExpired) {
        setShowAuthModal(true);
        return;
      }

      const effectiveMessage = text || 'Please analyze this fashion image and suggest styling options.';
      const attachedImage = pendingImage;
      setInputText('');
      setPendingImage(null);
      setImageError(null);
      setAiError(null);
      setLastFailedRequest(null);
      setActiveSection('conversations');

      const now = Date.now();
      const convId = activeConversationId;
      const userMsgId = makeSafeId('msg');

      const userMsg: ChatMessage = {
        id: userMsgId,
        conversationId: convId,
        role: 'user',
        content: effectiveMessage,
        createdAtMs: now,
        hasImageAnalysis: Boolean(attachedImage),
        localPreviewNotice: attachedImage ? `Analyzed image: ${attachedImage.fileName} (deleted from server after analysis)` : undefined,
      };

      const isFirstMessageInConv = activeMessages.length === 0;
      const convTitle = isFirstMessageInConv
        ? effectiveMessage.slice(0, 64) + (effectiveMessage.length > 64 ? '...' : '')
        : conversations.find((c) => c.id === convId)?.title || 'Styling Session';

      // Save user message immediately
      if (user) {
        if (isFirstMessageInConv) {
          await createConversationRecord(user.uid, convId, convTitle, effectiveMessage, 1);
        } else {
          await updateConversationRecord(user.uid, convId, {
            lastMessagePreview: effectiveMessage,
            messageCount: activeMessages.length + 1,
          });
        }
        await saveMessageRecord(user.uid, convId, userMsg);

        if (feedbackContext?.targetMessageId) {
          await markMessageFeedbackRecord(
            user.uid,
            convId,
            feedbackContext.targetMessageId,
            feedbackContext.category
          );
        }
      } else {
        setGuestMessagesMap((prev) => ({
          ...prev,
          [convId]: [...(prev[convId] || []), userMsg],
        }));
        setGuestConversations((prev) => {
          const existingIdx = prev.findIndex((c) => c.id === convId);
          if (existingIdx >= 0) {
            const copy = [...prev];
            copy[existingIdx] = {
              ...copy[existingIdx],
              lastMessagePreview: effectiveMessage.slice(0, 140),
              messageCount: copy[existingIdx].messageCount + 1,
              updatedAtMs: now,
            };
            return copy;
          }
          return [
            {
              id: convId,
              title: convTitle,
              lastMessagePreview: effectiveMessage.slice(0, 140),
              messageCount: 1,
              createdAtMs: now,
              updatedAtMs: now,
            },
            ...prev,
          ];
        });
        if (guestUsedSeconds === 0) {
          setGuestUsedSeconds(1);
          localStorage.setItem(STORAGE_KEYS.GUEST_USED_SEC, '1');
        }
      }

      // If user checked "Save as lasting preference" on feedback, update preference memory
      let activePrefs = preferences;
      if (feedbackContext?.saveAsLasting) {
        const updatedNotes = [
          preferences.notes,
          `Feedback (${feedbackContext.category}): ${feedbackContext.note || 'applied'}`,
        ]
          .filter(Boolean)
          .join(' | ')
          .slice(0, 500);
        activePrefs = { ...preferences, notes: updatedNotes };
        if (user) {
          void saveUserPreferences(user.uid, activePrefs);
        } else {
          setGuestPreferences(activePrefs);
        }
      }

      const executeAiCall = async () => {
        setIsSending(true);
        setAiError(null);
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: effectiveMessage,
              history: activeMessages.slice(-10).map((m) => ({
                role: m.role,
                content: m.content,
              })),
              region,
              preferences: activePrefs,
              feedbackContext: feedbackContext
                ? {
                    category: feedbackContext.category,
                    note: feedbackContext.note,
                    saveAsLasting: feedbackContext.saveAsLasting,
                  }
                : undefined,
              image: attachedImage
                ? {
                    mimeType: attachedImage.mimeType,
                    base64Data: attachedImage.base64Data,
                  }
                : undefined,
            }),
          });

          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'The AI styling service is temporarily unavailable.');
          }

          setAiAvailable(true);
          const aiMsg: ChatMessage = {
            id: makeSafeId('msg'),
            conversationId: convId,
            role: 'assistant',
            content: data.assistantMessage,
            createdAtMs: Date.now(),
            hasImageAnalysis: Boolean(data.imageDeletedFromServer),
            recommendationType: data.recommendationType,
            estimatedTotalText: data.estimatedTotalText ?? null,
            outfitBreakdown: Array.isArray(data.outfitBreakdown) ? data.outfitBreakdown : [],
            products: Array.isArray(data.products) ? data.products : [],
            imageAnalysis: data.imageAnalysis ?? null,
            groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
          };

          if (user) {
            await saveMessageRecord(user.uid, convId, aiMsg);
            await updateConversationRecord(user.uid, convId, {
              lastMessagePreview: aiMsg.content.slice(0, 140),
              messageCount: activeMessages.length + 2,
            });
          } else {
            setGuestMessagesMap((prev) => ({
              ...prev,
              [convId]: [...(prev[convId] || []), aiMsg],
            }));
            setGuestConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      lastMessagePreview: aiMsg.content.slice(0, 140),
                      messageCount: c.messageCount + 1,
                      updatedAtMs: Date.now(),
                    }
                  : c
              )
            );
          }
        } catch (err) {
          const errMessage =
            err instanceof Error
              ? err.message
              : 'The AI styling service could not be reached. Please retry.';
          setAiError(errMessage);
          setLastFailedRequest(() => () => void executeAiCall());
        } finally {
          setIsSending(false);
        }
      };

      await executeAiCall();
    },
    [
      activeConversationId,
      activeMessages,
      ageConfirmed,
      conversations,
      guestTrialExpired,
      guestUsedSeconds,
      pendingImage,
      preferences,
      region,
      user,
    ]
  );

  // Resume pending prompt after confirming 18+
  const handleAgeGateConfirmed = () => {
    handleConfirmAge18();
    if (pendingPromptAfterAge) {
      const promptToRun = pendingPromptAfterAge;
      setPendingPromptAfterAge(null);
      setTimeout(() => {
        void sendMessageToAI(promptToRun);
      }, 50);
    }
  };

  const handleToggleProductBookmark = async (product: ProductRecommendation, resolvedImage: string) => {
    const existing = bookmarks.find(
      (b) =>
        b.type === 'product' &&
        b.title.toLowerCase() === product.name.toLowerCase() &&
        b.brand.toLowerCase() === product.brand.toLowerCase()
    );

    if (existing) {
      if (user) {
        await deleteBookmarkRecord(user.uid, existing.id);
      } else {
        setGuestBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      }
      return;
    }

    const item: BookmarkItem = {
      id: makeSafeId('bm'),
      type: 'product',
      title: product.name,
      subtitle: product.category,
      priceText: product.priceText,
      imageUrl: resolvedImage,
      productUrl: product.productUrl,
      retailer: product.retailer,
      brand: product.brand,
      isAffiliate: product.isAffiliate,
      createdAtMs: Date.now(),
    };

    if (user) {
      await saveBookmarkRecord(user.uid, item);
    } else {
      setGuestBookmarks((prev) => [item, ...prev]);
    }
  };

  const handleToggleOutfitBookmark = async (
    msgId: string,
    pieces: OutfitPiece[],
    estimatedTotalText?: string | null
  ) => {
    const title = pieces.map((p) => p.title).slice(0, 2).join(' + ') || 'Curated Outfit';
    const existing = bookmarks.find((b) => b.type === 'outfit' && b.subtitle === `msg:${msgId}`);

    if (existing) {
      if (user) {
        await deleteBookmarkRecord(user.uid, existing.id);
      } else {
        setGuestBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      }
      return;
    }

    const item: BookmarkItem = {
      id: makeSafeId('bm'),
      type: 'outfit',
      title,
      subtitle: `msg:${msgId}`,
      priceText: estimatedTotalText || '',
      imageUrl: '',
      productUrl: '',
      retailer: 'Wearly Outfit',
      brand: 'Complete Look',
      isAffiliate: false,
      outfitItems: pieces.slice(0, 8),
      createdAtMs: Date.now(),
    };

    if (user) {
      await saveBookmarkRecord(user.uid, item);
    } else {
      setGuestBookmarks((prev) => [item, ...prev]);
    }
  };

  const handleExportData = async () => {
    const payload = user
      ? await exportAllUserData(user.uid)
      : {
          exportedAt: new Date().toISOString(),
          service: 'Wearly (Guest Session)',
          region: region.code,
          ageConfirmed18Plus: ageConfirmed,
          preferences: guestPreferences,
          conversations: guestConversations.map((c) => ({
            ...c,
            messages: guestMessagesMap[c.id] || [],
          })),
          bookmarks: guestBookmarks,
        };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wearly-data-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteConversations = async () => {
    if (user) {
      for (const c of cloudConversations) {
        await deleteConversationRecord(user.uid, c.id);
      }
    } else {
      setGuestConversations([]);
      setGuestMessagesMap({});
    }
    setActiveConversationId(makeSafeId('conv'));
  };

  const handleDeleteAccountOrGuestData = async () => {
    if (user) {
      const uid = user.uid;
      await deleteAllUserData(uid);
      try {
        await deleteUser(user);
      } catch {
        // If Firebase requires recent login for Auth record deletion, data in Firestore is already deleted; sign out cleanly
        await signOut(auth);
      }
    }
    setGuestConversations([]);
    setGuestMessagesMap({});
    setGuestBookmarks([]);
    setGuestPreferences(DEFAULT_PREFERENCES);
    setGuestUsedSeconds(0);
    Object.values(STORAGE_KEYS).forEach((k) => {
      if (k !== STORAGE_KEYS.THEME) localStorage.removeItem(k);
    });
    setActiveConversationId(makeSafeId('conv'));
    setActiveSection('home');
  };

  const hasGuestDataToMigrate =
    guestConversations.length > 0 ||
    guestBookmarks.length > 0 ||
    guestPreferences.preferredStyles.length > 0 ||
    guestPreferences.preferredColors.length > 0 ||
    guestPreferences.likedBrands.length > 0;

  const showWelcomeScreen =
    activeSection === 'home' && activeMessages.length === 0;

  return (
    <div className="min-h-screen flex bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
        }}
        onNewConversation={handleNewConversation}
        user={user}
        guestRemainingSeconds={guestRemainingSeconds}
        onOpenAuth={() => setShowAuthModal(true)}
        onSignOut={() => void signOut(auth)}
        onOpenAffiliateModal={() => setShowAffiliateModal(true)}
        onOpenHelpModal={() => setShowHelpModal(true)}
        onOpenSettingsModal={() => setShowSettingsModal(true)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        bookmarksCount={bookmarks.length}
        conversationsCount={conversations.length}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Compact Top Header (Mobile 3-zone + Desktop utility strip, <= 56px) */}
        <header className="sticky top-0 z-30 h-14 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-900 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 -ml-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveSection('home')}
            className="flex items-center gap-2 lg:hidden"
          >
            <WearlyStarMark className="w-5 h-5 text-slate-900 dark:text-white" />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Wearly
            </span>
          </button>

          {/* Desktop subtle region indicator */}
          <div className="hidden lg:flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{region.name} · {region.currency}</span>
            </button>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('bookmarks')}
              aria-label="Open bookmarks"
              className="relative p-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
            >
              <Bookmark className="w-4 h-4" />
              {bookmarks.length > 0 && (
                <span className="ml-1 text-[11px] font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                  {bookmarks.length}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto">
          {activeSection === 'bookmarks' ? (
            <BookmarksView
              bookmarks={bookmarks}
              onRemoveBookmark={async (id) => {
                if (user) await deleteBookmarkRecord(user.uid, id);
                else setGuestBookmarks((prev) => prev.filter((b) => b.id !== id));
              }}
            />
          ) : activeSection === 'preferences' ? (
            <PreferencesView
              preferences={preferences}
              onSavePreferences={async (next) => {
                if (user) await saveUserPreferences(user.uid, next);
                else setGuestPreferences(next);
              }}
            />
          ) : activeSection === 'conversations' && activeMessages.length === 0 ? (
            <ConversationsView
              conversations={conversations}
              activeConversationId={activeConversationId}
              isGuest={!user}
              onSelectConversation={(id) => {
                setActiveConversationId(id);
                setActiveSection('conversations');
              }}
              onDeleteConversation={async (id) => {
                if (user) {
                  await deleteConversationRecord(user.uid, id);
                } else {
                  setGuestConversations((prev) => prev.filter((c) => c.id !== id));
                  setGuestMessagesMap((prev) => {
                    const copy = { ...prev };
                    delete copy[id];
                    return copy;
                  });
                }
                if (id === activeConversationId) {
                  setActiveConversationId(makeSafeId('conv'));
                }
              }}
              onNewConversation={handleNewConversation}
              onOpenAuth={() => setShowAuthModal(true)}
            />
          ) : showWelcomeScreen ? (
            /* Welcome / Home Conversation Start Canvas */
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 mb-3">
                  <WearlyStarMark className="w-4 h-4" />
                  <span>Conversational Fashion Intelligence</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                  Tell Wearly what you&apos;re dressing for.
                </h1>
                <p className="mt-3 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  No fashion jargon needed. Describe an occasion, a budget, your everyday lifestyle, or upload an inspiration photo—Wearly builds coordinated outfits and finds real items in your region.
                </p>
              </div>

              {/* Optional Quick Context Bar (Region + Optional Department Focus) */}
              <div className="mt-7 flex flex-wrap items-center gap-3 text-xs">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-3 py-2">
                  <Globe className="w-3.5 h-3.5 text-slate-500" />
                  <label htmlFor="welcome-region" className="text-slate-500 dark:text-slate-400">
                    Shopping in
                  </label>
                  <select
                    id="welcome-region"
                    value={region.code}
                    onChange={(e) => {
                      const found = SUPPORTED_REGIONS.find((r) => r.code === e.target.value);
                      if (found) handleChangeRegion(found);
                    }}
                    className="bg-transparent font-semibold text-slate-900 dark:text-white focus:outline-none"
                  >
                    {SUPPORTED_REGIONS.map((r) => (
                      <option key={r.code} value={r.code} className="dark:bg-slate-900">
                        {r.name} ({r.currency})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-3 py-2">
                  <label htmlFor="welcome-dept" className="text-slate-500 dark:text-slate-400">
                    Focus
                  </label>
                  <select
                    id="welcome-dept"
                    value={preferences.genderFocus}
                    onChange={(e) => {
                      const next = {
                        ...preferences,
                        genderFocus: e.target.value as UserPreferences['genderFocus'],
                      };
                      if (user) void saveUserPreferences(user.uid, next);
                      else setGuestPreferences(next);
                    }}
                    className="bg-transparent font-semibold text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="all" className="dark:bg-slate-900">All styles</option>
                    <option value="menswear" className="dark:bg-slate-900">Menswear</option>
                    <option value="womenswear" className="dark:bg-slate-900">Womenswear</option>
                    <option value="unisex" className="dark:bg-slate-900">Unisex</option>
                  </select>
                </div>
              </div>

              {/* Starter Scenarios */}
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => void sendMessageToAI(item.prompt)}
                    className="text-left rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-slate-50/50 dark:hover:bg-slate-900/80 transition-colors group"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {item.title}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Active Conversation Stream */
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
              {/* Saved conversation switcher strip if user has multiple */}
              {conversations.length > 1 && (
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-900">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                    {conversations.find((c) => c.id === activeConversationId)?.title || 'Current session'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveConversationId(makeSafeId('conv'));
                      setActiveSection('conversations');
                    }}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    All conversations ({conversations.length})
                  </button>
                </div>
              )}

              {activeMessages.map((msg, idx) => {
                const isLastAssistant =
                  msg.role === 'assistant' && idx === activeMessages.length - 1;
                const hasRecommendations =
                  (msg.outfitBreakdown && msg.outfitBreakdown.length > 0) ||
                  (msg.products && msg.products.length > 0);
                const outfitBookmarked = bookmarks.some(
                  (b) => b.type === 'outfit' && b.subtitle === `msg:${msg.id}`
                );

                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl bg-[#EFF4FF] dark:bg-blue-950/50 border border-blue-100/80 dark:border-blue-900/50 px-4 py-3 text-slate-900 dark:text-slate-100">
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                        {msg.localPreviewNotice && (
                          <div className="mt-2 text-[11px] text-blue-700 dark:text-blue-300">
                            {msg.localPreviewNotice}
                          </div>
                        )}
                        <div className="mt-1.5 flex items-center justify-end gap-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{formatTime(msg.createdAtMs)}</span>
                          <CheckCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <WearlyAvatarBadge />
                    <div className="flex-1 min-w-0">
                      {/* Conversational Guidance Bubble */}
                      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                        <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                          {msg.content}
                        </p>

                        {msg.estimatedTotalText && (
                          <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                            Estimated total: {msg.estimatedTotalText}
                          </div>
                        )}

                        {/* Visual Intelligence Breakdown (if uploaded image analyzed) */}
                        {msg.imageAnalysis && (
                          <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2 text-xs">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              Visual Style Analysis
                            </div>
                            <div className="text-slate-700 dark:text-slate-300">
                              <span className="font-medium">Observed: </span>
                              {[
                                ...msg.imageAnalysis.observed.categories,
                                ...msg.imageAnalysis.observed.colors,
                                ...msg.imageAnalysis.observed.silhouettes,
                                ...msg.imageAnalysis.observed.materials,
                              ]
                                .filter(Boolean)
                                .join(', ') || 'Garment details identified.'}
                            </div>
                            {msg.imageAnalysis.inferred.pairingNotes && (
                              <div className="text-slate-600 dark:text-slate-400">
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  Styling inference:{' '}
                                </span>
                                {msg.imageAnalysis.inferred.pairingNotes}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {msg.imageAnalysis.inferred.assumptionsNotice}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Outfit Breakdown Card */}
                      {msg.outfitBreakdown && msg.outfitBreakdown.length > 0 && (
                        <>
                          <OutfitBreakdownCard
                            pieces={msg.outfitBreakdown}
                            isBookmarked={outfitBookmarked}
                            onBookmarkOutfit={() =>
                              void handleToggleOutfitBookmark(
                                msg.id,
                                msg.outfitBreakdown || [],
                                msg.estimatedTotalText
                              )
                            }
                          />
                          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            Prices may vary. Check retailer for latest pricing and availability.
                          </p>
                        </>
                      )}

                      {/* Compact Product Cards */}
                      {msg.products && msg.products.length > 0 && (
                        <ProductCardsSection
                          products={msg.products}
                          bookmarks={bookmarks}
                          onToggleBookmark={(product, img) =>
                            void handleToggleProductBookmark(product, img)
                          }
                        />
                      )}

                      {/* Verified Google Search Grounding Sources */}
                      {msg.groundingSources && msg.groundingSources.length > 0 && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenSourcesMsgId(openSourcesMsgId === msg.id ? null : msg.id)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                          >
                            <span>Sources checked ({msg.groundingSources.length})</span>
                            {openSourcesMsgId === msg.id ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                          {openSourcesMsgId === msg.id && (
                            <ul className="mt-1.5 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {msg.groundingSources.map((src, sIdx) => (
                                <li key={sIdx} className="truncate">
                                  <a
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    {src.title}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Feedback Refinement Row */}
                      {isLastAssistant && hasRecommendations && (
                        <FeedbackBar
                          disabled={isSending}
                          appliedFeedback={msg.feedbackApplied}
                          onSubmitFeedback={(category, note, saveAsLasting) => {
                            const prompt = note
                              ? `Feedback (${category}): ${note}. Please refine the previous recommendation.`
                              : `Feedback (${category}): Please refine the previous recommendation accordingly.`;
                            void sendMessageToAI(prompt, {
                              category,
                              note,
                              saveAsLasting,
                              targetMessageId: msg.id,
                            });
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              {/* First-Recommendation Guest Registration Prompt (PRD §11.1) */}
              {hasFirstGuestRecommendation && !guestPromoDismissed && !user && (
                <div className="rounded-2xl border border-blue-200/90 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Like where this is going?</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Create a free Wearly account with Google to save this conversation, sync your bookmarks, and remove the 30-minute guest limit.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowAuthModal(true)}
                      className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                    >
                      Continue with Google
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuestPromoDismissed(true)}
                      aria-label="Dismiss sign-in prompt"
                      className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Loading Indicator */}
              {isSending && (
                <div className="flex items-start gap-3">
                  <WearlyAvatarBadge />
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 inline-flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    <span>Styling recommendations &amp; checking live availability...</span>
                  </div>
                </div>
              )}

              {/* AI Service Error & Retry Banner (PRD §13.6) */}
              {aiError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/30 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                      <div className="font-semibold">AI styling temporarily unavailable</div>
                      <p className="mt-0.5">{aiError}</p>
                    </div>
                  </div>
                  {lastFailedRequest && (
                    <button
                      type="button"
                      onClick={() => lastFailedRequest()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          )}
        </main>

        {/* Sticky Bottom Chat Composer (visible on Home & Conversations) */}
        {(activeSection === 'home' || activeSection === 'conversations') && (
          <footer className="sticky bottom-0 z-20 bg-gradient-to-t from-white via-white to-white/90 dark:from-slate-950 dark:via-slate-950 dark:to-slate-950/90 pt-2 pb-3 px-4 sm:px-6 border-t border-slate-100/80 dark:border-slate-900/80">
            <div className="max-w-3xl mx-auto">
              {/* Guest trial expired banner */}
              {guestTrialExpired && (
                <div className="mb-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Your 30-minute guest trial has ended. Sign in with Google to continue styling.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(true)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Sign in free
                  </button>
                </div>
              )}

              {/* Image attachment validation error */}
              {imageError && (
                <div className="mb-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
                  <span>{imageError}</span>
                  <button type="button" onClick={() => setImageError(null)} aria-label="Dismiss error">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Attached Image Preview */}
              {pendingImage && (
                <div className="mb-2 inline-flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-2 pr-3">
                  <img
                    src={pendingImage.previewUrl}
                    alt="Uploaded fashion reference"
                    className="w-10 h-10 rounded-lg object-cover"
                  />
                  <div className="text-xs">
                    <div className="font-medium text-slate-800 dark:text-slate-100 max-w-[180px] truncate">
                      {pendingImage.fileName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Deleted from server immediately after analysis
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    aria-label="Remove attached image"
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Quick Prompts Popover */}
              {showQuickPromptsMenu && (
                <div className="mb-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-lg grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.title}
                      type="button"
                      onClick={() => {
                        setShowQuickPromptsMenu(false);
                        setInputText(qp.prompt);
                      }}
                      className="text-left rounded-xl px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <div className="font-semibold text-slate-900 dark:text-white">{qp.title}</div>
                      <div className="text-slate-500 dark:text-slate-400 truncate">{qp.prompt}</div>
                    </button>
                  ))}
                </div>
              )}

              {/* Composer Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessageToAI(inputText);
                }}
                className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] focus-within:border-blue-400 dark:focus-within:border-blue-600 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setShowQuickPromptsMenu((s) => !s)}
                  aria-label="Prompt ideas"
                  className="w-10 h-10 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                </button>

                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isSending || guestTrialExpired}
                  placeholder={
                    guestTrialExpired
                      ? 'Sign in with Google to continue...'
                      : "Describe what you're looking for..."
                  }
                  maxLength={4000}
                  className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none min-w-0 py-2"
                />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageFileSelect(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isSending || guestTrialExpired}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload outfit or garment image (max 5 MB)"
                  title="Upload outfit or garment image (max 5 MB)"
                  className="w-10 h-10 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
                >
                  <ImagePlus className="w-5 h-5" />
                </button>

                <button
                  type="submit"
                  disabled={isSending || guestTrialExpired || (!inputText.trim() && !pendingImage)}
                  aria-label="Send message"
                  className="w-10 h-10 rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 flex items-center justify-center shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-1.5 flex items-center justify-between px-2 text-[11px] text-slate-400 dark:text-slate-500">
                <button
                  type="button"
                  onClick={() => setShowAffiliateModal(true)}
                  className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors text-left"
                >
                  Wearly may earn a commission from qualifying purchases.
                </button>
                <span className="hidden sm:inline">18+ only</span>
              </div>
            </div>
          </footer>
        )}
      </div>

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Modals */}
      {showAuthModal && (
        <AuthModal
          hasGuestData={hasGuestDataToMigrate}
          onGoogleSignIn={handleGoogleSignIn}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showAgeModal && (
        <AgeGateModal
          onConfirm18Plus={handleAgeGateConfirmed}
          onCancel={() => {
            setShowAgeModal(false);
            setPendingPromptAfterAge(null);
          }}
        />
      )}

      {showAffiliateModal && (
        <AffiliateDisclosureModal onClose={() => setShowAffiliateModal(false)} />
      )}

      {showHelpModal && (
        <HelpSupportModal aiAvailable={aiAvailable} onClose={() => setShowHelpModal(false)} />
      )}

      {showSettingsModal && (
        <SettingsPrivacyModal
          user={user}
          region={region}
          ageConfirmed={ageConfirmed}
          onChangeRegion={handleChangeRegion}
          onConfirmAge={handleConfirmAge18}
          onExportData={handleExportData}
          onDeleteConversations={handleDeleteConversations}
          onDeleteAccountOrGuestData={handleDeleteAccountOrGuestData}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
}
