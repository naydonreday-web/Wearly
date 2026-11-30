import React, { useState } from 'react';
import { Check, Coins, MoreHorizontal, Palette, Ruler, Shirt, Tag, ThumbsDown, X } from 'lucide-react';

const FEEDBACK_OPTIONS = [
  { id: 'Too expensive', label: 'Too expensive', icon: Coins },
  { id: 'Wrong style', label: 'Wrong style', icon: Shirt },
  { id: 'Wrong colour', label: 'Wrong colour', icon: Palette },
  { id: 'Wrong fit or appearance', label: 'Wrong fit', icon: Ruler },
  { id: 'Wrong brand', label: 'Wrong brand', icon: Tag },
  { id: 'Not suitable', label: 'Not suitable', icon: ThumbsDown },
  { id: 'Other', label: 'Other', icon: MoreHorizontal },
] as const;

interface FeedbackBarProps {
  disabled: boolean;
  appliedFeedback?: string;
  onSubmitFeedback: (category: string, note: string, saveAsLasting: boolean) => void;
}

export const FeedbackBar: React.FC<FeedbackBarProps> = ({
  disabled,
  appliedFeedback,
  onSubmitFeedback,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [saveAsLasting, setSaveAsLasting] = useState(false);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory) return;
    onSubmitFeedback(selectedCategory, note.trim(), saveAsLasting);
    setSelectedCategory(null);
    setNote('');
    setSaveAsLasting(false);
  };

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          How did I do?
        </span>
        {appliedFeedback && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
            <Check className="w-3 h-3" />
            Refined for: {appliedFeedback}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {FEEDBACK_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = selectedCategory === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => setSelectedCategory(active ? null : opt.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[36px] whitespace-nowrap shrink-0 disabled:opacity-50 ${
                active
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {selectedCategory && (
        <form
          onSubmit={handleConfirm}
          className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Refine recommendation: {selectedCategory}
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              aria-label="Cancel refinement"
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              selectedCategory === 'Too expensive'
                ? 'Optional: target budget (e.g. under $120)...'
                : selectedCategory === 'Wrong colour'
                ? 'Optional: preferred colours (e.g. olive, charcoal)...'
                : 'Optional: tell Wearly what to adjust...'
            }
            maxLength={240}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveAsLasting}
                onChange={(e) => setSaveAsLasting(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Remember as a lasting preference</span>
            </label>
            <button
              type="submit"
              disabled={disabled}
              className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors min-h-[34px]"
            >
              Refine recommendations
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
