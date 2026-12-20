# Testing

All numbers below were produced by the commands shown, on the dates shown. Nothing is estimated.

## Unit and golden tests

```bash
npm test
```

Result on 2026-12-20: **142 tests passed, 0 failed** (13 files). Coverage by area:

| Area | File | What is checked |
| --- | --- | --- |
| Normaliser / quote matching | `tests/unit/normalize.test.ts` | case/whitespace/curly-quote tolerance; paraphrases rejected; no mid-word matches; original offsets |
| Verifier | `tests/unit/verify.test.ts` | invented quotes rejected; empty quotes rejected; rule flags downgrade AI "Confirmed"; invented numbers replaced; garbage AI output survives; the brief's own example |
| Lexicon | `tests/unit/lexicon.test.ts` | EN + Hinglish terms, longest match, 2-3 options each, adjacent-term merging |
| Date / money / quantity regex | `tests/unit/extract.test.ts` | absolute, ambiguous numeric, relative and month-only dates; ranges and approximations → Unclear; "10 years in business" ignored; thousands separators |
| Checklists / detection | `tests/unit/checklists.test.ts` | every type has deadline/budget/done; type detection; negation, hedging, deferral |
| Brief generator | `tests/unit/brief.test.ts` | only Confirmed text in fields; everything else exactly "To be confirmed" |
| UI logic | `tests/unit/ui-core.test.ts`, `phase4.test.ts` | redaction, segments, questions, option picks, WhatsApp/Email formats |
| Reply loop | `tests/unit/reply.test.ts` | reply quotes exact; decisions settled; resolved items; new scope kept out of agreed fields |
| AI endpoint | `tests/unit/server.test.ts` | mocked Gemini/Groq; one retry on invalid JSON; timeout; 429; input limits; rate limit; bundle freshness |
| Share links | `tests/unit/share.test.ts` | lossless round trip through the URL fragment |
| Golden set | `tests/golden/golden.test.ts` | labels well-formed; rules-only quote validity 100%, false-Confirmed 0%, missing recall ≥ 95% |

## Golden set metrics

`tests/golden/cases.json` holds **25 realistic, vague requests** (19 English, 6 Hinglish) across website (8), mobile app (5), design (4), content/video (4), automation (3) and general (1). Each has hand-written labels: phrases that should be **Unclear**, phrases that should be **Confirmed**, and decisions that are genuinely **Missing**.

Definitions:
- **Quote validity:** share of cases where every Confirmed/Unclear item's quote equals `source.slice(span)`.
- **False-Confirmed rate:** Confirmed items that overlap a phrase labelled Unclear, or that claim to settle a decision labelled Missing, divided by all Confirmed items. These are exactly "assumptions shown as facts".
- **Missing-decision recall:** labelled Missing decisions that the app also shows as Missing.
- Also reported: Unclear-phrase recall, Confirmed-fact recall, project-type accuracy.

```bash
npm run metrics            # rules-only, offline
npm run metrics -- --ai    # needs GEMINI_API_KEY (or Groq); results go to tests/golden/results-ai.json
```

### Rules-only mode (2026-12-20)

| Metric | Run 1 | Run 2 (current) |
| --- | --- | --- |
| Quote validity | 100.0% | **100.0%** |
| False-Confirmed rate | 1.3% (1 of 75) | **0.0% (0 of 74)** |
| Missing-decision recall | 99.2% | **99.2%** |
| Unclear-phrase recall | 83.0% | 83.0% |
| Confirmed-fact recall | 87.0% | 87.0% |
| Project-type accuracy | 96.0% | 96.0% |

**What changed between runs.** Run 1 marked "iOS" in *"Android first, iOS later"* (case m01) as Confirmed. The fix is general rather than case-specific: anything followed in the same clause by a deferral ("later", "baad mein", "eventually", "next phase") is now Unclear. A unit test covers it. Writing the golden set also exposed a real bug: "1,500 words" was quoted as "500 words". Numbers with thousands separators are now handled.

