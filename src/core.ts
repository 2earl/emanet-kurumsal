import type { AttachmentInput } from './attachments';
/**
 * The contract with emanet-core's `PartnerApi` entrypoint (2earl/emanet-core src/index.ts), as
 * this app uses it. The core is the source of truth; keep these types in step with it.
 */

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; detail?: string };

export type CaseStatus = 'pending_identity' | 'active' | 'delivered' | 'withdrawn' | 'expired';
export const CASE_STATUSES: readonly CaseStatus[] = [
  'active',
  'pending_identity',
  'delivered',
  'withdrawn',
  'expired',
];

export type PlaceKind = 'owner_home' | 'work' | 'last_seen' | 'other';
export const PLACE_KINDS: readonly PlaceKind[] = ['owner_home', 'work', 'last_seen', 'other'];

/** A province (il) with its districts (ilçe), from core's list. */
export interface Province {
  code: string;
  name: string;
  districts: string[];
}

export interface PlaceInput {
  kind: PlaceKind;
  address: string;
  district: string;
  city: string;
  lat?: number;
  lng?: number;
  note?: string;
  attributes?: Record<string, unknown>;
}

export interface CaseInput {
  external_ref: string;
  vin?: string;
  plate: string;
  make: string;
  model: string;
  year?: number;
  colour?: string;
  icra_office: string;
  icra_file_no: string;
  serh_date: string;
  legal_basis: 'rehin' | 'haciz';
  places?: PlaceInput[];
  attributes?: Record<string, unknown>;
  vehicle_attributes?: Record<string, unknown>;
  /** A standing case never expires; left out on an update, the case keeps what it had. */
  standing?: boolean;
}

