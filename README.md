# BriefReady
 
> Paste a client's project request. Get a draft brief that **never presents an assumption as a fact.**

Freelancers lose days to briefs like *"Build a modern website quickly."* BriefReady reads the request and sorts every point into one of three statuses:

| Status | Meaning | Evidence |
| --- | --- | --- |
| **Confirmed** | Stated explicitly, with only one reasonable reading | Exact quote from the request |
| **Unclear** | Stated, but vague or open to several readings (*modern*, *ASAP*, *around 15k*) | Exact quote, plus 2-3 concrete options |
| **Missing** | An important decision the request does not settle | "Not mentioned" |

Only Confirmed details go into the brief. Everything else reads **To be confirmed** and becomes a question you can send to the client.

**Live demo:** https://briefready1-red.vercel.app · Try: `/?sample=bakery`, `/?sample=gym-app` (Hinglish), `/?sample=logo`, or add `&reply=1` to see a client reply resolve fields.

## Features

- **Paste → review → edit → copy**, all in the browser. "Copy all" gives the brief plus questions, with visible confirmation.
- **Evidence-locked highlighting.** Click an item to flash its exact words in the original text; click highlighted words to jump to the item. A coverage strip shows how much of the text the review rests on.
- **Vague-word options.** Each vague term gets 2-3 concrete choices (ASAP → within 3 days / within 1 week / by a fixed date). A pick is recorded as *Proposed (to confirm)* and becomes a confirmation question, never a Confirmed fact.
- **Questions panel.** Blockers first, then nice-to-know; copy as **WhatsApp** or **Email**.
- **Reply loop.** Paste the client's answer: matching *To be confirmed* fields turn Confirmed, quoting the reply. Anything new the client slips in is flagged **New scope**, with a copy-ready change-request note.
- **Plain counts, no invented scores:** "3 blockers open".
- **Extras:** Markdown download, print / save as PDF, share link (state lives in the URL fragment, never on a server), undo, project-type override, English + Hinglish, light/dark themes, deep links for demos.

## How it works: "AI proposes, code verifies"

```
request ──► rules layer (deterministic) ─┐
        └─► AI proposer (optional) ──────┴─► verifier ──► items ──► brief / questions
```

1. **Rules layer** (`src/rules`): vague-term lexicon with option sets (EN + Hinglish); regex extraction of dates (ambiguous `03/04/2027` is flagged), relative dates, durations, money (ranges and "around" become Unclear), quantities and lengths; negation, hedging and deferral ("iOS later"); a decision checklist per project type (website, mobile app, design, content/video, automation/data, general).
2. **AI proposer** (`server/`, served at `POST /api/analyze`): Gemini by default (`gemini-3.5-flash-lite`) or Groq (`AI_PROVIDER=groq`). JSON-schema output validated with zod, one automatic retry on invalid JSON, 12 s timeout.
3. **Verifier** (`src/core/verify.ts`, pure and heavily tested). It:
   - normalises whitespace, case and typographic quotes, then requires the quote to be an exact substring;
   - stores quotes re-sliced from the original text, so they are exact by construction;
   - rejects Confirmed/Unclear claims with an empty or unfindable quote (their decision then shows as Missing);
   - lets rule flags win (a "Confirmed" that contains a vague word becomes Unclear);
   - replaces AI wording with the quote if it contains numbers that are not in the quote.
4. **Fallback:** the rules-only result appears instantly. The AI result upgrades it when it arrives. If the AI fails, times out or is rate-limited, the rules-only result stays with a small notice. The demo never dies.
5. **Brief generator** (`src/core/brief.ts`): uses Confirmed items only; Unclear and Missing render as *To be confirmed* (Unclear shows its quote beside it).

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 (also serves /api/analyze)
npm test           # unit + golden tests
npm run metrics    # golden-set metrics, rules-only (add -- --ai to include the AI)
npm run build      # bundles the API, typechecks, builds the site
npm run try -- "Build a modern website quickly."   # analysis in the terminal
```

Optional AI: copy `.env.example` to `.env` and add a free key from Google AI Studio (`GEMINI_API_KEY`) or Groq (`AI_PROVIDER=groq`, `GROQ_API_KEY`). Without a key, the app runs rules-only.

## Deploy (Vercel, free tier)

1. Import this repo in Vercel (framework: Vite; defaults are fine).
2. Optionally add `GEMINI_API_KEY` under *Settings → Environment Variables* (server-side; never prefixed with `VITE_`).
3. Deploy. `api/analyze.js` is a pre-bundled serverless function generated from `server/` by `npm run build:api`; a test fails if it is stale.

## Privacy

- No accounts, no database, nothing stored on a server, and no logging of request text.
- **AI assist off:** everything runs in your browser; nothing leaves the device.
- **AI assist on:** the text goes to BriefReady's serverless function and on to the AI provider to propose items. Free AI tiers (e.g. Gemini's) may use inputs to improve their products, and the app says so before you send.
- One-click redaction replaces emails and phone numbers with `[email]` / `[phone]` before sending.
- The browser keeps only your theme and AI preference (`localStorage`), and the footer has a *Clear local data* button.
- Share links put the state after `#`, which browsers never send to servers. Anyone with the link can read it.
- Limits: 4,000 characters per request; best-effort rate limit per (hashed) IP.

## Accessibility

Keyboard-navigable (ARIA tabs with arrow keys, focus rings, skip link). Status is always a text label plus icon, never colour alone. Copy confirmations are announced to screen readers, and `prefers-reduced-motion` is respected. Layout stacks on small screens.

## Project structure

```
src/rules/    lexicon, extractors, checklists, detection (deterministic)
src/core/     verifier, analysis, brief, questions, reply loop, metrics (pure)
src/components/  React UI       src/state/  session state
server/       AI proposer (prompt, providers, handler, rate limit)
api/          generated Vercel function bundle
tests/unit/   unit tests        tests/golden/  25 labelled requests + results
```

## Docs

- [TESTING.md](TESTING.md): real test and metric results
- [AI_DISCLOSURE.md](AI_DISCLOSURE.md): what was AI-generated and what was templated

## Licence

[MIT](LICENSE). BriefReady is a drafting aid, not a contract or legal advice.
