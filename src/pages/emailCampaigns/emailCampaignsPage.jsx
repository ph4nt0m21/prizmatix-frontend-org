// import React, { useState, useEffect, useRef } from "react";
// import { useNavigate, useParams, useSearchParams } from "react-router-dom";
// import DatePicker from "react-datepicker";
// import Select from "react-select";
// import { toast } from "react-toastify";
// import { useEditor, EditorContent } from "@tiptap/react";
// import StarterKit from "@tiptap/starter-kit";
// import Mention from "@tiptap/extension-mention";
// import Placeholder from "@tiptap/extension-placeholder";
// import Link from "@tiptap/extension-link";
// import Underline from "@tiptap/extension-underline";

// import suggestion from "./suggestion";
// import Toolbar from "./toolbar";

// import {
//   GetAllOrganizationEventsAPI,
//   GetEventAPI,
//   CreateEmailCampaignAPI,
//   SendEmailCampaignAPI,
//   GetEmailCampaignByIdAPI,
//   UpdateEmailCampaignAPI,
//   SendTestEmailCampaignAPI,
//   UploadEmailCampaignAttachmentsAPI,
// } from "../../services/allApis";

// import { getUserData } from "../../utils/authUtil";
// import {
//   getCachedAttachments,
//   addCachedAttachment,
//   removeCachedAttachment,
//   clearCachedAttachments,
//   cleanupOldCachedAttachments,
//   setDraftCampaignId,
//   getDraftCampaignId,
//   clearDraftCampaignId,
// } from "../../utils/emailAttachmentUtil";

// import styles from "./emailCampaignsPage.module.scss";
// import "react-datepicker/dist/react-datepicker.css";

// const DECORATORS = [
//   "@AddToCalendar",
//   "@EventName",
//   "@OrganiserName",
//   "@FirstName",
//   "@LastName",
//   "@OrderNumber",
// ];

// const EmailCampaignsPage = () => {
//   const navigate = useNavigate();
//   const { campaignId } = useParams();
//   const [searchParams] = useSearchParams();
//   const isPreviewOnly = searchParams.get("preview") === "true";

//   const fileInputRef = useRef(null);

//   // ---------------- STATE ----------------
//   const [campaignName, setCampaignName] = useState("");
//   const [events, setEvents] = useState([]);
//   const [selectedEvents, setSelectedEvents] = useState([]);
//   const [subject, setSubject] = useState("");
//   const [message, setMessage] = useState("");
//   const [sendOption, setSendOption] = useState("now");
//   const [scheduledAt, setScheduledAt] = useState(new Date());

//   const [attachments, setAttachments] = useState([]); // cached URLs
//   const [uploading, setUploading] = useState(false);
//   const [loading, setLoading] = useState(false);
//   const [isCreating, setIsCreating] = useState(false);

//   const [isTestModalOpen, setIsTestModalOpen] = useState(false);
//   const [testEmails, setTestEmails] = useState([]);
//   const [newTestEmail, setNewTestEmail] = useState("");

//   const [isPreviewOpen, setIsPreviewOpen] = useState(false);
//   const [eventDetails, setEventDetails] = useState(null);
//   const [showSubjectSuggestions, setShowSubjectSuggestions] = useState(false);
//   const [subjectCursorPosition, setSubjectCursorPosition] = useState(0);
//   const [isSaved, setIsSaved] = useState(false);
//   const [campaignSavedId, setCampaignSavedId] = useState(null);

//   const MAX_FILE_SIZE_MB = 5;

//   // ---------------- TIPTAP ----------------
//   const editor = useEditor({
//     extensions: [
//       StarterKit,
//       Underline,
//       Link.configure({ openOnClick: false }),
//       Placeholder.configure({ placeholder: "Write your message here..." }),
//       Mention.configure({
//         HTMLAttributes: { class: styles.mention },
//         renderLabel: ({ node }) => `@${node.attrs.id}`, // ✅ add '@' at render time
//         suggestion,
//       }),
//     ],
//     content: message,
//     onUpdate: ({ editor }) => setMessage(editor.getHTML()),
//   });

//   useEffect(() => {
//     if (editor && message !== editor.getHTML()) {
//       try {
//         editor.commands.setContent(message || "");
//       } catch { }
//     }
//   }, [editor, message]);

//   // ---------------- LOAD DATA ----------------
//   useEffect(() => {
//     const fetchEvents = async () => {
//       try {
//         const userData = getUserData();
//         const orgId = userData?.organizationId;
//         if (!orgId) return toast.error("Organisation ID not found");
//         const res = await GetAllOrganizationEventsAPI(orgId);
//         setEvents(res.data || []);
//       } catch {
//         toast.error("Failed to load events");
//       }
//     };
//     fetchEvents();
//   }, []);

//   useEffect(() => {
//     if (campaignId) {
//       setIsSaved(true);
//       setCampaignSavedId(campaignId);
//     }
//   }, [campaignId]);

//   useEffect(() => {
//     if (!campaignId) return;
//     const fetchCampaign = async () => {
//       setLoading(true);
//       try {
//         const res = await GetEmailCampaignByIdAPI(campaignId);
//         const data = res.data;
//         setCampaignName(data.campaignName || "");
//         setSubject(data.subject || "");
//         setMessage(data.message || "");
//         if (data.message) editor?.commands?.setContent(data.message);
//         setSelectedEvents(data.eventIds?.map(String) || []);
//         setSendOption(data.sendType?.toLowerCase() || "now");
//         setScheduledAt(
//           data.scheduledAt ? new Date(data.scheduledAt) : new Date()
//         );
//         setAttachments(data.attachments || []);
//       } catch {
//         toast.error("Failed to load campaign");
//       } finally {
//         setLoading(false);
//         if (isPreviewOnly) setIsPreviewOpen(true);
//       }
//     };
//     fetchCampaign();
//   }, [campaignId, editor, isPreviewOnly]);

//   // Restore valid cached attachments on mount
//   useEffect(() => {
//     if (campaignId) {
//       // editing existing campaign — keep its attachments
//       return;
//     }

//     // New campaign: clear cached attachments from previous drafts
//     clearCachedAttachments();
//     clearDraftCampaignId();

//     setAttachments([]); // ensure UI shows empty
//   }, [campaignId]);


//   // ---------------- PAYLOAD BUILDER ----------------
//   const createCampaignPayload = (isSent = false) => {
//     const userData = getUserData();

//     // Fetch cached attachment URLs directly from localStorage
//     const cached = getCachedAttachments();
//     const urls = cached.map((a) => a.url);

//     const sanitizeMentions = (html) => {
//       // 1️⃣ Remove data attributes from mention spans
//       let clean = html.replace(/\sdata-[^=]+="[^"]*"/g, "");
//       // 2️⃣ Convert non-breaking spaces to normal spaces
//       clean = clean.replace(/&nbsp;/g, " ");
//       // 3️⃣ Trim overall whitespace
//       return clean.trim();
//     };

//     const cleanMessage = sanitizeMentions(
//       (message || "")
//         .replace(/\uFFFD/g, "")
//         .replace(/\u00A0/g, " ")
//     );

//     return {
//       campaignName,
//       subject,
//       message: cleanMessage,
//       includeEventBanner: false, // Simplified for this example
//       includeEventLocationAndDate: false, // Simplified for this example
//       sendType: sendOption.toUpperCase(),
//       scheduledAt: sendOption === "at" ? scheduledAt.toISOString() : null,
//       eventIds: selectedEvents.map(Number),
//       sent: isSent,
//       replyTo: userData?.email || "support@prizmatix.nz",
//       recipientType: "EVENT_BUYERS",
//       organizationId: userData?.organizationId,
//       attachments: urls && urls.length > 0 ? urls : [],
//     };
//   };

