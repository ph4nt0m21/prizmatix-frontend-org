import apiClient from "./apiClient";
import { getUserData } from "../utils/authUtil";

// =============== AUTH APIs ===============

// Step 1: Initiate registration with email
export const OrganizationRegisterInitiateAPI = async (data) => {
  return await apiClient.post("/api/organizations/register/initiate", data);
};

// Step 2: Resend OTP if needed
export const OrganizationResendOtpAPI = async (data) => {
  return await apiClient.post("/api/organizations/register/resend-otp", data);
};

// Step 3: Verify OTP
export const OrganizationVerifyOtpAPI = async (data) => {
  return await apiClient.post("/api/organizations/register/verify-otp", data);
};

// Final Step: Complete organization registration
export const OrganizationRegisterAPIComplete = async (data) => {
  return await apiClient.post("/api/organizations/register/complete", data);
};

// API for login
export const LoginAPI = async (data) => {
  return await apiClient.post("/login", data);
};

// Forgot password (public — no auth header required by backend)
export const ForgotPasswordInitiateAPI = async (data) => {
  return await apiClient.post("/api/auth/forgot-password/initiate", data);
};

export const ForgotPasswordVerifyOtpAPI = async (data) => {
  return await apiClient.post("/api/auth/forgot-password/verify-otp", data);
};

export const ForgotPasswordResetAPI = async (data) => {
  return await apiClient.post("/api/auth/forgot-password/reset", data);
};

export const ForgotPasswordResendOtpAPI = async (data) => {
  return await apiClient.post("/api/auth/forgot-password/resend-otp", data);
};

// Change password (authenticated admin)
export const ChangePasswordAPI = async (data) => {
  return await apiClient.post("/admin/change-password", data);
};

export const GetOrganizerProfileAPI = async () => {
  return await apiClient.get("/admin/profile");
};

export const UpdateBasicDetailsAPI = async (data) => {
  return await apiClient.put("/admin/profile/basic-details", data);
};

export const UpdateOrganizationProfileAPI = async (data) => {
  return await apiClient.put("/admin/profile/organization", data);
};

export const UploadOrganizerProfilePhotoAPI = async (photoFile) => {
  const formData = new FormData();
  formData.append("photoFile", photoFile);
  return await apiClient.put("/admin/profile/photo", formData);
};

// Profile API
export const ProfileAPI = async () => {
  return await apiClient.get("/user/profile");
};

// =============== EVENT APIs ===============

// Create a new event with basic info (Step 1)
export const CreateEventAPI = async (data) => {
  return await apiClient.post("/api/events", data);
};

// Get event by ID
export const GetEventAPI = async (eventId) => {
  return await apiClient.get(`/api/events/${eventId}`);
};

// Update event by ID
export const UpdateEventAPI = async (eventId, data) => {
  return await apiClient.put(`/api/events/${eventId}`, data);
};

// Get all events with pagination
export const GetAllEventsAPI = async (params) => {
  return await apiClient.get(`/api/events/`, { params });
};

// Get organization overview (org-level metrics + sales time-series)
// Params (all optional): from (ISO date), to (ISO date), granularity (DAILY | WEEKLY | MONTHLY | YEARLY)
export const GetOrganizationOverviewAPI = async (params = {}) => {
  return await apiClient.get('/api/events/overview', { params });
};

// Get all events with pagination
export const GetAllOrganizationEventsAPI = async (organizationId) => {
  return await apiClient.get(`/api/events/organization/${organizationId}`);
};

// Delete an event (moves to Deleted box for 30 days)
export const DeleteEventAPI = async (eventId, userId) => {
  return await apiClient.delete(`/api/events/${eventId}`, {
    params: { userId }
  });
};

// Restore an event from the Deleted box
export const RestoreEventAPI = async (eventId) => {
  return await apiClient.post(`/api/events/${eventId}/restore`);
};

// Duplicate an event as a new draft
export const DuplicateEventAPI = async (eventId) => {
  return await apiClient.post(`/api/events/${eventId}/duplicate`);
};

// Update event status
export const GetEventStatusAPI = async (eventId, statusData) => {
  return await apiClient.get(`/api/events/${eventId}/status`, statusData);
};

