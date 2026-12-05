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
import React, { useState, useEffect, useRef } from "react";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import DatePicker from "react-datepicker";
import Select from "react-select";
import { toast } from "react-toastify";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Mention from "@tiptap/extension-mention";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";

import suggestion from "./suggestion";
import Toolbar from "./toolbar";

import {
  GetAllOrganizationEventsAPI,
  CreateEmailCampaignAPI,
  SendEmailCampaignAPI,
  GetEmailCampaignByIdAPI,
  UpdateEmailCampaignAPI,
  SendTestEmailCampaignAPI,
  UploadEmailCampaignAttachmentsAPI,
  GetAudienceTagsAPI,
  GetAudienceRecipientCountAPI,
} from "../../services/allApis";

import { getUserData } from "../../utils/authUtil";
import {
  setDraftCampaignId,
  getDraftCampaignId,
  clearDraftCampaignId,
} from "../../utils/emailAttachmentUtil";

import styles from "./emailCampaignsPage.module.scss";
import "react-datepicker/dist/react-datepicker.css";

const DECORATORS = [
  "@AddToCalendar",
  "@EventName",
  "@OrganiserName",
  "@FirstName",
  "@LastName",
  "@OrderNumber",
];

// Who a campaign goes to. EVENT_BUYERS is the original behaviour.
const RECIPIENT_TYPES = [
  { value: "EVENT_BUYERS", label: "Buyers of selected events" },
  { value: "TAGGED_CONTACTS", label: "Contacts with tags" },
];

// Tag campaigns aren't tied to one order or event, so these decorators come out blank.
const BLANK_FOR_TAG_CAMPAIGNS = ["@EventName", "@OrderNumber"];

const PREVIEW_SAMPLE = {
  "@FirstName": "Alex",
  "@LastName": "Taylor",
  "@OrderNumber": "12345",
};

const escapeHtml = (text) =>
  String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** The API answers errors as plain text or as { message }. */
const apiErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data) return data;
  return data?.message || fallback;
};