export interface CaseView {
  id: string;
  external_ref: string;
  status: CaseStatus;
  vehicle: {
    vin: string | null;
    plate: string;
    make: string;
    model: string;
    year: number | null;
    colour: string | null;
    attributes: Record<string, unknown>;
  };
  icra_office: string;
  icra_file_no: string;
  serh_date: string;
  legal_basis: 'rehin' | 'haciz';
  places: (PlaceInput & { id: string })[];
  attributes: Record<string, unknown>;
  fee_kurus: number;
  /** Never expires (until withdrawn or delivered); then expires_at is null. */
  standing?: boolean;
  last_confirmed_at: number;
  expires_at: number | null;
  delivered_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface Partner {
  id: string;
  orgId: string;
  kind: 'bank' | 'vys' | 'law_firm' | 'leasing' | 'other';
  legalName: string;
  status: 'invited' | 'active' | 'suspended';
  reconfirmDays: number;
}

export type FieldEntity = 'vehicle' | 'case' | 'place';

export interface FieldDefinition {
  key: string;
  labelTr: string;
  labelEn: string;
  type: 'text' | 'number' | 'date' | 'enum' | 'bool' | 'phone' | 'money';
  enumValues: string[] | null;
  required: boolean;
  deprecated: boolean;
  entity: FieldEntity;
}

export interface CoreEvent {
  id: string;
  type: string;
  data: Record<string, unknown>;
  created_at: number;
}

// ---- Onboarding (2earl/emanet-core src/onboarding.ts) ----------------------------------------

export type OnboardingStatus =
  'invited' | 'in_progress' | 'signed' | 'approved' | 'rejected' | 'cancelled' | 'expired';

export type DocumentKind =
  'signed_contract' | 'signature_circular' | 'tax_certificate' | 'trade_registry' | 'other';
export const DOCUMENT_KINDS: readonly DocumentKind[] = [
  'signature_circular',
  'tax_certificate',
  'trade_registry',
  'signed_contract',
  'other',
];
export const REQUIRED_DOCUMENTS: readonly DocumentKind[] = [
  'signature_circular',
  'tax_certificate',
];

export interface CompanyDetails {
  legalName: string;
  address: string;
  taxOffice: string;
  vkn: string;
  mersis: string | null;
  kep: string | null;
  signatoryName: string;
  signatoryTitle: string;
  billingEmail: string;
  operationsName: string;
  operationsEmail: string;
  operationsPhone: string;
  eInvoice: boolean;
}

export interface InvitationView {
  id: string;
  company: string;
  contact_name: string;
  contact_email: string;
  locale: 'tr' | 'en';
  invited_by: string;
  status: OnboardingStatus;
  expires_at: number;
  claimed_by: string | null;
}

export interface OnboardingDocument {
  id: string;
  kind: DocumentKind;
  file_ref: string;
  sha256: string;
  file_name: string;
  content_type: string;
  size: number;
  uploaded_at: number;
}

export interface Onboarding {
  id: string;
  kind: Partner['kind'];
  company: string;
  contact_name: string;
  contact_email: string;
  locale: 'tr' | 'en';
  price_list: {
    default_kurus: number;
    rules: {
      make?: string;
      model?: string;
      year_from?: number;
      year_to?: number;
      fee_kurus: number;
    }[];
  } | null;
  reconfirm_days: number;
  status: OnboardingStatus;
  invited_by: string;
  expires_at: number;
  org_id: string | null;
  details: CompanyDetails | null;
  contract_version: string | null;
  contract_sha256: string | null;
  signer_name: string | null;
  signer_title: string | null;
  signed_at: number | null;
  decision_reason: string | null;
  partner_id: string | null;
  documents: OnboardingDocument[];
  contract_text?: string | null;
  /** Where it stands, step by step, and whose move it is (emanet-core src/company-journey.ts). */
  journey: CompanyJourney;
}

export type CompanyStepKey = 'invite' | 'org' | 'details' | 'documents' | 'agreement' | 'approve';
export interface CompanyJourney {
  steps: { key: CompanyStepKey; owner: 'company' | 'staff'; state: 'done' | 'now' | 'todo' }[];
  phase:
    | 'open_link'
    | 'org'
    | 'details'
    | 'documents'
    | 'agreement'
    | 'agreement_waits'
    | 'approve'
    | 'active'
    | 'closed';
  turn: 'company' | 'staff' | null;
}

export interface RenderedContract {
  version: string;
  sections: { title: string; paragraphs: string[] }[];
  text: string;
  sha256: string;
  /** False while 2earl's own details are missing: it can be read, not accepted. */
  final: boolean;
}

// ---- Timelines, custody documents, invoices, report (emanet-core src/partner-views.ts) --------

export type TimelineEvent =
  | 'created'
  | 'updated'
  | 'identity_accepted'
  | 'identity_rejected'
  | 'withdrawn'
  | 'expired'
  | 'delivered';

export type CaseDocumentKind =
  'scene' | 'police_report' | 'tow_report' | 'yediemin_receipt' | 'yediemin_vehicle';

export interface CaseDocument {
  id: string;
  kind: CaseDocumentKind;
  sha256: string;
  taken_at: number | null;
  created_at: number;
}

export interface PartnerInvoice {
  id: string;
  number: string | null;
  issued_at: number;
  net_kurus: number;
  kdv_kurus: number;
  /** KDV tevkifatı: the share of the VAT you pay to the tax office yourself (5 = 5/10). */
  kdv_withholding_tenths?: number;
  kdv_withheld_kurus?: number;
  /** What you pay Emanet: net + VAT − the VAT you withhold. */
  total_kurus: number;
  paid_kurus: number;
  status: 'issued' | 'paid' | 'cancelled';
  cases: number;
  created_by?: string;
  payment_notice_at?: number | null;
  payment_notice_ref?: string | null;
  payment_notice_amount_kurus?: number | null;
  payment_notice_value_date?: string | null;
  payment_notice_note?: string | null;
}

export interface PartnerUninvoicedCase {
  case_id: string;
  external_ref: string;
  plate: string | null;
  delivered_at: number | null;
  fee_kurus: number;
}

export interface PartnerUninvoiced {
  count: number;
  net_kurus: number;
  cases: PartnerUninvoicedCase[];
}

export interface PartnerInvoiceCreated {
  id: string;
  number: string | null;
  net_kurus: number;
  kdv_kurus: number;
  kdv_withholding_tenths: number;
  kdv_withheld_kurus: number;
  total_kurus: number;
  cases: string[];
}

export interface PartnerPaymentNotice {
  id: string;
  status: 'issued';
  payment_notice_at: number;
  payment_notice_ref: string;
  payment_notice_amount_kurus: number;
  payment_notice_value_date: string | null;
  payment_notice_note: string | null;
}

export interface InvoiceLine {
  case_id: string;
  external_ref: string;
  plate: string | null;
  delivered_at: number | null;
  net_kurus: number;
  kdv_kurus: number;
}

export interface Ticket {
  id: string;
  subject: string;
  category: string;
  status: 'open' | 'answered' | 'closed';
  created_at: number;
  updated_at: number;
  closed_at: number | null;
  /** Whether the company said 2earl's answer helped; absent before core has it. */
  rating?: 'helped' | 'not_helped' | null;
}

export interface TicketMessage {
  id: string;
  author_kind: 'requester' | 'staff' | 'note';
  body: string;
  created_at: number;
  /** Older core versions send none. */
  attachments?: { id: string; name: string; content_type: string; size: number }[];
}

export interface TicketThread {
  ticket: Ticket;
  messages: TicketMessage[];
}

export interface ReportMonth {
  month: string;
  added: number;
  delivered: number;
  withdrawn: number;
  expired: number;
  fees_kurus: number;
  days_to_custody: number | null;
}

export interface Report {
  months: ReportMonth[];
  open: number;
  delivered_total: number;
  recovery_rate: number | null;
  by_city: { city: string; open: number; delivered: number }[];
}

/** The core's PartnerApi, as reached over the CORE Service Binding. */

export const REQUEST_KINDS = ['bank', 'vys', 'law_firm', 'leasing', 'other'] as const;
export const REQUEST_VOLUMES = ['small', 'medium', 'large'] as const;

export interface InvitationRequestInput {
  company: string;
  kind: string;
  contactName: string;
  contactEmail: string;
  phone?: string;
  jobTitle?: string;
  volume?: string;
  message?: string;
  locale?: string;
}

/** core src/invitation-requests.ts OwnRequest. */
export interface OwnInvitationRequest {
  id: string;
  company: string;
  kind: (typeof REQUEST_KINDS)[number];
  contact_name: string;
  contact_email: string;
  phone: string | null;
  job_title: string | null;
  volume: (typeof REQUEST_VOLUMES)[number] | null;
  message: string | null;
  locale: 'tr' | 'en';
  status: 'new' | 'invited' | 'declined';
  handled_at: number | null;
  onboarding_id: string | null;
  created_at: number;
}

export interface PartnerApi {
  /** An unexpected error: a route pattern and an error's name, for staff's System page. */
  reportError(event: string, detail: string): Promise<void>;
  caseTimeline(
    orgId: string,
    caseId: string,
  ): Promise<Result<{ event: TimelineEvent; at: number }[]>>;
  caseDocuments(orgId: string, caseId: string): Promise<Result<CaseDocument[]>>;
  caseDocument(
    orgId: string,
    actor: string,
    caseId: string,
    documentId: string,
  ): Promise<Result<{ file_ref: string; kind: CaseDocumentKind }>>;
  invoices(
    orgId: string,
    status?: 'issued' | 'paid' | 'cancelled' | 'unpaid' | null,
  ): Promise<Result<PartnerInvoice[]>>;
  invoice(
    orgId: string,
    invoiceId: string,
  ): Promise<Result<PartnerInvoice & { lines: InvoiceLine[] }>>;
  uninvoiced?(orgId: string): Promise<Result<PartnerUninvoiced>>;
  createInvoice?(
    orgId: string,
    actor: string,
    input?: { number?: string | null; uuid?: string | null; case_ids?: string[] },
  ): Promise<Result<PartnerInvoiceCreated>>;
  setInvoiceNumber?(
    orgId: string,
    actor: string,
    invoiceId: string,
    input: { number: string; uuid?: string | null },
  ): Promise<Result<null>>;
  notifyInvoicePayment?(
    orgId: string,
    actor: string,
    invoiceId: string,
    input: {
      bank_ref: string;
      amount_kurus?: number | null;
      value_date?: string | null;
      note?: string | null;
    },
  ): Promise<Result<PartnerPaymentNotice>>;
  openTicket(
    orgId: string,
    userId: string,
    input: { subject: string; category: string; message: string; attachments?: AttachmentInput[] },
  ): Promise<Result<{ id: string }>>;
  ticketAttachment(
    orgId: string,
    ticketId: string,
    attachmentId: string,
  ): Promise<Result<{ file_ref: string; name: string; content_type: string }>>;
  myTickets(orgId: string): Promise<Result<Ticket[]>>;
  /** Three-in-four first-answer time, last `days` days; null until enough answers. */
  supportAnswerTime(): Promise<Result<{ p75: number | null; days: number }>>;
  /** Turkey's 81 provinces with their districts, as core stores places. */
  provinces(): Promise<Result<Province[]>>;
  myTicket(orgId: string, ticketId: string): Promise<Result<TicketThread>>;
  replyTicket(
    orgId: string,
    userId: string,
    ticketId: string,
    body: string,
    attachments?: AttachmentInput[],
  ): Promise<Result<null>>;
  closeTicket(orgId: string, userId: string, ticketId: string): Promise<Result<null>>;
  rateTicket(
    orgId: string,
    userId: string,
    ticketId: string,
    helped: boolean,
  ): Promise<Result<null>>;
  report(orgId: string): Promise<Result<Report>>;
  onboardingInvitation(token: string): Promise<Result<InvitationView>>;
  claimOnboarding(token: string, userId: string): Promise<Result<{ id: string }>>;
  myOnboardings(userId: string): Promise<Result<Onboarding[]>>;
  /** Ask 2earl for an invitation (no organization yet). One open request per account. */
  requestInvitation(userId: string, input: InvitationRequestInput): Promise<Result<{ id: string }>>;
  /** The account's latest request, never the staff note. */
  myInvitationRequest(userId: string): Promise<Result<OwnInvitationRequest | null>>;
  /** Whether the signed-in person has an Emanet Saha account (for the one sign-in). */
  isAgent(userId: string): Promise<Result<boolean>>;
  /** Whether Emanet is still a preview (emanet-core docs/DESIGN.md §23). */
  status(): Promise<Result<{ preview: boolean; testing: boolean }>>;
  onboarding(id: string, userId: string): Promise<Result<Onboarding>>;
  linkOnboardingOrganization(id: string, userId: string, orgId: string): Promise<Result<null>>;
  saveOnboardingDetails(
    id: string,
    userId: string,
    details: Record<string, unknown>,
  ): Promise<Result<CompanyDetails>>;
  addOnboardingDocument(
    id: string,
    userId: string,
    document: Omit<OnboardingDocument, 'id' | 'uploaded_at'>,
  ): Promise<Result<{ id: string }>>;
  onboardingContract(id: string, userId: string): Promise<Result<RenderedContract>>;
  signOnboarding(
    id: string,
    userId: string,
    input: {
      version: string;
      sha256: string;
      name: string;
      title: string;
      ip: string | null;
      authorised: boolean;
    },
  ): Promise<Result<null>>;