// =============== EVENT CREATION STEPS APIs ===============

// Step 2: Update event location
export const UpdateEventLocationAPI = async (eventId, locationData) => {
  return await apiClient.put(`/api/events/${eventId}/location`, locationData);
};

// Step 3: Update event date and time
export const UpdateEventDateTimeAPI = async (eventId, dateTimeData) => {
  return await apiClient.put(`/api/events/${eventId}/date-time`, dateTimeData);
};

// Step 4: Update event description
export const UpdateEventDescriptionAPI = async (eventId, descriptionData) => {
  return await apiClient.put(`/api/events/${eventId}/description`, descriptionData);
};

// Step 5: Upload event banner image
export const UploadEventBannerAPI = async (eventId, formData) => {
  return await apiClient.put(`/api/events/${eventId}/banner-image`, formData);
};

// Step 6: Update event tickets
export const UpdateEventTicketsAPI = async (eventId, ticketsData) => {
  return await apiClient.put(`/api/events/${eventId}/tickets`, ticketsData);
};

// Step 7: Update event discount codes
export const UpdateEventDiscountCodesAPI = async (eventId, discountCodesData) => {
  return await apiClient.put(`/api/events/${eventId}/discount-codes`, discountCodesData);
};

// Step 8: Publish event
export const PublishEventAPI = async (eventId, publishData) => {
  return await apiClient.put(`/api/events/${eventId}/publish`, publishData);
};

// =============== EVENT DATA FETCHING APIs ===============

// Get event location
export const GetEventLocationAPI = async (eventId) => {
  return await apiClient.get(`/events/${eventId}/location`);
};

// Get event date and time
export const GetEventDateTimeAPI = async (eventId) => {
  return await apiClient.get(`/events/${eventId}/date-time`);
};

// Get event description
export const GetEventDescriptionAPI = async (eventId) => {
  return await apiClient.get(`/events/${eventId}/description`);
};

// Get event banner image
export const GetEventBannerAPI = async (eventId) => {
  return await apiClient.get(`/events/${eventId}/banner-image`);
};

// Get event tickets
export const GetEventTicketsAPI = async (eventId) => {
  return await apiClient.get(`/events/${eventId}/tickets`);
};

// Get event discount codes
export const GetEventDiscountCodesAPI = async (eventId) => {
  return await apiClient.get(`/api/events/${eventId}/discount-codes`);
};

// Get event creation status
export const GetEventCreationStatusAPI = async (eventId) => {
  return await apiClient.get(`/events/${eventId}/status`);
};

// Get all orders for a specific event
export const GetEventOrdersAPI = async (eventId) => {
  return await apiClient.get(`/orgDashboard/admin/events/${eventId}/orders`);
};

// NEW: API to get all attendees for a specific event
export const GetEventAttendeesAPI = async (eventId) => {
  return await apiClient.get(`/orgDashboard/admin/events/${eventId}/attendees`);
};

// Donation notes for an event (donation ticket lines)
export const GetEventDonationNotesAPI = async (eventId) => {
  return await apiClient.get(`/orgDashboard/admin/events/${eventId}/donation-notes`);
};

// NEW: API to get all dashboard overview data for a specific event
export const GetEventDashboardAPI = async (eventId) => {
  return await apiClient.get(`/orgDashboard/events/${eventId}/dashboard`);
};

export const GetEventTicketStructuresAPI = async (eventId) => {
  return await apiClient.get(`/api/events/${eventId}/ticket-structures`);
};

// NEW: API to update a ticket structure by its ID
export const UpdateTicketStructureAPI = async (ticketStructureId, data) => {
  return await apiClient.put(`/api/events/ticket-structures/${ticketStructureId}`, data);
};

export const DeleteTicketStructureAPI = async (ticketStructureId) => {
  return await apiClient.delete(`/api/events/ticket-structures/${ticketStructureId}`);
};

export const CreateTicketStructureAPI = async (eventId, data) => {
  return await apiClient.post(`/api/events/${eventId}/ticket-structures`, data);
};

// =============== EMAIL CAMPAIGN APIs ===============

