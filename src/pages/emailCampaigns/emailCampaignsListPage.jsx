// import React, { useState, useEffect, useRef } from 'react';
// import { useNavigate } from 'react-router-dom';
// import { toast } from 'react-toastify';
// import {
//   GetAllEmailCampaignsAPI,
//   DeleteEmailCampaignAPI
// } from '../../services/allApis';
// import { getUserData } from '../../utils/authUtil';
// import styles from './emailCampaignsListPage.module.scss';

// // --- SVG Icons as Components ---
// const IconSearch = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
// );
// const IconPerson = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
// );
// const IconAtSign = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"></path></svg>
// );
// const IconCalendar = () => (
//     <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
// );
// const IconEye = () => (
//     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
// );
// const IconMoreHorizontal = () => (
//     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>
// );
// const IconDuplicate = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>;
// const IconEdit = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>;
// const IconDelete = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>;


// const EmailCampaignsListPage = () => {
//   const navigate = useNavigate();
//   const [campaigns, setCampaigns] = useState([]);
//   const [isLoading, setIsLoading] = useState(false);
//   const [deletingId, setDeletingId] = useState(null);
//   const [openMenuId, setOpenMenuId] = useState(null);
//   const menuRef = useRef(null);

//   const loadCampaigns = async () => {
//     setIsLoading(true);
//     try {
//       const userData = getUserData();
//       if (!userData?.organizationName) {
//         toast.error('Organisation name not found. Please re-login.');
//         setIsLoading(false);
//         return;
//       }
//       const res = await GetAllEmailCampaignsAPI();
//       const allCampaigns = res.data || [];
//       const filtered = allCampaigns.filter(
//         (c) => c.organizationName === userData.organizationName
//       );
//       setCampaigns(filtered);
//     } catch (err) {
//       console.error('Failed to load campaigns', err);
//       toast.error('Failed to load campaigns');
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   useEffect(() => {
//     loadCampaigns();
//   }, []);

//   // Close menu on outside click
//   useEffect(() => {
//     const handleClickOutside = (event) => {
//       if (menuRef.current && !menuRef.current.contains(event.target)) {
//         setOpenMenuId(null);
//       }
//     };
//     document.addEventListener("mousedown", handleClickOutside);
//     return () => document.removeEventListener("mousedown", handleClickOutside);
//   }, []);
  
//   const handleNewCampaign = () => navigate('/campaigns/new');
//   const handleEdit = (id) => navigate(`/campaigns/${id}/edit`);
//   const handleView = (id) => navigate(`/campaigns/${id}/edit?preview=true`);
  
// //   const handleDuplicate = (id) => {
// //     console.log("Duplicate campaign:", id);
// //     toast.info("Duplicate functionality coming soon!");
// //     setOpenMenuId(null);
// //   };

//   const handleDelete = async (id) => {
//     setOpenMenuId(null);
//     const confirmed = window.confirm('Are you sure you want to delete this campaign?');
//     if (!confirmed) return;

//     try {
//       setDeletingId(id);
//       await DeleteEmailCampaignAPI(id);
//       toast.success('Campaign deleted');
//       await loadCampaigns();
//     } catch (err) {
//       console.error('Delete failed', err);
//       toast.error('Failed to delete campaign');
//     } finally {
//       setDeletingId(null);
//     }
//   };

//   if (!isLoading && (!campaigns || campaigns.length === 0)) {
//     return (
//       <div className={styles.container}>
//         <div className={styles.headerRow}>
//             <div className={styles.left}>
//                 <h1>Email Campaigns</h1>
//                 <p className={styles.sub}>Use the Email Campaigns tool to send a bulk email to your attendees</p>
//             </div>
//         </div>
//         <div className={styles.emptyState}>
//           <h2>No Campaigns Found</h2>
//           <p>Get started by creating your first email campaign.</p>
//           <button className={styles.primaryButton} onClick={handleNewCampaign}>
//             + New Email Campaign
//           </button>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div className={styles.container}>
//       <div className={styles.headerRow}>
//         <div className={styles.left}>
//           <h1>Email Campaigns</h1>
//           <p className={styles.sub}>
//             Use the Email Campaigns tool to send a bulk email to your attendees
//           </p>
//         </div>
//         <div className={styles.right}>
//             <div className={styles.searchBar}>
//                 <IconSearch />
//                 <input type="text" />
//             </div>
//           <button className={styles.primaryButton} onClick={handleNewCampaign}>
//             + New Email Campaign
//           </button>
//         </div>
//       </div>

//       <div className={styles.tableWrapper}>
//         <table className={styles.table}>
//           <thead>
//             <tr>
//               <th><span className={styles.headerIcon}></span> Campaign Title</th>
//               <th><span className={styles.headerIcon}></span> Subject</th>
//               <th><span className={styles.headerIcon}></span>Date</th>
//               <th style={{ width: 120 }}></th>
//             </tr>
//           </thead>
//           <tbody>
//             {isLoading ? (
//               <tr>
//                 <td colSpan="4" style={{ textAlign: 'center', padding: '2rem' }}>Loading campaigns...</td>
//               </tr>
//             ) : (
//               campaigns.map((c) => (
//                 <tr key={c.id}>
//                   <td className={styles.titleCell}>{c.campaignName || 'Untitled'}</td>
//                   <td className={styles.subjectCell}>{c.subject}</td>
//                   <td className={styles.dateCell}>
//                     {c.createdAt
//                       ? new Date(c.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
//                       : ''}
//                   </td>
//                   <td className={styles.actionsCell}>
//                     <div className={styles.actions}>
//                       {/* <button className={styles.iconButton} title="Preview" onClick={() => handleView(c.id)}>
//                         <IconEye />
//                       </button> */}
//                       <button className={styles.iconButton} title="More options" onClick={() => setOpenMenuId(openMenuId === c.id ? null : c.id)}>
//                         <IconMoreHorizontal />
//                       </button>

//                       {openMenuId === c.id && (
//                         <div className={styles.dropdownMenu} ref={menuRef}>
//                           {/* <button className={styles.dropdownItem} onClick={() => handleDuplicate(c.id)}>
//                             <IconDuplicate /> Duplicate
//                           </button> */}
//                           <button className={styles.dropdownItem} onClick={() => handleEdit(c.id)}>
//                             <IconEdit /> Edit
//                           </button>
//                           <button className={`${styles.dropdownItem} ${styles.deleteItem}`} onClick={() => handleDelete(c.id)} disabled={deletingId === c.id}>
//                             <IconDelete /> {deletingId === c.id ? 'Deleting...' : 'Delete'}
//                           </button>
//                         </div>
//                       )}
//                     </div>
//                   </td>
//                 </tr>
//               ))
//             )}
//           </tbody>
//         </table>
//       </div>

//       <div className={styles.footer}>
//         <div className={styles.rowsPerPage}>
//             <span>Rows per page:</span>
//             <select>
//                 <option value="10">10</option>
//                 <option value="25">25</option>
//                 <option value="50">50</option>
//             </select>
//         </div>
//         <div className={styles.pageInfo}>1–{campaigns?.length || 0} of {campaigns?.length || 0}</div>
//         <div className={styles.paginationActions}>
//             <button>&lt;</button>
//             <button>&gt;</button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default EmailCampaignsListPage;


import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  GetAllEmailCampaignsAPI,
  DeleteEmailCampaignAPI,
  CancelEmailCampaignScheduleAPI,
} from '../../services/allApis';
import { getUserData } from '../../utils/authUtil';
import styles from './emailCampaignsListPage.module.scss';
import v1 from './campaignV1.module.scss';
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable } from '@tanstack/react-table';
import { CampaignAccessNotice, useCampaignEligibility } from './campaignAccess';
import CampaignSummary from './campaignSummary';
import {
  apiErrorMessage,
  campaignStatusOf,
  fmtNum,
  formatNzDateTime,
  formatRate,
  hasResults,
  isEditableStatus,
  OPENS_NOTE_FALLBACK,
  parseServerDate,
  snapshotSentence,
  STATUS_HELP,
  STATUS_META,
  totalExcluded,
} from './campaignV1Utils';

