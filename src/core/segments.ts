import type { Item, Status } from './types.ts';

export interface Segment {
  start: number;
  end: number;
  text: string;
  /** Items whose quote covers this segment (empty = plain text). */
  itemIds: string[];
  /** Strongest status among covering items (Unclear beats Confirmed). */
  status: Exclude<Status, 'missing'> | null;
}

/** Split the request into runs so each run is covered by the same set of items. */
export function segment(source: string, items: Item[]): Segment[] {
  const quoted = items.filter((i) => i.span && i.status !== 'missing');
  const cuts = new Set<number>([0, source.length]);
  for (const i of quoted) {
    cuts.add(i.span!.start);
    cuts.add(i.span!.end);
  }
  const points = [...cuts].sort((a, b) => a - b);
  const out: Segment[] = [];
  for (let k = 0; k < points.length - 1; k++) {
    const start = points[k]!;
    const end = points[k + 1]!;
    if (start === end) continue;
    const covering = quoted.filter((i) => i.span!.start <= start && end <= i.span!.end);
    const status = covering.some((i) => i.status === 'unclear') ? 'unclear' : covering.length ? 'confirmed' : null;
    const prev = out[out.length - 1];
    const ids = covering.map((i) => i.id);
    if (prev && prev.status === status && prev.itemIds.join() === ids.join()) {
      prev.end = end;
      prev.text = source.slice(prev.start, end);
    } else {
      out.push({ start, end, text: source.slice(start, end), itemIds: ids, status });
    }
  }
  return out;
}

/** Share of non-whitespace characters that sit inside some quoted evidence (0-1). */
export function coverage(segs: Segment[]): number {
  let total = 0;
  let covered = 0;
  for (const s of segs) {
    const n = s.text.replace(/\s/g, '').length;
    total += n;
    if (s.status) covered += n;
  }
  return total ? covered / total : 0;
}