// Create a new campaign
export const CreateEmailCampaignAPI = async (data) => {
  return await apiClient.post("/admin/email-campaigns", data);
};

// Send a campaign by ID
export const SendEmailCampaignAPI = async (campaignId) => {
  return await apiClient.post(`/admin/email-campaigns/${campaignId}/send`);
};

// Get all campaigns (optional, for listing/history)
export const GetAllEmailCampaignsAPI = async () => {
  return await apiClient.get("/admin/email-campaigns");
};

// Get campaign by ID (optional, for preview/edit)
export const GetEmailCampaignByIdAPI = async (id) => {
  return await apiClient.get(`/admin/email-campaigns/${id}`);
};

// Update existing email campaign
export const UpdateEmailCampaignAPI = async (id, data) => {
  return await apiClient.put(`/admin/email-campaigns/${id}`, data);
};

// Delete email campaign
export const DeleteEmailCampaignAPI = async (id) => {
  return await apiClient.delete(`/admin/email-campaigns/${id}`);
};

// Send Test Emails for a Campaign
export const SendTestEmailCampaignAPI = async (campaignId, data) => {
  // data = { testEmails: ["a@b.com", "c@d.com"] }
  return await apiClient.post(`/admin/email-campaigns/${campaignId}/test`, data);
};

// Upload Attachments to a Campaign
export const UploadEmailCampaignAttachmentsAPI = async (campaignId, formData) => {
  // formData = FormData with one or more files
  return await apiClient.post(`/admin/email-campaigns/${campaignId}/attachments`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// =============== EMAIL CAMPAIGN V1 APIs (access, audience, scheduling, analytics) ===============
// Errors come back as { message, code }. Create, update, schedule, send and test answer
// 403 { code: "CAMPAIGNS_UNAVAILABLE" } when the organisation can't send campaigns right now.

const campaignOrgParams = (params = {}) => {
  const out = { organizationId: getUserData()?.organizationId };
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  });
  return out;
};

// { eligible, reason, qualifyingEvent: { id, name, endAt } | null, expiresAt, message }
export const GetEmailCampaignEligibilityAPI = async () => {
  return await apiClient.get('/admin/email-campaigns/eligibility', { params: campaignOrgParams() });
};

// audience = { include: { allContacts, eventIds, tagIds, segmentIds, importIds },
//              exclude: { eventIds, tagIds, segmentIds } }
// -> { selected, excluded: { archived, invalidEmail, suppressed, unsubscribed, noConsent }, sendable, summary }
export const PreviewEmailCampaignAudienceAPI = async (audience) => {
  return await apiClient.post('/admin/email-campaigns/audience-preview', { audience }, {
    params: campaignOrgParams(),
  });
};

// scheduledAt = ISO string with offset, e.g. "2026-12-10T19:00:00+13:00" -> campaign (SCHEDULED)
export const ScheduleEmailCampaignAPI = async (campaignId, scheduledAt) => {
  return await apiClient.post(`/admin/email-campaigns/${campaignId}/schedule`, { scheduledAt });
};

// -> campaign (DRAFT)
export const CancelEmailCampaignScheduleAPI = async (campaignId) => {
  return await apiClient.post(`/admin/email-campaigns/${campaignId}/cancel-schedule`);
};

export const GetEmailCampaignAnalyticsAPI = async (campaignId) => {
  return await apiClient.get(`/admin/email-campaigns/${campaignId}/analytics`);
};

// filter = opened | clicked | bounced | unsubscribed | failed (omit for everyone)
export const GetEmailCampaignRecipientsAPI = async (campaignId, { page = 0, size = 25, filter } = {}) => {
  const params = { page, size };
  if (filter) params.filter = filter;
  return await apiClient.get(`/admin/email-campaigns/${campaignId}/recipients`, { params });
};

export const DownloadEmailCampaignRecipientsCsvAPI = async (campaignId) => {
  return await apiClient.get(`/admin/email-campaigns/${campaignId}/recipients.csv`, {
    responseType: 'blob',
  });
};

// from / to = "YYYY-MM-DD"
export const GetEmailCampaignSummaryAPI = async (from, to) => {
  return await apiClient.get('/admin/email-campaigns/summary', { params: campaignOrgParams({ from, to }) });
};

