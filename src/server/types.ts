export const states = [
  "new",
  "intake",
  "screening",
  "document_review",
  "draft_review",
  "route_ready",
  "awaiting_confirmations",
  "submitting",
  "simulated_submitted",
  "submit_unknown",
  "offline_visit",
  "visit_booked",
  "post_visit",
  "no_match",
  "human_help",
  "paused",
  "resolved",
  "cancelled",
] as const;
export type State = (typeof states)[number];
export type Facts = Record<string, string | number | boolean | null>;
export type Scope = "review_details" | "share_and_declarations" | "submit_now";
export type Assessment = {
  result:
    | "POTENTIAL_MATCH"
    | "NEEDS_INFO"
    | "NEEDS_HUMAN_REVIEW"
    | "NOT_MATCHED_UNDER_KNOWN_RULES"
    | "STALE_RULE";
  scheme: "PM-KISAN" | "KCC";
  reason: string;
  unknown: string[];
  source: string;
  ruleVersion: string;
};
export type Doc = {
  id: string;
  fixture: string;
  type: string;
  fields: Facts;
  quality: "clear" | "blurred";
  provider: string;
  createdAt: string;
  provenance?: { jobId: string; annotations: unknown };
};
export type Issue = {
  id: string;
  type: string;
  severity: "review" | "blocker";
  description: string;
  resolved: boolean;
  resolutionSource?: string;
};
export type Draft = {
  id: string;
  version: number;
  hash: string;
  content: Facts;
  scheme: string;
  ruleVersion: string;
  route: "online" | "offline";
  provisional: boolean;
  issues: Issue[];
  createdAt: string;
};
export type Consent = {
  id: string;
  draftId: string;
  version: number;
  hash: string;
  scope: Scope;
  promptId: string;
  promptHash: string;
  eventId: string;
  sessionId: string;
  profile: string;
  createdAt: string;
  status: "approved" | "revoked";
};
export type Attempt = {
  id: string;
  key: string;
  draftId: string;
  status: "succeeded" | "failed" | "unknown";
  reference?: string;
  createdAt: string;
  reconcileResult?: "succeeded" | "failed";
};
export type Receipt = {
  reference: string;
  type: "submission" | "visit" | "referral";
  status: string;
  createdAt: string;
  draftVersion?: number;
  nextStep: string;
};
export type Slot = {
  id: string;
  location: string;
  service: string;
  date: string;
  distance: string;
};
export type Visit = {
  id: string;
  slot: Slot;
  purpose: string;
  status: "booked" | "cancelled";
  unresolvedIssueIds: string[];
};
export type VisitReport = {
  id: string;
  date: string;
  branch: string;
  reason: string;
  documents: string;
  acknowledgement: boolean;
  urgency: string;
  source: "farmer_report";
  confirmed: boolean;
};
export type Referral = {
  id: string;
  recipient: string;
  summary: string;
  consentId: string;
  reference: string;
};
export type DomainEvent = {
  id: string;
  kind: string;
  at: string;
  revision: number;
  detail: string;
};
export type CaseData = {
  id: string;
  profile: string;
  alias: string;
  language: string;
  state: State;
  lastReviewableState: State;
  revision: number;
  createdAt: string;
  updatedAt: string;
  facts: Facts;
  factSources: Record<
    string,
    { source: string; confirmed: boolean; raw: unknown }
  >;
  pending: Facts | null;
  pendingSource?: string;
  pendingCorrection?: boolean;
  pendingRaw?: string;
  question: string;
  assessment: Assessment | null;
  documents: Doc[];
  issues: Issue[];
  drafts: Draft[];
  consents: Consent[];
  attempts: Attempt[];
  receipts: Receipt[];
  visits: Visit[];
  reports: VisitReport[];
  referrals: Referral[];
  events: DomainEvent[];
  processed: Record<string, true>;
  fault: string | null;
  failures: number;
  keepCase: boolean;
  privacy: boolean;
  clarificationDraft?: string;
  agent?: AgentContext;
};
export type DocumentRole =
  | "DEMO_ID_CARD"
  | "DEMO_LAND_RECORD"
  | "DEMO_BANK_REFERENCE"
  | "DEMO_CULTIVATION_NOTE";
export type AgentContext = {
  correctionField?: "name";
  stage?:
    | "camera_ready"
    | "photo_review"
    | "upload_ready"
    | "processing"
    | "evidence_review"
    | "slot_confirm"
    | "visit_change"
    | "report"
    | "report_confirm"
    | "referral_confirm"
    | "delete_confirm";
  documentRole?: DocumentRole;
  documentConsent?: boolean;
  method?: "camera" | "upload";
  jobId?: string;
  selectedSlotId?: string;
  skipped?: string[];
  report?: Record<string, string | boolean>;
  reportIndex?: number;
  notice?: string;
  slow?: boolean;
  uiAction?: NonNullable<AgentInstruction["uiAction"]>["type"];
};
export type AgentInstruction = {
  promptId: string;
  spokenText: string;
  language: "hi-IN";
  awaiting: string;
  commands: string[];
  critical: boolean;
  uiAction?: {
    id: string;
    type:
      | "open_camera"
      | "capture"
      | "open_upload"
      | "upload_document"
      | "close_camera";
  };
};
export type Question = {
  key: string;
  title: string;
  hindi: string;
  choices?: { label: string; value: string | boolean | number }[];
  sample: string | boolean | number;
};
