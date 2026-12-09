import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'react-toastify';
import { FiCheck } from 'react-icons/fi';
import { CreateAudienceTagAPI, UpdateAudienceTagAPI } from '../../../services/allApis';
import Modal from './modal';
import TagChip from './tagChip';
import { TAG_COLORS, apiErrorMessage } from '../audienceUtils';
import styles from '../audience.module.scss';

const MAX_LABEL = 80;
const MAX_DESCRIPTION = 255;

/** Create or edit a tag: name, colour (from a fixed palette, or none) and description. */
const TagModal = ({ tag = null, onClose, onSaved }) => {
  const isEdit = Boolean(tag);
  const [label, setLabel] = useState(tag?.label || '');
  const [color, setColor] = useState(tag?.color || null);
  const [description, setDescription] = useState(tag?.description || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // A colour saved earlier that isn't in today's palette still shows as an option.
  const palette = color && !TAG_COLORS.some((c) => c.value.toLowerCase() === color.toLowerCase())
    ? [...TAG_COLORS, { value: color, name: 'Current colour' }]
    : TAG_COLORS;

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) {
      setError('Give the tag a name.');
      return;
    }
    setSaving(true);
    setError(null);
    const body = { label: trimmed, color: color || null, description: description.trim() || null };
    try {
      const res = isEdit ? await UpdateAudienceTagAPI(tag.id, body) : await CreateAudienceTagAPI(body);
      toast.success(isEdit ? 'Tag saved' : `Tag “${trimmed}” created`);
      onSaved(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, isEdit ? 'We couldn’t save that tag.' : 'We couldn’t create that tag.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit tag' : 'New tag'}
      labelId="tag-modal-title"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="tag-form" className={styles.primaryButton} disabled={saving || !label.trim()}>
            {saving ? 'Saving…' : isEdit ? 'Save tag' : 'Create tag'}
          </button>
        </>
      }
    >
      <form id="tag-form" onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor="tag-label">
            Name<span className={styles.required}>*</span>
          </label>
          <input
            id="tag-label"
            className={styles.input}
            value={label}
            maxLength={MAX_LABEL}
            onChange={(e) => {
              setLabel(e.target.value);
              setError(null);
            }}
            placeholder="e.g. Signature Social – Wellington"
            autoFocus
          />
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel} id="tag-colour-label">
            Colour
          </span>
          <div className={styles.swatches} role="radiogroup" aria-labelledby="tag-colour-label">
            <button
              type="button"
              role="radio"
              aria-checked={!color}
              className={`${styles.swatch} ${styles.swatchNone} ${!color ? styles.swatchSelected : ''}`}
              onClick={() => setColor(null)}
              title="No colour"
              aria-label="No colour"
            >
              {!color && <FiCheck size={14} />}
            </button>
            {palette.map((c) => {
              const isSelected = color && color.toLowerCase() === c.value.toLowerCase();
              return (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={Boolean(isSelected)}
                  className={`${styles.swatch} ${isSelected ? styles.swatchSelected : ''}`}
                  style={{ background: c.value }}
                  onClick={() => setColor(c.value)}
                  title={c.name}
                  aria-label={c.name}
                >
                  {isSelected && <FiCheck size={14} color="#fff" />}
                </button>
              );
            })}
          </div>
          <div className={styles.note}>
            Preview: <TagChip tag={{ id: 'preview', label: label.trim() || 'Tag name', color }} />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="tag-description">Description</label>
          <textarea
            id="tag-description"
            className={styles.textarea}
            value={description}
            maxLength={MAX_DESCRIPTION}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What this tag is for. Only your team sees this."
          />
        </div>

        {error && (
          <p className={styles.fieldError} role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
};

TagModal.propTypes = {
  tag: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};

export default TagModal;