// --- SVG Icons as Components ---
const IconSearch = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
);
const IconEye = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
);
const IconMoreHorizontal = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>
);
const IconEdit = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
  </svg>
);
const IconChart = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10"></line>
    <line x1="12" y1="20" x2="12" y2="4"></line>
    <line x1="6" y1="20" x2="6" y2="14"></line>
  </svg>
);
const IconClock = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <polyline points="12 6 12 12 16 14"></polyline>
  </svg>
);
const IconDelete = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
    <line x1="10" y1="11" x2="10" y2="17"></line>
    <line x1="14" y1="11" x2="14" y2="17"></line>
  </svg>
);

const COLUMN_WIDTHS = {
  campaignTitle: { width: '18%' },
  subject: { width: '16%' },
  status: { width: '15%' },
  recipients: { width: '18%' },
  engagement: { width: '12%' },
  createdAt: { width: '13%' },
  actions: { width: 90 },
};

const engagementTitle = (stats) => {
  const lines = [];
  if (stats?.deliveredCount != null) lines.push(`Delivered: ${stats.deliveredCount}`);
  if (stats?.uniqueOpens != null) lines.push(`Opened: ${stats.uniqueOpens}`);
  if (stats?.uniqueClicks != null) lines.push(`Clicked: ${stats.uniqueClicks}`);
  if (stats?.unsubscribes) lines.push(`Unsubscribed: ${stats.unsubscribes}`);
  lines.push(OPENS_NOTE_FALLBACK);
  return lines.join('\n');
};

