# AI Disclosure

This file records every AI-generated component and any template or boilerplate in this repository. It is updated phase by phase, in the same commit as the work it describes.

## Tools used

- **Claude Code** (Anthropic, model Claude Opus 5.5): an AI pair-programmer. It wrote code and docs from the project brief I authored and under my direction. I review each phase before it is committed.
- **Runtime AI** (in the product): a free-tier LLM (Gemini by default, Groq optional) *proposes* extracted items. Deterministic code verifies every proposal (see README → "AI proposes, code verifies").

## Human-authored

- The product concept, problem framing, requirements, architecture ("AI proposes, code verifies"), phase plan and acceptance criteria (the project brief).
- Design decisions: Vercel hosting, Gemini as the default provider, light/dark visual direction.

## Log by phase

### Phase 0: Scaffold

| File(s) | Origin | Notes |
| --- | --- | --- |
| `package.json`, `tsconfig.json`, `vite.config.ts`, `vercel.json`, `index.html`, `.gitignore`, `.env.example` | AI-generated (Claude Code), following standard Vite + React + TS conventions | Written directly rather than generated with `create-vite`, but structurally equivalent to the official Vite `react-ts` template |
| `src/main.tsx`, `src/App.tsx` (placeholder shell), `src/useTheme.ts`, `src/index.css` | AI-generated (Claude Code) | Tailwind v4 theme tokens, light/dark toggle |
| `public/favicon.svg` | AI-generated (Claude Code) | Simple "B" mark |
| `tests/smoke.test.ts` | AI-generated (Claude Code) | Toolchain smoke test only |
| `README.md`, `AI_DISCLOSURE.md` | AI-generated (Claude Code) from my brief | Skeletons, filled in as phases land |
| `LICENSE` | Standard MIT licence text (template) | |

Third-party libraries (installed from npm, not copied): React, Vite, Tailwind CSS, Motion, zod, Vitest, TypeScript.

### Phase 1: Rules layer, verifier, tests

| File(s) | Origin | Notes |
| --- | --- | --- |
| `src/core/types.ts`, `src/core/schema.ts` | AI-generated (Claude Code) | Item/decision types; zod schema for AI proposals |
| `src/core/normalize.ts` | AI-generated (Claude Code) | Whitespace/case/typographic-quote normalisation with an offset map back to the original text |
| `src/core/verify.ts` | AI-generated (Claude Code) | Verification rules specified in my brief ("AI proposes, code verifies") |
| `src/core/analyze.ts`, `src/core/brief.ts`, `src/core/limits.ts` | AI-generated (Claude Code) | Pipeline and brief generator (Confirmed-only, everything else "To be confirmed") |
| `src/rules/lexicon.ts` | AI-generated (Claude Code) | Vague-term list and option sets (English + Hinglish); term choice reviewed by me |
| `src/rules/extract.ts`, `src/rules/regex.ts` | AI-generated (Claude Code) | Regexes for dates, durations, money, quantities, lengths |
| `src/rules/checklists.ts`, `src/rules/detect.ts`, `src/rules/index.ts` | AI-generated (Claude Code) | Decision checklists per project type, type detection, negation/hedge handling |
| `tests/unit/*.test.ts` | AI-generated (Claude Code) | 75 unit tests; the brief's own example is encoded as a test |
| `scripts/try.ts` | AI-generated (Claude Code) | Developer helper that prints a rules-only analysis |