//   // ---------------- HANDLERS ----------------
//   const handleBack = () => navigate(-1);


//   const handleAttachmentUpload = async (e) => {
//     const files = Array.from(e.target.files);
//     if (!files.length) return;

//     const oversized = files.filter((f) => f.size > MAX_FILE_SIZE_MB * 1024 * 1024);
//     if (oversized.length > 0) {
//       toast.warning(`file size should not exceed ${MAX_FILE_SIZE_MB} MB and were not uploaded.`);
//       if (fileInputRef.current) fileInputRef.current.value = null;
//       return;
//     }

//     setUploading(true);

//     try {
//       let effectiveCampaignId = campaignId || getDraftCampaignId();

//       if (!effectiveCampaignId) {
//         const draftPayload = {
//           campaignName: campaignName || "Draft Campaign",
//           subject: subject || "",
//           message: "",
//           replyTo: userData?.email || "support@prizmatix.nz",
//           recipientType: "EVENT_BUYERS",
//           sent: false,
//           eventIds: [],
//           organizationId: getUserData()?.organizationId,
//         };
//         const res = await CreateEmailCampaignAPI(draftPayload);
//         effectiveCampaignId = res.data?.id;
//         if (!effectiveCampaignId)
//           throw new Error("Failed to create draft campaign for uploads.");
//         setDraftCampaignId(effectiveCampaignId);
//       }

//       for (let f of files) {
//         const formData = new FormData();
//         formData.append("file", f);
//         const res = await UploadEmailCampaignAttachmentsAPI(
//           effectiveCampaignId,
//           formData
//         );

//         let url = null;
//         if (Array.isArray(res.data)) {
//           url = res.data[0];
//         } else if (typeof res.data === "object" && res.data?.url) {
//           url = res.data.url;
//         } else if (typeof res.data === "string" && res.data.startsWith("http")) {
//           url = res.data;
//         }

//         if (url) {
//           addCachedAttachment(url);
//           setAttachments((prev) => [...prev, url]);
//         }
//       }

//       toast.success("File(s) uploaded successfully!");
//     } catch (err) {
//       console.error("Attachment upload failed:", err);
//       toast.error("Attachment upload failed");
//     } finally {
//       setUploading(false);
//       if (fileInputRef.current) fileInputRef.current.value = null;
//     }
//   };

//   const handleRemoveAttachment = (url) => {
//     setAttachments((prev) => prev.filter((a) => a !== url));
//     removeCachedAttachment(url);
//   };

//   const handleSaveCampaign = async () => {
//     try {
//       setLoading(true);
//       let effectiveCampaignId = campaignId || getDraftCampaignId();

//       if (!effectiveCampaignId) {
//         const res = await CreateEmailCampaignAPI(createCampaignPayload(false));
//         effectiveCampaignId = res.data.id;
//         if (!effectiveCampaignId)
//           throw new Error("Campaign created but no ID returned.");
//         setDraftCampaignId(String(effectiveCampaignId));
//         setCampaignSavedId(effectiveCampaignId);
//         toast.success("Campaign saved successfully!");
//       } else {
//         await UpdateEmailCampaignAPI(
//           effectiveCampaignId,
//           createCampaignPayload(false)
//         );
//         setCampaignSavedId(effectiveCampaignId);
//         toast.success("Campaign updated successfully!");
//       }

//       setIsSaved(true); // ✅ reveal Send/Test buttons
//     } catch (err) {
//       console.error("Error saving campaign:", err);
//       toast.error("Failed to save campaign");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleSend = async () => {
//     try {
//       setLoading(true);
//       const effectiveCampaignId = campaignSavedId || campaignId || getDraftCampaignId();
//       if (!effectiveCampaignId)
//         return toast.error("Please save the campaign before sending.");

//       await SendEmailCampaignAPI(effectiveCampaignId);
//       toast.success("Campaign sent successfully!");
//       clearCachedAttachments();
//       clearDraftCampaignId();
//       navigate("/campaigns");
//     } catch (err) {
//       console.error(err);
//       toast.error("Error sending campaign");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleSendTestEmails = async () => {
//     if (!testEmails || testEmails.length === 0)
//       return toast.error("Please add at least one test email address.");

//     try {
//       setLoading(true);
//       const effectiveCampaignId = campaignSavedId || campaignId || getDraftCampaignId();
//       if (!effectiveCampaignId)
//         return toast.error("Please save the campaign before sending test emails.");

//       await SendTestEmailCampaignAPI(effectiveCampaignId, testEmails);
//       toast.success("Test emails sent successfully!");
//       setIsTestModalOpen(false);
//     } catch (err) {
//       console.error("Failed to send test emails:", err);
//       toast.error("Failed to send test emails");
//     } finally {
//       setLoading(false);
//     }
//   };


//   const handleSubjectChange = (e) => {
//     setSubject(e.target.value);
//   };


//   const handleSubjectSuggestionClick = (decorator) => {
//     const before = subject.substring(0, subjectCursorPosition - 1);
//     const after = subject.substring(subjectCursorPosition);
//     setSubject(`${before}${decorator}${after}`);
//     setShowSubjectSuggestions(false);
//   };

//   const handleOpenPreview = async () => {
//     if (selectedEvents.length === 1) {
//       try {
//         const res = await GetEventAPI(selectedEvents[0]);
//         setEventDetails(res.data);
//       } catch {
//         setEventDetails(null);
//       }
//     }
//     setIsPreviewOpen(true);
//   };

//   const eventOptions = events.map((e) => ({ value: e.id, label: e.name }));

//   return (
//     <div className={styles.emailCampaignsPageContainer}>
//       {/* --- HIDDEN FILE INPUT --- */}
//       <input
//         ref={fileInputRef}
//         id="attachmentInput"
//         type="file"
//         multiple
//         accept="*/*"
//         style={{ display: "none" }}
//         onChange={handleAttachmentUpload}
//       />

//       <div className={styles.pageHeader}>
//         <div className={styles.breadcrumbs}>
//           <span>Email Campaign</span>
//           <span className={styles.breadcrumbDivider}>›</span>
//           <span>{campaignId ? "Edit Campaign" : "New Campaign"}</span>
//         </div>
//         <div className={styles.headerActions}>
//           <button
//             className={styles.secondaryButton}
//             onClick={handleOpenPreview}
//           >
//             Preview
//           </button>
//         </div>

//       </div>

//       <h1 className={styles.pageTitle}>
//         {campaignId ? "Edit Email Campaign" : "Create Email Campaign"}
//       </h1>

//       {/* --- NEW UNIFIED FORM CONTAINER --- */}
//       <div className={styles.emailFormContainer}>
//         <div className={styles.formGroup}>
//           <label htmlFor="campaignName">Campaign Name</label>
//           <input
//             id="campaignName"
//             value={campaignName}
//             onChange={(e) => setCampaignName(e.target.value)}
//
//           />
//         </div>

