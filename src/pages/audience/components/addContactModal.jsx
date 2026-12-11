import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'react-toastify';
import { CreateAudienceContactAPI } from '../../../services/allApis';
import Modal from './modal';
import { apiErrorMessage } from '../audienceUtils';
import styles from '../audience.module.scss';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const AddContactModal = ({ onClose, onAdded }) => {
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '', phone: '', location: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const email = form.email.trim();
    if (!EMAIL_RE.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        email,
        firstName: form.firstName.trim() || null,
        lastName: form.lastName.trim() || null,
        phone: form.phone.trim() || null,
        location: form.location.trim() || null,
        notes: form.notes.trim() || null,
      };
      const res = await CreateAudienceContactAPI(payload);
      toast.success('Contact added');
      onAdded(res.data);
    } catch (err) {
      // 409: the email is already in the audience; the API explains which.
      setError(apiErrorMessage(err, 'We couldn’t add this contact. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Add contact"
      labelId="add-contact-title"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="add-contact-form" className={styles.primaryButton} disabled={saving}>
            {saving ? 'Adding…' : 'Add contact'}
          </button>
        </>
      }
    >
      <form id="add-contact-form" onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor="add-contact-email">
            Email<span className={styles.required}>*</span>
          </label>
          <input
            id="add-contact-email"
            className={styles.input}
            type="email"
            value={form.email}
            onChange={setField('email')}
            autoComplete="off"
            autoFocus
          />
        </div>
        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label htmlFor="add-contact-first">First name</label>
            <input id="add-contact-first" className={styles.input} value={form.firstName} onChange={setField('firstName')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="add-contact-last">Last name</label>
            <input id="add-contact-last" className={styles.input} value={form.lastName} onChange={setField('lastName')} />
          </div>
        </div>
        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label htmlFor="add-contact-phone">Phone</label>
            <input id="add-contact-phone" className={styles.input} type="tel" value={form.phone} onChange={setField('phone')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="add-contact-location">Location</label>
            <input
              id="add-contact-location"
              className={styles.input}
              value={form.location}
              onChange={setField('location')}
              placeholder="e.g. Auckland"
              maxLength={120}
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="add-contact-notes">Notes</label>
          <textarea id="add-contact-notes" className={styles.textarea} value={form.notes} onChange={setField('notes')} />
        </div>
        {error && (
          <p className={styles.fieldError} role="alert">
            {error}
          </p>
        )}
        <p className={styles.note}>
          Adding someone here doesn&rsquo;t subscribe them to marketing emails. Their status starts as
          &ldquo;No consent recorded&rdquo;.
        </p>
      </form>
    </Modal>
  );
};

AddContactModal.propTypes = {
  onClose: PropTypes.func.isRequired,
  onAdded: PropTypes.func.isRequired,
};

export default AddContactModal;