// Pickers for the campaign audience step. Kept here (not in the Audience block) so the two
// screens can change independently. Segment[] and Import[] as in the audience contract.
export const GetCampaignAudienceSegmentsAPI = async () => {
  return await apiClient.get('/admin/audience/segments', { params: campaignOrgParams() });
};

export const GetCampaignAudienceImportsAPI = async () => {
  return await apiClient.get('/admin/audience/imports', { params: campaignOrgParams() });
};

// =============== ORDER REISSUE EMAIL API ===============
export const ReissueOrderEmailAPI = async (orderId) => {
  return await apiClient.post(`/api/admin/orders/${orderId}/reissue-email`);
};

// Returns the same receipt PDF that is attached to the customer's
// order confirmation email.
export const GetOrderReceiptPdfAPI = async (orderId) => {
  return await apiClient.get(`/api/admin/orders/${orderId}/receipt`, {
    responseType: 'blob',
  });
};

// =============== PAYOUT APIs (Organization Console – Manage Event) ===============

// Get payout eligibility for an event (revenue summary + remaining payoutable)
export const GetPayoutEligibilityAPI = async (eventId) => {
  return await apiClient.get('/api/payouts/eligibility', { params: { eventId: Number(eventId) } });
};

// List payout requests for an event (newest first)
export const GetPayoutRequestsAPI = async (eventId) => {
  return await apiClient.get('/api/payouts/requests', { params: { eventId: Number(eventId) } });
};

// Create a payout request
export const CreatePayoutRequestAPI = async (body) => {
  return await apiClient.post('/api/payouts/request', {
    eventId: Number(body.eventId),
    amount: Number(body.amount),
    payoutType: body.payoutType, // "FULL" | "CUSTOM" | "ADVANCE"
  });
};

// =============== PAYOUT ACCOUNT APIs (Organization Console – Stripe Connect) ===============

// Get current payout account status (live-synced from Stripe on the backend)
export const GetPayoutAccountStatusAPI = async () => {
  return await apiClient.get('/api/payout-account/status');
};

// Create or refresh the Stripe-hosted onboarding link
export const CreatePayoutAccountOnboardingLinkAPI = async () => {
  return await apiClient.post('/api/payout-account/onboarding-link');
};

// Create a one-time Stripe Express Dashboard login link for managing an already-Ready account
export const CreatePayoutAccountManagementLinkAPI = async () => {
  return await apiClient.post('/api/payout-account/management-link');
};


// =============== COMPLIMENTARY TICKET APIs ===============
// Organiser-issued, non-payment tickets. Ownership of the event is enforced server-side.
export const GetComplimentaryTicketsAPI = async (eventId) => {
  return await apiClient.get(`/api/events/${eventId}/complimentary-tickets`);
};

