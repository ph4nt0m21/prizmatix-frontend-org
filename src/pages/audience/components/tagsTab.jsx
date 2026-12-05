import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { CreateAudienceTagAPI, UpdateAudienceTagAPI, DeleteAudienceTagAPI } from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import ConfirmDialog from './confirmDialog';
import { apiErrorMessage, formatDate, plural } from '../audienceUtils';
import styles from '../audience.module.scss';

const MAX_LABEL = 80;

const TagsTab = ({ tags, tagsLoading, tagsError, reloadTags, onDataChanged }) => {
  const [newLabel, setNewLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleting, setDeleting] = useState(null); // tag pending confirmation
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    setCreating(true);
    setCreateError(null);
    try {
      await CreateAudienceTagAPI(label);
      setNewLabel('');
      toast.success(`Tag “${label}” created`);
      onDataChanged();
    } catch (err) {
      setCreateError(apiErrorMessage(err, 'We couldn’t create that tag.'));
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (tag) => {
    setEditingId(tag.id);
    setEditLabel(tag.label);
  };

  const handleRename = async (tag) => {
    const label = editLabel.trim();
    if (!label || label === tag.label) {
      setEditingId(null);
      return;
    }
    setSavingEdit(true);
    try {
      await UpdateAudienceTagAPI(tag.id, label);
      toast.success('Tag renamed');
      setEditingId(null);
      onDataChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'We couldn’t rename that tag.'));
    } finally {
      setSavingEdit(false);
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
      // 409 when an unsent campaign still uses the tag: keep the dialog open with the reason.
      setDeleteError(apiErrorMessage(err, 'We couldn’t delete that tag.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const renderEditCell = (tag) => (
    <form
      className={styles.inlineForm}
      style={{ maxWidth: 560 }}
      onSubmit={(e) => {
        e.preventDefault();
        handleRename(tag);
      }}
    >
      <input
        value={editLabel}
        maxLength={MAX_LABEL}
        onChange={(e) => setEditLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setEditingId(null);
        }}
        aria-label="Tag name"
        autoFocus
        disabled={savingEdit}
      />
      <button type="submit" className={styles.primaryButton} disabled={savingEdit || !editLabel.trim()}>
        {savingEdit ? 'Saving…' : 'Save'}
      </button>
      <button type="button" className={styles.secondaryButton} onClick={() => setEditingId(null)} disabled={savingEdit}>
        Cancel
      </button>
    </form>
  );

  const contactsLink = (tag) =>
    tag.contactCount > 0 ? (
      <Link to={`/audience/contacts?tagId=${tag.id}`} className={styles.linkButton}>
        {plural(tag.contactCount, 'contact')}
      </Link>
    ) : (
      <span className={styles.mutedText}>No contacts</span>
    );

  const rowActions = (tag) => (
    <div className={styles.rowActions}>
      <button type="button" className={styles.ghostButton} onClick={() => startEdit(tag)} aria-label={`Rename ${tag.label}`}>
        <FiEdit2 /> Rename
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
    if (!tags.length) {
      return (
        <div className={styles.stateBox}>
          <h3>No tags yet</h3>
          <p>
            Tags group your contacts, for example &ldquo;Signature Social &ndash; Wellington&rdquo; or
            &ldquo;VIP&rdquo;. Create one above, or set up auto-tagging to tag buyers for you.
          </p>
        </div>
      );
    }
    return (
      <>
        <div className={styles.tableWrapper}>
          <table className={styles.table} style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Tag</th>
                <th>Contacts</th>
                <th>Created</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {tags.map((tag) => (
                <tr key={tag.id}>
                  {editingId === tag.id ? (
                    <td colSpan={4}>{renderEditCell(tag)}</td>
                  ) : (
                    <>
                      <td>
                        <span className={styles.chip}>
                          <span>{tag.label}</span>
                        </span>
                      </td>
                      <td className={styles.nowrap}>{contactsLink(tag)}</td>
                      <td className={styles.nowrap}>{formatDate(tag.createdAt)}</td>
                      <td>{rowActions(tag)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          {tags.map((tag) => (
            <div key={tag.id} className={styles.mobileCard}>
              {editingId === tag.id ? (
                renderEditCell(tag)
              ) : (
                <>
                  <div className={styles.mobileCardHeader}>
                    <div>
                      <span className={styles.chip}>
                        <span>{tag.label}</span>
                      </span>
                    </div>
                    {contactsLink(tag)}
                  </div>
                  <div className={styles.mobileActions}>{rowActions(tag)}</div>
                </>
              )}
            </div>
          ))}
        </div>
      </>
    );
  };

  return (
    <div>
      <form className={styles.inlineForm} onSubmit={handleCreate} style={{ marginBottom: createError ? 8 : 16, maxWidth: 560 }}>
        <input
          value={newLabel}
          maxLength={MAX_LABEL}
          onChange={(e) => {
            setNewLabel(e.target.value);
            setCreateError(null);
          }}
          placeholder="New tag name, e.g. Signature Social – Wellington"
          aria-label="New tag name"
          disabled={creating}
        />
        <button type="submit" className={styles.primaryButton} disabled={creating || !newLabel.trim()}>
          {creating ? 'Creating…' : 'Create tag'}
        </button>
      </form>
      {createError && (
        <p className={styles.fieldError} role="alert">
          {createError}
        </p>
      )}

      {renderList()}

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
            This can&rsquo;t be undone.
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