//         <h2 className={styles.formSubheading}>Recipients</h2>
//         <div className={styles.formGroup}>
//           <label htmlFor="events">Select Event(s)</label>
//           <Select
//             inputId="events"
//             isMulti
//             options={eventOptions}
//             value={eventOptions.filter((o) =>
//               selectedEvents.includes(o.value.toString())
//             )}
//             onChange={(s) => setSelectedEvents(s.map((o) => o.value.toString()))}
//             className={styles.multiSelect}
//             classNamePrefix="select"
//           />
//         </div>

//         <h2 className={styles.formSubheading}>Content & Design</h2>
//         <div className={styles.formGroup}>
//           <label htmlFor="subject">Subject</label>
//           <input
//             id="subject"
//             value={subject}
//             onChange={handleSubjectChange}
//
//           />
//         </div>
//         <div className={styles.formGroup}>
//           <label>Message</label>
//           <div className={styles.richTextEditorWrapper}>
//             <Toolbar editor={editor} />
//             <EditorContent editor={editor} />
//           </div>
//         </div>

//         <h2 className={styles.formSubheading}>Attachments</h2>
//         <p className={styles.fileSizeNote}>
//           Maximum file size: 5 MB per file
//         </p>
//         <div className={styles.attachmentSection}>
//           <div className={styles.attachmentList}>
//             {attachments.map((url, i) => (
//               <div key={`att-${i}`} className={styles.attachmentItem}>
//                 <span>{url.split("/").pop().split("?")[0]}</span>
//                 <button onClick={() => handleRemoveAttachment(url)}>×</button>
//               </div>
//             ))}
//           </div>
//           {attachments.length === 0 && (
//             <div className={styles.attachmentPlaceholder}>No files attached</div>
//           )}
//           <button
//             type="button"
//             className={styles.addAttachmentButton}
//             onClick={() => fileInputRef.current.click()}
//           >
//             {uploading ? "Uploading..." : "+ Add Attachment"}
//           </button>
//         </div>

//         <h2 className={styles.formSubheading}>Delivery Schedule</h2>
//         <div className={styles.formGroup}>
//           <div className={styles.toggleGroup}>
//             {["now", "at"].map((opt) => (
//               <button
//                 key={opt}
//                 onClick={() => setSendOption(opt)}
//                 className={`${styles.toggleButton} ${sendOption === opt ? styles.active : ""
//                   }`}
//               >
//                 {opt === "now" ? "Send Now" : "Schedule for later"}
//               </button>
//             ))}
//           </div>
//           {sendOption === "at" && (
//             <div className={styles.dateTimePickerWrapper}>
//               <label>Choose Date & Time</label>
//               <DatePicker
//                 selected={scheduledAt}
//                 onChange={setScheduledAt}
//                 showTimeSelect
//                 timeIntervals={15}
//                 dateFormat="MMMM d, yyyy h:mm aa"
//                 className={styles.dateTimeInput}
//               />
//             </div>
//           )}
//         </div>

//         <div className={styles.footerActions}>
//           <button className={styles.secondaryButton} onClick={handleBack}>
//             Back
//           </button>

//           {/* Save or Update button */}
//           <button
//             className={styles.primaryButton}
//             onClick={handleSaveCampaign}
//             disabled={loading || uploading}
//           >
//             {loading
//               ? "Saving..."
//               : campaignId
//                 ? "Update Campaign"
//                 : "Save Campaign"}
//           </button>

//           {/* Only show send buttons once saved */}
//           {isSaved && (
//             <>
//               <button
//                 className={styles.primaryButton}
//                 onClick={() => setIsTestModalOpen(true)}
//               >
//                 Send Test Mail
//               </button>

//               <button
//                 className={styles.primaryButton}
//                 onClick={handleSend}
//                 disabled={loading}
//               >
//                 {loading ? "Sending..." : "Send Campaign"}
//               </button>
//             </>
//           )}
//         </div>

//       </div>

//       {/* --- MODALS --- */}
//       {isTestModalOpen && (
//         <div className={styles.previewOverlay}>
//           <div className={styles.previewModal}>
//             <h2>Send Test Emails</h2>
//             <p>Enter up to 5 test email addresses</p>
//             <div className={styles.formGroup}>
//               <div style={{ display: "flex", gap: "0.5rem" }}>
//                 <input
//                   type="email"
//                   value={newTestEmail}
//
//                   onChange={(e) => setNewTestEmail(e.target.value)}
//                 />
//                 <button
//                   onClick={() => {
//                     if (
//                       newTestEmail &&
//                       !testEmails.includes(newTestEmail) &&
//                       testEmails.length < 5
//                     ) {
//                       setTestEmails([...testEmails, newTestEmail]);
//                       setNewTestEmail("");
//                     }
//                   }}
//                   className={styles.secondaryButton}
//                 >
//                   Add
//                 </button>
//               </div>
//               <ul className={styles.testEmailList}>
//                 {testEmails.map((email, i) => (
//                   <li key={i}>
//                     {email}
//                     <button
//                       onClick={() =>
//                         setTestEmails(testEmails.filter((e) => e !== email))
//                       }
//                     >
//                       ×
//                     </button>
//                   </li>
//                 ))}
//               </ul>
//             </div>
//             <div className={styles.previewActions}>
//               <button
//                 className={styles.secondaryButton}
//                 onClick={() => setIsTestModalOpen(false)}
//               >
//                 Cancel
//               </button>
//               <button
//                 className={styles.primaryButton}
//                 onClick={handleSendTestEmails}
//                 disabled={loading}
//               >
//                 {loading ? "Sending..." : "Send"}
//               </button>

//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// };

// export default EmailCampaignsPage;
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Mention from "@tiptap/extension-mention";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";

import suggestion from "./suggestion";
import Toolbar from "./toolbar";
import AudienceStep, { AudienceEstimate, useAudiencePreview } from "./audienceStep";
import { CampaignAccessNotice, useCampaignEligibility } from "./campaignAccess";
import {
  apiErrorMessage,
  audienceFromCampaign,
  audienceHasInclude,
  campaignStatusOf,
  emptyAudience,
  fmtNum,
  formatNzDateTime,
  hasResults,
  isAlreadySent,
  isCampaignsUnavailable,
  isEditableStatus,
  isSingleEventAudience,
  NZ_TIME_ZONE,
  nzWallTimeToIso,
  parseServerDate,
  plural,
  snapshotSentence,
  STATUS_META,
  toNzInputParts,
} from "./campaignV1Utils";

import {
  GetAllOrganizationEventsAPI,
  CreateEmailCampaignAPI,
  SendEmailCampaignAPI,
  GetEmailCampaignByIdAPI,
  UpdateEmailCampaignAPI,
  SendTestEmailCampaignAPI,
  UploadEmailCampaignAttachmentsAPI,
  GetAudienceTagsAPI,
  GetCampaignAudienceSegmentsAPI,
  GetCampaignAudienceImportsAPI,
  PreviewEmailCampaignAudienceAPI,
  ScheduleEmailCampaignAPI,
  CancelEmailCampaignScheduleAPI,
} from "../../services/allApis";

import { getUserData } from "../../utils/authUtil";
import { clearDraftCampaignId } from "../../utils/emailAttachmentUtil";

import styles from "./emailCampaignsPage.module.scss";
import v1 from "./campaignV1.module.scss";

const DECORATORS = [
  "@AddToCalendar",
  "@EventName",
  "@OrganiserName",
  "@FirstName",
  "@LastName",
  "@OrderNumber",
];

// These only have one clear value when the audience is the buyers of a single event.
const BLANK_UNLESS_ONE_EVENT = ["@EventName", "@OrderNumber"];