// idempotencyKey: generated once per issue attempt; a retry with the same key returns the
// original tickets instead of issuing again.
export const IssueComplimentaryTicketAPI = async (eventId, data, idempotencyKey) => {
  return await apiClient.post(`/api/events/${eventId}/complimentary-tickets`, data, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
};

export const ResendComplimentaryTicketAPI = async (eventId, orderId) => {
  return await apiClient.post(`/api/events/${eventId}/complimentary-tickets/${orderId}/resend`);
};

export const RevokeComplimentaryTicketAPI = async (eventId, orderId) => {
  return await apiClient.post(`/api/events/${eventId}/complimentary-tickets/${orderId}/revoke`);
};

export const GetComplimentaryTicketHistoryAPI = async (eventId, orderId) => {
  return await apiClient.get(`/api/events/${eventId}/complimentary-tickets/${orderId}/history`);
};

// =============== REFUND REQUEST APIs ===============
// Event ownership and the refund amount are both enforced server-side.
export const GetRefundRequestsAPI = async (eventId) => {
  return await apiClient.get(`/api/events/${eventId}/refund-requests`);
};

export const ApproveRefundRequestAPI = async (eventId, requestId) => {
  return await apiClient.post(`/api/events/${eventId}/refund-requests/${requestId}/approve`);
};

export const DeclineRefundRequestAPI = async (eventId, requestId, reason) => {
  return await apiClient.post(`/api/events/${eventId}/refund-requests/${requestId}/decline`, { reason });
};

// =============== SCANNER USER APIs ===============
export const CreateScannerUserAPI = async (data) => {
  return await apiClient.post("/admin/scanner-users", data);
};

export const GetAttendeeScanner = async (eventId) => {
  return await apiClient.get(`/scanner/attendees`, {
    params: eventId != null ? { eventId: Number(eventId) } : undefined,
  });
};

// method (SCAN, ORDER_GROUP, LIST or BULK) and batchId (one per "Check In All" press) are
// recorded with who checked the ticket in; see utils/checkInUtil.
export const CheckInAttendeeAPI = async (ticketId, { method, batchId } = {}) => {
  const params = {};
  if (method) params.method = method;
  if (batchId) params.batchId = batchId;
  return await apiClient.post(`/scanner/checkin/${ticketId}`, null, { params });
};

// Organiser only: each "Check In All" press at the event's door (how many, by whom, when).
export const GetBulkCheckInsAPI = async (eventId) => {
  return await apiClient.get(`/orgDashboard/admin/events/${eventId}/bulk-check-ins`);
};

// Organiser only: every check-in and undo of one ticket (who, how, when).
export const GetCheckInHistoryAPI = async (eventId, ticketId) => {
  return await apiClient.get(`/orgDashboard/admin/events/${eventId}/attendees/${ticketId}/check-in-history`);
};

export const VerifyQrCodeAPI = async (data) => {
  return await apiClient.post("/scanner/verify", data);
};

export const CheckoutAttendeeAPI = async (ticketId) => {
  return await apiClient.post(`/scanner/checkout/${ticketId}`);
};

// =============== SUPPORT TICKET APIs ===============

// Create a support ticket with subject, message, and optional attachments
export const CreateSupportTicketAPI = async (formData) => {
  // formData = FormData with 'subject', 'message', and optional 'attachments' file(s)
  return await apiClient.post("/api/support/tickets", formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// =============== AUDIENCE APIs (contacts, tags, auto-tagging) ===============
// Every /admin/audience/* call is scoped to the signed-in organiser's organisation.
// Tags and contacts are private to that organisation.

// Builds the query params for an audience call: organizationId plus any non-empty extras.
const audienceParams = (params = {}) => {
  const out = { organizationId: getUserData()?.organizationId };
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  });
  return out;
};

// { totalContacts, unsubscribed, tags, rules }
export const GetAudienceSummaryAPI = async () => {
  return await apiClient.get('/admin/audience/summary', { params: audienceParams() });
};

// filters = { search, tagId, status, source, sendable, segmentId, location, includeArchived, page (0-based), size }
// -> Page<ContactSummary>
export const GetAudienceContactsAPI = async (filters = {}) => {
  return await apiClient.get('/admin/audience/contacts', { params: audienceParams(filters) });
};

export const GetAudienceContactAPI = async (contactId) => {
  return await apiClient.get(`/admin/audience/contacts/${contactId}`, { params: audienceParams() });
};

// data = { email, firstName, lastName, phone, location, notes } (409 if the email is already in the audience)
export const CreateAudienceContactAPI = async (data) => {
  return await apiClient.post('/admin/audience/contacts', data, { params: audienceParams() });
};

// data = { firstName, lastName, phone, location, notes }
export const UpdateAudienceContactAPI = async (contactId, data) => {
  return await apiClient.put(`/admin/audience/contacts/${contactId}`, data, { params: audienceParams() });
};

export const ArchiveAudienceContactAPI = async (contactId) => {
  return await apiClient.post(`/admin/audience/contacts/${contactId}/archive`, null, { params: audienceParams() });
};

export const RestoreAudienceContactAPI = async (contactId) => {
  return await apiClient.post(`/admin/audience/contacts/${contactId}/restore`, null, { params: audienceParams() });
};

// One-way: an unsubscribed contact can't be re-subscribed from the console.
export const UnsubscribeAudienceContactAPI = async (contactId) => {
  return await apiClient.post(`/admin/audience/contacts/${contactId}/unsubscribe`, null, { params: audienceParams() });
};

export const AddAudienceContactTagsAPI = async (contactId, tagIds) => {
  return await apiClient.post(`/admin/audience/contacts/${contactId}/tags`, { tagIds }, { params: audienceParams() });
};

export const RemoveAudienceContactTagAPI = async (contactId, tagId) => {
  return await apiClient.delete(`/admin/audience/contacts/${contactId}/tags/${tagId}`, { params: audienceParams() });
};

// Tag[] = [{ id, label, color, description, archived, contactCount, segmentCount, createdAt }]
// Archived tags come back with archived: true; pickers must leave them out.
// options = { includeArchived } (only sent when true)
export const GetAudienceTagsAPI = async ({ includeArchived = false } = {}) => {
  return await apiClient.get('/admin/audience/tags', {
    params: audienceParams({ includeArchived: includeArchived || undefined }),
  });
};

// tag = { label, color, description } (a plain string is taken as the label)
const tagBody = (tag) => (typeof tag === 'string' ? { label: tag } : tag);

export const CreateAudienceTagAPI = async (tag) => {
  return await apiClient.post('/admin/audience/tags', tagBody(tag), { params: audienceParams() });
};

export const UpdateAudienceTagAPI = async (tagId, tag) => {
  return await apiClient.put(`/admin/audience/tags/${tagId}`, tagBody(tag), { params: audienceParams() });
};

// 409 { code: 'TAG_IN_USE', message } when a segment or an unsent campaign still uses the tag.
export const DeleteAudienceTagAPI = async (tagId) => {
  return await apiClient.delete(`/admin/audience/tags/${tagId}`, { params: audienceParams() });
};

// Archived tags keep their contacts but can't be added to new rules, segments or campaigns.
export const ArchiveAudienceTagAPI = async (tagId) => {
  return await apiClient.post(`/admin/audience/tags/${tagId}/archive`, null, { params: audienceParams() });
};

export const RestoreAudienceTagAPI = async (tagId) => {
  return await apiClient.post(`/admin/audience/tags/${tagId}/restore`, null, { params: audienceParams() });
};

// data = { note } -> ContactDetail. 409 { code: 'CONSENT_PROTECTED' } when unsubscribed or suppressed.
export const RecordAudienceContactConsentAPI = async (contactId, note) => {
  return await apiClient.post(`/admin/audience/contacts/${contactId}/consent`, { note }, { params: audienceParams() });
};

// data = { contactIds (<= 1000), addTagIds, removeTagIds } -> { contacts, tagsAdded, tagsRemoved }
export const BulkAudienceContactTagsAPI = async (data) => {
  return await apiClient.post('/admin/audience/contacts/bulk-tags', data, { params: audienceParams() });
};

// Segment[] (archived included with archived: true), each with contactCount and sendableCount.
export const GetAudienceSegmentsAPI = async () => {
  return await apiClient.get('/admin/audience/segments', { params: audienceParams() });
};

// data = { name, description, definition: { match: 'ALL' | 'ANY', conditions: [{ field, operator, value }] } }
export const CreateAudienceSegmentAPI = async (data) => {
  return await apiClient.post('/admin/audience/segments', data, { params: audienceParams() });
};

export const UpdateAudienceSegmentAPI = async (segmentId, data) => {
  return await apiClient.put(`/admin/audience/segments/${segmentId}`, data, { params: audienceParams() });
};

export const DuplicateAudienceSegmentAPI = async (segmentId) => {
  return await apiClient.post(`/admin/audience/segments/${segmentId}/duplicate`, null, { params: audienceParams() });
};

export const ArchiveAudienceSegmentAPI = async (segmentId) => {
  return await apiClient.post(`/admin/audience/segments/${segmentId}/archive`, null, { params: audienceParams() });
};

export const RestoreAudienceSegmentAPI = async (segmentId) => {
  return await apiClient.post(`/admin/audience/segments/${segmentId}/restore`, null, { params: audienceParams() });
};

// 409 { code: 'SEGMENT_IN_USE' } when an unsent campaign uses the segment.
export const DeleteAudienceSegmentAPI = async (segmentId) => {
  return await apiClient.delete(`/admin/audience/segments/${segmentId}`, { params: audienceParams() });
};

// { definition } -> { contactCount, sendableCount, sample: ContactSummary[] (up to 10) }
// 400 { code: 'INVALID_SEGMENT', message } for a definition the server can't use.
export const PreviewAudienceSegmentAPI = async (definition, config = {}) => {
  return await apiClient.post('/admin/audience/segments/preview', { definition }, { ...config, params: audienceParams() });
};

// CSV template download (Blob).
export const GetAudienceImportTemplateAPI = async () => {
  return await apiClient.get('/admin/audience/imports/template', { params: audienceParams(), responseType: 'blob' });
};

// file = File (.csv, <= 5 MB) -> Import (UPLOADED, with headers, sampleRows and suggestedMapping)
export const UploadAudienceImportAPI = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return await apiClient.post('/admin/audience/imports', formData, { params: audienceParams() });
};