  partner(orgId: string): Promise<Result<Partner>>;
  /** A webhook was switched off after failing: the core mails the operations contact. */
  webhookDisabled(orgId: string, host: string): Promise<Result<{ emailed: boolean }>>;
  /** The limits staff set for integrations. */
  limits(): Promise<Result<{ webhook_disable_after: number; max_webhooks: number }>>;
  /** Records a change to API keys or webhooks in the core's audit log. */
  /** Whether Emanet's emails to the company's operations or billing address are refused. */
  mailProblem(
    orgId: string,
  ): Promise<Result<{ address: string; code: string; since: number } | null>>;
  /** Records destroyed here (counts only), for the core's register of destruction. */
  recordDestruction(
    kind: 'webhook_deliveries' | 'csv_uploads',
    records: number,
  ): Promise<Result<null>>;
  recordIntegration(
    orgId: string,
    actor: string,
    action:
      | 'key_created'
      | 'key_changed'
      | 'key_revoked'
      | 'webhook_created'
      | 'webhook_deleted'
      | 'webhook_enabled'
      | 'webhook_secret_rolled'
      | 'webhook_resent',
    what: string,
  ): Promise<Result<null>>;
  upsertCase(orgId: string, actor: string, input: CaseInput): Promise<Result<CaseView>>;
  getCase(orgId: string, caseId: string): Promise<Result<CaseView>>;
  listCases(
    orgId: string,
    query: {
      status?: CaseStatus;
      updatedSince?: number;
      cursor?: string;
      limit?: number;
      search?: string;
      newest?: boolean;
      /** Only open cases whose confirmation runs out by this time. */
      expiringBefore?: number;
      /** Only open cases marked as standing. */
      standing?: boolean;
    },
  ): Promise<Result<{ cases: CaseView[]; next_cursor: string | null }>>;
  /** This partner's own cases with these references (at most 2000); unknown ones are left out. */
  casesByRefs(
    orgId: string,
    refs: string[],
  ): Promise<Result<{ id: string; external_ref: string; status: CaseStatus }[]>>;
  confirmCases(
    orgId: string,
    actor: string,
    caseIds: string[],
  ): Promise<Result<{ confirmed: number }>>;
  withdrawCase(
    orgId: string,
    actor: string,
    caseId: string,
    reason: string,
  ): Promise<Result<CaseView>>;
  /** Marks an open case as standing (no expiry) or ends that, which starts a normal period. */
  setCaseStanding(
    orgId: string,
    actor: string,
    caseId: string,
    standing: boolean,
  ): Promise<Result<CaseView>>;
  counts(orgId: string): Promise<Result<Record<CaseStatus, number>>>;
  schema(orgId: string, entity: FieldEntity): Promise<Result<FieldDefinition[]>>;
  events(
    orgId: string,
    cursor: string | null,
    limit?: number,
  ): Promise<Result<{ events: CoreEvent[]; next_cursor: string | null }>>;
}

export const core = (env: Env): PartnerApi => env.CORE as unknown as PartnerApi;

/** login's OrganizationDirectory (2earl/login src/org-directory.ts). */
export type OrgRole = 'owner' | 'admin' | 'auditor' | 'member';
export interface OrganizationDirectory {
  membershipsOf(userId: string): Promise<{ orgId: string; name: string; role: OrgRole }[]>;
  roleOf(orgId: string, userId: string): Promise<OrgRole | null>;
}
export const orgs = (env: Env): OrganizationDirectory =>
  env.ORGS as unknown as OrganizationDirectory;

/**
 * What a person may do in an organization here, from login's authorization API (2earl/login
 * docs/AUTHORIZATION.md): their role's default permissions plus any role the organization gave
 * them. Read live on every request, never cached.
 */
export type Permission = 'emanet:cases.read' | 'emanet:cases.write' | 'emanet:integrations.manage';
export interface AuthorizationContext {
  scopes?: string[];
  aal2At?: number | null;
  ip?: string | null;
}
export interface Authorization {
  check?(query: {
    subject: { type: 'user' | 'service_account'; id: string };
    action: string;
    orgId?: string | null;
    context?: AuthorizationContext;
  }): Promise<{ decision: boolean }>;
  checkMany?(query: {
    subject: { type: 'user' | 'service_account'; id: string };
    orgId?: string | null;
    evaluations: { action: string }[];
    context?: AuthorizationContext;
  }): Promise<{ decision: boolean }[]>;
  checkIam?(query: {
    subject: { type: 'user' | 'service_account'; id: string };
    action: string;
    orgId?: string | null;
    context?: AuthorizationContext;
  }): Promise<{ decision: 'allow' | 'deny' | 'neutral'; boundaryBlocked: boolean }>;
  permissionsOf(query: {
    subject: { type: 'user' | 'service_account'; id: string };
    orgId?: string;
    context?: AuthorizationContext;
  }): Promise<{ permissions: string[]; roles: string[]; baseRole: string | null }>;
  /**
   * Whether the organization uses Emanet in login (login DESIGN §4.35): 2earl staff turn the app
   * on once the agreement is in place; until then its people hold nothing here.
   */
  customer(query: {
    orgId: string;
  }): Promise<{ status: 'active' | 'suspended'; name: string; since: number } | null>;
}
export const authz = (env: Env): Authorization => env.AUTHZ as unknown as Authorization;

/** login's OrganizationProvisioning (2earl/login src/org-provisioning.ts). */
export interface OrganizationProvisioning {
  hasAddress(userId: string, email: string): Promise<boolean>;
  create(request: {
    ownerId: string;
    email: string;
    name: string;
    invitedBy: string;
    service: string;
    /** The application: login answers a repeated request with the organization it made. */
    ref?: string;
  }): Promise<
    | { ok: true; orgId: string }
    | {
        ok: false;
        reason:
          | 'no_account'
          | 'wrong_address'
          | 'not_staff'
          | 'invalid_name'
          | 'full'
          | 'wrong_service'
          | 'ref_used';
      }
  >;
}
export const provisioning = (env: Env): OrganizationProvisioning =>
  env.ORG_PROVISIONING as unknown as OrganizationProvisioning;
