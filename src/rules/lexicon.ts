import type { Span } from '../core/types.ts';
import { findAll, phraseRegex, pickNonOverlapping } from './regex.ts';

/**
 * Words that sound like requirements but settle nothing. Each comes with 2-3 concrete
 * options the client can pick from. English plus common Hinglish.
 */
export interface VagueTerm {
  id: string;
  label: string;
  phrases: string[];
  /** Why it is unclear, in plain language. */
  why: string;
  options: string[];
  /** Checklist decisions this term hints at (it never settles them). */
  relatesTo?: string[];
}

const TIMELINE_OPTIONS = ['Within 3 days', 'Within 1 week', 'By a fixed date you choose'];

export const LEXICON: VagueTerm[] = [
  {
    id: 'modern',
    label: 'modern',
    phrases: ['modern', 'contemporary', 'trendy', 'latest design', 'up to date look'],
    why: 'Means different styles to different people.',
    options: [
      'Minimal: lots of white space, simple typography',
      'Bold: large type, strong colours, subtle animation',
      'Match 2-3 reference sites you share',
    ],
  },
  {
    id: 'simple',
    label: 'simple',
    phrases: ['simple', 'basic', 'simple sa', 'simple si', 'simple type'],
    why: '"Simple" could mean one page or a full site with a plain look.',
    options: [
      'One page with your key information',
      '3-5 standard pages, no custom features',
      'A short list of specific features: please name them',
    ],
  },
  {
    id: 'clean',
    label: 'clean',
    phrases: ['clean', 'minimal', 'minimalist', 'minimalistic', 'sleek', 'neat'],
    why: 'A visual style, not a specification.',
    options: [
      'Neutral colours with one accent colour',
      'Few elements per screen, generous spacing',
      'Match a reference design you share',
    ],
  },
  {
    id: 'quickly',
    label: 'quickly',
    phrases: ['quickly', 'quick', 'soon', 'early', 'urgent', 'urgently', 'jaldi', 'jaldi se', 'at the earliest', 'fast turnaround', 'no time'],
    why: 'No date is given.',
    options: TIMELINE_OPTIONS,
    relatesTo: ['deadline'],
  },
  {
    id: 'asap',
    label: 'ASAP',
    phrases: ['asap', 'as soon as possible', 'jitna jaldi ho sake', 'jitni jaldi ho sake', 'jaldi se jaldi', 'right away', 'immediately'],
    why: 'No date is given.',
    options: TIMELINE_OPTIONS,
    relatesTo: ['deadline'],
  },
  {
    id: 'fast',
    label: 'fast',
    phrases: ['fast'],
    why: 'Could mean quick delivery or a fast-loading product.',
    options: ['Delivered quickly: please give a date', 'Loads fast: under 3 seconds on mobile', 'Both'],
  },
  {
    id: 'user_friendly',
    label: 'user-friendly',
    phrases: ['user-friendly', 'user friendly', 'easy to use', 'intuitive', 'easy to navigate', 'smooth'],
    why: 'Not measurable as stated.',
    options: [
      'Main action reachable in 1-2 clicks or taps',
      'Tested with 3 real users before launch',
      'Works like a reference app or site you name',
    ],
  },
  {
    id: 'professional',
    label: 'professional',
    phrases: ['professional', 'corporate', 'premium', 'high quality', 'top quality', 'world class', 'classy', 'elegant', 'luxury'],
    why: 'A feeling, not a specification.',
    options: [
      'Corporate: muted colours, formal tone',
      'Premium: high-end imagery, refined typography',
      'Match a competitor you name',
    ],
  },
  {
    id: 'attractive',
    label: 'attractive',
    phrases: [
      'attractive', 'beautiful', 'eye-catching', 'catchy', 'stunning', 'good looking', 'awesome',
      'acha sa', 'accha sa', 'achha sa', 'badhiya', 'badiya', 'zabardast', 'mast',
    ],
    why: 'Taste differs; this needs examples.',
    options: ['Show me 2-3 designs you like', 'Colourful and playful', 'Elegant and understated'],
  },
  {
    id: 'engaging',
    label: 'engaging',
    phrases: ['engaging', 'interactive', 'viral', 'dynamic'],
    why: 'No measurable target.',
    options: [
      'Animations and hover effects',
      'Clear calls to action (e.g. WhatsApp, enquiry form)',
      'A measurable target (e.g. watch time, clicks)',
    ],
  },
  {
    id: 'seo',
    label: 'SEO friendly',
    phrases: ['seo friendly', 'seo optimized', 'seo optimised', 'rank on google', 'top of google', 'rank higher', 'google pe upar'],
    why: 'SEO ranges from basic setup to ongoing monthly work.',
    options: [
      'Basic on-page SEO (titles, meta tags, sitemap)',
      'Plus a keyword plan for 5-10 keywords',
      'Ongoing SEO work (separate monthly scope)',
    ],
  },
  {
    id: 'cheap',
    label: 'affordable',
    phrases: [
      'cheap', 'affordable', 'low budget', 'low cost', 'reasonable', 'reasonable price', 'budget friendly',
      'tight budget', 'not too expensive', 'sasta', 'sasti', 'kam budget', 'kam paise', 'kam price',
    ],
    why: 'No amount is given.',
    options: ['Under a fixed amount you name', 'A range (e.g. ₹10,000-15,000)', 'Paid per milestone'],
    relatesTo: ['budget'],
  },
  {
    id: 'flexible_budget',
    label: 'flexible budget',
    phrases: ['flexible budget', 'budget is flexible', 'open budget', 'budget no issue', 'budget is not an issue', 'budget koi issue nahi'],
    why: 'No amount is given.',
    options: ['Share a maximum figure', 'Share a range', 'I send 2-3 priced packages to choose from'],
    relatesTo: ['budget'],
  },
  {
    id: 'few',
    label: 'a few',
    phrases: ['a few', 'few', 'some', 'several', 'a couple of', 'couple of', 'many', 'multiple', 'lots of', 'kuch', 'thode', 'thoda', 'bahut saare'],
    why: 'No number is given.',
    options: ['2-3', '4-6', 'An exact number: please specify'],
  },
  {
    id: 'etc',
    label: 'etc.',
    phrases: ['etc', 'and so on', 'and more', 'stuff like that', 'things like that', 'something like that', 'and all', 'vagaira', 'wagera', 'waghera'],
    why: 'The list is open-ended, so scope has no edge.',
    options: ['The list as written is complete', 'Please send the full list'],
  },
  {
    id: 'scalable',
    label: 'scalable',
    phrases: ['scalable', 'future proof', 'robust', 'powerful'],
    why: 'No size or growth target is given.',
    options: [
      'Handles a number of users or orders per day you name',
      'Easy to add pages/features later',
      'Both',
    ],
  },
  {
    id: 'secure',
    label: 'secure',
    phrases: ['secure', 'fully secure', 'hack proof', 'safe and secure'],
    why: 'Security has many levels with very different costs.',
    options: [
      'Standard: HTTPS, secure login, regular backups',
      'Plus compliance requirements: please specify',
      'Plus an independent security audit',
    ],
  },
  {
    id: 'unique',
    label: 'unique',
    phrases: ['unique', 'creative', 'out of the box', 'something new', 'one of a kind', 'different from others'],
    why: 'Needs examples of what "unique" means to the client.',
    options: [
      'Custom illustrations or graphics',
      'Unusual layout, standard features',
      'Share examples of "unique" you like',
    ],
  },
  {
    id: 'perfect',
    label: 'perfect',
    phrases: ['perfect', 'top notch', 'high end', 'flawless'],
    why: 'No acceptance criteria.',
    options: ['Matches a reference you share', 'Passes an agreed checklist (speed, mobile, accessibility)'],
  },
  {
    id: 'standard',
    label: 'standard',
    phrases: ['standard', 'typical', 'usual', 'normal type', 'like other sites', 'like everyone'],
    why: '"Standard" assumes a shared picture that may not exist.',
    options: ['Home, About, Services, Contact', 'Same features as a site you name'],
  },
  {
    id: 'like_big_app',
    label: 'like a big app',
    phrases: [
      'like amazon', 'like flipkart', 'like zomato', 'like swiggy', 'like uber', 'like airbnb',
      'like instagram', 'like facebook', 'like whatsapp', 'like netflix', 'like olx', 'like myntra',
    ],
    why: 'Large apps have hundreds of features; which ones matter here?',
    options: [
      'Only the look and feel',
      'A specific list of its features',
      'A full clone (very large scope; separate quote)',
    ],
  },
  {
    id: 'full_scope',
    label: 'complete / everything',
    phrases: ['end to end', 'everything', 'all features', 'fully functional', 'full fledged', 'complete solution', 'sab kuch', 'poora kaam'],
    why: 'Open-ended scope.',
    options: [
      'Design + build + launch',
      'Plus content writing and SEO',
      'Plus ongoing monthly maintenance',
    ],
  },
  {
    id: 'loose_revisions',
    label: 'changes',
    phrases: ['unlimited revisions', 'unlimited changes', 'minor changes', 'small changes', 'minor tweaks', 'as many changes', 'changes as needed'],
    why: 'Revision count drives cost and timeline.',
    options: ['2 rounds included, extra charged', '3 rounds included', 'Unlimited within 14 days of delivery'],
    relatesTo: ['revisions'],
  },
  {
    id: 'short',
    label: 'short',
    phrases: ['short', 'chhota', 'chota'],
    why: 'No length is given.',
    options: ['Under 30 seconds / 300 words', '30-60 seconds / 300-600 words', 'An exact length: please specify'],
    relatesTo: ['length'],
  },
  {
    id: 'later',
    label: 'decide later',
    phrases: ['later', "we'll see", 'we will see', 'dekh lenge', 'baad mein', 'baad me', 'tbd', 'to be decided'],
    why: 'Deferred decisions usually change price and timeline.',
    options: ['Decide now: it affects price and timeline', 'Leave it out of this phase and quote it separately'],
  },
];

export const TERM_BY_ID: ReadonlyMap<string, VagueTerm> = new Map(LEXICON.map((t) => [t.id, t]));

const TERM_REGEXES = LEXICON.map((t) => ({ term: t, re: phraseRegex(t.phrases) }));

export interface VagueHit {
  span: Span;
  term: VagueTerm;
}

/**
 * All vague terms in the text, non-overlapping, longest phrase wins. Adjacent hits of the
 * same term ("dekh lenge baad mein") merge into one, so one thought gets one question.
 */
export function findVagueTerms(source: string): VagueHit[] {
  const hits = TERM_REGEXES.flatMap(({ term, re }) => findAll(source, re, () => term));
  const out: VagueHit[] = [];
  for (const h of pickNonOverlapping([hits])) {
    const prev = out[out.length - 1];
    if (prev && prev.term.id === h.value.id && /^\s*$/.test(source.slice(prev.span.end, h.span.start))) {
      prev.span = { start: prev.span.start, end: h.span.end };
    } else {
      out.push({ span: h.span, term: h.value });
    }
  }
  return out;
}