// data = { mapping: { [csvHeader]: target }, applyTagIds } -> preview counts. Changes no contacts.
export const PreviewAudienceImportAPI = async (importId, data) => {
  return await apiClient.post(`/admin/audience/imports/${importId}/preview`, data, { params: audienceParams() });
};

// -> Import (QUEUED). Starting an import that has already started returns it unchanged.
export const StartAudienceImportAPI = async (importId) => {
  return await apiClient.post(`/admin/audience/imports/${importId}/start`, null, { params: audienceParams() });
};

// Import[] newest first (without sample rows).
export const GetAudienceImportsAPI = async () => {
  return await apiClient.get('/admin/audience/imports', { params: audienceParams() });
};

export const GetAudienceImportAPI = async (importId) => {
  return await apiClient.get(`/admin/audience/imports/${importId}`, { params: audienceParams() });
};

// CSV of rows that failed (row, email (masked), reason) as a Blob.
export const GetAudienceImportErrorsAPI = async (importId) => {
  return await apiClient.get(`/admin/audience/imports/${importId}/errors.csv`, {
    params: audienceParams(),
    responseType: 'blob',
  });
};

// Cancels an import that hasn't started (UPLOADED or PREVIEWED).
export const CancelAudienceImportAPI = async (importId) => {
  return await apiClient.delete(`/admin/audience/imports/${importId}`, { params: audienceParams() });
};

