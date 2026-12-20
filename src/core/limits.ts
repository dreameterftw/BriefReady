export const MAX_INPUT_CHARS = 4000;
export const MIN_WORDS_FOR_REVIEW = 30;

export function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/u).length : 0;
}