**Known misses (rules-only, run 2).** These are listed in full because the rules layer is deliberately conservative: a miss means a fact is *not* shown, never that a guess is shown.

| Case | Missed | Why |
| --- | --- | --- |
| w02 | Confirmed "book an appointment" | verb phrase, not in the feature list |
| w05 | Unclear "Online order ka option" (…"ho to acha hai") | Hinglish hedge not in the hedge list |
| w06 | Confirmed "Our marketing team will write all the content" | content-owner rule only matches "I/we" |
| w07 | Confirmed "portfolio site" | "site" alone is not a deliverable keyword |
| m01 | Unclear "simpler" | comparative form of "simple" |
| d01 | Unclear "maybe pastel colours" | hedging is only applied to features/deliverables |
| d04 | Confirmed "10 Instagram post templates", "editable Canva files" | noun phrases outside the rule lists |
| c03 | project type (copywriting for a website detected as Website), so "source_material" not asked | type ambiguity; user can override the type |
| c04 | Confirmed "Script is ready" | not a rule pattern |
| a01 | Unclear "Around 50 emails"; Confirmed "Google Sheet" | "emails" not a quantity noun; output-target rule not implemented |
| a02 | Unclear "budget discuss kar lenge"; Confirmed "Excel sheet" | Hinglish deferral phrase; source rule needs "from" |
| a03 | Unclear "smart", "most questions"; Confirmed "CRM" | not in lexicon / rule lists |
| g01 | Unclear "small project" | "small" left out of the lexicon on purpose (too many false hits, e.g. "small business") |

These are the gaps the AI proposer is meant to fill; whatever it proposes still has to pass the verifier.

### AI + rules mode

Measured on 2026-12-20 against the deployed endpoint (`npm run metrics -- --endpoint=https://briefready1-red.vercel.app/api/analyze`), model `gemini-3.5-flash-lite`, verifier on.

| Metric | Run 1 (before value guard) | Run 2 (with value guard) |
|---|---|---|
| Quote validity | 100.0% | 100.0% |
| False-Confirmed rate | 6.0% (5 of 84) | 3.6% (3 of 84) |
| Missing-decision recall | 95.5% | 97.0% |
| Unclear-phrase recall | 97.9% | 97.9% |
| Confirmed-fact recall | 87.0% | 91.3% |
| Project-type accuracy | 96.0% | 96.0% |
| AI calls failed (fell back to rules) | 1 | 1 |
| AI claims rejected by verifier | 0 | 0 |

**What changed between runs:** in run 1 the AI tied checklist decisions to quotes with no concrete value in them (for example "website for my gym" → page count, "Please quote a fixed price" → budget, "discuss details on call" → a decision). The verifier now applies `quoteCanSettle`: a Confirmed item can only settle a value-type decision (deadline, budget, pages, quantity, revisions, length) when its quote holds a date, amount or number.

**Remaining false-Confirmed items in run 2** (w06 "redesign our company website", d01 "Need a logo for my bakery 'Crumb & Co'", d03 "banner aur visiting card design") are deliverable statements that the AI marked Confirmed but the golden labels do not list as Confirmed facts. The quotes are exact; the disagreement is about labelling. Runs depend on a live model, so numbers can vary between runs.

## Manual checks

Done in headless Microsoft Edge at 1440 px and 500 px, light and dark: the paste screen; review (highlights, filters); brief (To be confirmed styling, evidence quotes); questions; the reply loop (`?sample=bakery&reply=1`); stacking on narrow screens. The bundled `api/analyze.js` was loaded in plain Node and returned the expected codes: 503 with no key, 400 for bad input, 405 for GET, 413 over 4,000 characters.

## Label provenance

The golden requests and their labels were drafted with Claude Code (see AI_DISCLOSURE.md) and committed as reviewable JSON. Labels were written to reflect what a careful freelancer would accept as settled, **not** to match the app's output: 13 of 25 cases still contain misses (table above).
