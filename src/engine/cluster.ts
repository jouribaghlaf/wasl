/**
 * Complaint clustering: connected components over link-strength edges,
 * followed by pruning of weakly attached members (prevents "chaining", where
 * A–B and B–C are linked but A and C have nothing in common).
 */
export function clusterComplaints(
  ids: string[],
  score: (a: string, b: string) => number,
  linkThreshold: number,
  pruneThreshold: number,
): string[][] {
  const parent = new Map(ids.map((i) => [i, i]));
  const find = (x: string): string => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)!)!);
      x = parent.get(x)!;
    }
    return x;
  };
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++)
      if (score(ids[i], ids[j]) >= linkThreshold) parent.set(find(ids[i]), find(ids[j]));

  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const r = find(id);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(id);
  }
  const out: string[][] = [];
  for (const members of groups.values()) {
    const m = [...members];
    while (m.length > 2) {
      let worst = -1;
      let worstMean = Infinity;
      m.forEach((id, idx) => {
        const mean = m.filter((o) => o !== id).reduce((s, o) => s + score(id, o), 0) / (m.length - 1);
        if (mean < worstMean) {
          worstMean = mean;
          worst = idx;
        }
      });
      if (worstMean >= pruneThreshold) break;
      m.splice(worst, 1);
    }
    out.push(m);
  }
  return out;
}