const PREVIEW_SAMPLE = {
  "@FirstName": "Alex",
  "@LastName": "Taylor",
  "@OrderNumber": "12345",
};

const STEPS = [
  { key: "details", label: "Details" },
  { key: "audience", label: "Audience" },
  { key: "email", label: "Email" },
  { key: "preview", label: "Preview & test" },
  { key: "send", label: "Send" },
];
const STEP_KEYS = STEPS.map((s) => s.key);

const MAX_FILE_SIZE_MB = 5;
const MAX_TEST_EMAILS = 5;

const escapeHtml = (text) =>
  String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const sanitizeMessage = (html) =>
  (html || "")
    .replace(/�/g, "")
    .replace(/ /g, " ")
    .replace(/\sdata-[^=]+="[^"]*"/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();

const hasMessageText = (html) =>
  sanitizeMessage(html).replace(/<[^>]*>/g, "").trim().length > 0 || /<img|@\w+/.test(html || "");

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const defaultSchedule = () => {
  const inTwoHours = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const parts = toNzInputParts(inTwoHours);
  return { date: parts.date, time: `${parts.time.slice(0, 2)}:00` };
};

const EmailCampaignsPage = () => {
  const navigate = useNavigate();
  const { campaignId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const { eligibility, loading: eligibilityLoading, error: eligibilityError, allowed, refresh: refreshEligibility } =
    useCampaignEligibility();

  // ---------------- STATE ----------------
  const [campaign, setCampaign] = useState(null);
  const [campaignName, setCampaignName] = useState("");
  const [subject, setSubject] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [audience, setAudience] = useState(emptyAudience);

  const [events, setEvents] = useState([]);
  const [tags, setTags] = useState([]);
  const [segments, setSegments] = useState([]);
  const [imports, setImports] = useState([]);
  const [loadErrors, setLoadErrors] = useState([]);

  const [loadingCampaign, setLoadingCampaign] = useState(Boolean(campaignId));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stepErrors, setStepErrors] = useState({});

  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [testEmails, setTestEmails] = useState(() => {
    const own = getUserData()?.email;
    return own ? [own] : [];
  });
  const [newTestEmail, setNewTestEmail] = useState("");
  const [testError, setTestError] = useState(null);

  const [sendMode, setSendMode] = useState("now");
  const [schedule, setSchedule] = useState(defaultSchedule);
  const [confirm, setConfirm] = useState(null); // { mode, count, iso }

  const lastSavedRef = useRef(null);
  const justLoadedRef = useRef(false);
  const createdIdRef = useRef(null);

  const savedId = campaignId || null;
  const status = campaign ? campaignStatusOf(campaign) : "DRAFT";
  const statusEditable = isEditableStatus(status);
  const editable = statusEditable && allowed;

  const requestedStep = searchParams.get("preview") === "true" ? "preview" : searchParams.get("step");
  const step = savedId && STEP_KEYS.includes(requestedStep) ? requestedStep : "details";
  const stepIndex = STEP_KEYS.indexOf(step);

  // ---------------- TIPTAP ----------------
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Write your message here..." }),
      Mention.configure({
        HTMLAttributes: { class: styles.mention },
        renderLabel: ({ node }) => `@${node.attrs.id}`,
        suggestion,
      }),
    ],
    content: message,
    onUpdate: ({ editor: ed }) => setMessage(ed.getHTML()),
  });

  useEffect(() => {
    if (editor && message !== editor.getHTML()) {
      try {
        editor.commands.setContent(message || "");
      } catch {}
    }
  }, [editor, message]);

  useEffect(() => {
    if (editor) editor.setEditable(editable);
  }, [editor, editable]);

  // ---------------- LOAD DATA ----------------
  useEffect(() => {
    const orgId = getUserData()?.organizationId;
    const errors = [];
    const done = () => setLoadErrors([...errors]);
    if (orgId) {
      GetAllOrganizationEventsAPI(orgId)
        .then((res) => setEvents(Array.isArray(res.data) ? res.data : []))
        .catch(() => {
          errors.push("We couldn't load your events.");
          done();
        });
    }
    GetAudienceTagsAPI()
      .then((res) => setTags(Array.isArray(res.data) ? res.data : []))
      .catch(() => {
        errors.push("We couldn't load your tags.");
        done();
      });
    GetCampaignAudienceSegmentsAPI()
      .then((res) => setSegments(Array.isArray(res.data) ? res.data : []))
      .catch(() => {
        errors.push("We couldn't load your segments.");
        done();
      });
    GetCampaignAudienceImportsAPI()
      .then((res) => setImports(Array.isArray(res.data) ? res.data : res.data?.content || []))
      .catch(() => {
        errors.push("We couldn't load your imports.");
        done();
      });
  }, []);

  const applyCampaign = useCallback((data) => {
    setCampaign(data);
    setCampaignName(data.campaignName || "");
    setSubject(data.subject || "");
    setPreviewText(data.previewText || "");
    setInternalNotes(data.internalNotes || "");
    setMessage(data.message || "");
    setAudience(audienceFromCampaign(data));
    setAttachments(Array.isArray(data.attachments) ? data.attachments : []);
    if (data.scheduledAt) {
      const when = parseServerDate(data.scheduledAt);
      if (when) setSchedule(toNzInputParts(when));
    }
    // An older campaign (events or tags only) counts as unsaved until it's saved as an audience.
    justLoadedRef.current = data.recipientType === "AUDIENCE" ? "saved" : "dirty";
  }, []);

  const loadCampaign = useCallback(async () => {
    if (!campaignId) return;
    setLoadingCampaign(true);
    try {
      const res = await GetEmailCampaignByIdAPI(campaignId);
      applyCampaign(res.data || {});
    } catch (err) {
      toast.error(apiErrorMessage(err, "We couldn't load this campaign."));
    } finally {
      setLoadingCampaign(false);
    }
  }, [campaignId, applyCampaign]);

  useEffect(() => {
    if (!campaignId) {
      clearDraftCampaignId();
      setLoadingCampaign(false);
      return;
    }
    // Just created on this page: what's on screen is what was saved.
    if (createdIdRef.current && String(createdIdRef.current) === String(campaignId)) return;
    loadCampaign();
  }, [campaignId, loadCampaign]);

  // ---------------- PAYLOAD ----------------
  const payload = useMemo(() => {
    const userData = getUserData();
    return {
      campaignName: campaignName.trim(),
      subject,
      previewText,
      internalNotes,
      message: sanitizeMessage(message),
      includeEventBanner: false,
      includeEventLocationAndDate: false,
      sendType: "NOW",
      scheduledAt: null,
      recipientType: "AUDIENCE",
      audience,
      eventIds: [],
      tagIds: [],
      sent: false,
      replyTo: userData?.email || "support@prizmatix.nz",
      organizationId: userData?.organizationId,
      attachments,
    };
  }, [campaignName, subject, previewText, internalNotes, message, audience, attachments]);
  const payloadJson = JSON.stringify(payload);

  useEffect(() => {
    if (justLoadedRef.current) {
      lastSavedRef.current = justLoadedRef.current === "saved" ? payloadJson : null;
      justLoadedRef.current = false;
    }
  }, [payloadJson]);

  const isDirty = !savedId || lastSavedRef.current !== payloadJson;

  // A change after a failed "Save and continue" clears the old messages.
  useEffect(() => {
    setStepErrors({});
  }, [payloadJson]);

  // ---------------- AUDIENCE ESTIMATE ----------------
  // A live estimate only means something before sending; afterwards the send snapshot is the record.
  const liveEstimate = status === "DRAFT" || status === "SCHEDULED";
  const frozenEstimateText = liveEstimate
    ? null
    : campaign?.snapshot
    ? snapshotSentence(campaign.snapshot)
    : "This campaign can no longer be sent, so there's no live count.";
  const needsEstimate = step === "audience" || step === "send";
  const previewState = useAudiencePreview(audience, needsEstimate && !loadingCampaign && liveEstimate);

  // ---------------- ERRORS ----------------
  const handleActionError = (err, fallback) => {
    if (isCampaignsUnavailable(err)) {
      toast.error(apiErrorMessage(err, "Email campaigns are currently unavailable."));
      refreshEligibility();
      return;
    }
    if (isAlreadySent(err)) {
      toast.info(apiErrorMessage(err, "This campaign has already been sent."));
      loadCampaign();
      return;
    }
    toast.error(apiErrorMessage(err, fallback));
  };

  // ---------------- SAVE ----------------
  /** Saves the draft if anything changed. Returns the campaign id, or null when it couldn't save. */
  const saveDraft = async (nextStep) => {
    if (!editable) return savedId;
    if (savedId && !isDirty) return savedId;
    setSaving(true);
    try {
      if (!savedId) {
        const res = await CreateEmailCampaignAPI(payload);
        const id = res.data?.id;
        if (!id) throw new Error("Campaign created but no id returned.");
        createdIdRef.current = id;
        setCampaign(res.data);
        lastSavedRef.current = payloadJson;
        navigate(`/campaigns/${id}/edit?step=${nextStep || "details"}`, { replace: true });
        return String(id);
      }
      const res = await UpdateEmailCampaignAPI(savedId, payload);
      if (res?.data && typeof res.data === "object" && res.data.id) setCampaign(res.data);
      lastSavedRef.current = payloadJson;
      return savedId;
    } catch (err) {
      handleActionError(err, "We couldn't save your draft.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  // ---------------- STEP NAVIGATION ----------------
  const validateStep = (key) => {
    const errors = [];
    if (key === "details") {
      if (!campaignName.trim()) errors.push("Give the campaign a name.");
      if (!subject.trim()) errors.push("Add a subject line.");
    }
    if (key === "audience" && !audienceHasInclude(audience)) {
      errors.push("Choose who to include.");
    }
    if (key === "email" && !hasMessageText(message)) {
      errors.push("Write your message.");
    }
    return errors;
  };

  const goToStep = async (key, { validate = false } = {}) => {
    if (key === step) return;
    if (validate && editable) {
      const errors = validateStep(step);
      setStepErrors((prev) => ({ ...prev, [step]: errors }));
      if (errors.length) return;
    }
    if (!savedId && key !== "details") {
      // The first save creates the draft; it then opens on the requested step.
      const errors = validateStep("details");
      setStepErrors((prev) => ({ ...prev, details: errors }));
      if (errors.length || !editable) return;
      await saveDraft(key);
      return;
    }
    if (editable) {
      const id = await saveDraft(key);
      if (!id) return;
    }
    setSearchParams({ step: key });
    window.scrollTo?.({ top: 0, behavior: "smooth" });
  };

  const handleNext = () => goToStep(STEP_KEYS[stepIndex + 1], { validate: true });
  const handleBack = () => goToStep(STEP_KEYS[stepIndex - 1]);

  const handleSaveOnly = async () => {
    const id = await saveDraft(step);
    if (id) toast.success("Draft saved");
  };

  // ---------------- ATTACHMENTS ----------------
  const handleAttachmentUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const oversized = files.filter((f) => f.size > MAX_FILE_SIZE_MB * 1024 * 1024);
    if (oversized.length > 0) {
      toast.warning(`Files must be ${MAX_FILE_SIZE_MB} MB or smaller. Nothing was uploaded.`);
      if (fileInputRef.current) fileInputRef.current.value = null;
      return;
    }
    if (!savedId) return;
    setUploading(true);
    try {
      for (const f of files) {
        const formData = new FormData();
        formData.append("file", f);
        const res = await UploadEmailCampaignAttachmentsAPI(savedId, formData);
        let url = null;
        if (Array.isArray(res.data)) url = res.data[0];
        else if (typeof res.data === "object" && res.data?.url) url = res.data.url;
        else if (typeof res.data === "string" && res.data.startsWith("http")) url = res.data;
        if (url) setAttachments((prev) => [...prev, url]);
      }
      toast.success("File(s) uploaded");
    } catch (err) {
      console.error("Attachment upload failed:", err);
      handleActionError(err, "Attachment upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = null;
    }
  };

  const handleRemoveAttachment = (url) => setAttachments((prev) => prev.filter((a) => a !== url));

  // ---------------- TEST EMAILS ----------------
  const addTestEmail = () => {
    const email = newTestEmail.trim();
    if (!email) return;
    if (!isEmail(email)) return setTestError("That doesn't look like an email address.");
    if (testEmails.includes(email)) return setTestError("That address is already on the list.");
    if (testEmails.length >= MAX_TEST_EMAILS) return setTestError(`You can send to up to ${MAX_TEST_EMAILS} addresses.`);
    setTestEmails([...testEmails, email]);
    setNewTestEmail("");
    setTestError(null);
  };

  const handleSendTest = async () => {
    if (!testEmails.length) return setTestError("Add at least one address.");
    setBusy(true);
    try {
      const id = await saveDraft(step);
      if (!id) return;
      await SendTestEmailCampaignAPI(id, testEmails);
      toast.success(
        `Test sent to ${testEmails.length} ${plural(testEmails.length, "address", "addresses")}`
      );
    } catch (err) {
      handleActionError(err, "We couldn't send the test email.");
    } finally {
      setBusy(false);
    }
  };

  // ---------------- SEND / SCHEDULE ----------------
  const scheduleIso = sendMode === "schedule" ? nzWallTimeToIso(schedule.date, schedule.time) : null;
  const scheduleDate = scheduleIso ? new Date(scheduleIso) : null;
  const scheduleInPast = scheduleDate ? scheduleDate.getTime() <= Date.now() + 60 * 1000 : false;

  const readiness = [
    { ok: Boolean(campaignName.trim()), label: "Campaign name", step: "details" },
    { ok: Boolean(subject.trim()), label: "Subject line", step: "details" },
    { ok: audienceHasInclude(audience), label: "Audience chosen", step: "audience" },
    { ok: hasMessageText(message), label: "Message written", step: "email" },
    {
      ok: Boolean(previewState.preview && Number(previewState.preview.sendable) > 0),
      label: "At least one person can be emailed",
      step: "audience",
      pending: previewState.loading || (!previewState.preview && !previewState.error && audienceHasInclude(audience)),
    },
  ];
  const ready = readiness.every((r) => r.ok);

  const openConfirm = async () => {
    if (sendMode === "schedule") {
      if (!scheduleIso) return toast.error("Choose a date and time.");
      if (scheduleInPast) return toast.error("Choose a time in the future.");
    }
    setBusy(true);
    try {
      const id = await saveDraft(step);
      if (!id) return;
      const res = await PreviewEmailCampaignAudienceAPI(audience);
      const count = Number(res.data?.sendable) || 0;
      if (count === 0) {
        toast.error("Nobody in this audience can be emailed right now.");
        return;
      }
      setConfirm({ mode: sendMode, count, iso: scheduleIso });
    } catch (err) {
      handleActionError(err, "We couldn't check the audience. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirm || busy) return;
    setBusy(true);
    try {
      if (confirm.mode === "schedule") {
        const res = await ScheduleEmailCampaignAPI(savedId, confirm.iso);
        toast.success(`Scheduled for ${formatNzDateTime(new Date(confirm.iso))} (NZ time)`);
        if (res?.data?.id) setCampaign(res.data);
      } else {
        await SendEmailCampaignAPI(savedId);
        toast.success("Your campaign is on its way. Check the list for progress.");
      }
      setConfirm(null);
      navigate("/campaigns");
    } catch (err) {
      setConfirm(null);
      handleActionError(
        err,
        confirm.mode === "schedule" ? "We couldn't schedule the campaign." : "We couldn't send the campaign."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSchedule = async () => {
    setBusy(true);
    try {
      const res = await CancelEmailCampaignScheduleAPI(savedId);
      toast.success(status === "BLOCKED" ? "The campaign is a draft again." : "Schedule cancelled. The campaign is a draft again.");
      if (res?.data?.id) applyCampaign(res.data);
      else await loadCampaign();
    } catch (err) {
      handleActionError(err, "We couldn't cancel the schedule.");
    } finally {
      setBusy(false);
    }
  };

  // ---------------- PREVIEW HTML ----------------
  const singleEvent = isSingleEventAudience(audience);
  const buildPreviewHtml = () => {
    const firstEvent = singleEvent
      ? events.find((e) => Number(e.id) === audience.include.eventIds[0])
      : null;
    const samples = {
      ...PREVIEW_SAMPLE,
      "@EventName": firstEvent?.name || "Your event",
      "@OrganiserName": getUserData()?.organizationName || "Your organisation",
    };
    if (!singleEvent) {
      BLANK_UNLESS_ONE_EVENT.forEach((token) => {
        samples[token] = "";
      });
    }
    // The editor's own output, so it can only hold the formatting the editor allows.
    // Only the sample values come from elsewhere, and those are escaped.
    let html = (editor?.getHTML() || message || "").replace(/\sdata-[^=]+="[^"]*"/g, "");
    Object.entries(samples).forEach(([token, value]) => {
      html = html.split(token).join(escapeHtml(value));
    });
    return html.split("@AddToCalendar").join("<u>Add to Calendar</u>");
  };

  // ---------------- RENDER HELPERS ----------------
  const attachmentName = (url) => url.split("/").pop().split("?")[0];

  const renderStatusBanner = () => {
    if (!campaign || statusEditable) return null;
    const meta = STATUS_META[status];
    let text = null;
    let actions = null;
    if (status === "SCHEDULED") {
      text = `Scheduled to send ${formatNzDateTime(campaign.scheduledAt)} (NZ time). To make changes, cancel the schedule first. The campaign goes back to being a draft.`;
      actions = (
        <button type="button" className={styles.secondaryButton} onClick={handleCancelSchedule} disabled={busy}>
          {busy ? "Cancelling..." : "Cancel schedule"}
        </button>
      );
    } else if (status === "QUEUED" || status === "SENDING") {
      text = "This campaign is being sent, so it can't be changed.";
    } else if (status === "SENT") {
      text = `This campaign was sent${campaign.sentAt ? ` on ${formatNzDateTime(campaign.sentAt)}` : ""} and can't be changed. Start a new campaign to send another email.`;
    } else if (status === "BLOCKED") {
      text = `This campaign was kept but not sent${campaign.blockedReason ? `: ${campaign.blockedReason}` : "."} Move it back to drafts to change it or send it later.`;
      actions = (
        <button type="button" className={styles.secondaryButton} onClick={handleCancelSchedule} disabled={busy}>
          {busy ? "Moving..." : "Back to draft"}
        </button>
      );
    } else if (status === "FAILED") {
      text = "Sending this campaign didn't finish. It can't be changed.";
    } else if (status === "CANCELLED") {
      text = "This campaign was cancelled and won't be sent.";
    }
    return (
      <div className={`${v1.statusBanner} ${v1[`tone_${meta.tone}`]}`} role="status">
        <div>
          <p>{text}</p>
          {campaign.snapshot && <p className={v1.statusBannerMuted}>{snapshotSentence(campaign.snapshot)}</p>}
        </div>
        <div className={v1.statusBannerActions}>
          {actions}
          {hasResults(status) && (
            <RouterLink className={v1.linkButton} to={`/campaigns/${savedId}/analytics`}>
              See results
            </RouterLink>
          )}
        </div>
      </div>
    );
  };

  const renderStepErrors = (key) =>
    stepErrors[key]?.length ? (
      <div className={v1.stepErrors} role="alert">
        {stepErrors[key].map((e) => (
          <p key={e}>{e}</p>
        ))}
      </div>
    ) : null;

  const renderDetails = () => (
    <section aria-labelledby="step-details-title" className={v1.narrowStep}>
      <h2 id="step-details-title" className={v1.stepTitle}>Details</h2>
      <p className={v1.stepIntro}>Name the campaign and write what people see in their inbox.</p>
      <div className={styles.formGroup}>
        <label htmlFor="campaignName">Campaign name</label>
        <input
          id="campaignName"
          value={campaignName}
          onChange={(e) => setCampaignName(e.target.value)}
          disabled={!editable}
          placeholder="e.g. Vortex 2027 early bird"
        />
        <p className={v1.fieldHint}><span className={v1.privateTag}>Only your team sees this</span></p>
      </div>
      <div className={styles.formGroup}>
        <label htmlFor="subject">Subject</label>
        <input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!editable} />
        <p className={v1.fieldHint}><span className={v1.publicTag}>Recipients see this</span> The subject line of the email.</p>
      </div>
      <div className={styles.formGroup}>
        <label htmlFor="previewText">Preview text <span className={v1.optional}>(optional)</span></label>
        <input
          id="previewText"
          value={previewText}
          onChange={(e) => setPreviewText(e.target.value)}
          disabled={!editable}
          placeholder="e.g. Early bird tickets go on sale Friday"
        />
        <p className={v1.fieldHint}>
          <span className={v1.publicTag}>Recipients see this</span> Many email apps show it after the subject
          in the inbox list. {previewText.length > 0 && `${previewText.length} characters.`}
        </p>
      </div>
      <div className={styles.formGroup}>
        <label htmlFor="internalNotes">Internal notes <span className={v1.optional}>(optional)</span></label>
        <textarea
          id="internalNotes"
          className={v1.textarea}
          rows={3}
          value={internalNotes}
          onChange={(e) => setInternalNotes(e.target.value)}
          disabled={!editable}
        />
        <p className={v1.fieldHint}><span className={v1.privateTag}>Only your team sees this</span> Not sent to anyone.</p>
      </div>
      {renderStepErrors("details")}
    </section>
  );

  const renderEmail = () => (
    <section aria-labelledby="step-email-title" className={v1.emailTop}>
      <h2 id="step-email-title" className={v1.stepTitle}>Email</h2>
      <p className={v1.stepIntro}>Write the message and add any attachments.</p>
      <div className={styles.formGroup}>
        <span className={styles.groupLabel}>Message</span>
        <p className={styles.decoratorHint}>
          <span className={styles.decoratorHintLabel}>Type @ to insert:</span>
          {DECORATORS.map((decorator, index) => (
            <span key={decorator}>
              {index > 0 ? ", " : " "}
              <code>{decorator}</code>
            </span>
          ))}
        </p>
        {!singleEvent && (
          <p className={styles.tagDecoratorNote}>
            <code>@EventName</code> and <code>@OrderNumber</code> are left blank unless the audience is the
            buyers of one event, because otherwise people aren&apos;t tied to one event or order.
          </p>
        )}
      </div>
    </section>
  );

  const renderEmailAttachments = () => (
    <section aria-label="Attachments">
      <h3 className={v1.subTitle}>Attachments</h3>
      <p className={styles.fileSizeNote}>Maximum file size: {MAX_FILE_SIZE_MB} MB per file</p>
      <div className={styles.attachmentSection}>
        <div className={styles.attachmentList}>
          {attachments.map((url) => (
            <div key={url} className={styles.attachmentItem}>
              <span>{attachmentName(url)}</span>
              {editable && (
                <button type="button" aria-label={`Remove ${attachmentName(url)}`} onClick={() => handleRemoveAttachment(url)}>
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
        {attachments.length === 0 && <div className={styles.attachmentPlaceholder}>No files attached</div>}
        {editable && (
          <button
            type="button"
            className={styles.addAttachmentButton}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Uploading..." : "+ Add attachment"}
          </button>
        )}
      </div>
      {renderStepErrors("email")}
    </section>
  );

  const renderPreview = () => {
    const html = buildPreviewHtml();
    const testAllowed = allowed && (status === "DRAFT" || status === "SCHEDULED");
    return (
      <section aria-labelledby="step-preview-title">
        <h2 id="step-preview-title" className={v1.stepTitle}>Preview &amp; test</h2>
        <p className={v1.stepIntro}>
          Check how the email looks, then send yourself a test. Sample details stand in for the @ words;
          each person sees their own.
        </p>

        <div className={v1.deviceToggle} role="radiogroup" aria-label="Preview size">
          {[
            { key: "desktop", label: "Desktop" },
            { key: "mobile", label: "Mobile" },
          ].map((d) => (
            <button
              key={d.key}
              type="button"
              role="radio"
              aria-checked={previewDevice === d.key}
              className={previewDevice === d.key ? v1.deviceActive : ""}
              onClick={() => setPreviewDevice(d.key)}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className={v1.previewStage}>
          <div className={previewDevice === "mobile" ? v1.phoneFrame : v1.desktopFrame}>
            <div className={v1.inboxRow}>
              <span className={v1.inboxSubject}>{subject || "(no subject yet)"}</span>
              {previewText && <span className={v1.inboxPreviewText}>{previewText}</span>}
            </div>
            <dl className={v1.previewMetaList}>
              <dt>From</dt>
              <dd>no-reply@prizmatix.nz</dd>
              <dt>Reply to</dt>
              <dd>{getUserData()?.email || "support@prizmatix.nz"}</dd>
              {attachments.length > 0 && (
                <>
                  <dt>Attachments</dt>
                  <dd>{attachments.map(attachmentName).join(", ")}</dd>
                </>
              )}
            </dl>
            <div
              className={v1.previewEmailBody}
              // eslint-disable-next-line react/no-danger
              dangerouslySetInnerHTML={{ __html: html || "<p><em>No message yet.</em></p>" }}
            />
          </div>
        </div>
        <p className={v1.fieldHint}>
          The inbox line is a guide: email apps show the sender, subject and preview text in their own way.
        </p>

        <div className={v1.testPanel}>
          <h3 className={v1.subTitle}>Send a test email</h3>
          <p className={v1.fieldHint}>
            Up to {MAX_TEST_EMAILS} addresses. Test emails aren&apos;t tracked and don&apos;t count in your
            campaign results.
          </p>
          <div className={v1.testRow}>
            <label htmlFor="testEmail" className={v1.srOnly}>Test email address</label>
            <input
              id="testEmail"
              type="email"
              value={newTestEmail}
              placeholder="name@example.com"
              onChange={(e) => setNewTestEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTestEmail();
                }
              }}
              disabled={!testAllowed}
            />
            <button type="button" className={styles.secondaryButton} onClick={addTestEmail} disabled={!testAllowed}>
              Add
            </button>
          </div>
          {testError && <p className={v1.errorText}>{testError}</p>}
          <ul className={styles.testEmailList}>
            {testEmails.map((email) => (
              <li key={email}>
                {email}
                <button
                  type="button"
                  aria-label={`Remove ${email}`}
                  onClick={() => setTestEmails(testEmails.filter((e) => e !== email))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={`${styles.primaryButton} ${v1.testSendButton}`}
            onClick={handleSendTest}
            disabled={!testAllowed || busy || saving || testEmails.length === 0}
          >
            {busy ? "Sending..." : "Send test email"}
          </button>
        </div>
      </section>
    );
  };

  const renderSend = () => {
    const summary = previewState.preview?.summary;
    return (
      <section aria-labelledby="step-send-title">
        <h2 id="step-send-title" className={v1.stepTitle}>Send</h2>
        <p className={v1.stepIntro}>
          {statusEditable
            ? "Send the campaign now, or schedule it for later."
            : status === "SCHEDULED"
            ? "This campaign is scheduled. Cancel the schedule above to change it or send it now."
            : "This campaign can't be sent from here. Its status is shown above."}
        </p>

        {liveEstimate && (
        <div className={v1.sendGrid}>
          <div>
            <dl className={v1.reviewList}>
              <dt>Campaign</dt>
              <dd>{campaignName || "—"}</dd>
              <dt>Subject</dt>
              <dd>{subject || "—"}</dd>
              {previewText && (
                <>
                  <dt>Preview text</dt>
                  <dd>{previewText}</dd>
                </>
              )}
              <dt>Audience</dt>
              <dd>{summary || (audienceHasInclude(audience) ? "…" : "Not chosen yet")}</dd>
              {attachments.length > 0 && (
                <>
                  <dt>Attachments</dt>
                  <dd>{attachments.length}</dd>
                </>
              )}
            </dl>

            <ul className={v1.readiness}>
              {readiness.map((r) => (
                <li key={r.label} className={r.ok ? v1.readyOk : r.pending ? v1.readyPending : v1.readyMissing}>
                  <span aria-hidden="true">{r.ok ? "✓" : r.pending ? "…" : "!"}</span>
                  {r.label}
                  {!r.ok && !r.pending && editable && (
                    <button type="button" className={v1.inlineLink} onClick={() => goToStep(r.step)}>
                      Fix
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div className={v1.sendEstimate}>
            <h3 className={v1.subTitle}>Who this reaches</h3>
            <AudienceEstimate
              {...previewState}
              hasInclude={audienceHasInclude(audience)}
              showSummary={false}
            />
          </div>
        </div>
        )}

        {statusEditable && (
          <fieldset className={v1.sendOptions} disabled={!editable}>
            <legend>When should it go?</legend>
            <label className={v1.radioRow}>
              <input type="radio" name="sendMode" value="now" checked={sendMode === "now"} onChange={() => setSendMode("now")} />
              <span>
                <strong>Send now</strong>
                <small>Sending starts straight away.</small>
              </span>
            </label>
            <label className={v1.radioRow}>
              <input
                type="radio"
                name="sendMode"
                value="schedule"
                checked={sendMode === "schedule"}
                onChange={() => setSendMode("schedule")}
              />
              <span>
                <strong>Schedule for later</strong>
                <small>Pick a date and time in New Zealand time.</small>
              </span>
            </label>
            {sendMode === "schedule" && (
              <div className={v1.scheduleFields}>
                <div>
                  <label htmlFor="scheduleDate">Date</label>
                  <input
                    id="scheduleDate"
                    type="date"
                    value={schedule.date}
                    min={toNzInputParts(new Date()).date}
                    onChange={(e) => setSchedule((s) => ({ ...s, date: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="scheduleTime">Time</label>
                  <input
                    id="scheduleTime"
                    type="time"
                    step={300}
                    value={schedule.time}
                    onChange={(e) => setSchedule((s) => ({ ...s, time: e.target.value }))}
                  />
                </div>
                <div className={v1.timezoneNote}>
                  <span className={v1.fieldHintLabel}>Time zone</span>
                  New Zealand time ({NZ_TIME_ZONE})
                </div>
                <p className={scheduleInPast ? v1.errorText : v1.fieldHint}>
                  {scheduleDate
                    ? scheduleInPast
                      ? "That time has already passed. Choose a time in the future."
                      : `Sends ${formatNzDateTime(scheduleDate)} NZ time.`
                    : "Choose a date and time."}
                </p>
              </div>
            )}
          </fieldset>
        )}
      </section>
    );
  };

  // ---------------- PAGE ----------------
  const isLastStep = stepIndex === STEPS.length - 1;
  const title = !savedId ? "New email campaign" : campaignName || "Untitled campaign";

  return (
    <div className={styles.emailCampaignsPageContainer}>
      <input
        ref={fileInputRef}
        id="attachmentInput"
        type="file"
        multiple
        accept="*/*"
        style={{ display: "none" }}
        onChange={handleAttachmentUpload}
      />

      <div className={styles.pageHeader}>
        <div className={styles.breadcrumbs}>
          <RouterLink to="/campaigns" className={styles.breadcrumbRoot}>Email Campaigns</RouterLink>
          <span className={styles.breadcrumbDivider}>›</span>
          <span className={styles.breadcrumbCurrent}>{savedId ? "Edit campaign" : "New campaign"}</span>
        </div>
      </div>

      <div className={styles.emailFormCard}>
        <div className={v1.builderHeader}>
          <div>
            <h1 className={styles.cardTitle}>{title}</h1>
            {campaign && (
              <span className={`${v1.statusChip} ${v1[`chip_${STATUS_META[status].tone}`]}`}>
                {STATUS_META[status].label}
              </span>
            )}
          </div>
          {editable && savedId && (
            <span className={v1.saveState} aria-live="polite">
              {saving ? "Saving…" : isDirty ? "Unsaved changes" : "Draft saved"}
            </span>
          )}
        </div>

        <CampaignAccessNotice
          eligibility={eligibility}
          loading={eligibilityLoading}
          error={eligibilityError}
          compact
        />
        {renderStatusBanner()}

        <nav className={v1.stepper} aria-label="Campaign steps">
          <ol>
            {STEPS.map((s, i) => {
              const reachable = Boolean(savedId) || i === 0;
              const state = s.key === step ? "current" : i < stepIndex ? "done" : "todo";
              return (
                <li key={s.key} className={v1[`step_${state}`]}>
                  <button
                    type="button"
                    onClick={() => goToStep(s.key)}
                    disabled={!reachable || saving}
                    aria-current={s.key === step ? "step" : undefined}
                  >
                    <span className={v1.stepNumber}>{i + 1}</span>
                    <span className={v1.stepLabel}>{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className={v1.stepMobileLabel}>
            Step {stepIndex + 1} of {STEPS.length}: {STEPS[stepIndex].label}
          </p>
        </nav>

        {loadingCampaign ? (
          <p className={v1.loadingText}>Loading campaign&hellip;</p>
        ) : (
          <div className={v1.stepBody}>
            {step === "details" && renderDetails()}
            {step === "audience" && (
              <section aria-labelledby="step-audience-title">
                <h2 id="step-audience-title" className={v1.stepTitle}>Audience</h2>
                <p className={v1.stepIntro}>Choose who gets this email, and who to leave out.</p>
                <AudienceStep
                  audience={audience}
                  onChange={setAudience}
                  disabled={!editable}
                  events={events}
                  tags={tags}
                  segments={segments}
                  imports={imports}
                  loadErrors={loadErrors}
                  previewState={previewState}
                  frozenText={frozenEstimateText}
                />
                {renderStepErrors("audience")}
              </section>
            )}
            {step === "email" && renderEmail()}
            {/* The editor stays mounted so its undo history and cursor survive step changes. */}
            <div className={step === "email" ? v1.editorShown : v1.editorHidden}>
              <div className={styles.richTextEditorWrapper}>
                {editable && <Toolbar editor={editor} />}
                <EditorContent editor={editor} />
              </div>
            </div>
            {step === "email" && renderEmailAttachments()}
            {step === "preview" && renderPreview()}
            {step === "send" && renderSend()}
          </div>
        )}

        <div className={v1.footerBar}>
          <div className={v1.footerLeft}>
            {stepIndex > 0 ? (
              <button type="button" className={styles.secondaryButton} onClick={handleBack} disabled={saving || busy}>
                Back
              </button>
            ) : (
              <RouterLink className={styles.secondaryButton} to="/campaigns">
                Cancel
              </RouterLink>
            )}
          </div>
          <div className={v1.footerRight}>
            {editable && savedId && !isLastStep && (
              <button type="button" className={styles.secondaryButton} onClick={handleSaveOnly} disabled={saving || !isDirty}>
                Save draft
              </button>
            )}
            {!isLastStep && (
              <button
                type="button"
                className={styles.primaryButton}
                onClick={handleNext}
                disabled={saving || busy || (!savedId && !editable)}
              >
                {saving ? "Saving..." : editable ? "Save and continue" : "Next"}
              </button>
            )}
            {isLastStep && statusEditable && (
              <button
                type="button"
                className={styles.primaryButton}
                onClick={openConfirm}
                disabled={!editable || !ready || busy || saving || (sendMode === "schedule" && (!scheduleIso || scheduleInPast))}
              >
                {busy ? "Checking..." : sendMode === "schedule" ? "Schedule campaign" : "Send campaign"}
              </button>
            )}
          </div>
        </div>
      </div>

      {confirm && (
        <div className={styles.previewOverlay} role="presentation">
          <div className={styles.previewModal} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title">
              {confirm.mode === "schedule"
                ? `Schedule for ${formatNzDateTime(new Date(confirm.iso))}?`
                : `Send to ${fmtNum(confirm.count)} ${plural(confirm.count, "person", "people")} now?`}
            </h2>
            <p>
              {confirm.mode === "schedule"
                ? `Right now ${fmtNum(confirm.count)} ${plural(confirm.count, "person", "people")} in this audience can be emailed. The time is New Zealand time.`
                : `${fmtNum(confirm.count)} ${plural(confirm.count, "person", "people")} in this audience can be emailed. Once sending starts it can't be stopped.`}
            </p>
            <p>
              The final list is worked out again when the campaign is sent, so the number can change a little.
            </p>
            <div className={styles.previewActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setConfirm(null)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className={styles.primaryButton} onClick={handleConfirm} disabled={busy}>
                {busy
                  ? confirm.mode === "schedule"
                    ? "Scheduling..."
                    : "Sending..."
                  : confirm.mode === "schedule"
                  ? "Schedule"
                  : "Send now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmailCampaignsPage;
