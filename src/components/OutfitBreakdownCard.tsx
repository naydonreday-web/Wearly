import React from 'react';
import { Bookmark, Check } from 'lucide-react';
import { OutfitPiece, STUDIO_IMAGE_MAP } from '../types/wearly';
import { ProductVisual } from './ProductVisual';

interface OutfitBreakdownCardProps {
  pieces: OutfitPiece[];
  isBookmarked: boolean;
  onBookmarkOutfit: () => void;
}

function resolvePieceSlot(piece: OutfitPiece): string | null {
  if (piece.visualSlotKey && STUDIO_IMAGE_MAP[piece.visualSlotKey]) {
    return piece.visualSlotKey;
  }
  const text = `${piece.category} ${piece.title}`.toLowerCase();
  if (text.includes('polo') || text.includes('top') || text.includes('shirt')) return 'beige-polo';
  if (text.includes('trouser') || text.includes('bottom') || text.includes('pant')) return 'navy-trousers';
  if (text.includes('sneaker') || text.includes('footwear') || text.includes('shoe')) return 'white-sneakers';
  if (text.includes('watch') || text.includes('accessor')) return 'leather-watch';
  if (text.includes('coat') || text.includes('jacket') || text.includes('outer')) return 'tailored-coat';
  if (text.includes('bag')) return 'leather-bag';
  return null;
}

export const OutfitBreakdownCard: React.FC<OutfitBreakdownCardProps> = ({
  pieces,
  isBookmarked,
  onBookmarkOutfit,
}) => {
  if (!pieces || pieces.length === 0) return null;

  return (
    <div className="mt-3 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
          Outfit breakdown
        </h3>
        <button
          type="button"
          onClick={onBookmarkOutfit}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[36px] ${
            isBookmarked
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
          aria-label={isBookmarked ? 'Outfit saved to bookmarks' : 'Save outfit to bookmarks'}
        >
          {isBookmarked ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
          <span>{isBookmarked ? 'Saved' : 'Save outfit'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* Numbered head-to-toe list */}
        <ol className="md:col-span-6 space-y-4">
          {pieces.map((piece, idx) => {
            const slot = resolvePieceSlot(piece);
            return (
              <li key={`${piece.step}-${idx}`} className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0">
                    {piece.step || idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {piece.category}
                    </div>
                    <p className="mt-0.5 text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {piece.description || piece.title}
                    </p>
                    {piece.limitation && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Note: {piece.limitation}
                      </p>
                    )}
                  </div>
                </div>
                {/* Mobile-only compact piece thumbnail matching mobile mockup */}
                <div className="md:hidden shrink-0 w-14 h-14 rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800">
                  <ProductVisual
                    product={{
                      visualSlotKey: slot,
                      category: piece.category,
                      name: piece.title,
                    }}
                    className="w-full h-full"
                  />
                </div>
              </li>
            );
          })}
        </ol>

        {/* Desktop studio flatlay grid with numbered callout pins */}
        <div className="hidden md:grid md:col-span-6 grid-cols-2 gap-2.5">
          {pieces.slice(0, 4).map((piece, idx) => {
            const slot = resolvePieceSlot(piece);
            return (
              <div
                key={`visual-${piece.step}-${idx}`}
                className="relative rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-800/80 aspect-square"
              >
                <span className="absolute top-2 left-2 z-10 w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-semibold tabular-nums flex items-center justify-center shadow-xs">
                  {piece.step || idx + 1}
                </span>
                <ProductVisual
                  product={{
                    visualSlotKey: slot,
                    category: piece.category,
                    name: piece.title,
                  }}
                  className="w-full h-full"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