const StatusCell = ({ campaign }) => {
  const status = campaignStatusOf(campaign);
  const meta = STATUS_META[status];
  const help =
    status === 'BLOCKED' && campaign.blockedReason
      ? `Kept, not sent: ${campaign.blockedReason}`
      : STATUS_HELP[status];
  return (
    <div className={v1.statusCell}>
      <span className={`${v1.statusChip} ${v1[`chip_${meta.tone}`]}`} title={help}>
        {meta.label}
      </span>
      {status === 'SCHEDULED' && campaign.scheduledAt && (
        <span className={v1.snapshotText}>{formatNzDateTime(campaign.scheduledAt)}</span>
      )}
      {status === 'BLOCKED' && campaign.blockedReason && (
        <span className={v1.blockedReason} title={campaign.blockedReason}>{campaign.blockedReason}</span>
      )}
    </div>
  );
};

const SnapshotCell = ({ campaign }) => {
  const snap = campaign.snapshot;
  if (!snap) {
    // Campaigns sent before snapshots existed still have their sent count.
    if (campaign.sent && campaign.recipientCount != null) {
      const sent = campaign.recipientCount - (campaign.failedCount || 0);
      return <span>{fmtNum(sent)} sent</span>;
    }
    return <span className={styles.engagementEmpty}>{'—'}</span>;
  }
  const excluded = totalExcluded(snap.excluded);
  const main =
    snap.sent === null || snap.sent === undefined
      ? `${fmtNum(snap.final)} of ${fmtNum(snap.selected)} can be emailed`
      : `${fmtNum(snap.sent)} sent of ${fmtNum(snap.selected)} selected`;
  return (
    <span title={snapshotSentence(snap)}>
      {main}
      {(excluded > 0 || snap.failed > 0) && (
        <span className={v1.snapshotText}>
          {excluded > 0 && `${fmtNum(excluded)} not emailed`}
          {excluded > 0 && snap.failed > 0 && ' · '}
          {snap.failed > 0 && `${fmtNum(snap.failed)} couldn't be sent`}
        </span>
      )}
    </span>
  );
};

