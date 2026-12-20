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