Design interpretations made in this phase (recorded so judges can see them):
- A Confirmed AI item whose quote cannot be found is **dropped** (and logged in `rejected`), not kept as Unclear, because Unclear also requires a real quote. Its decision then shows as Missing.
- A decision counts as settled only by a **Confirmed** item. A vague word such as "quickly" stays Unclear, and the deadline stays Missing with "quickly" linked as related evidence (this matches the brief's example).

### Phase 2: Core UI flow (rules-only)

| File(s) | Origin | Notes |
| --- | --- | --- |
| `src/components/*.tsx` (InputView, ReviewView, SourcePanel, ItemsPanel, BriefEditor, QuestionsPanel, Tabs, CopyButton, StatusChip, Header, ui) | AI-generated (Claude Code) | Visual direction (modern, clean, light/dark, subtle motion) chosen by me |
| `src/state/useSession.ts`, `src/lib/*` | AI-generated (Claude Code) | Session state, clipboard helper, motion presets |
| `src/core/redact.ts`, `src/core/questions.ts`, `src/core/segments.ts`, `src/core/format.ts`, draft model in `src/core/brief.ts` | AI-generated (Claude Code) | Pure logic, unit-tested in `tests/unit/ui-core.test.ts` |
| `src/samples.ts` | AI-generated (Claude Code) | Three invented sample requests (no real people or businesses) |
| GitHub mark SVG path in `Header.tsx` | GitHub's public logo mark | Used only as a link icon to the repository |

Third-party libraries added: lucide-react (icons, ISC), @fontsource-variable/inter (self-hosted Inter font, OFL, so no request to Google Fonts).

### Phase 3: AI endpoint and fallback

| File(s) | Origin | Notes |
| --- | --- | --- |
| `server/prompt.ts` | AI-generated (Claude Code) | Prompt for the runtime model; the request is fenced and treated as data |
| `server/providers.ts`, `server/analyzeHandler.ts`, `server/rateLimit.ts`, `server/vercelEntry.ts` | AI-generated (Claude Code) | Gemini/Groq REST calls, zod validation, one retry, timeout, rate limit, no logging |
| `api/analyze.js` | Generated bundle (esbuild) of the files above | Built by `scripts/build-api.mjs`; a test fails if it drifts from source |
| `vite.config.ts` dev middleware, `src/lib/api.ts`, `src/components/ModeBadge.tsx`, AI parts of `useSession.ts` | AI-generated (Claude Code) | Progressive upgrade: rules-only first, verified AI result second |
| `tests/unit/server.test.ts` | AI-generated (Claude Code) | Mocked-provider tests (no network) |

Runtime model output is never trusted directly: it only reaches the UI through `src/core/verify.ts`.

### Phase 4: Highlighting, questions, vague-word options

| File(s) | Origin | Notes |
| --- | --- | --- |
| `src/components/SourcePanel.tsx`, `ItemsPanel.tsx`, `QuestionsPanel.tsx`, `BriefEditor.tsx` (undo, proposals) | AI-generated (Claude Code) | Two-way evidence highlighting, coverage strip, option picks, WhatsApp/Email previews |
| `src/core/format.ts`, option-pick logic in `src/core/questions.ts`, `coverage()` in `src/core/segments.ts` | AI-generated (Claude Code) | Tested in `tests/unit/phase4.test.ts` |

Design choice: an option the freelancer picks is recorded as "Proposed (to confirm)" and turned into a confirmation question. It is never shown as Confirmed.

### Phase 5: Reply loop

| File(s) | Origin | Notes |
| --- | --- | --- |
| `src/core/reply.ts` | AI-generated (Claude Code) | Reply verification, decision settling, resolved Unclear items, new-scope detection, change-request note |
| `src/components/ReplyPanel.tsx`, session restructure in `src/state/useSession.ts` | AI-generated (Claude Code) | Analysis is recomputed from inputs (request, AI proposals, replies, type override) |
| Sample replies in `src/samples.ts` | AI-generated (Claude Code) | Invented |
| `tests/unit/reply.test.ts` | AI-generated (Claude Code) | |

### Phase 6: Golden set, metrics, extras, docs

| File(s) | Origin | Notes |
| --- | --- | --- |
| `tests/golden/cases.json` | AI-drafted (Claude Code): requests **and** labels | Invented requests. Labels were written to reflect a careful freelancer's judgement, not the app's output; **the author should review them** |
| `src/core/metrics.ts`, `scripts/metrics.ts`, `tests/golden/golden.test.ts` | AI-generated (Claude Code) | Metric definitions documented in TESTING.md |
| `tests/golden/results-rules.json` | Produced by `npm run metrics` | Real output, not edited |
| `src/lib/share.ts`, `src/lib/download.ts`, `src/components/PrintBrief.tsx` | AI-generated (Claude Code) | Share link (URL fragment), Markdown download, print/PDF, clear local data |
| Deferral handling and the thousands-separator fix in `src/rules/` | AI-generated (Claude Code) | Both found through the golden set; documented in TESTING.md |
| `README.md`, `TESTING.md` | AI-generated (Claude Code) | All numbers come from real runs |

## UI restyle (editorial / music-inspired)

AI-generated (Claude Code): the dark-first editorial restyle inspired by the general look of LIM London as described on httpster.net (dark, typographic, music-inspired). No assets, code or copy were taken from that site. This covers the new theme tokens in `src/index.css` (acid-lime accent, paper/ink palette, grain, marquee, equalizer and record-spin animations), the Header record logo, the hero with masked line reveal, the tracklist-style legend, the marquee ticker and the oversized footer wordmark. Fonts: Anton and JetBrains Mono via @fontsource (SIL OFL).
