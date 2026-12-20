import type { ProjectType, Span } from '../core/types.ts';
import { L, R, clauseAfter, clauseBefore, findAll, phraseRegex, pickNonOverlapping } from './regex.ts';

// ---------------------------------------------------------------- project type

interface Signal {
  phrases: string[];
  weight: number;
}

const TYPE_SIGNALS: Record<Exclude<ProjectType, 'general'>, Signal[]> = {
  website: [
    { phrases: ['website', 'web site', 'landing page', 'web app', 'webapp', 'online store', 'ecommerce', 'e-commerce', 'webpage', 'web page', 'wordpress', 'shopify', 'wix', 'homepage', 'home page', 'domain', 'hosting'], weight: 3 },
    { phrases: ['site', 'blog', 'portfolio'], weight: 1 },
  ],
  mobile_app: [
    { phrases: ['mobile app', 'android app', 'ios app', 'iphone app', 'play store', 'app store', 'flutter', 'react native'], weight: 3 },
    { phrases: ['app', 'application', 'android', 'ios'], weight: 1 },
  ],
  design: [
    { phrases: ['logo', 'branding', 'brand identity', 'visiting card', 'business card', 'brochure', 'packaging', 'ui design', 'ux design', 'figma', 'poster', 'flyer', 'mockup', 'illustration'], weight: 3 },
    { phrases: ['design', 'banner', 'creatives'], weight: 1 },
  ],
  content: [
    { phrases: ['video', 'videos', 'reel', 'reels', 'youtube', 'shorts', 'podcast', 'video editing', 'blog posts', 'articles', 'copywriting', 'content writing', 'script', 'voiceover'], weight: 3 },
    { phrases: ['posts', 'captions', 'instagram', 'content', 'thumbnail', 'thumbnails', 'edit', 'editing'], weight: 1 },
  ],
  automation: [
    { phrases: ['automate', 'automation', 'automated', 'scraper', 'scraping', 'scrape', 'zapier', 'make.com', 'n8n', 'google sheet', 'google sheets', 'excel', 'spreadsheet', 'macro', 'chatbot', 'whatsapp bot', 'crm', 'api integration', 'data entry'], weight: 3 },
    { phrases: ['dashboard', 'report', 'reports', 'csv', 'bot', 'workflow', 'integration', 'data'], weight: 1 },
  ],
};

const TYPE_REGEXES = Object.entries(TYPE_SIGNALS).map(([type, signals]) => ({
  type: type as ProjectType,
  signals: signals.map((s) => ({ re: phraseRegex(s.phrases), weight: s.weight })),
}));

export interface TypeDetection {
  type: ProjectType;
  scores: Record<string, number>;
}

/** Keyword scoring. Ties go to the order above; no signal at all → "general". */
export function detectProjectType(source: string): TypeDetection {
  const scores: Record<string, number> = {};
  let best: ProjectType = 'general';
  let bestScore = 0;
  for (const { type, signals } of TYPE_REGEXES) {
    const hits = pickNonOverlapping(signals.map((s) => findAll(source, s.re, () => s.weight)));
    const score = hits.reduce((sum, h) => sum + h.value, 0);
    scores[type] = score;
    if (score > bestScore) {
      best = type;
      bestScore = score;
    }
  }
  return { type: best, scores };
}

// ---------------------------------------------------------------- deliverables and features

const DELIVERABLES = [
  'website', 'web site', 'landing page', 'web app', 'online store', 'ecommerce website', 'e-commerce website',
  'ecommerce store', 'e-commerce store', 'portfolio website', 'wordpress site', 'shopify store', 'webpage',
  'mobile app', 'android app', 'ios app', 'iphone app', 'app',
  'logo', 'brand identity', 'business cards', 'business card', 'visiting cards', 'visiting card', 'brochure',
  'poster', 'posters', 'flyer', 'flyers', 'banner', 'banners', 'packaging design', 'ui design', 'mockups',
  'video', 'videos', 'reel', 'reels', 'youtube video', 'youtube videos', 'podcast', 'blog posts', 'blog post',
  'articles', 'captions', 'thumbnails', 'product descriptions', 'social media posts',
  'automation', 'chatbot', 'whatsapp bot', 'scraper', 'web scraper', 'dashboard', 'report', 'excel macro',
];

