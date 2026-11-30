import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, ExternalLink, Heart, SlidersHorizontal, Sparkles, Star } from 'lucide-react';
import { BookmarkItem, ProductRecommendation } from '../types/wearly';
import { buildAffiliateRedirectUrl, resolveProductImage } from '../lib/validation';
import { ProductVisual } from './ProductVisual';

interface ProductCardsSectionProps {
  products: ProductRecommendation[];
  bookmarks: BookmarkItem[];
  onToggleBookmark: (product: ProductRecommendation, resolvedImage: string) => void;
}

export const ProductCardsSection: React.FC<ProductCardsSectionProps> = ({
  products,
  bookmarks,
  onToggleBookmark,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [priceFilter, setPriceFilter] = useState<'all' | 'under50' | 'under100' | 'under200'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );
  const brands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand).filter(Boolean))),
    [products]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (brandFilter !== 'all' && p.brand !== brandFilter) return false;
      if (priceFilter !== 'all') {
        if (p.numericPrice === null) return false;
        if (priceFilter === 'under50' && p.numericPrice > 50) return false;
        if (priceFilter === 'under100' && p.numericPrice > 100) return false;
        if (priceFilter === 'under200' && p.numericPrice > 200) return false;
      }
      return true;
    });
  }, [products, categoryFilter, brandFilter, priceFilter]);

  if (!products || products.length === 0) return null;

  const hasActiveFilter = priceFilter !== 'all' || categoryFilter !== 'all' || brandFilter !== 'all';

  return (
    <section className="mt-5" aria-label="Product recommendations">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
          Recommended for you
        </h3>
        <button
          type="button"
          onClick={() => setFiltersOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] whitespace-nowrap shrink-0 ${
            filtersOpen || hasActiveFilter
              ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <span>Filters</span>
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Basic Filters Panel (Price, Category, Brand per PRD §7.8) */}
      {filtersOpen && (
        <div className="mb-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-price" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Price
            </label>
            <select
              id="filter-price"
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as typeof priceFilter)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">Any price</option>
              <option value="under50">Under 50</option>
              <option value="under100">Under 100</option>
              <option value="under200">Under 200</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-category" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Category
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">All categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-brand" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Brand
            </label>
            <select
              id="filter-brand"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">All brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setPriceFilter('all');
                setCategoryFilter('all');
                setBrandFilter('all');
              }}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline ml-auto"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-300">
          No products match the selected filters. Try resetting your price or category filter.
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 thin-scrollbar snap-x snap-mandatory">
          {filteredProducts.map((product) => {
            const isBookmarked = bookmarks.some(
              (b) => b.type === 'product' && b.title.toLowerCase() === product.name.toLowerCase() && b.brand.toLowerCase() === product.brand.toLowerCase()
            );
            const isExpanded = expandedProductId === product.id;
            const isUnavailable = product.availabilityStatus === 'Unavailable';
            const redirectHref = buildAffiliateRedirectUrl(product);
            const fallbackImage = resolveProductImage(product) || '';

            return (
              <article
                key={product.id}
                className="group snap-start w-[188px] sm:w-[202px] shrink-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div>
                  {/* Image container with bookmark heart */}
                  <div className="relative aspect-square w-full">
                    <ProductVisual product={product} className="w-full h-full" />
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(product, fallbackImage)}
                      aria-label={isBookmarked ? `Remove ${product.name} from bookmarks` : `Bookmark ${product.name}`}
                      className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:scale-105 transition-transform shadow-xs"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isBookmarked ? 'fill-rose-500 text-rose-500' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Card Body */}
                  <div className="p-3">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      {product.brand}
                    </div>
                    <h4 className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 min-h-[2.25rem]">
                      {product.name}
                    </h4>

                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {product.priceText}
                      </span>
                      {!product.priceVerified && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          unverified
                        </span>
                      )}
                    </div>

                    {/* Rating & Availability as clean unboxed metadata */}
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      {product.rating !== null ? (
                        <>
                          <span className="font-medium text-slate-800 dark:text-slate-200">{product.rating.toFixed(1)}</span>
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                          {product.reviewCount && (
                            <span className="text-slate-500 dark:text-slate-400">({product.reviewCount})</span>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">No verified rating</span>
                      )}
                    </div>

                    <div
                      className={`mt-1 text-[11px] font-medium ${
                        isUnavailable
                          ? 'text-rose-600 dark:text-rose-400'
                          : product.availabilityStatus === 'Limited stock'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {product.availabilityStatus}
                    </div>

                    {/* Seller Trust Warning if unverified */}
                    {product.sellerTrustWarning && (
                      <div className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-700 dark:text-amber-300 leading-tight">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{product.sellerTrustWarning}</span>
                      </div>
                    )}

                    {/* Expandable reviews & sizing details */}
                    <button
                      type="button"
                      onClick={() => setExpandedProductId(isExpanded ? null : product.id)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span>{isExpanded ? 'Hide review notes' : 'Reviews & sizing'}</span>
                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>

                    {isExpanded && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
                        <p>{product.reviewSummary}</p>
                        {product.sizingNote && (
                          <p className="text-slate-500 dark:text-slate-400">Sizing: {product.sizingNote}</p>
                        )}
                        <p className="text-slate-500 dark:text-slate-400">Retailer: {product.retailer}</p>
                        {isUnavailable && product.alternativeSuggestion && (
                          <p className="text-blue-700 dark:text-blue-300 font-medium">
                            Alternative: {product.alternativeSuggestion}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer: Affiliate disclosure + Action */}
                <div className="px-3 pb-3 pt-1">
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                    {product.isAffiliate ? (
                      <>
                        <Sparkles className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span>Affiliate · {product.retailer}</span>
                      </>
                    ) : (
                      <span className="truncate">Direct · {product.retailer}</span>
                    )}
                  </div>

                  {isUnavailable ? (
                    <a
                      href={redirectHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors min-h-[38px]"
                    >
                      <span>Check retailer</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <a
                      href={redirectHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors min-h-[38px]"
                    >
                      <span>View product</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
