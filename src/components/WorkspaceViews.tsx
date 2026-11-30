import React, { useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  MessageSquare,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  BookmarkItem,
  ConversationSummary,
  DEFAULT_PREFERENCES,
  UserPreferences,
} from '../types/wearly';
import { buildAffiliateRedirectUrl, sanitizeTagList } from '../lib/validation';
import { ProductVisual } from './ProductVisual';

/* ============================================================================
 * 1. Conversations History View
 * ========================================================================== */
interface ConversationsViewProps {
  conversations: ConversationSummary[];
  activeConversationId: string;
  isGuest: boolean;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onNewConversation: () => void;
  onOpenAuth: () => void;
}

export const ConversationsView: React.FC<ConversationsViewProps> = ({
  conversations,
  activeConversationId,
  isGuest,
  onSelectConversation,
  onDeleteConversation,
  onNewConversation,
  onOpenAuth,
}) => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Conversations
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isGuest
              ? 'Guest conversations stay in this browser until you sign in or clear them.'
              : 'Reopen any previous styling session to continue refining your look.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewConversation}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors min-h-[40px]"
        >
          <Plus className="w-4 h-4" />
          <span>New conversation</span>
        </button>
      </div>

      {isGuest && (
        <div className="mb-5 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-lg">
            Sign in with Google to sync your styling conversations across devices and remove the 30-minute guest limit.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors min-h-[36px]"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {conversations.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <MessageSquare className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            No conversations yet
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Start a new conversation to discover outfits and products tailored to your needs.
          </p>
          <button
            type="button"
            onClick={onNewConversation}
            className="mt-4 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700"
          >
            Start styling
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className={`group rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                  isActive
                    ? 'border-blue-300 bg-blue-50/40 dark:border-blue-800 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {conv.title}
                    </span>
                    {isActive && (
                      <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0">
                        · Active
                      </span>
                    )}
                  </div>
                  {conv.lastMessagePreview && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {conv.lastMessagePreview}
                    </p>
                  )}
                  <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {conv.messageCount} messages · {new Date(conv.updatedAtMs).toLocaleDateString()}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteConversation(conv.id)}
                  aria-label={`Delete conversation ${conv.title}`}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. Bookmarks View
 * ========================================================================== */
interface BookmarksViewProps {
  bookmarks: BookmarkItem[];
  onRemoveBookmark: (id: string) => void;
}

export const BookmarksView: React.FC<BookmarksViewProps> = ({ bookmarks, onRemoveBookmark }) => {
  const [tab, setTab] = useState<'all' | 'product' | 'outfit'>('all');

  const filtered = bookmarks.filter((b) => (tab === 'all' ? true : b.type === tab));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Bookmarks</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Lightweight saved outfits and products from your styling conversations.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
          {(['all', 'outfit', 'product'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors capitalize ${
                tab === t
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t === 'all' ? 'All' : t === 'outfit' ? 'Outfits' : 'Products'}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <Bookmark className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            No saved items yet
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tap the heart on any product card or save an outfit breakdown inside a conversation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
            >
              <div>
                {item.type === 'product' ? (
                  <div className="aspect-[4/3] w-full">
                    <ProductVisual
                      product={{
                        visualSlotKey: null,
                        category: item.subtitle || 'Clothing',
                        name: item.title,
                      }}
                      className="w-full h-full"
                    />
                  </div>
                ) : (
                  <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Saved Complete Outfit
                  </div>
                )}

                <div className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {item.brand || item.subtitle}
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                    {item.title}
                  </h3>
                  {item.priceText && (
                    <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {item.priceText}
                    </div>
                  )}
                  {item.type === 'outfit' && item.outfitItems && item.outfitItems.length > 0 && (
                    <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {item.outfitItems.slice(0, 4).map((piece, idx) => (
                        <li key={idx} className="truncate">
                          {piece.step}. {piece.category}: {piece.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="px-4 pb-4 pt-1 flex items-center justify-between gap-2">
                {item.type === 'product' && item.productUrl ? (
                  <a
                    href={buildAffiliateRedirectUrl({
                      productUrl: item.productUrl,
                      name: item.title,
                      retailer: item.retailer || item.brand || 'Retailer',
                      isAffiliate: item.isAffiliate,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 min-h-[38px]"
                  >
                    <span>View product</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Saved {new Date(item.createdAtMs).toLocaleDateString()}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => onRemoveBookmark(item.id)}
                  aria-label={`Remove ${item.title}`}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. Preferences Memory View (PRD §9)
 * ========================================================================== */
interface PreferencesViewProps {
  preferences: UserPreferences;
  onSavePreferences: (prefs: UserPreferences) => Promise<void> | void;
}

const TagListEditor: React.FC<{
  label: string;
  placeholder: string;
  items: string[];
  maxItems: number;
  onChange: (next: string[]) => void;
}> = ({ label, placeholder, items, maxItems, onChange }) => {
  const [draft, setDraft] = useState('');

  const addDraft = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange(sanitizeTagList([...items, trimmed], maxItems, 60));
    setDraft('');
  };

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addDraft();
            }
          }}
          placeholder={placeholder}
          maxLength={60}
          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        />
        <button
          type="button"
          onClick={addDraft}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          Add
        </button>
      </div>
      {items.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x !== item))}
                aria-label={`Remove ${item}`}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export const PreferencesView: React.FC<PreferencesViewProps> = ({
  preferences,
  onSavePreferences,
}) => {
  const [form, setForm] = useState<UserPreferences>(preferences);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePreferences(form);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setForm(DEFAULT_PREFERENCES);
    await onSavePreferences(DEFAULT_PREFERENCES);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Style Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          Wearly learns your style over time. Review, edit, or clear stored preferences at any time. Body measurements and personal clothing sizes are never collected.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pref-gender" className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
              Department focus
            </label>
            <select
              id="pref-gender"
              value={form.genderFocus}
              onChange={(e) =>
                setForm({ ...form, genderFocus: e.target.value as UserPreferences['genderFocus'] })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="all">All styles (Men&apos;s, Women&apos;s &amp; Unisex)</option>
              <option value="menswear">Menswear</option>
              <option value="womenswear">Womenswear</option>
              <option value="unisex">Unisex</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-budget" className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
              Budget expectation
            </label>
            <select
              id="pref-budget"
              value={form.budgetTier}
              onChange={(e) =>
                setForm({ ...form, budgetTier: e.target.value as UserPreferences['budgetTier'] })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="flexible">Flexible / varies by occasion</option>
              <option value="budget">Budget-conscious</option>
              <option value="mid-range">Mid-range</option>
              <option value="premium">Premium</option>
              <option value="luxury">Luxury</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="pref-lifestyle" className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
            Lifestyle context (optional)
          </label>
          <input
            id="pref-lifestyle"
            type="text"
            value={form.lifestyle}
            onChange={(e) => setForm({ ...form, lifestyle: e.target.value })}
            placeholder="e.g. Hybrid office worker, frequent traveller, student"
            maxLength={120}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </div>

        <TagListEditor
          label="Preferred styles"
          placeholder="e.g. Smart casual, Minimalist, Streetwear"
          items={form.preferredStyles}
          maxItems={15}
          onChange={(next) => setForm({ ...form, preferredStyles: next })}
        />

        <TagListEditor
          label="Preferred colours"
          placeholder="e.g. Navy, Beige, Olive, Charcoal"
          items={form.preferredColors}
          maxItems={15}
          onChange={(next) => setForm({ ...form, preferredColors: next })}
        />

        <TagListEditor
          label="Liked brands"
          placeholder="e.g. COS, Uniqlo, Adidas, Arket"
          items={form.likedBrands}
          maxItems={15}
          onChange={(next) => setForm({ ...form, likedBrands: next })}
        />

        <TagListEditor
          label="Disliked brands (avoid recommending)"
          placeholder="Add brands you prefer to skip"
          items={form.dislikedBrands}
          maxItems={15}
          onChange={(next) => setForm({ ...form, dislikedBrands: next })}
        />

        <div>
          <label htmlFor="pref-notes" className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
            General styling notes
          </label>
          <textarea
            id="pref-notes"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="e.g. Prefer breathable natural fabrics, low-profile sneakers, minimal logos..."
            maxLength={500}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear all preferences</span>
          </button>

          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                Preferences saved
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-slate-900 dark:bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save preferences'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
