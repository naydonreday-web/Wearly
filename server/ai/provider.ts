import { GoogleGenAI, GenerateContentResponse } from '@google/genai';

export interface StylePreferencesContext {
  preferredStyles: string[];
  preferredColors: string[];
  likedBrands: string[];
  dislikedBrands: string[];
  genderFocus: string;
  lifestyle?: string;
  budgetTier: string;
  notes?: string;
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface ImageAttachmentInput {
  mimeType: string;
  base64Data: string;
}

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

export interface StyleRecommendationResult {
  assistantMessage: string;
  recommendationType: 'outfit' | 'products' | 'guidance' | 'clarification';
  estimatedTotalText: string | null;
  outfitBreakdown: OutfitPiece[];
  products: ProductRecommendation[];
  imageAnalysis: ImageAnalysisSummary | null;
  groundingSources: GroundingSource[];
  imageDeletedFromServer: boolean;
}

export interface ChatStyleRequest {
  message: string;
  history: ChatTurnInput[];
  region: {
    code: string;
    name: string;
    currency: string;
    symbol: string;
  };
  preferences?: StylePreferencesContext;
  feedbackContext?: {
    category: string;
    saveAsLasting: boolean;
    note?: string;
  };
  image?: ImageAttachmentInput;
}

export interface AIStyleProvider {
  readonly name: string;
  isConfigured(): boolean;
  generateStyleGuidance(input: ChatStyleRequest): Promise<StyleRecommendationResult>;
}

const SYSTEM_INSTRUCTION = `You are Wearly ("Your AI Style Buddy"), a practical, honest, conversational AI fashion intelligence companion.

CORE PRINCIPLES:
1. User intent first: Users do not need to know fashion jargon. Translate natural descriptions (occasions, vibes, budgets, lifestyles, uploaded photos) into clear, wearable guidance.
2. Gender-inclusive & practical: Support men's, women's, and unisex fashion without stereotyping styles or colours. Never ask for or require body measurements or personal clothing sizes.
3. Ask clarifying questions when essential context (such as occasion, rough budget, or style direction) is genuinely ambiguous—set recommendationType to "clarification" and ask 1-3 crisp questions rather than inventing assumptions.
4. Honesty over persuasion (CRITICAL):
   - Use Google Search to discover real, currently available products from official brand stores, independent retailers, marketplaces, and secondhand platforms suited to the user's selected country/region.
   - NEVER fabricate prices, customer ratings, review counts, specifications, or stock availability. If a figure is not confirmed in search results, set priceText to "Check retailer", priceVerified to false, rating to null, and availabilityStatus to "Check retailer".
   - If a product is unavailable, set availabilityStatus to "Unavailable" and provide an alternativeSuggestion.
   - If a seller's legitimacy cannot be verified, include a concise sellerTrustWarning.
   - Affiliate status NEVER affects ranking: rank strictly by user request match, preferences, budget fit, quality signals, and availability. Include a realistic mix of direct retailers and affiliate-eligible retailers, marking isAffiliate honestly.
5. Outfit quality & presentation:
   - For complete outfit recommendations (recommendationType: "outfit"), provide a numbered head-to-toe breakdown (1. Top, 2. Bottom, 3. Footwear, 4. Accessories / Outerwear as appropriate). Explain WHY each piece works together and note any practical limitations.
   - Show estimatedTotalText (e.g. "$184") ONLY when reliable prices are available for the core pieces; otherwise null.
6. Visual intelligence (when an image is provided):
   - Strictly separate visually observed facts (categories, colours, patterns, silhouettes, visually identifiable materials) from inferred assumptions.
   - Never fabricate or claim AI-generated virtual try-on renders.
7. Visual slot hints:
   - If a piece or product closely corresponds to one of these standard studio archetypes, set visualSlotKey to it, otherwise null:
     "beige-polo", "navy-trousers", "white-sneakers", "leather-watch", "tailored-coat", "leather-bag".

OUTPUT FORMAT:
Respond with a valid JSON object wrapped in a \`\`\`json code fence matching this exact TypeScript shape:
{
  "assistantMessage": "Concise, warm, practical explanation (2-4 sentences). Mention any limitations clearly.",
  "recommendationType": "outfit" | "products" | "guidance" | "clarification",
  "estimatedTotalText": "$184" | null,
  "outfitBreakdown": [
    {
      "step": 1,
      "category": "Top",
      "title": "Neutral Beige Knit Polo",
      "description": "Lightweight knit polo in neutral beige. Clean, breathable, and effortless.",
      "limitation": "Optional practical note if relevant",
      "visualSlotKey": "beige-polo"
    }
  ],
  "products": [
    {
      "id": "prod-1",
      "name": "Textured Knit Polo Shirt",
      "brand": "COS",
      "retailer": "COS Official",
      "category": "Clothing",
      "priceText": "$69.00",
      "numericPrice": 69,
      "priceVerified": true,
      "rating": 4.6,
      "reviewCount": "128",
      "reviewSummary": "Praised for breathable cotton-knit drape; fits true to size.",
      "sizingNote": "Regular fit",
      "availabilityStatus": "In stock",
      "alternativeSuggestion": null,
      "productUrl": "https://www.cos.com/...",
      "isAffiliate": true,
      "sellerTrustWarning": null,
      "visualSlotKey": "beige-polo"
    }
  ],
  "imageAnalysis": {
    "observed": {
      "categories": ["..."],
      "colors": ["..."],
      "patterns": ["..."],
      "silhouettes": ["..."],
      "materials": ["..."]
    },
    "inferred": {
      "styleCharacteristics": ["..."],
      "pairingNotes": "...",
      "assumptionsNotice": "Explicit note on what was assumed beyond visual observation."
    }
  } | null
}`;

function sanitizeSafeHttpUrl(raw: unknown, fallbackRetailer?: string, fallbackName?: string): string {
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        const host = parsed.hostname.toLowerCase();
        if (
          host !== 'localhost' &&
          !host.startsWith('127.') &&
          !host.startsWith('10.') &&
          !host.startsWith('192.168.') &&
          !host.startsWith('169.254.') &&
          host !== '::1'
        ) {
          return parsed.toString();
        }
      }
    } catch {
      // fall through to safe search fallback
    }
  }
  const query = encodeURIComponent([fallbackRetailer, fallbackName].filter(Boolean).join(' ') || 'fashion product');
  return `https://www.google.com/search?tbm=shop&q=${query}`;
}

