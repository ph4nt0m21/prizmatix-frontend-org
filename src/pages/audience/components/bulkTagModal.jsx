import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'react-toastify';
import { BulkAudienceContactTagsAPI } from '../../../services/allApis';
import Modal from './modal';
import TagSelect from './tagSelect';
import { apiErrorMessage, plural } from '../audienceUtils';
import styles from '../audience.module.scss';

/** Adds or removes tags on the selected contacts in one request. */
const BulkTagModal = ({ mode, contactIds, tags, onClose, onDone }) => {
  const isAdd = mode === 'add';
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleSave = async () => {
    if (!selected.length) {
      setError('Choose at least one tag.');
      return;
    }
    setSaving(true);
    setError(null);
    const tagIds = selected.map((o) => o.value);
    try {
      const res = await BulkAudienceContactTagsAPI({
        contactIds,
        addTagIds: isAdd ? tagIds : [],
        removeTagIds: isAdd ? [] : tagIds,
      });
      const { contacts = contactIds.length, tagsAdded = 0, tagsRemoved = 0 } = res.data || {};
      if (isAdd) {
        toast.success(
          tagsAdded > 0
            ? `Added ${plural(tagsAdded, 'tag')} across ${plural(contacts, 'contact')}.`
            : `Nothing to add: ${contacts === 1 ? 'that contact already has' : `those ${contacts} contacts already have`} these tags.`
        );
      } else {
        toast.success(
          tagsRemoved > 0
            ? `Removed ${plural(tagsRemoved, 'tag')} across ${plural(contacts, 'contact')}.`
            : `Nothing to remove: ${contacts === 1 ? 'that contact doesn’t have' : `those ${contacts} contacts don’t have`} these tags.`
        );
      }
      onDone(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t update those contacts. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const count = plural(contactIds.length, 'contact');

  return (
    <Modal
      title={isAdd ? `Add tags to ${count}` : `Remove tags from ${count}`}
      labelId="bulk-tag-title"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="button"
            className={isAdd ? styles.primaryButton : styles.dangerButton}
            onClick={handleSave}
            disabled={saving || !selected.length}
          >
            {saving ? 'Saving…' : isAdd ? 'Add tags' : 'Remove tags'}
          </button>
        </>
      }
    >
      <div className={styles.field}>
        <label htmlFor="bulk-tags">{isAdd ? 'Tags to add' : 'Tags to remove'}</label>
        <TagSelect
          inputId="bulk-tags"
          tags={tags}
          value={selected}
          onChange={(v) => {
            setSelected(v);
            setError(null);
          }}
          placeholder="Choose tags…"
          noOptionsMessage={tags.length ? 'No more tags' : 'Create tags in the Tags tab first'}
          isDisabled={saving}
        />
      </div>
      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
      <p className={styles.note}>
        {isAdd
          ? 'Contacts that already have a tag keep it as it is. Adding a tag doesn’t change anyone’s marketing consent.'
          : 'The tag comes off these contacts however it was added, including by auto-tagging or an import.'}
      </p>
    </Modal>
  );
};

BulkTagModal.propTypes = {
  mode: PropTypes.oneOf(['add', 'remove']).isRequired,
  contactIds: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.number, PropTypes.string])).isRequired,
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default BulkTagModal;
