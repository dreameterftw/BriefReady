import { analyze } from '../src/core/analyze.ts';
import { briefToMarkdown, generateBrief } from '../src/core/brief.ts';
const text = process.argv[2] ?? 'Build a modern website quickly.';
const a = analyze(text);
console.log(a.projectType, 'words', a.wordCount, 'tooShort', a.tooShort);
for (const i of a.items) console.log(`  [${i.status}] ${i.text}${i.quote ? `  «${i.quote}»` : ''}${i.decisionId ? `  →${i.decisionId}` : ''}${i.relatedIds?.length ? ` related:${i.relatedIds}` : ''}`);
console.log(briefToMarkdown(generateBrief(a)));
