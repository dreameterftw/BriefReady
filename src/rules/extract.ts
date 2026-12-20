import type { Span } from '../core/types.ts';
import { L, R, clauseAfter, clauseBefore, findAll, pickNonOverlapping, type Hit } from './regex.ts';

/**
 * Deterministic extraction of dates, durations, money, quantities and lengths.
 * Status rules: an exact, single-reading value is Confirmed; ranges, approximations,
 * relative dates and ambiguous numeric dates are Unclear. Never guesses.
 */
export type ExtractionKind = 'date' | 'relative_date' | 'duration' | 'money' | 'quantity' | 'length';

export interface Extraction {
  kind: ExtractionKind;
  span: Span;
  quote: string;
  status: 'confirmed' | 'unclear';
  /** Checklist decision this is evidence for, if context makes it clear. */
  decisionHint?: string;
  options?: string[];
  note?: string;
}

type Draft = Omit<Extraction, 'span' | 'quote'>;

const NUM_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty';
const NUM = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?|${NUM_WORDS})`;
const APPROX = String.raw`(?:around|approx\.?|approximately|about|roughly|nearly|almost|lagbhag|~)`;
const CAP = String.raw`(?:under|below|max(?:imum)?|up\s?to|within|not more than|less than|at most)`;
const RANGE = String.raw`\s*(?:-|–|to)\s*`;
const rx = (s: string) => new RegExp(s, 'giu');

const isApprox = (mod: string | undefined) => !!mod && new RegExp(`^${APPROX}$`, 'iu').test(mod.trim());

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
const MONTHS_FULL = String.raw`(?:january|february|march|april|may|june|july|august|september|october|november|december)`;

const DEADLINE_CONTEXT =
  /(?:^|[^\p{L}])(?:by|before|deadline|due|until|till|launch|live|ready|deliver|delivery|delivered|complete|completed|finish|finished|done|need it|needed|submit|handover|hand over|latest|timeline|turnaround|chahiye)(?:[^\p{L}]|$)/iu;

const hasDeadlineContext = (source: string, span: Span) =>
  DEADLINE_CONTEXT.test(clauseBefore(source, span.start)) ||
  /^\s*(?:tak|deadline|timeline|ke andar|mein chahiye)/iu.test(clauseAfter(source, span.end));

/** "May" alone is only a month when capitalised in the original text. */
const isRealMay = (raw: string) => !/^may$/i.test(raw) || raw === 'May';

// ---------------------------------------------------------------- dates

function absoluteDates(source: string): Hit<Draft>[] {
  const confirmedDate = (s: string, span: Span): Draft => ({
    kind: 'date',
    status: 'confirmed',
    decisionHint: hasDeadlineContext(s, span) ? 'deadline' : undefined,
  });

  const dayMonth = findAll(source, rx(`${L}(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+(${MONTHS})\\.?(?:,?\\s+(\\d{4}))?${R}`), (m) => {
    const day = Number(m[1]);
    if (day < 1 || day > 31 || !isRealMay(m[2]!)) return null;
    return confirmedDate(source, { start: m.index, end: m.index + m[0].length });
  });

  const monthDay = findAll(source, rx(`${L}(${MONTHS})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?${R}`), (m) => {
    const day = Number(m[2]);
    if (day < 1 || day > 31 || !isRealMay(m[1]!)) return null;
    return confirmedDate(source, { start: m.index, end: m.index + m[0].length });
  });

  const iso = findAll(source, rx(`${L}(\\d{4})-(\\d{1,2})-(\\d{1,2})${R}`), (m) => {
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return confirmedDate(source, { start: m.index, end: m.index + m[0].length });
  });

  const numeric = findAll(source, rx(`${L}(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4}|\\d{2})${R}`), (m) => {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = m[3]!;
    if (a < 1 || b < 1 || a > 31 || b > 31 || (a > 12 && b > 12)) return null;
    const span = { start: m.index, end: m.index + m[0].length };
    if (a <= 12 && b <= 12 && a !== b) {
      return {
        kind: 'date',
        status: 'unclear',
        decisionHint: hasDeadlineContext(source, span) ? 'deadline' : undefined,
        note: 'Day and month could be read either way.',
        options: [`${a} ${MONTH_NAMES[b - 1]} ${y} (day first)`, `${b} ${MONTH_NAMES[a - 1]} ${y} (month first)`],
      } satisfies Draft;
    }
    return confirmedDate(source, span);
  });

  const monthOnly = findAll(
    source,
    rx(`${L}(by|in|before|till|until|end of|mid|early|late|start of|beginning of)\\s+(${MONTHS_FULL})(?:,?\\s+(\\d{4}))?${R}`),
    (m) => {
      const month = m[2]!;
      if (!isRealMay(month)) return null;
      const name = month[0]!.toUpperCase() + month.slice(1).toLowerCase();
      const yr = m[3] ? ` ${m[3]}` : '';
      const span = { start: m.index, end: m.index + m[0].length };
      return {
        kind: 'date',
        status: 'unclear',
        decisionHint: /^(by|before|till|until|end of)$/i.test(m[1]!) || hasDeadlineContext(source, span) ? 'deadline' : undefined,
        note: 'A month, not a date.',
        options: [`1 ${name}${yr}`, `15 ${name}${yr}`, `Last day of ${name}${yr}`],
      } satisfies Draft;
    },
  );

  return [...iso, ...numeric, ...dayMonth, ...monthDay, ...monthOnly];
}

const RELATIVE =
  'day after tomorrow|today|tonight|tomorrow|this weekend|next weekend|this week|next week|next month|this month|' +
  'end of (?:the )?(?:week|month|year)|month[- ]end|year[- ]end|eod|eow|weekend|' +
  '(?:this |next |coming )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|' +
  'kal|parso|agle hafte|agle mahine|is hafte|is mahine';

function relativeDates(source: string): Hit<Draft>[] {
  return findAll(source, rx(`${L}(?:(by|before|till|until|on|from)\\s+)?(?:${RELATIVE})(?:\\s+tak)?${R}`), (m) => {
    const span = { start: m.index, end: m.index + m[0].length };
    return {
      kind: 'relative_date',
      status: 'unclear',
      decisionHint:
        (m[1] && /^(by|before|till|until)$/i.test(m[1])) || /\btak$/i.test(m[0]) || hasDeadlineContext(source, span)
          ? 'deadline'
          : undefined,
      note: 'A relative date depends on when it was written.',
      options: ['Confirm the exact calendar date', 'Confirm the time of day and time zone'],
    };
  });
}

// ---------------------------------------------------------------- durations

function durations(source: string): Hit<Draft>[] {
  const re = rx(
    `${L}(?:(${APPROX}|${CAP}|in|over|more than|at least)\\s+)?(${NUM}|a|an)(?:${RANGE}(${NUM}))?[\\s-]*` +
      `(hours?|hrs?|days?|weeks?|wks?|months?|years?|hafte|din|mahine)${R}(?:\\s+(?:tak|mein|me|ke andar))?`,
  );
  return findAll(source, re, (m) => {
    const mod = m[1]?.toLowerCase();
    const span = { start: m.index, end: m.index + m[0].length };
    const deadlineMod = !!mod && /^(in|within|under|below|max|maximum|up\s?to|not more than|less than|at most)$/.test(mod);
    const hinglishTak = /(?:tak|mein|me|ke andar)$/i.test(m[0]);
    if (!deadlineMod && !hinglishTak && !hasDeadlineContext(source, span)) return null; // "10 years in business"
    const unit = m[4]!;
    if (m[3]) {
      return {
        kind: 'duration',
        status: 'unclear',
        decisionHint: 'deadline',
        note: 'A range, not a single timeline.',
        options: [`${m[2]} ${unit}`, `${m[3]} ${unit}`, 'A fixed calendar date'],
      };
    }
    if (isApprox(mod) || (mod && /^(over|more than|at least)$/.test(mod))) {
      return {
        kind: 'duration',
        status: 'unclear',
        decisionHint: 'deadline',
        note: 'Approximate timeline.',
        options: [`Exactly ${m[2]} ${unit}`, `No more than ${m[2]} ${unit}`, 'A fixed calendar date'],
      };
    }
    return { kind: 'duration', status: 'confirmed', decisionHint: 'deadline' };
  });
}

// ---------------------------------------------------------------- money

const CUR_PRE = String.raw`(?:₹|rs\.?|inr|us\$|\$|usd|€|eur|£|gbp)`;
const AMT = String.raw`(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?`;
const MULT = String.raw`(?:\s?(?:k|lakhs?|lacs?|l|thousand|million|mn|m|cr|crores?)${R})?`;
const CUR_POST = String.raw`(?:\/-|(?:rupees|rs\.?|inr|usd|dollars?|bucks|euros?|eur|pounds|gbp)${R})`;
const RATE = String.raw`(?:\s*(?:\/|per\s+)(?:hour|hr|month|page|video|post|day|project)${R})?`;
const BUDGET_CONTEXT = /(?:budget|price|pay|paying|cost|rate|quote|charges?|fees?|paisa|paise|kharcha|amount|offer)/iu;

const MONEY_APPROX_OPTIONS = [
  'Fixed at exactly that amount',
  'That amount is the maximum',
  'A range: please give lower and upper limits',
];
const MONEY_RANGE_OPTIONS = ['A fixed price at the lower end', 'A fixed price at the upper end', 'Milestone payments within the range'];

function moneyDraft(mod: string | undefined, text: string): Draft {
  if (/\d\s*(?:-|–|to)\s*(?:₹|\$|€|£|rs\.?\s?)?\d/iu.test(text)) {
    return { kind: 'money', status: 'unclear', decisionHint: 'budget', note: 'A range, not a fixed budget.', options: MONEY_RANGE_OPTIONS };
  }
  if (isApprox(mod)) {
    return { kind: 'money', status: 'unclear', decisionHint: 'budget', note: 'Approximate amount.', options: MONEY_APPROX_OPTIONS };
  }
  return { kind: 'money', status: 'confirmed', decisionHint: 'budget', note: mod ? 'Upper limit.' : undefined };
}

function money(source: string): Hit<Draft>[] {
  const mod = `(?:(${APPROX}|${CAP})\\s*)?`;
  const pre = findAll(
    source,
    rx(`${L}${mod}${CUR_PRE}\\s?${AMT}${MULT}(?:${RANGE}${CUR_PRE}?\\s?${AMT}${MULT})?${RATE}`),
    (m) => moneyDraft(m[1], m[0]),
  );
  const post = findAll(source, rx(`${L}${mod}${AMT}${MULT}(?:${RANGE}${AMT}${MULT})?\\s?${CUR_POST}${RATE}`), (m) =>
    moneyDraft(m[1], m[0]),
  );
  // Bare amounts ("budget is 20k", "budget 15000") only with budget words nearby.
  const BM = String.raw`(?:k|lakhs?|lacs?|thousand)`;
  const bare = findAll(source, rx(`${L}${mod}(${AMT})(?:\\s?${BM})?(?:${RANGE}${AMT})?(\\s?${BM})?${R}`), (m) => {
    const digits = m[2]!.replace(/\D/g, '');
    const hasSuffix = new RegExp(`${BM}$`, 'iu').test(m[0]);
    if (!hasSuffix && digits.length < 4) return null;
    if (!BUDGET_CONTEXT.test(clauseBefore(source, m.index, 30))) return null;
    return moneyDraft(m[1], m[0]);
  });
  return [...pre, ...post, ...bare];
}

// ---------------------------------------------------------------- quantities and lengths

const QUANTITY_NOUNS: { re: string; decision?: string }[] = [
  { re: 'pages?|screens?|sections?', decision: 'pages' },
  { re: '(?:rounds?\\s+of\\s+)?(?:revisions?|changes|corrections|edits)|revision\\s+rounds?', decision: 'revisions' },
  { re: '(?:logo\\s+)?(?:concepts?|options|variations?|drafts?|directions?)', decision: 'concepts' },
  {
    re: 'videos?|reels?|shorts|posts?|articles?|blogs?|blog\\s+posts?|thumbnails?|carousels?|stories|episodes?|creatives?|banners?|flyers?|posters?|designs?',
    decision: 'quantity',
  },
  { re: 'languages?' },
  { re: 'products?|items?|listings?' },
  { re: 'users?|customers?|employees?|outlets?|branches?|locations?' },
];

function quantities(source: string): Hit<Draft>[] {
  const out: Hit<Draft>[] = [];
  for (const noun of QUANTITY_NOUNS) {
    const re = rx(
      `${L}(?:(${APPROX}|${CAP}|at least|minimum|min)\\s+)?(${NUM})(?:${RANGE}(${NUM}))?\\s+` +
        `(?:(?:more|extra|additional|different|main|inner|static|custom|unique|separate)\\s+)?(?:${noun.re})${R}`,
    );
    out.push(
      ...findAll(source, re, (m): Draft => {
        const mod = m[1]?.toLowerCase();
        if (m[3]) {
          return {
            kind: 'quantity',
            status: 'unclear',
            decisionHint: noun.decision,
            note: 'A range, not a number.',
            options: [`Exactly ${m[2]}`, `Exactly ${m[3]}`, `${m[2]} now, more as a paid extra`],
          };
        }
        if (isApprox(mod) || (mod && /^(at least|minimum|min)$/.test(mod))) {
          return {
            kind: 'quantity',
            status: 'unclear',
            decisionHint: noun.decision,
            note: 'Approximate number.',
            options: [`Exactly ${m[2]}`, `No more than ${m[2]}`, 'An exact number: please specify'],
          };
        }
        return { kind: 'quantity', status: 'confirmed', decisionHint: noun.decision };
      }),
    );
  }
  out.push(
    ...findAll(source, rx(`${L}(?:one|single|1)[\\s-]pager?${R}`), (): Draft => ({
      kind: 'quantity',
      status: 'confirmed',
      decisionHint: 'pages',
    })),
  );
  return out;
}

function lengths(source: string): Hit<Draft>[] {
  const re = rx(
    `${L}(?:(${APPROX}|${CAP})\\s+)?(${NUM})(?:${RANGE}(${NUM}))?[\\s-]*(seconds?|secs?|sec|minutes?|mins?|min|words?)${R}(?:\\s+long)?`,
  );
  return findAll(source, re, (m): Draft => {
    const unit = m[4]!;
    if (m[3]) {
      return {
        kind: 'length',
        status: 'unclear',
        decisionHint: 'length',
        note: 'A range, not a length.',
        options: [`${m[2]} ${unit}`, `${m[3]} ${unit}`],
      };
    }
    if (isApprox(m[1])) {
      return {
        kind: 'length',
        status: 'unclear',
        decisionHint: 'length',
        note: 'Approximate length.',
        options: [`Exactly ${m[2]} ${unit}`, `No more than ${m[2]} ${unit}`],
      };
    }
    return { kind: 'length', status: 'confirmed', decisionHint: 'length' };
  });
}

// ---------------------------------------------------------------- public

export function extractAll(source: string): Extraction[] {
  const picked = pickNonOverlapping<Draft>([
    absoluteDates(source),
    money(source),
    relativeDates(source),
    durations(source),
    lengths(source),
    quantities(source),
  ]);
  return picked.map((h) => ({ ...h.value, span: h.span, quote: source.slice(h.span.start, h.span.end) }));
}