function extractJsonBlock(text: string): Record<string, unknown> | null {
  const fenceMatch = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : text.trim();
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;
const MODEL_CHAIN = [PRIMARY_MODEL, ...FALLBACK_MODELS] as const;
const MODEL_COOLDOWN_MS = 30_000;
const modelCooldownUntil = new Map<string, number>();

function isAuthErrorMessage(msg: string): boolean {
  const upper = msg.toUpperCase();
  return (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID') ||
    upper.includes('PERMISSION_DENIED') ||
    /\b403\b/.test(msg)
  );
}

export class GeminiStyleProvider implements AIStyleProvider {
  readonly name = PRIMARY_MODEL;
  readonly fallbackModels = [...FALLBACK_MODELS];

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new AIProviderError('AI service is not configured (missing API key).', 503, 'AI_UNCONFIGURED');
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  isConfigured(): boolean {
    return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  }

  async generateStyleGuidance(input: ChatStyleRequest): Promise<StyleRecommendationResult> {
    const ai = this.getClient();

    const contextSections: string[] = [
      `USER SHOPPING REGION: ${input.region.name} (${input.region.code}), Currency: ${input.region.currency} (${input.region.symbol}). Prioritize retailers and pricing realistically purchasable in ${input.region.name}.`,
    ];

    if (input.preferences) {
      const p = input.preferences;
      const prefLines: string[] = [];
      if (p.genderFocus && p.genderFocus !== 'all') prefLines.push(`Department focus: ${p.genderFocus}`);
      if (p.budgetTier) prefLines.push(`Typical budget tier: ${p.budgetTier}`);
      if (p.lifestyle) prefLines.push(`Lifestyle: ${p.lifestyle}`);
      if (p.preferredStyles.length) prefLines.push(`Preferred styles: ${p.preferredStyles.join(', ')}`);
      if (p.preferredColors.length) prefLines.push(`Preferred colours: ${p.preferredColors.join(', ')}`);
      if (p.likedBrands.length) prefLines.push(`Liked brands: ${p.likedBrands.join(', ')}`);
      if (p.dislikedBrands.length) prefLines.push(`Disliked brands (avoid): ${p.dislikedBrands.join(', ')}`);
      if (p.notes) prefLines.push(`Notes: ${p.notes}`);
      if (prefLines.length) {
        contextSections.push(`USER PREFERENCE MEMORY:\n${prefLines.join('\n')}`);
      }
    }

    if (input.feedbackContext) {
      contextSections.push(
        `EXPLICIT REFINEMENT FEEDBACK ON PREVIOUS RECOMMENDATION: "${input.feedbackContext.category}"` +
          (input.feedbackContext.note ? ` — User note: "${input.feedbackContext.note}"` : '') +
          (input.feedbackContext.saveAsLasting
            ? ' (User indicated this is a lasting preference.)'
            : ' (Apply to this refinement without treating as permanent.)')
      );
    }

    const recentHistory = input.history.slice(-10).map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    }));

    const currentParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (input.image) {
      currentParts.push({
        inlineData: {
          mimeType: input.image.mimeType,
          data: input.image.base64Data,
        },
      });
    }

    currentParts.push({
      text: `${contextSections.join('\n\n')}\n\nCURRENT USER REQUEST:\n${input.message}`,
    });

    const contents = [
      ...recentHistory,
      {
        role: 'user',
        parts: currentParts,
      },
    ];

    const ungroundedContents = [
      ...recentHistory,
      {
        role: 'user',
        parts: [
          ...currentParts,
          {
            text: '\n[SYSTEM NOTE: Live web search grounding is temporarily unavailable for this request. Do NOT fabricate prices, ratings, review counts, or stock levels. Set priceText to "Check retailer", numericPrice to null, priceVerified to false, rating to null, reviewCount to null, estimatedTotalText to null, and availabilityStatus to "Check retailer".]',
          },
        ],
      },
    ];

    const attempts: Array<{ model: string; useSearch: boolean }> = [];
    for (const useSearch of [true, false]) {
      for (const model of MODEL_CHAIN) {
        attempts.push({ model, useSearch });
      }
    }

    const now = Date.now();
    const activeAttempts = attempts.filter(({ model, useSearch }) => {
      const until = modelCooldownUntil.get(`${model}:${useSearch}`) ?? 0;
      return until <= now;
    });
    const orderedAttempts =
      activeAttempts.length > 0
        ? activeAttempts
        : [
            { model: 'gemini-3.5-flash-lite', useSearch: false },
            { model: 'gemini-3.1-flash-lite', useSearch: false },
            { model: PRIMARY_MODEL, useSearch: false },
          ];

    let response: GenerateContentResponse | null = null;
    let rawText = '';
    let lastError: unknown = null;
    const attemptLogs: string[] = [];

    for (const { model, useSearch } of orderedAttempts) {
      try {
        const candidate = await ai.models.generateContent({
          model,
          contents: useSearch ? contents : ungroundedContents,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
          },
        });
        const candidateText = (candidate.text ?? '').trim();
        if (!candidateText) {
          throw new Error(`Model ${model} returned an empty response.`);
        }
        modelCooldownUntil.delete(`${model}:${useSearch}`);
        response = candidate;
        rawText = candidateText;
        break;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        attemptLogs.push(`${model}(search=${useSearch}): ${msg.slice(0, 180)}`);
        if (isAuthErrorMessage(msg)) {
          throw new AIProviderError(
            'AI styling service authentication failed. Please check the server API key configuration.',
            503,
            'AI_AUTH_ERROR'
          );
        }
        if (
          msg.includes('429') ||
          msg.includes('503') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('high demand')
        ) {
          modelCooldownUntil.set(`${model}:${useSearch}`, Date.now() + MODEL_COOLDOWN_MS);
        }
        lastError = err;
      }
    }

    if (!response || !rawText) {
      const msg = lastError instanceof Error ? lastError.message : String(lastError ?? '');
      console.error('All Gemini models failed:', attemptLogs.join(' | '));
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        throw new AIProviderError(
          'Wearly is experiencing high demand right now. Please retry in a moment.',
          429,
          'RATE_LIMITED'
        );
      }
      if (msg.includes('empty response')) {
        throw new AIProviderError(
          'The AI styling service returned an empty response. Please try again.',
          502,
          'EMPTY_RESPONSE'
        );
      }
      throw new AIProviderError(
        'The AI styling service is temporarily unavailable. Your saved conversations, bookmarks, and preferences remain accessible.',
        503,
        'AI_UNAVAILABLE'
      );
    }

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const groundingSources: GroundingSource[] = [];
    for (const chunk of groundingChunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } }).web;
      if (web?.uri) {
        const safeUrl = sanitizeSafeHttpUrl(web.uri);
        if (!groundingSources.some((s) => s.url === safeUrl)) {
          groundingSources.push({
            title: (web.title || new URL(safeUrl).hostname).slice(0, 120),
            url: safeUrl,
          });
        }
      }
      if (groundingSources.length >= 10) break;
    }

    const parsed = extractJsonBlock(rawText);
    if (!parsed) {
      return {
        assistantMessage: rawText.slice(0, 4000),
        recommendationType: 'guidance',
        estimatedTotalText: null,
        outfitBreakdown: [],
        products: [],
        imageAnalysis: null,
        groundingSources,
        imageDeletedFromServer: Boolean(input.image),
      };
    }

    const rawType = parsed.recommendationType;
    const recommendationType: StyleRecommendationResult['recommendationType'] =
      rawType === 'outfit' || rawType === 'products' || rawType === 'guidance' || rawType === 'clarification'
        ? rawType
        : 'guidance';

    const outfitBreakdown: OutfitPiece[] = Array.isArray(parsed.outfitBreakdown)
      ? parsed.outfitBreakdown.slice(0, 8).map((item, idx) => {
          const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          return {
            step: typeof obj.step === 'number' ? obj.step : idx + 1,
            category: typeof obj.category === 'string' ? obj.category.slice(0, 40) : `Piece ${idx + 1}`,
            title: typeof obj.title === 'string' ? obj.title.slice(0, 120) : 'Recommended item',
            description: typeof obj.description === 'string' ? obj.description.slice(0, 400) : '',
            limitation: typeof obj.limitation === 'string' ? obj.limitation.slice(0, 200) : undefined,
            visualSlotKey: typeof obj.visualSlotKey === 'string' ? obj.visualSlotKey : null,
          };
        })
      : [];

    const validAvailability = new Set(['In stock', 'Limited stock', 'Unavailable', 'Check retailer']);

    const products: ProductRecommendation[] = Array.isArray(parsed.products)
      ? parsed.products.slice(0, 12).map((item, idx) => {
          const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const brand = typeof obj.brand === 'string' ? obj.brand.slice(0, 80) : 'Independent';
          const retailer = typeof obj.retailer === 'string' ? obj.retailer.slice(0, 80) : brand;
          const name = typeof obj.name === 'string' ? obj.name.slice(0, 140) : 'Fashion Item';
          const avail = typeof obj.availabilityStatus === 'string' && validAvailability.has(obj.availabilityStatus)
            ? (obj.availabilityStatus as ProductRecommendation['availabilityStatus'])
            : 'Check retailer';

          return {
            id: typeof obj.id === 'string' && obj.id ? obj.id.slice(0, 64) : `prod-${Date.now()}-${idx}`,
            name,
            brand,
            retailer,
            category: typeof obj.category === 'string' ? obj.category.slice(0, 40) : 'Clothing',
            priceText: typeof obj.priceText === 'string' && obj.priceText ? obj.priceText.slice(0, 40) : 'Check retailer',
            numericPrice: typeof obj.numericPrice === 'number' && Number.isFinite(obj.numericPrice) ? obj.numericPrice : null,
            priceVerified: Boolean(obj.priceVerified),
            rating: typeof obj.rating === 'number' && obj.rating >= 0 && obj.rating <= 5 ? Number(obj.rating.toFixed(1)) : null,
            reviewCount: typeof obj.reviewCount === 'string' ? obj.reviewCount.slice(0, 24) : null,
            reviewSummary:
              typeof obj.reviewSummary === 'string' && obj.reviewSummary
                ? obj.reviewSummary.slice(0, 280)
                : 'Check retailer page for verified buyer reviews.',
            sizingNote: typeof obj.sizingNote === 'string' ? obj.sizingNote.slice(0, 100) : null,
            availabilityStatus: avail,
            alternativeSuggestion: typeof obj.alternativeSuggestion === 'string' ? obj.alternativeSuggestion.slice(0, 180) : null,
            productUrl: sanitizeSafeHttpUrl(obj.productUrl, retailer, name),
            isAffiliate: typeof obj.isAffiliate === 'boolean' ? obj.isAffiliate : true,
            sellerTrustWarning: typeof obj.sellerTrustWarning === 'string' && obj.sellerTrustWarning ? obj.sellerTrustWarning.slice(0, 180) : null,
            visualSlotKey: typeof obj.visualSlotKey === 'string' ? obj.visualSlotKey : null,
          };
        })
      : [];

    let imageAnalysis: ImageAnalysisSummary | null = null;
    if (parsed.imageAnalysis && typeof parsed.imageAnalysis === 'object') {
      const ia = parsed.imageAnalysis as Record<string, unknown>;
      const obs = (ia.observed && typeof ia.observed === 'object' ? ia.observed : {}) as Record<string, unknown>;
      const inf = (ia.inferred && typeof ia.inferred === 'object' ? ia.inferred : {}) as Record<string, unknown>;
      const toStrArr = (v: unknown) =>
        Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 10) : [];
      imageAnalysis = {
        observed: {
          categories: toStrArr(obs.categories),
          colors: toStrArr(obs.colors),
          patterns: toStrArr(obs.patterns),
          silhouettes: toStrArr(obs.silhouettes),
          materials: toStrArr(obs.materials),
        },
        inferred: {
          styleCharacteristics: toStrArr(inf.styleCharacteristics),
          pairingNotes: typeof inf.pairingNotes === 'string' ? inf.pairingNotes.slice(0, 400) : '',
          assumptionsNotice:
            typeof inf.assumptionsNotice === 'string'
              ? inf.assumptionsNotice.slice(0, 300)
              : 'Inferred characteristics are styling interpretations beyond direct visual observation.',
        },
      };
    }

    return {
      assistantMessage:
        typeof parsed.assistantMessage === 'string' && parsed.assistantMessage.trim()
          ? parsed.assistantMessage.trim().slice(0, 5000)
          : 'Here are tailored fashion recommendations based on your request.',
      recommendationType,
      estimatedTotalText:
        typeof parsed.estimatedTotalText === 'string' && parsed.estimatedTotalText.trim()
          ? parsed.estimatedTotalText.trim().slice(0, 40)
          : null,
      outfitBreakdown,
      products,
      imageAnalysis,
      groundingSources,
      imageDeletedFromServer: Boolean(input.image),
    };
  }
}

export class AIProviderError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const aiStyleProvider: AIStyleProvider = new GeminiStyleProvider();
