# BriefReady

> Paste a client's project request. Get a draft brief that **never presents an assumption as a fact.**

Freelancers lose days to briefs like *"Build a modern website quickly."* BriefReady reads the request and sorts every point into one of three statuses:

| Status | Meaning | Evidence |
| --- | --- | --- |
| **Confirmed** | Stated explicitly, with only one reasonable reading | Exact quote from the request |
| **Unclear** | Stated, but vague or open to several readings (*modern*, *ASAP*, *simple*) | Exact quote from the request |
| **Missing** | An important decision the request does not settle | "Not mentioned" |

Only Confirmed details go into the brief. Everything else reads **To be confirmed** and becomes a question you can send to the client.

**Live demo:** _coming in Phase 6_

## Status

🚧 In development (hackathon build). Progress by phase:

- [x] Phase 0: Scaffold, docs skeleton
- [x] Phase 1: Rules layer, verifier, unit tests
- [x] Phase 2: Core UI flow (rules-only)
- [x] Phase 3: AI endpoint and fallback
- [x] Phase 4: Highlighting, questions panel, vague-word options
- [ ] Phase 5: Reply loop
- [ ] Phase 6: Golden set, metrics, polish, deploy

## How it works: "AI proposes, code verifies"

1. **Rules layer** (`src/rules`, deterministic): a vague-term lexicon, regexes for dates, money and durations, and a decision checklist for each project type.
2. **AI proposer** (`api/analyze.ts`, serverless): a free-tier model (Gemini by default, Groq optional) suggests items as schema-checked JSON.
3. **Verifier** (`src/core`, pure and unit-tested): every quote must be an exact substring of the request (whitespace and case are normalised first). Confirmed items without valid evidence are downgraded. Rule flags always win.
4. **Fallback:** if the AI is unavailable, the app runs in rules-only mode. The demo never dies.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # typecheck + production build
npm run try -- "Build a modern website quickly."   # rules-only analysis in the terminal
```

Optional AI: copy `.env.example` to `.env` and add a free Gemini or Groq key. Without a key the app runs rules-only.

## Privacy

No accounts, no database, nothing stored on the server, and request text is never logged. _Full details land with Phase 3._

## Docs

- [TESTING.md](TESTING.md): real test and metric results _(Phase 6)_
- [AI_DISCLOSURE.md](AI_DISCLOSURE.md): what was AI-generated and what was templated

## Licence

[MIT](LICENSE). BriefReady is a drafting aid, not a contract or legal advice.
