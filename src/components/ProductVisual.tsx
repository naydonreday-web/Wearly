import React, { useState } from 'react';
import { ProductRecommendation } from '../types/wearly';
import { resolveProductImage } from '../lib/validation';

interface ProductVisualProps {
  product: Pick<ProductRecommendation, 'visualSlotKey' | 'category' | 'name'>;
  className?: string;
}

const CategoryFallbackSvg: React.FC<{ category: string }> = ({ category }) => {
  const lower = category.toLowerCase();
  if (lower.includes('foot') || lower.includes('shoe') || lower.includes('sneaker')) {
    return (
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-12 h-12 text-slate-400 dark:text-slate-500">
        <path d="M10 38c6 0 11-5 14-12l10 6c5 3 12 4 20 5 2 .3 3 2 3 4v4H9v-4c0-1.7 1-3 1-3Z" strokeLinejoin="round" />
        <path d="M9 45h48" />
      </svg>
    );
  }
  if (lower.includes('watch') || lower.includes('jewel')) {
    return (
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-12 h-12 text-slate-400 dark:text-slate-500">
        <rect x="24" y="8" width="16" height="10" rx="2" />
        <rect x="24" y="46" width="16" height="10" rx="2" />
        <circle cx="32" cy="32" r="14" />
        <path d="M32 24v8l5 3" strokeLinecap="round" />
      </svg>
    );
  }
  if (lower.includes('bag')) {
    return (
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-12 h-12 text-slate-400 dark:text-slate-500">
        <rect x="14" y="22" width="36" height="28" rx="4" />
        <path d="M23 22v-4a9 9 0 0 1 18 0v4" />
        <path d="M28 33h8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-12 h-12 text-slate-400 dark:text-slate-500">
      <path d="M22 14l10 5 10-5 10 8-5 10-6-3v23H23V29l-6 3-5-10 10-8Z" strokeLinejoin="round" />
    </svg>
  );
};

export const ProductVisual: React.FC<ProductVisualProps> = ({ product, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = resolveProductImage(product);

  if (!resolvedSrc || imgFailed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F4F5F7] dark:bg-slate-800/80 text-center p-3 ${className}`}
      >
        <CategoryFallbackSvg category={product.category} />
        <span className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 line-clamp-1">
          {product.category}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#F4F5F7] dark:bg-slate-800/80 ${className}`}>
      <img
        src={resolvedSrc}
        alt={product.name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-contain p-2 transition-transform duration-200 group-hover:scale-[1.03]"
      />
    </div>
  );
};
