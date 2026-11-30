export type NavSection = 'home' | 'conversations' | 'bookmarks' | 'preferences';

export interface RegionOption {
  code: string;
  name: string;
  currency: string;
  symbol: string;
}

export const SUPPORTED_REGIONS: RegionOption[] = [
  { code: 'US', name: 'United States', currency: 'USD', symbol: '$' },
  { code: 'UK', name: 'United Kingdom', currency: 'GBP', symbol: '£' },
  { code: 'EU', name: 'European Union', currency: 'EUR', symbol: '€' },
  { code: 'CA', name: 'Canada', currency: 'CAD', symbol: 'C$' },
  { code: 'AU', name: 'Australia', currency: 'AUD', symbol: 'A$' },
  { code: 'ZA', name: 'South Africa', currency: 'ZAR', symbol: 'R' },
  { code: 'JP', name: 'Japan', currency: 'JPY', symbol: '¥' },
];

export interface OutfitPiece {
  step: number;
  category: string;
  title: string;
  description: string;
  limitation?: string;
  visualSlotKey?: string | null;
}

export interface ProductRecommendation {
  id: string;
  name: string;
  brand: string;
  retailer: string;
  category: string;
  priceText: string;
  numericPrice: number | null;
  priceVerified: boolean;
  rating: number | null;
  reviewCount: string | null;
  reviewSummary: string;
  sizingNote: string | null;
  availabilityStatus: 'In stock' | 'Limited stock' | 'Unavailable' | 'Check retailer';
  alternativeSuggestion?: string | null;
  productUrl: string;
  isAffiliate: boolean;
  sellerTrustWarning?: string | null;
  visualSlotKey?: string | null;
}

export interface ImageAnalysisSummary {
  observed: {
    categories: string[];
    colors: string[];
    patterns: string[];
    silhouettes: string[];
    materials: string[];
  };
  inferred: {
    styleCharacteristics: string[];
    pairingNotes: string;
    assumptionsNotice: string;
  };
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAtMs: number;
  hasImageAnalysis: boolean;
  localPreviewNotice?: string;
  recommendationType?: 'outfit' | 'products' | 'guidance' | 'clarification';
  estimatedTotalText?: string | null;
  outfitBreakdown?: OutfitPiece[];
  products?: ProductRecommendation[];
  imageAnalysis?: ImageAnalysisSummary | null;
  groundingSources?: GroundingSource[];
  feedbackApplied?: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  lastMessagePreview: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserPreferences {
  preferredStyles: string[];
  preferredColors: string[];
  likedBrands: string[];
  dislikedBrands: string[];
  genderFocus: 'all' | 'menswear' | 'womenswear' | 'unisex';
  lifestyle: string;
  budgetTier: 'budget' | 'mid-range' | 'premium' | 'luxury' | 'flexible';
  notes: string;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  preferredStyles: [],
  preferredColors: [],
  likedBrands: [],
  dislikedBrands: [],
  genderFocus: 'all',
  lifestyle: '',
  budgetTier: 'flexible',
  notes: '',
};

export interface BookmarkItem {
  id: string;
  type: 'product' | 'outfit';
  title: string;
  subtitle: string;
  priceText: string;
  imageUrl: string;
  productUrl: string;
  retailer: string;
  brand: string;
  isAffiliate: boolean;
  outfitItems?: OutfitPiece[];
  createdAtMs: number;
}

export const STUDIO_IMAGE_MAP: Record<string, string> = {
  'beige-polo': '/src/assets/images/product_beige_knit_polo_1796029538227.jpg',
  'navy-trousers': '/src/assets/images/product_navy_trousers_1796029540440.jpg',
  'white-sneakers': '/src/assets/images/product_white_sneakers_1796029539579.jpg',
  'leather-watch': '/src/assets/images/product_leather_watch_1796029539657.jpg',
  'tailored-coat': '/src/assets/images/product_tailored_coat_1796029539267.jpg',
  'leather-bag': '/src/assets/images/product_leather_crossbody_1796029540028.jpg',
};
