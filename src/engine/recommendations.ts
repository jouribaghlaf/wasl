/**
 * Recommendation engine — retrieval-augmented generation over the demo
 * knowledge base. Entries are retrieved by concept cosine + signal match +
 * category overlap; their action templates are then filled with the issue
 * context (location, group). Past cases are cited as supporting references.
 */
import type { OperationalIssue, Priority, Recommendation } from '@/types/domain';
import { KNOWLEDGE_BASE, type KbEntry } from '@/data/knowledgeBase';
import type { SignalId } from './concepts';

export interface RetrievedEntry {
  entry: KbEntry;
  relevance: number;
}

export function retrieveKnowledge(concepts: string[], signals: SignalId[], root: SignalId, categories: string[], k = 3): RetrievedEntry[] {
  const cset = new Set(concepts);
  return KNOWLEDGE_BASE.map((entry) => {
    const overlap = entry.concepts.filter((c) => cset.has(c)).length;
    const cos = overlap / Math.sqrt(entry.concepts.length * Math.max(1, cset.size));
    const sig = entry.signals.includes(root) ? 0.45 : entry.signals.some((s) => signals.includes(s)) ? 0.15 : 0;
    const cat = entry.categories.filter((c) => categories.includes(c)).length / Math.max(1, categories.length);
    return { entry, relevance: Math.round((0.45 * cos + sig + 0.1 * cat) * 100) / 100 };
  })
    .filter((r) => r.relevance > 0.2)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, k);
}

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export function generateRecommendations(
  issue: OperationalIssue,
  retrieved: RetrievedEntry[],
  vars: { location: string; group: string },
  nextId: () => string,
): Recommendation[] {
  const procedures = retrieved.filter((r) => r.entry.kind === 'procedure');
  const cases = retrieved.filter((r) => r.entry.kind === 'past_case');
  const seen = new Set<string>();
  const out: Recommendation[] = [];
  const primary = issue.hypotheses.find((h) => h.isPrimary);
  for (const { entry, relevance } of procedures) {
    for (const a of entry.actions) {
      if (seen.has(a.key) || out.length >= 5) continue;
      seen.add(a.key);
      const priority: Priority = issue.priority === 'critical' && a.urgency !== 'medium' ? 'critical' : a.urgency;
      out.push({
        id: nextId(),
        issueId: issue.id,
        title: a.title,
        description: fill(a.description, vars),
        rationale: `مقترحة لمعالجة السبب المحتمل: «${primary?.statement ?? issue.title}» — مسترجعة من «${entry.title}».`,
        evidence: [
          `${issue.complaintIds.length} شكاوى مرتبطة من ${issue.categories.length} تصنيفات`,
          ...(primary?.supporting.slice(0, 2) ?? []),
          ...cases.slice(0, 1).map((c) => `${c.entry.title}: ${c.entry.outcome ?? ''}`),
        ],
        agency: a.agency,
        priority,
        resources: a.resources,
        expectedOutcome: a.expectedOutcome,
        prerequisites: a.prerequisites,
        status: 'proposed',
        kbRefs: [entry.id, ...cases.map((c) => c.entry.id)],
        relevance,
        history: [],
      });
    }
  }
  return out;
}