const EmailCampaignsListPage = () => {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [search, setSearch] = useState('');
  const menuRef = useRef(null);

  const { eligibility, loading: eligibilityLoading, error: eligibilityError, allowed, refresh: refreshEligibility } =
    useCampaignEligibility();

  const loadCampaigns = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setIsLoading(true);
    try {
      const userData = getUserData();
      if (!userData?.organizationName) {
        toast.error('Organisation name not found. Please re-login.');
        return;
      }
      const res = await GetAllEmailCampaignsAPI();
      const allCampaigns = res.data || [];
      const filtered = allCampaigns.filter(
        (c) => c.organizationName === userData.organizationName
      );
      setCampaigns(filtered);
    } catch (err) {
      console.error('Failed to load campaigns', err);
      if (!quiet) toast.error('Failed to load campaigns');
    } finally {
      if (!quiet) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  // While something is queued or sending, refresh quietly so the status moves on by itself.
  const inProgress = campaigns.some((c) => ['QUEUED', 'SENDING'].includes(campaignStatusOf(c)));
  useEffect(() => {
    if (!inProgress) return undefined;
    const timer = setInterval(() => loadCampaigns({ quiet: true }), 15000);
    return () => clearInterval(timer);
  }, [inProgress, loadCampaigns]);

  // Close menu on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNewCampaign = () => navigate('/campaigns/new');
  const handleEdit = (id) => navigate(`/campaigns/${id}/edit`);
  const handleView = (id) => navigate(`/campaigns/${id}/edit?step=preview`);
  const handleResults = (id) => navigate(`/campaigns/${id}/analytics`);

  const handleDelete = async (id) => {
    setOpenMenuId(null);
    const confirmed = window.confirm('Are you sure you want to delete this campaign?');
    if (!confirmed) return;

    try {
      setDeletingId(id);
      await DeleteEmailCampaignAPI(id);
      toast.success('Campaign deleted');
      await loadCampaigns();
    } catch (err) {
      console.error('Delete failed', err);
      toast.error(apiErrorMessage(err, 'Failed to delete campaign'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleCancelSchedule = async (id, status) => {
    setOpenMenuId(null);
    try {
      await CancelEmailCampaignScheduleAPI(id);
      toast.success(status === 'BLOCKED' ? 'The campaign is a draft again.' : 'Schedule cancelled. The campaign is a draft again.');
      await loadCampaigns({ quiet: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, "We couldn't cancel the schedule."));
      refreshEligibility();
    }
  };

  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });

  useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, [sorting, search]);

  useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, [campaigns?.length]);

  const visibleCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return campaigns ?? [];
    return (campaigns ?? []).filter((c) =>
      `${c.campaignName || ''} ${c.subject || ''}`.toLowerCase().includes(q)
    );
  }, [campaigns, search]);

  const columns = [
    {
      id: 'campaignTitle',
      accessorFn: (row) => row.campaignName || 'Untitled',
      header: 'Campaign Title',
      enableSorting: true,
      cell: ({ row }) => row.original.campaignName || 'Untitled',
      meta: { cellClassName: styles.titleCell },
    },
    {
      id: 'subject',
      accessorFn: (row) => row.subject ?? '',
      header: 'Subject',
      enableSorting: true,
      cell: ({ row }) => row.original.subject,
      meta: { cellClassName: styles.subjectCell },
    },
    {
      id: 'status',
      accessorFn: (row) => STATUS_META[campaignStatusOf(row)].label,
      header: 'Status',
      enableSorting: true,
      cell: ({ row }) => <StatusCell campaign={row.original} />,
      meta: { cellClassName: styles.wrapCell },
    },
    {
      id: 'recipients',
      accessorFn: (row) => row.snapshot?.sent ?? row.snapshot?.final ?? -1,
      header: 'Recipients',
      enableSorting: true,
      cell: ({ row }) => <SnapshotCell campaign={row.original} />,
      meta: { cellClassName: styles.wrapCell },
    },
    {
      id: 'engagement',
      accessorFn: (row) => (hasResults(campaignStatusOf(row)) ? row.stats?.openRate ?? -1 : -2),
      header: 'Engagement',
      enableSorting: true,
      cell: ({ row }) => {
        const c = row.original;
        if (!hasResults(campaignStatusOf(c))) {
          return <span className={styles.engagementEmpty}>{'—'}</span>;
        }
        const stats = c.stats || {};
        return (
          <RouterLink
            to={`/campaigns/${c.id}/analytics`}
            className={v1.engagementLink}
            title={`${engagementTitle(stats)}\nOpen the full results.`}
          >
            <span>{formatRate(stats.openRate)} opened</span>
            <span>{formatRate(stats.clickRate)} clicked</span>
          </RouterLink>
        );
      },
      meta: { cellClassName: `${styles.engagementCell} ${styles.wrapCell}` },
    },
    {
      id: 'createdAt',
      accessorFn: (row) => row.createdAt ?? '',
      header: 'Created',
      enableSorting: true,
      sortingFn: (rowA, rowB) => {
        const a = parseServerDate(rowA.original.createdAt)?.getTime() ?? 0;
        const b = parseServerDate(rowB.original.createdAt)?.getTime() ?? 0;
        return a - b;
      },
      cell: ({ row }) => {
        const createdAt = row.original.createdAt;
        return createdAt
          ? new Date(createdAt).toLocaleString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : '';
      },
      meta: { cellClassName: `${styles.dateCell} ${styles.wrapCell}` },
    },
    {
      id: 'actions',
      header: () => null,
      enableSorting: false,
      cell: ({ row }) => {
        const c = row.original;
        const status = campaignStatusOf(c);
        const canEdit = isEditableStatus(status);

        return (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.iconButton}
              title="Preview"
              aria-label={`Preview ${c.campaignName || 'campaign'}`}
              onClick={() => handleView(c.id)}
            >
              <IconEye />
            </button>

            <button
              type="button"
              className={styles.iconButton}
              title="More options"
              aria-label={`More options for ${c.campaignName || 'campaign'}`}
              aria-expanded={openMenuId === c.id}
              onClick={() => setOpenMenuId(openMenuId === c.id ? null : c.id)}
            >
              <IconMoreHorizontal />
            </button>

            {openMenuId === c.id && (
              <div className={styles.dropdownMenu} ref={menuRef}>
                {hasResults(status) && (
                  <button type="button" className={styles.dropdownItem} onClick={() => handleResults(c.id)}>
                    <IconChart /> View results
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    onClick={() => handleEdit(c.id)}
                    disabled={!allowed}
                    title={allowed ? undefined : 'Email campaigns are currently unavailable'}
                  >
                    <IconEdit /> Edit
                  </button>
                )}
                {(status === 'SCHEDULED' || status === 'BLOCKED') && (
                  <button type="button" className={styles.dropdownItem} onClick={() => handleCancelSchedule(c.id, status)}>
                    <IconClock /> {status === 'BLOCKED' ? 'Back to draft' : 'Cancel schedule'}
                  </button>
                )}
                <button
                  type="button"
                  className={`${styles.dropdownItem} ${styles.deleteItem}`}
                  onClick={() => handleDelete(c.id)}
                  disabled={deletingId === c.id}
                >
                  <IconDelete /> {deletingId === c.id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            )}
          </div>
        );
      },
      meta: { cellClassName: styles.actionsCell },
    },
  ];

  const table = useReactTable({
    data: visibleCampaigns,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getRowId: (row) => String(row.id),
  });

  const totalRows = table.getPrePaginationRowModel().rows.length;
  const pageStart = totalRows === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const pageEnd = Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalRows);
  const getColumnLabel = (column) =>
    typeof column.columnDef.header === 'string' ? column.columnDef.header : '';

  const newButton = (
    <button
      type="button"
      className={styles.primaryButton}
      onClick={handleNewCampaign}
      disabled={!allowed}
      title={allowed ? undefined : 'Email campaigns are currently unavailable'}
    >
      + New Email Campaign
    </button>
  );

  const accessNotice = (
    <CampaignAccessNotice eligibility={eligibility} loading={eligibilityLoading} error={eligibilityError} />
  );

  if (!isLoading && (!campaigns || campaigns.length === 0)) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.headerRow}>
            <div className={styles.left}>
              <h1>Email Campaigns</h1>
              <p className={styles.sub}>
                Use the Email Campaigns tool to send a bulk email to your attendees
              </p>
            </div>
          </div>
          {accessNotice}

          <div className={styles.emptyState}>
            <h2>No Campaigns Found</h2>
            <p>Get started by creating your first email campaign.</p>
            {newButton}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.headerRow}>
          <div className={styles.left}>
            <h1>Email Campaigns</h1>
            <p className={styles.sub}>
              Use the Email Campaigns tool to send a bulk email to your attendees
            </p>
          </div>
          <div className={styles.right}>
            <div className={styles.searchBar}>
              <IconSearch />
              <input
                type="search"
                aria-label="Search campaigns"
                placeholder="Search campaigns"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {newButton}
          </div>
        </div>

        {accessNotice}
        <CampaignSummary />

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const isSortable = header.column.getCanSort();
                    const sortingState = header.column.getIsSorted();
                    const sortIndicator =
                      sortingState === 'asc' ? ' ▲' : sortingState === 'desc' ? ' ▼' : '';
                    const thStyle = COLUMN_WIDTHS[header.column.id];

                    return (
                      <th
                        key={header.id}
                        style={thStyle}
                        onClick={isSortable ? header.column.getToggleSortingHandler() : undefined}
                      >
                        {header.isPlaceholder ? null : (
                          <>
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {isSortable ? sortIndicator : null}
                          </>
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={columns.length} style={{ textAlign: 'center', padding: '2rem' }}>
                    Loading campaigns...
                  </td>
                </tr>
              ) : totalRows === 0 ? (
                <tr>
                  <td colSpan={columns.length} style={{ textAlign: 'center', padding: '2rem' }}>
                    No campaigns match &ldquo;{search}&rdquo;.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => {
                      const cellClassName = cell.column.columnDef.meta?.cellClassName;
                      return (
                        <td key={cell.id} className={cellClassName} data-label={getColumnLabel(cell.column)}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.footer}>
          <div className={styles.rowsPerPage}>
            <span>Rows per page:</span>
            <select
              value={pagination.pageSize}
              onChange={(e) => setPagination({ pageIndex: 0, pageSize: Number(e.target.value) })}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
          <div className={styles.pageInfo}>
            {pageStart}–{pageEnd} of {totalRows}
          </div>
          <div className={styles.paginationActions}>
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              &lt;
            </button>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              &gt;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmailCampaignsListPage;
