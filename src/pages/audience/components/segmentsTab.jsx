import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArchive, FiCopy, FiEdit2, FiPlus, FiRotateCcw, FiTrash2 } from 'react-icons/fi';
import {
  ArchiveAudienceSegmentAPI,
  DeleteAudienceSegmentAPI,
  DuplicateAudienceSegmentAPI,
  GetAudienceSegmentsAPI,
  RestoreAudienceSegmentAPI,
} from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import ConfirmDialog from './confirmDialog';
import SegmentBuilder from './segmentBuilder';
import { apiErrorMessage, formatDate, formatNumber, plural } from '../audienceUtils';
import { useOrganizationEvents } from '../segmentUtils';
import styles from '../audience.module.scss';

const SegmentsTab = ({ tags, activeTags, onDataChanged }) => {
  const [segments, setSegments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const { events, loading: eventsLoading } = useOrganizationEvents();

  const [editing, setEditing] = useState(null); // null = closed, {} = new, segment = edit
  const [working, setWorking] = useState(null); // `${action}-${id}` while a row action runs
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await GetAudienceSegmentsAPI();
      const list = Array.isArray(res.data) ? res.data : [];
      list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      setSegments(list);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t load your segments.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const archivedCount = segments.filter((s) => s.archived).length;
  const visible = showArchived ? segments : segments.filter((s) => !s.archived);

  const runRowAction = async (key, call, success) => {
    setWorking(key);
    try {
      const res = await call();
      toast.success(typeof success === 'function' ? success(res.data) : success);
      load();
      onDataChanged(); // tag "used in segments" counts may change
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Something went wrong. Please try again.'));
    } finally {
      setWorking(null);
    }
  };

  const handleDuplicate = (s) =>
    runRowAction(`dup-${s.id}`, () => DuplicateAudienceSegmentAPI(s.id), (copy) =>
      copy?.name ? `Created “${copy.name}”` : 'Segment duplicated'
    );

  const handleArchiveToggle = (s) =>
    s.archived
      ? runRowAction(`arch-${s.id}`, () => RestoreAudienceSegmentAPI(s.id), `“${s.name}” restored`)
      : runRowAction(`arch-${s.id}`, () => ArchiveAudienceSegmentAPI(s.id), `“${s.name}” archived`);

  const handleSaved = (saved, { created }) => {
    setEditing(null);
    toast.success(created ? `Segment “${saved?.name || ''}” created` : 'Segment saved');
    load();
    onDataChanged();
  };

  const handleDelete = async () => {
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await DeleteAudienceSegmentAPI(deleting.id);
      toast.success(`Segment “${deleting.name}” deleted`);
      setDeleting(null);
      load();
      onDataChanged();
    } catch (err) {
      // 409 SEGMENT_IN_USE: an unsent campaign uses it. Keep the dialog open with the reason.
      setDeleteError(apiErrorMessage(err, 'We couldn’t delete that segment.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const nameCell = (s) => (
    <div className={styles.tagCell}>
      <div className={styles.chipList}>
        <span className={styles.primaryText}>{s.name}</span>
        {s.archived && <span className={`${styles.badge} ${styles.archivedBadge}`}>Archived</span>}
      </div>
      {s.description && <div className={styles.secondaryText}>{s.description}</div>}
    </div>
  );

  const contactsLink = (s) =>
    s.contactCount > 0 ? (
      <Link to={`/audience/contacts?segmentId=${s.id}`} className={styles.linkButton}>
        {plural(s.contactCount, 'contact')}
      </Link>
    ) : (
      <span className={styles.mutedText}>No contacts</span>
    );

  const usedBy = (s) =>
    s.usedByCampaigns > 0 ? plural(s.usedByCampaigns, 'campaign') : <span className={styles.mutedText}>Not used</span>;

  const actions = (s) => (
    <div className={styles.rowActions}>
      <button type="button" className={styles.ghostButton} onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}>
        <FiEdit2 /> Edit
      </button>
      <button
        type="button"
        className={styles.ghostButton}
        onClick={() => handleDuplicate(s)}
        disabled={working === `dup-${s.id}`}
        aria-label={`Duplicate ${s.name}`}
      >
        <FiCopy /> Duplicate
      </button>
      <button
        type="button"
        className={styles.ghostButton}
        onClick={() => handleArchiveToggle(s)}
        disabled={working === `arch-${s.id}`}
        aria-label={`${s.archived ? 'Restore' : 'Archive'} ${s.name}`}
      >
        {s.archived ? <FiRotateCcw /> : <FiArchive />} {s.archived ? 'Restore' : 'Archive'}
      </button>
      <button
        type="button"
        className={`${styles.ghostButton} ${styles.dangerText}`}
        onClick={() => {
          setDeleteError(null);
          setDeleting(s);
        }}
        aria-label={`Delete ${s.name}`}
      >
        <FiTrash2 /> Delete
      </button>
    </div>
  );

  const renderList = () => {
    if (loading && !segments.length) {
      return (
        <div className={styles.loadingRow}>
          <LoadingSpinner size="medium" />
        </div>
      );
    }
    if (error && !segments.length) {
      return (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.secondaryButton} onClick={load}>
            Try again
          </button>
        </div>
      );
    }
    if (!visible.length) {
      return (
        <div className={styles.stateBox}>
          <h3>{segments.length ? 'All your segments are archived' : 'No segments yet'}</h3>
          <p>
            A segment picks contacts by rules, for example &ldquo;tagged VIP and bought a ticket in the last 90
            days&rdquo;. It updates by itself as your audience changes.
          </p>
          <button type="button" className={styles.primaryButton} onClick={() => setEditing({})}>
            <FiPlus /> New segment
          </button>
        </div>
      );
    }
    return (
      <>
        <div className={styles.tableWrapper}>
          <table className={styles.table} style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th>Segment</th>
                <th className={styles.numeric}>Contacts</th>
                <th className={styles.numeric}>Can be emailed</th>
                <th>Used by</th>
                <th>Updated</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr key={s.id} className={s.archived ? styles.archivedRow : ''}>
                  <td>{nameCell(s)}</td>
                  <td className={`${styles.numeric} ${styles.nowrap}`}>{contactsLink(s)}</td>
                  <td className={styles.numeric}>{formatNumber(s.sendableCount)}</td>
                  <td className={styles.nowrap}>{usedBy(s)}</td>
                  <td className={styles.nowrap}>{formatDate(s.updatedAt || s.createdAt)}</td>
                  <td>{actions(s)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          {visible.map((s) => (
            <div key={s.id} className={`${styles.mobileCard} ${s.archived ? styles.archivedRow : ''}`}>
              <div className={styles.mobileCardHeader}>{nameCell(s)}</div>
              <div className={`${styles.mobileStats} ${styles.mobileStatsEven}`}>
                <div className={styles.mobileStat}>
                  <span>Contacts</span>
                  <span>{formatNumber(s.contactCount)}</span>
                </div>
                <div className={styles.mobileStat}>
                  <span>Emailable</span>
                  <span>{formatNumber(s.sendableCount)}</span>
                </div>
                <div className={styles.mobileStat}>
                  <span>Used by</span>
                  <span>{s.usedByCampaigns > 0 ? plural(s.usedByCampaigns, 'campaign') : 'None'}</span>
                </div>
              </div>
              {s.contactCount > 0 && (
                <Link to={`/audience/contacts?segmentId=${s.id}`} className={styles.linkButton}>
                  See contacts
                </Link>
              )}
              <div className={styles.mobileActions}>{actions(s)}</div>
            </div>
          ))}
        </div>
      </>
    );
  };

  return (
    <div>
      <div className={styles.toolbar}>
        <p className={styles.intro} style={{ margin: 0, flex: '1 1 320px' }}>
          Segments pick contacts by rules and stay up to date as people buy tickets or get tagged. Use them to
          filter your contacts or to choose who gets a campaign.
        </p>
        <label className={styles.checkboxLabel}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived{archivedCount ? ` (${archivedCount})` : ''}
        </label>
        <button type="button" className={styles.primaryButton} onClick={() => setEditing({})}>
          <FiPlus /> New segment
        </button>
      </div>

      {error && segments.length > 0 && (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
        </div>
      )}

      {renderList()}

      {editing && (
        <SegmentBuilder
          segment={editing.id ? editing : null}
          tags={tags}
          activeTags={activeTags}
          events={events}
          eventsLoading={eventsLoading}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete “${deleting.name}”?`}
          confirmLabel="Delete segment"
          danger
          busy={deleteBusy}
          error={deleteError}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        >
          <p style={{ margin: 0 }}>
            The segment&rsquo;s rules are deleted. No contacts are removed from your audience. This can&rsquo;t
            be undone.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
};

SegmentsTab.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  activeTags: PropTypes.arrayOf(PropTypes.object).isRequired,
  onDataChanged: PropTypes.func.isRequired,
};

export default SegmentsTab;
