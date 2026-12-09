import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArchive, FiEdit2, FiPlus, FiRotateCcw, FiTrash2 } from 'react-icons/fi';
import { ArchiveAudienceTagAPI, DeleteAudienceTagAPI, RestoreAudienceTagAPI } from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import ConfirmDialog from './confirmDialog';
import TagChip from './tagChip';
import TagModal from './tagModal';
import { apiErrorMessage, formatDate, plural } from '../audienceUtils';
import styles from '../audience.module.scss';

const TagsTab = ({ tags, tagsLoading, tagsError, reloadTags, onDataChanged }) => {
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, tag = edit
  const [archiving, setArchiving] = useState(null); // tag id being archived/restored

  const [deleting, setDeleting] = useState(null); // tag pending confirmation
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const archivedCount = tags.filter((t) => t.archived).length;
  const visible = showArchived ? tags : tags.filter((t) => !t.archived);

  const handleSaved = () => {
    setEditing(null);
    onDataChanged();
  };

  const handleArchiveToggle = async (tag) => {
    setArchiving(tag.id);
    try {
      if (tag.archived) {
        await RestoreAudienceTagAPI(tag.id);
        toast.success(`“${tag.label}” restored`);
      } else {
        await ArchiveAudienceTagAPI(tag.id);
        toast.success(`“${tag.label}” archived. Contacts keep it.`);
      }
      onDataChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'We couldn’t update that tag.'));
    } finally {
      setArchiving(null);
    }
  };

  const handleDelete = async () => {
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await DeleteAudienceTagAPI(deleting.id);
      toast.success(`Tag “${deleting.label}” deleted`);
      setDeleting(null);
      onDataChanged();
    } catch (err) {
      // 409 TAG_IN_USE (a segment or an unsent campaign uses it): keep the dialog open with the reason.
      setDeleteError(apiErrorMessage(err, 'We couldn’t delete that tag.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const contactsLink = (tag) =>
    tag.contactCount > 0 ? (
      <Link to={`/audience/contacts?tagId=${tag.id}`} className={styles.linkButton}>
        {plural(tag.contactCount, 'contact')}
      </Link>
    ) : (
      <span className={styles.mutedText}>No contacts</span>
    );

  const segmentsText = (tag) =>
    tag.segmentCount > 0 ? (
      <Link to="/audience/segments" className={styles.linkButton}>
        {plural(tag.segmentCount, 'segment')}
      </Link>
    ) : (
      <span className={styles.mutedText}>None</span>
    );

  const tagCell = (tag) => (
    <div className={styles.tagCell}>
      <div className={styles.chipList}>
        <TagChip tag={tag} />
        {tag.archived && <span className={`${styles.badge} ${styles.archivedBadge}`}>Archived</span>}
      </div>
      {tag.description && <div className={styles.secondaryText}>{tag.description}</div>}
    </div>
  );

  const rowActions = (tag) => (
    <div className={styles.rowActions}>
      <button type="button" className={styles.ghostButton} onClick={() => setEditing(tag)} aria-label={`Edit ${tag.label}`}>
        <FiEdit2 /> Edit
      </button>
      <button
        type="button"
        className={styles.ghostButton}
        onClick={() => handleArchiveToggle(tag)}
        disabled={archiving === tag.id}
        aria-label={`${tag.archived ? 'Restore' : 'Archive'} ${tag.label}`}
      >
        {tag.archived ? <FiRotateCcw /> : <FiArchive />} {tag.archived ? 'Restore' : 'Archive'}
      </button>
      <button
        type="button"
        className={`${styles.ghostButton} ${styles.dangerText}`}
        onClick={() => {
          setDeleteError(null);
          setDeleting(tag);
        }}
        aria-label={`Delete ${tag.label}`}
      >
        <FiTrash2 /> Delete
      </button>
    </div>
  );

  const renderList = () => {
    if (tagsLoading) {
      return (
        <div className={styles.loadingRow}>
          <LoadingSpinner size="medium" />
        </div>
      );
    }
    if (tagsError && !tags.length) {
      return (
        <div className={styles.errorBox} role="alert">
          <span>{tagsError}</span>
          <button type="button" className={styles.secondaryButton} onClick={reloadTags}>
            Try again
          </button>
        </div>
      );
    }
    if (!visible.length) {
      return (
        <div className={styles.stateBox}>
          <h3>{tags.length ? 'All your tags are archived' : 'No tags yet'}</h3>
          <p>
            Tags group your contacts, for example &ldquo;Signature Social &ndash; Wellington&rdquo; or
            &ldquo;VIP&rdquo;. Create one, or set up auto-tagging to tag buyers for you.
          </p>
          <button type="button" className={styles.primaryButton} onClick={() => setEditing({})}>
            <FiPlus /> New tag
          </button>
        </div>
      );
    }
    return (
      <>
        <div className={styles.tableWrapper}>
          <table className={styles.table} style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th>Tag</th>
                <th>Contacts</th>
                <th>Used in</th>
                <th>Created</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {visible.map((tag) => (
                <tr key={tag.id} className={tag.archived ? styles.archivedRow : ''}>
                  <td>{tagCell(tag)}</td>
                  <td className={styles.nowrap}>{contactsLink(tag)}</td>
                  <td className={styles.nowrap}>{segmentsText(tag)}</td>
                  <td className={styles.nowrap}>{formatDate(tag.createdAt)}</td>
                  <td>{rowActions(tag)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          {visible.map((tag) => (
            <div key={tag.id} className={`${styles.mobileCard} ${tag.archived ? styles.archivedRow : ''}`}>
              <div className={styles.mobileCardHeader}>
                {tagCell(tag)}
                {contactsLink(tag)}
              </div>
              {tag.segmentCount > 0 && (
                <div className={styles.secondaryText}>Used in {plural(tag.segmentCount, 'segment')}</div>
              )}
              <div className={styles.mobileActions}>{rowActions(tag)}</div>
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
          Archived tags stay on the contacts that have them but can&rsquo;t be added to new rules, segments or
          campaigns.
        </p>
        <label className={styles.checkboxLabel}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived{archivedCount ? ` (${archivedCount})` : ''}
        </label>
        <button type="button" className={styles.primaryButton} onClick={() => setEditing({})}>
          <FiPlus /> New tag
        </button>
      </div>

      {renderList()}

      {editing && <TagModal tag={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={handleSaved} />}

      {deleting && (
        <ConfirmDialog
          title={`Delete “${deleting.label}”?`}
          confirmLabel="Delete tag"
          danger
          busy={deleteBusy}
          error={deleteError}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        >
          <p style={{ margin: 0 }}>
            {deleting.contactCount > 0
              ? `It will be removed from ${plural(deleting.contactCount, 'contact')}. The contacts themselves stay in your audience.`
              : 'No contacts have this tag.'}{' '}
            This can&rsquo;t be undone. To keep the tag on contacts but stop using it, archive it instead.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
};

TagsTab.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  tagsLoading: PropTypes.bool.isRequired,
  tagsError: PropTypes.string,
  reloadTags: PropTypes.func.isRequired,
  onDataChanged: PropTypes.func.isRequired,
};

export default TagsTab;