// { matching, eligible, unsubscribed } for contacts carrying any of the given tags.
export const GetAudienceRecipientCountAPI = async (tagIds = []) => {
  return await apiClient.get('/admin/audience/recipient-count', {
    params: audienceParams({ tagIds: tagIds.join(',') }),
  });
};

// Rule[] = [{ id, triggerType, eventId, eventName, ticketStructureId, ticketStructureName, locationCity,
//            tags, enabled, removeOnRefund, lastAppliedAt, createdAt }]
export const GetAutoTagRulesAPI = async () => {
  return await apiClient.get('/admin/audience/auto-tag-rules', { params: audienceParams() });
};

// data = { triggerType: 'EVENT' | 'LOCATION', eventId, ticketStructureId (nullable), locationCity, tagIds,
//          enabled, removeOnRefund } -> Rule (with contactsTagged)
export const CreateAutoTagRuleAPI = async (data) => {
  return await apiClient.post('/admin/audience/auto-tag-rules', data, { params: audienceParams() });
};

export const UpdateAutoTagRuleAPI = async (ruleId, data) => {
  return await apiClient.put(`/admin/audience/auto-tag-rules/${ruleId}`, data, { params: audienceParams() });
};

export const DeleteAutoTagRuleAPI = async (ruleId) => {
  return await apiClient.delete(`/admin/audience/auto-tag-rules/${ruleId}`, { params: audienceParams() });
};

// { pendingOrders, processedLast24h, failedOrders }
export const GetAutoTagActivityAPI = async () => {
  return await apiClient.get('/admin/audience/auto-tag-rules/activity', { params: audienceParams() });
};

// Campaign engagement: { recipientCount, deliveredCount, uniqueOpens, uniqueClicks, openRate, clickRate, unsubscribes }
export const GetEmailCampaignStatsAPI = async (campaignId) => {
  return await apiClient.get(`/admin/email-campaigns/${campaignId}/stats`);
};
