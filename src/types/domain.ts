/**
 * WASL domain model. These types are shared by the browser app, the analysis
 * engine and the mock CRM server. See docs/architecture.md (Data model).
 */

export type CategoryId =
  | 'transport'
  | 'housing'
  | 'catering'
  | 'cleaning'
  | 'field'
  | 'communication'
  | 'organization';

export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type ComplaintStatus = 'new' | 'in_progress' | 'resolved' | 'closed';
export type AnalysisStatus = 'pending' | 'linked' | 'standalone' | 'needs_review';
export type EvidenceBand = 'strong' | 'moderate' | 'weak';
export type RoleId = 'agent' | 'supervisor' | 'decision_maker';

export interface SiteLocation {
  id: string;
  name: string;
  area: 'mina' | 'arafat' | 'muzdalifah' | 'makkah';
  lat: number;
  lng: number;
}

export interface AnalysisLogEntry {
  at: string;
  stage: string;
  message: string;
}

export interface Complaint {
  id: string;
  title: string;
  text: string;
  category: CategoryId;
  subcategory: string;
  locationId: string;
  groupId?: string;
  createdAt: string;
  agency: string;
  status: ComplaintStatus;
  priority: Priority;
  issueId?: string;
  analysisStatus: AnalysisStatus;
  analysisLog: AnalysisLogEntry[];
  source: 'crm-seed' | 'crm-simulated';
}

export type OperationalRecordType = 'bus_trip' | 'meal_distribution' | 'hvac' | 'housing_readiness' | 'cleaning_round';

export interface OperationalRecord {
  id: string;
  type: OperationalRecordType;
  groupId?: string;
  locationId: string;
  provider: string;
  scheduledAt: string;
  actualAt?: string;
  status: 'on_time' | 'delayed' | 'missed' | 'fault' | 'ok';
  delayMinutes?: number;
  description: string;
}

export type FactorKey =
  | 'semantic'
  | 'serviceLink'
  | 'temporal'
  | 'geo'
  | 'group'
  | 'provider'
  | 'operational'
  | 'sequence';

export type FactorScores = Record<FactorKey, number>;

export interface Evidence {
  kind: FactorKey | 'counter';
  label: string;
  detail: string;
  /** contribution 0..1, used to order and to colour the evidence row */
  weight: number;
  supports: boolean;
}

export interface ComplaintRelationship {
  id: string;
  sourceId: string;
  targetId: string;
  score: number;
  band: EvidenceBand;
  factors: FactorScores;
  evidence: Evidence[];
  status: 'suggested' | 'confirmed' | 'rejected';
  createdAt: string;
}

export interface RootCauseHypothesis {
  id: string;
  statement: string;
  upstreamCategory: CategoryId;
  isPrimary: boolean;
  band: EvidenceBand;
  supporting: string[];
  verificationNeeded: string[];
  status: 'proposed' | 'confirmed' | 'rejected';
}

export type IssueStatus =
  | 'new'
  | 'pending_verification'
  | 'confirmed'
  | 'pending_approval'
  | 'in_progress'
  | 'monitoring'
  | 'resolved';

export interface TimelineEvent {
  at: string;
  kind: 'complaint' | 'operational' | 'system' | 'action';
  label: string;
  refId?: string;
}

export interface OperationalIssue {
  id: string;
  title: string;
  description: string;
  complaintIds: string[];
  categories: CategoryId[];
  services: string[];
  agencies: string[];
  locationId: string;
  groupId?: string;
  windowStart: string;
  windowEnd: string;
  priority: Priority;
  status: IssueStatus;
  band: EvidenceBand;
  evidenceScore: number;
  hypotheses: RootCauseHypothesis[];
  responsibleAgency: string;
  assignedTo?: string;
  detectedAt: string;
  firstComplaintAt: string;
  interventionAt?: string;
  resolvedAt?: string;
  infoRequests: { at: string; text: string }[];
  operationalRecordIds: string[];
  anomaly?: { observed: number; baseline: number; zScore: number };
  origin: 'engine' | 'seed-history';
  timeline: TimelineEvent[];
  /** upstream operational signal behind the primary hypothesis */
  rootSignal: string;
}

export type RecommendationStatus =
  | 'proposed'
  | 'approved'
  | 'rejected'
  | 'info_requested'
  | 'assigned'
  | 'in_progress'
  | 'completed';

export interface Recommendation {
  id: string;
  issueId: string;
  title: string;
  description: string;
  rationale: string;
  evidence: string[];
  agency: string;
  priority: Priority;
  resources: string[];
  expectedOutcome: string;
  prerequisites: string[];
  status: RecommendationStatus;
  assignee?: string;
  kbRefs: string[];
  relevance: number;
  history: { at: string; actor: RoleId; action: string; note?: string }[];
}

export interface KnowledgeEntry {
  id: string;
  kind: 'procedure' | 'past_case';
  title: string;
  summary: string;
  categories: CategoryId[];
  concepts: string[];
  actions: {
    key: string;
    title: string;
    description: string;
    agency: string;
    resources: string[];
    expectedOutcome: string;
    prerequisites: string[];
    urgency: Priority;
  }[];
  outcome?: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: RoleId;
  action: string;
  entityType: 'complaint' | 'issue' | 'recommendation' | 'relationship' | 'system';
  entityId: string;
  details?: string;
}

export interface AppNotification {
  id: string;
  at: string;
  level: 'critical' | 'warning' | 'info' | 'success';
  title: string;
  body: string;
  link?: string;
  read: boolean;
}

export interface ImpactPoint {
  at: string;
  count: number;
  simulated: boolean;
}

export interface ImpactRecord {
  issueId: string;
  series: ImpactPoint[];
  outcome?: 'improving' | 'persisting';
  closureConfirmedBy?: RoleId;
}

export interface EngineSettings {
  mode: 'demo' | 'ai';
  linkThreshold: number;
  reviewThreshold: number;
  temporalWindowHours: number;
  geoRadiusKm: number;
  minClusterSize: number;
  externalAiConsent: boolean;
}

export interface AppState {
  version: number;
  now: string;
  complaints: Complaint[];
  relationships: ComplaintRelationship[];
  issues: OperationalIssue[];
  recommendations: Recommendation[];
  operational: OperationalRecord[];
  audit: AuditEntry[];
  notifications: AppNotification[];
  impact: ImpactRecord[];
  settings: EngineSettings;
  role: RoleId;
  counters: { complaint: number; issue: number; recommendation: number; seq: number };
}

export interface NewComplaintInput {
  title: string;
  text: string;
  category: CategoryId;
  subcategory?: string;
  locationId: string;
  groupId?: string;
  createdAt: string;
  agency?: string;
  priority?: Priority;
}