const FEATURES = [
  'contact form', 'enquiry form', 'inquiry form', 'booking', 'online booking', 'appointment booking',
  'payment gateway', 'online payments', 'online payment', 'payments', 'login', 'log in', 'sign up', 'signup',
  'user accounts', 'admin panel', 'blog', 'shopping cart', 'cart', 'checkout', 'product catalog',
  'product catalogue', 'search', 'live chat', 'chat', 'whatsapp button', 'whatsapp chat', 'whatsapp integration',
  'newsletter', 'gallery', 'photo gallery', 'google maps', 'map', 'multilingual', 'multi-language',
  'push notifications', 'notifications', 'reviews', 'testimonials', 'analytics', 'order tracking',
  'invoicing', 'inventory', 'calendar', 'video calls', 'dark mode', 'coupon codes', 'wishlist',
];

const DELIVERABLE_RE = phraseRegex(DELIVERABLES);
const FEATURE_RE = phraseRegex(FEATURES);

const NEGATION = /(?:^|[^\p{L}])(no|not|without|don'?t|dont|doesn'?t|won'?t|never|nahi|nahin|mat)(?=[^\p{L}]|$)/giu;
const HEDGE = /(?:^|[^\p{L}])(not sure|maybe|might|possibly|optional|if possible|shayad|ho sake to)(?=[^\p{L}]|$)/giu;
const NEGATION_AFTER = /^\s*(?:nahi|nahin|not needed|not required|na)(?=[^\p{L}]|$)/iu;
/** "iOS later", "blog baad mein": mentioned, but deferred, so not settled. */
const DEFERRAL_AFTER = /^\s*(?:later|baad\s+m(?:e|ei|ein|ain)|eventually|in\s+(?:the\s+)?future|next\s+phase|in\s+phase\s+2|phase\s+2|if\s+needed|optional(?:ly)?)(?=[^\p{L}]|$)/iu;

export type Polarity = { kind: 'plain' } | { kind: 'negated' | 'hedged'; start: number };

/** Is the phrase at `span` negated ("no login") or hedged ("maybe a blog")? */
export function polarityAt(source: string, span: Span): Polarity {
  const before = clauseBefore(source, span.start, 30);
  const offset = span.start - before.length;
  const lastMatch = (re: RegExp) => {
    let last: RegExpExecArray | null = null;
    for (const m of before.matchAll(re)) last = m;
    return last;
  };
  const hedge = lastMatch(HEDGE);
  if (hedge) return { kind: 'hedged', start: offset + hedge.index + hedge[0].indexOf(hedge[1]!) };
  const neg = lastMatch(NEGATION);
  if (neg) return { kind: 'negated', start: offset + neg.index + neg[0].indexOf(neg[1]!) };
  if (NEGATION_AFTER.test(clauseAfter(source, span.end))) return { kind: 'negated', start: span.start };
  if (DEFERRAL_AFTER.test(clauseAfter(source, span.end))) return { kind: 'hedged', start: span.start };
  return { kind: 'plain' };
}

export interface PhraseHit {
  span: Span;
  phrase: string;
}

export function findDeliverables(source: string): PhraseHit[] {
  return pickNonOverlapping([findAll(source, DELIVERABLE_RE, (m) => m[0])]).map((h) => ({ span: h.span, phrase: h.value }));
}

export function findFeatures(source: string): PhraseHit[] {
  return pickNonOverlapping([findAll(source, FEATURE_RE, (m) => m[0])]).map((h) => ({ span: h.span, phrase: h.value }));
}

// ---------------------------------------------------------------- decision signals

/**
 * Phrases that settle a specific checklist decision on their own. Kept narrow on purpose:
 * a missed signal shows as Missing (safe), a wrong signal would show as Confirmed (unsafe).
 */
const GAP = String.raw`[^.!?\n]{0,30}?`;
const SIGNALS: { decision: string; text: string; re: RegExp }[] = [
  {
    decision: 'content_owner',
    text: 'Client provides content',
    re: new RegExp(`${L}(?:i|we)(?:'ll| will| can| shall)?\\s+(?:provide|write|send|share|supply|give)${R}${GAP}${L}(?:content|copy|text|texts|images|photos|pictures)${R}`, 'giu'),
  },
  {
    decision: 'content_owner',
    text: 'Freelancer writes or sources content',
    re: new RegExp(`${L}(?:you|u)(?:'ll| will| should| can| need to)?\\s+(?:write|create|source|provide|arrange)${R}${GAP}${L}(?:content|copy|text|images|photos)${R}`, 'giu'),
  },
  {
    decision: 'content_owner',
    text: 'Client provides content',
    re: new RegExp(`${L}(?:content|photos|images)\\s+(?:main|mai|mein|hum|ham)\\s+(?:de\\s*)?(?:dunga|dungi|denge|bhej dunga|bhejenge)${R}`, 'giu'),
  },
  {
    decision: 'source_material',
    text: 'Client provides source material',
    re: new RegExp(`${L}(?:i|we)(?:'ll| will| can)?\\s+(?:provide|send|share|give|shoot|record)${R}${GAP}${L}(?:footage|clips|raw|script|recordings?|material|videos)${R}`, 'giu'),
  },
  {
    decision: 'hosting_domain',
    text: 'Client already has domain/hosting',
    re: new RegExp(`${L}(?:i|we)\\s+(?:already\\s+)?(?:have|own|bought)${R}${GAP}${L}(?:domain|hosting)${R}`, 'giu'),
  },
  {
    decision: 'hosting_domain',
    text: 'Freelancer handles domain/hosting',
    re: new RegExp(`${L}(?:you|u)\\s+(?:will\\s+|should\\s+|can\\s+)?(?:handle|set\\s?up|buy|arrange|manage)${R}${GAP}${L}(?:domain|hosting)${R}`, 'giu'),
  },
  {
    decision: 'platforms',
    text: '',
    re: new RegExp(`${L}(?:android\\s+(?:and|&)\\s+ios|ios\\s+(?:and|&)\\s+android|both\\s+(?:android\\s+and\\s+ios|platforms)|cross[\\s-]platform|android|ios|iphone)${R}`, 'giu'),
  },
  {
    decision: 'definition_of_done',
    text: '',
    re: new RegExp(`${L}(?:done|complete|completed|finished)\\s+(?:when|once)${R}[^.!?\\n]{3,80}`, 'giu'),
  },
  {
    decision: 'frequency',
    text: '',
    re: new RegExp(`${L}(?:daily|every\\s+day|weekly|every\\s+week|hourly|every\\s+hour|monthly|every\\s+month|real[\\s-]time|roz|har\\s+din)${R}`, 'giu'),
  },
  {
    decision: 'data_source',
    text: '',
    re: new RegExp(`${L}from\\s+(?:a\\s+|an\\s+|our\\s+|my\\s+|the\\s+)?(?:google\\s+sheets?|excel(?:\\s+sheets?)?|spreadsheets?|csv(?:\\s+files?)?|emails?|gmail|crm|database|website)${R}`, 'giu'),
  },
  {
    decision: 'channel',
    text: '',
    re: new RegExp(`${L}(?:for|on)\\s+(?:instagram|youtube|facebook|linkedin|tiktok|our\\s+website|my\\s+website)${R}`, 'giu'),
  },
  {
    decision: 'design_deliverables',
    text: '',
    re: new RegExp(`${L}(?:png|svg|pdf|eps|psd|jpe?g|vector|source\\s+files?|editable\\s+files?)${R}`, 'giu'),
  },
];

/** Empty `text` means "use the quoted words verbatim". */
export interface SignalHit {
  span: Span;
  decision: string;
  text: string;
}

export function findSignals(source: string): SignalHit[] {
  return SIGNALS.flatMap((s) =>
    findAll(source, s.re, () => s).map((h) => ({ span: h.span, decision: s.decision, text: s.text })),
  );
}