const EmailCampaignsPage = () => {
  const navigate = useNavigate();
  const { campaignId } = useParams();
  const [searchParams] = useSearchParams();
  const isPreviewOnly = searchParams.get("preview") === "true";

  const fileInputRef = useRef(null);

  // ---------------- STATE ----------------
  const [campaignName, setCampaignName] = useState("");
  const [events, setEvents] = useState([]);
  const [selectedEvents, setSelectedEvents] = useState([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sendOption, setSendOption] = useState("now");
  const [scheduledAt, setScheduledAt] = useState(new Date());

  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [testEmails, setTestEmails] = useState([]);
  const [newTestEmail, setNewTestEmail] = useState("");

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [showSubjectSuggestions, setShowSubjectSuggestions] = useState(false);
  const [subjectCursorPosition, setSubjectCursorPosition] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [campaignSavedId, setCampaignSavedId] = useState(null);
  const [isAlreadySent, setIsAlreadySent] = useState(false);

  // Audience: send to event buyers (default) or to contacts carrying chosen tags.
  const [recipientType, setRecipientType] = useState("EVENT_BUYERS");
  const [audienceTags, setAudienceTags] = useState([]);
  const [audienceTagsError, setAudienceTagsError] = useState(null);
  const [selectedTagIds, setSelectedTagIds] = useState([]);
  const [recipientCount, setRecipientCount] = useState(null);
  const [recipientCountLoading, setRecipientCountLoading] = useState(false);
  const [recipientCountError, setRecipientCountError] = useState(null);
  const isTagCampaign = recipientType === "TAGGED_CONTACTS";

  const MAX_FILE_SIZE_MB = 5;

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
    onUpdate: ({ editor }) => setMessage(editor.getHTML()),
  });

  useEffect(() => {
    if (editor && message !== editor.getHTML()) {
      try {
        editor.commands.setContent(message || "");
      } catch {}
    }
  }, [editor, message]);

  // ---------------- LOAD DATA ----------------
  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const userData = getUserData();
        const orgId = userData?.organizationId;
        if (!orgId) return toast.error("Organisation ID not found");
        const res = await GetAllOrganizationEventsAPI(orgId);
        setEvents(res.data || []);
      } catch {
        toast.error("Failed to load events");
      }
    };
    fetchEvents();
  }, []);

  useEffect(() => {
    GetAudienceTagsAPI()
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        // Merge: a loaded campaign may already have added its own tags.
        setAudienceTags((prev) => {
          const fresh = new Set(list.map((t) => t.id));
          return [...list, ...prev.filter((t) => !fresh.has(t.id))];
        });
      })
      .catch((err) =>
        setAudienceTagsError(apiErrorMessage(err, "We couldn't load your tags."))
      );
  }, []);

  // Live count of who a tag campaign will reach. Debounced so picking several tags
  // in a row makes one request; stale answers are ignored.
  useEffect(() => {
    if (!isTagCampaign || selectedTagIds.length === 0) {
      setRecipientCount(null);
      setRecipientCountError(null);
      setRecipientCountLoading(false);
      return undefined;
    }
    let cancelled = false;
    setRecipientCountLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await GetAudienceRecipientCountAPI(selectedTagIds);
        if (!cancelled) {
          setRecipientCount(res.data || null);
          setRecipientCountError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setRecipientCount(null);
          setRecipientCountError(
            apiErrorMessage(err, "We couldn't count the recipients right now.")
          );
        }
      } finally {
        if (!cancelled) setRecipientCountLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isTagCampaign, selectedTagIds]);

  useEffect(() => {
    if (campaignId) {
      setIsSaved(true);
      setCampaignSavedId(campaignId);
    }
  }, [campaignId]);

  useEffect(() => {
    if (!campaignId) return;
    const fetchCampaign = async () => {
      setLoading(true);
      try {
        const res = await GetEmailCampaignByIdAPI(campaignId);
        const data = res.data;
        setCampaignName(data.campaignName || "");
        setSubject(data.subject || "");
        setMessage(data.message || "");
        if (data.message) editor?.commands?.setContent(data.message);
        setSelectedEvents(data.eventIds?.map(String) || []);
        setRecipientType(
          data.recipientType === "TAGGED_CONTACTS" ? "TAGGED_CONTACTS" : "EVENT_BUYERS"
        );
        setSelectedTagIds(
          (Array.isArray(data.tagIds) ? data.tagIds : (data.tags || []).map((t) => t.id))
            .map(Number)
            .filter((id) => Number.isFinite(id))
        );
        // Keep the campaign's own tag labels around in case the tag list loads without them.
        if (Array.isArray(data.tags) && data.tags.length) {
          setAudienceTags((prev) => {
            const known = new Set(prev.map((t) => t.id));
            return [...prev, ...data.tags.filter((t) => !known.has(t.id))];
          });
        }
        setSendOption(
          data.sendType &&
            ["AT", "SCHEDULE", "SCHEDULED"].includes(
              String(data.sendType).toUpperCase()
            )
            ? "at"
            : "now"
        );
        // Saved as UTC and returned without a timezone, so mark it as UTC when reading it back.
        setScheduledAt(
          data.scheduledAt ? new Date(`${data.scheduledAt}Z`) : new Date()
        );
        setAttachments(data.attachments || []);
        setIsAlreadySent(Boolean(data.sent));
      } catch {
        toast.error("Failed to load campaign");
      } finally {
        setLoading(false);
        if (isPreviewOnly) setIsPreviewOpen(true);
      }
    };
    fetchCampaign();
  }, [campaignId, editor, isPreviewOnly]);

  // A new campaign starts clean, not attached to a draft left over from an earlier visit.
  useEffect(() => {
    if (campaignId) {
      return;
    }
    clearDraftCampaignId();
    setAttachments([]);
  }, [campaignId]);

  // ---------------- PAYLOAD BUILDER ----------------
  const createCampaignPayload = (isSent = false) => {
    const userData = getUserData();

    const sanitizeMentions = (html) => {
      let clean = html.replace(/\sdata-[^=]+="[^"]*"/g, "");
      clean = clean.replace(/&nbsp;/g, " ");
      return clean.trim();
    };

    const cleanMessage = sanitizeMentions(
      (message || "").replace(/\uFFFD/g, "").replace(/\u00A0/g, " ")
    );

    return {
      campaignName,
      subject,
      message: cleanMessage,
      includeEventBanner: false,
      includeEventLocationAndDate: false,
      sendType: sendOption === "at" ? "SCHEDULE" : "NOW",
      scheduledAt: sendOption === "at" ? scheduledAt.toISOString() : null,
      // Only the chosen audience is saved. The other selection stays on screen in case
      // the organiser switches back.
      eventIds: isTagCampaign ? [] : selectedEvents.map(Number),
      tagIds: isTagCampaign ? selectedTagIds : [],
      sent: isSent,
      replyTo: userData?.email || "support@prizmatix.nz",
      recipientType,
      organizationId: userData?.organizationId,
      attachments,
    };
  };

  // ---------------- HANDLERS ----------------
  const handleBack = () => navigate(-1);

  const handleAttachmentUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    const oversized = files.filter(
      (f) => f.size > MAX_FILE_SIZE_MB * 1024 * 1024
    );
    if (oversized.length > 0) {
      toast.warning(
        `file size should not exceed ${MAX_FILE_SIZE_MB} MB and were not uploaded.`
      );
      if (fileInputRef.current) fileInputRef.current.value = null;
      return;
    }

    setUploading(true);

    try {
      let effectiveCampaignId = campaignId || getDraftCampaignId();

      if (!effectiveCampaignId) {
        const draftPayload = {
          campaignName: campaignName || "Draft Campaign",
          subject: subject || "",
          message: "",
          replyTo: getUserData()?.email || "support@prizmatix.nz",
          recipientType,
          sent: false,
          eventIds: [],
          tagIds: isTagCampaign ? selectedTagIds : [],
          organizationId: getUserData()?.organizationId,
        };
        const res = await CreateEmailCampaignAPI(draftPayload);
        effectiveCampaignId = res.data?.id;
        if (!effectiveCampaignId)
          throw new Error("Failed to create draft campaign for uploads.");
        setDraftCampaignId(effectiveCampaignId);
      }

      for (let f of files) {
        const formData = new FormData();
        formData.append("file", f);
        const res = await UploadEmailCampaignAttachmentsAPI(
          effectiveCampaignId,
          formData
        );

        let url = null;
        if (Array.isArray(res.data)) {
          url = res.data[0];
        } else if (typeof res.data === "object" && res.data?.url) {
          url = res.data.url;
        } else if (typeof res.data === "string" && res.data.startsWith("http")) {
          url = res.data;
        }

        if (url) {
          setAttachments((prev) => [...prev, url]);
        }
      }

      toast.success("File(s) uploaded successfully!");
    } catch (err) {
      console.error("Attachment upload failed:", err);
      toast.error("Attachment upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = null;
    }
  };

  const handleRemoveAttachment = (url) => {
    setAttachments((prev) => prev.filter((a) => a !== url));
  };

  const handleSaveCampaign = async () => {
    try {
      setLoading(true);
      let effectiveCampaignId = campaignId || getDraftCampaignId();

      if (!effectiveCampaignId) {
        const res = await CreateEmailCampaignAPI(createCampaignPayload(false));
        effectiveCampaignId = res.data.id;
        if (!effectiveCampaignId)
          throw new Error("Campaign created but no ID returned.");
        setDraftCampaignId(String(effectiveCampaignId));
        setCampaignSavedId(effectiveCampaignId);
        toast.success("Campaign saved successfully!");
      } else {
        await UpdateEmailCampaignAPI(
          effectiveCampaignId,
          createCampaignPayload(false)
        );
        setCampaignSavedId(effectiveCampaignId);
        toast.success("Campaign updated successfully!");
      }

      setIsSaved(true);
    } catch (err) {
      console.error("Error saving campaign:", err);
      toast.error(apiErrorMessage(err, "Failed to save campaign"));
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (isTagCampaign) {
      if (selectedTagIds.length === 0) {
        return toast.error("Choose at least one tag before sending.");
      }
      if (recipientCount && Number(recipientCount.eligible) === 0) {
        return toast.error("Nobody with these tags can receive this campaign.");
      }
    } else if (selectedEvents.length === 0) {
      return toast.error("Select at least one event before sending.");
    }

    try {
      setLoading(true);
      const effectiveCampaignId =
        campaignSavedId || campaignId || getDraftCampaignId();
      if (!effectiveCampaignId)
        return toast.error("Please save the campaign before sending.");

      if (sendOption === "at") {
        if (scheduledAt <= new Date()) {
          return toast.error("Please choose a future date and time for scheduling.");
        }
        await UpdateEmailCampaignAPI(
          effectiveCampaignId,
          createCampaignPayload(false)
        );
        toast.success(
          `Campaign scheduled for ${scheduledAt.toLocaleString()}`
        );
      } else {
        await UpdateEmailCampaignAPI(
          effectiveCampaignId,
          createCampaignPayload(false)
        );
        await SendEmailCampaignAPI(effectiveCampaignId);
        toast.success("Your campaign is on its way. Check the Campaigns list for progress.");
      }

      clearDraftCampaignId();
      navigate("/campaigns");
    } catch (err) {
      console.error(err);
      toast.error(
        apiErrorMessage(
          err,
          sendOption === "at"
            ? "Error scheduling campaign"
            : "Error sending campaign"
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendTestEmails = async () => {
    if (!testEmails || testEmails.length === 0)
      return toast.error("Please add at least one test email address.");

    try {
      setLoading(true);
      const effectiveCampaignId =
        campaignSavedId || campaignId || getDraftCampaignId();
      if (!effectiveCampaignId)
        return toast.error(
          "Please save the campaign before sending test emails."
        );

      await SendTestEmailCampaignAPI(effectiveCampaignId, testEmails);
      toast.success("Test emails sent successfully!");
      setIsTestModalOpen(false);
    } catch (err) {
      console.error("Failed to send test emails:", err);
      toast.error("Failed to send test emails");
    } finally {
      setLoading(false);
    }
  };

  const handleSubjectChange = (e) => {
    setSubject(e.target.value);
  };

  const handleSubjectSuggestionClick = (decorator) => {
    const before = subject.substring(0, subjectCursorPosition - 1);
    const after = subject.substring(subjectCursorPosition);
    setSubject(`${before}${decorator}${after}`);
    setShowSubjectSuggestions(false);
  };

  const handleOpenPreview = () => setIsPreviewOpen(true);

  const eventOptions = events.map((e) => ({ value: e.id, label: e.name }));

  const tagOptions = [...audienceTags]
    .sort((a, b) => String(a.label).localeCompare(String(b.label)))
    .map((t) => ({ value: Number(t.id), label: t.label, count: t.contactCount }));

  const renderRecipientCount = () => {
    if (recipientCountLoading && !recipientCount) return "Counting recipients…";
    if (recipientCountError) {
      return <span className={styles.recipientCountError}>{recipientCountError}</span>;
    }
    if (!recipientCount) return null;
    const eligible = Number(recipientCount.eligible) || 0;
    const unsubscribed = Number(recipientCount.unsubscribed) || 0;
    const otherSkipped = Math.max(
      0,
      (Number(recipientCount.matching) || 0) - eligible - unsubscribed
    );
    const parts = [
      `${eligible.toLocaleString("en-NZ")} ${eligible === 1 ? "contact" : "contacts"} will receive this`,
    ];
    if (unsubscribed > 0) {
      parts.push(
        `${unsubscribed.toLocaleString("en-NZ")} unsubscribed ${unsubscribed === 1 ? "is" : "are"} skipped`
      );
    }
    if (otherSkipped > 0) {
      parts.push(`${otherSkipped.toLocaleString("en-NZ")} more can't be emailed`);
    }
    return parts.join(" · ");
  };

  // The editor's own output, so it can only hold the formatting the editor allows.
  // Only the sample values come from elsewhere, and those are escaped.
  const buildPreviewHtml = () => {
    const firstEvent = eventOptions.find((o) =>
      selectedEvents.includes(o.value.toString())
    );
    const samples = {
      ...PREVIEW_SAMPLE,
      "@EventName": firstEvent?.label || "Your event",
      "@OrganiserName": getUserData()?.organizationName || "Your organisation",
    };
    if (isTagCampaign) {
      BLANK_FOR_TAG_CAMPAIGNS.forEach((token) => {
        samples[token] = "";
      });
    }
    let html = (editor?.getHTML() || "").replace(/\sdata-[^=]+="[^"]*"/g, "");
    Object.entries(samples).forEach(([token, value]) => {
      html = html.split(token).join(escapeHtml(value));
    });
    return html.split("@AddToCalendar").join("<u>Add to Calendar</u>");
  };

  return (
    <div className={styles.emailCampaignsPageContainer}>
      {/* hidden file input */}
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
    <span className={styles.breadcrumbRoot}>Email Campaign</span>
    <span className={styles.breadcrumbDivider}>›</span>
    <span className={styles.breadcrumbCurrent}>
      {campaignId ? "Edit Campaign" : "New Campaign"}
    </span>
  </div>
</div>


      {/* main white card like screenshot */}
      <div className={styles.emailFormCard}>
        {/* card header exactly like screenshot */}
        <div className={styles.cardHeader}>
          <div className={styles.cardHeaderLeft}>
            <h1 className={styles.cardTitle}>Email Campaign</h1>
            <p className={styles.cardSubtitle}>
              Enter the details of your email that will be displayed to
              attendees
            </p>
          </div>
          <div className={styles.cardHeaderRight}>
            <button
              type="button"
              className={styles.headerGhostButton}
              onClick={handleOpenPreview}
            >
              Preview
            </button>
            {/* <button
              type="button"
              className={styles.headerPrimaryButton}
              onClick={() => setIsTestModalOpen(true)}
              disabled={!isSaved}
            >
              Send Test Mail
            </button> */}
          </div>
        </div>

        {/* form body */}
        <div className={styles.emailFormContainer}>
          <div className={styles.formGroup}>
            <label htmlFor="campaignName">Campaign Name</label>
            <input
              id="campaignName"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}

            />
          </div>

          <h2 className={styles.formSubheading}>Recipients</h2>
          <div className={styles.formGroup}>
            <span className={styles.groupLabel} id="recipient-type-label">
              Send to
            </span>
            <div
              className={`${styles.toggleGroup} ${styles.audienceToggle}`}
              role="radiogroup"
              aria-labelledby="recipient-type-label"
            >
              {RECIPIENT_TYPES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={recipientType === opt.value}
                  onClick={() => setRecipientType(opt.value)}
                  className={`${styles.toggleButton} ${
                    recipientType === opt.value ? styles.active : ""
                  }`}
                  disabled={isAlreadySent}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className={styles.audienceNote}>
              Every campaign email includes an unsubscribe link. People who unsubscribe are
              skipped automatically.
            </p>
          </div>

          {isTagCampaign ? (
            <div className={styles.formGroup}>
              <label htmlFor="campaign-tags">Tags</label>
              <Select
                inputId="campaign-tags"
                isMulti
                options={tagOptions}
                value={tagOptions.filter((o) => selectedTagIds.includes(o.value))}
                onChange={(s) => setSelectedTagIds((s || []).map((o) => o.value))}
                formatOptionLabel={(option, { context }) =>
                  context === "menu" && option.count != null
                    ? `${option.label} (${option.count})`
                    : option.label
                }
                placeholder="Choose one or more tags"
                noOptionsMessage={() => "No tags yet"}
                className={styles.multiSelect}
                classNamePrefix="select"
                isDisabled={isAlreadySent}
              />
              {audienceTagsError && (
                <p className={styles.recipientCountError}>{audienceTagsError}</p>
              )}
              {!audienceTagsError && audienceTags.length === 0 && (
                <p className={styles.audienceNote}>
                  You don&apos;t have any tags yet. Create them in{" "}
                  <RouterLink to="/audience/tags">Audience &rsaquo; Tags</RouterLink>, or set up{" "}
                  <RouterLink to="/audience/auto-tagging">auto-tagging</RouterLink> to tag your
                  buyers by event.
                </p>
              )}
              {selectedTagIds.length > 0 && (
                <p className={styles.recipientCount} aria-live="polite">
                  {renderRecipientCount()}
                </p>
              )}
              {selectedTagIds.length > 1 && (
                <p className={styles.audienceNote}>
                  Anyone with at least one of these tags gets the email once.
                </p>
              )}
            </div>
          ) : (
            <div className={styles.formGroup}>
              <label htmlFor="events">Select Event(s)</label>
              <Select
                inputId="events"
                isMulti
                options={eventOptions}
                value={eventOptions.filter((o) =>
                  selectedEvents.includes(o.value.toString())
                )}
                onChange={(s) =>
                  setSelectedEvents(s.map((o) => o.value.toString()))
                }
                className={styles.multiSelect}
                classNamePrefix="select"
              />
            </div>
          )}

          <h2 className={styles.formSubheading}>Content &amp; Design</h2>
          <div className={styles.formGroup}>
            <label htmlFor="subject">Subject</label>
            <input
              id="subject"
              value={subject}
              onChange={handleSubjectChange}

            />
          </div>
          <div className={styles.formGroup}>
            <label htmlFor="message">Message</label>
            <p className={styles.decoratorHint}>
              <span className={styles.decoratorHintLabel}>Type @ to insert:</span>
              {DECORATORS.map((decorator, index) => (
                <span key={decorator}>
                  {index > 0 ? ', ' : ' '}
                  <code>{decorator}</code>
                </span>
              ))}
            </p>
            {isTagCampaign && (
              <p className={styles.tagDecoratorNote}>
                <code>@EventName</code> and <code>@OrderNumber</code> are left blank in emails sent
                to tags, because those contacts aren&apos;t tied to one event or order.
              </p>
            )}

            <div className={styles.richTextEditorWrapper}>
              <Toolbar editor={editor} />
              <EditorContent editor={editor} />
            </div>
          </div>

          <h2 className={styles.formSubheading}>Attachments</h2>
          <p className={styles.fileSizeNote}>
            Maximum file size: 5 MB per file
          </p>
          <div className={styles.attachmentSection}>
            <div className={styles.attachmentList}>
              {attachments.map((url, i) => (
                <div key={`att-${i}`} className={styles.attachmentItem}>
                  <span>{url.split("/").pop().split("?")[0]}</span>
                  <button onClick={() => handleRemoveAttachment(url)}>×</button>
                </div>
              ))}
            </div>
            {attachments.length === 0 && (
              <div className={styles.attachmentPlaceholder}>
                No files attached
              </div>
            )}
            <button
              type="button"
              className={styles.addAttachmentButton}
              onClick={() => fileInputRef.current.click()}
            >
              {uploading ? "Uploading..." : "+ Add Attachment"}
            </button>
          </div>

          <h2 className={styles.formSubheading}>Delivery Schedule</h2>
          <div className={styles.formGroup}>
            <div className={styles.toggleGroup}>
              {["now", "at"].map((opt) => (
                <button
                  key={opt}
                  onClick={() => setSendOption(opt)}
                  className={`${styles.toggleButton} ${
                    sendOption === opt ? styles.active : ""
                  }`}
                >
                  {opt === "now" ? "Send Now" : "Schedule for later"}
                </button>
              ))}
            </div>
            {sendOption === "at" && (
              <div className={styles.dateTimePickerWrapper}>
                <label>Choose Date &amp; Time</label>
                <DatePicker
                  selected={scheduledAt}
                  onChange={setScheduledAt}
                  showTimeSelect
                  timeIntervals={15}
                  dateFormat="MMMM d, yyyy h:mm aa"
                  className={styles.dateTimeInput}
                />
              </div>
            )}
          </div>

          {isAlreadySent && (
            <p className={styles.alreadySentNote}>
              This campaign has already been sent, so it can no longer be changed.
              Start a new campaign to send another email.
            </p>
          )}

          <div className={styles.footerActions}>
  <button className={styles.secondaryButton} onClick={handleBack}>
    Back
  </button>

  {!isAlreadySent && (
  <button
    className={styles.primaryButton}
    onClick={handleSaveCampaign}
    disabled={loading || uploading}
  >
    {loading
      ? "Saving..."
      : campaignId
      ? "Update Campaign"
      : "Save Campaign"}
  </button>
  )}

  {/* Show Send Test Mail + Send Campaign only when saved */}
  {isSaved && !isAlreadySent && (
    <>
      <button
        className={styles.primaryButton}
        onClick={() => setIsTestModalOpen(true)}
        disabled={loading}
      >
        Send Test Mail
      </button>

      <button
        className={styles.primaryButton}
        onClick={handleSend}
        disabled={loading}
      >
        {loading
          ? sendOption === "at"
            ? "Scheduling..."
            : "Sending..."
          : sendOption === "at"
          ? "Schedule Campaign"
          : "Send Campaign"}
      </button>
    </>
  )}
</div>
        </div>
      </div>

      {/* preview modal */}
      {isPreviewOpen && (
        <div className={styles.previewOverlay}>
          <div className={styles.previewModal}>
            <h2>Email preview</h2>
            <p>
              This is how your email will look. Sample details stand in for the @
              words, and each person sees their own.
            </p>
            <dl className={styles.previewMeta}>
              <dt>From</dt>
              <dd>no-reply@prizmatix.nz</dd>
              <dt>Reply to</dt>
              <dd>{getUserData()?.email || "support@prizmatix.nz"}</dd>
              <dt>Subject</dt>
              <dd>{subject || "(no subject yet)"}</dd>
              {attachments.length > 0 && (
                <>
                  <dt>Attachments</dt>
                  <dd>
                    {attachments
                      .map((url) => url.split("/").pop().split("?")[0])
                      .join(", ")}
                  </dd>
                </>
              )}
            </dl>
            <div
              className={styles.previewBody}
              dangerouslySetInnerHTML={{ __html: buildPreviewHtml() }}
            />
            <div className={styles.previewActions}>
              <button
                className={styles.secondaryButton}
                onClick={() => setIsPreviewOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* test email modal */}
      {isTestModalOpen && (
        <div className={styles.previewOverlay}>
          <div className={styles.previewModal}>
            <h2>Send Test Emails</h2>
            <p>Enter up to 5 test email addresses</p>
            <div className={styles.formGroup}>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="email"
                  value={newTestEmail}

                  onChange={(e) => setNewTestEmail(e.target.value)}
                />
                <button
                  onClick={() => {
                    if (
                      newTestEmail &&
                      !testEmails.includes(newTestEmail) &&
                      testEmails.length < 5
                    ) {
                      setTestEmails([...testEmails, newTestEmail]);
                      setNewTestEmail("");
                    }
                  }}
                  className={styles.secondaryButton}
                >
                  Add
                </button>
              </div>
              <ul className={styles.testEmailList}>
                {testEmails.map((email, i) => (
                  <li key={i}>
                    {email}
                    <button
                      onClick={() =>
                        setTestEmails(testEmails.filter((e) => e !== email))
                      }
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className={styles.previewActions}>
              <button
                className={styles.secondaryButton}
                onClick={() => setIsTestModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className={styles.primaryButton}
                onClick={handleSendTestEmails}
                disabled={loading}
              >
                {loading ? "Sending..." : "Send"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmailCampaignsPage;
