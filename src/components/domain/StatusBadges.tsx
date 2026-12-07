import type { AnalysisStatus, ComplaintStatus, IssueStatus, Priority, RecommendationStatus } from '@/types/domain';
import { ANALYSIS_STATUSES, COMPLAINT_STATUSES, ISSUE_STATUSES, PRIORITIES, REC_STATUSES } from '@/config/taxonomy';
import { Badge } from '@/components/ui/Badge';

export const PriorityBadge = ({ p }: { p: Priority }) => (
  <Badge tone={PRIORITIES[p].tone} dot>
    {PRIORITIES[p].label}
  </Badge>
);
export const IssueStatusBadge = ({ s }: { s: IssueStatus }) => <Badge tone={ISSUE_STATUSES[s].tone}>{ISSUE_STATUSES[s].label}</Badge>;
export const RecStatusBadge = ({ s }: { s: RecommendationStatus }) => <Badge tone={REC_STATUSES[s].tone}>{REC_STATUSES[s].label}</Badge>;
export const AnalysisBadge = ({ s }: { s: AnalysisStatus }) => (
  <Badge tone={ANALYSIS_STATUSES[s].tone} dot>
    {ANALYSIS_STATUSES[s].label}
  </Badge>
);
export const ComplaintStatusBadge = ({ s }: { s: ComplaintStatus }) => <Badge tone={COMPLAINT_STATUSES[s].tone}>{COMPLAINT_STATUSES[s].label}</Badge>;
