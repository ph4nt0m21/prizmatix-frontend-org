import React, { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'react-toastify';
import {
  GetAudienceContactAPI,
  UpdateAudienceContactAPI,
  ArchiveAudienceContactAPI,
  RestoreAudienceContactAPI,
  UnsubscribeAudienceContactAPI,
  AddAudienceContactTagsAPI,
  RemoveAudienceContactTagAPI,
} from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import Modal from './modal';
import ConfirmDialog from './confirmDialog';
import StatusBadge from './statusBadge';
import TagSelect from './tagSelect';
import {
  MARKETING_STATUS_HINTS,
  apiErrorMessage,
  contactName,
  formatDate,
  formatMoney,
  isAutoTag,
  plural,
  sourceLabel,
} from '../audienceUtils';
import styles from '../audience.module.scss';

const EDITABLE = ['firstName', 'lastName', 'phone', 'notes'];
const toForm = (c) => Object.fromEntries(EDITABLE.map((k) => [k, c?.[k] ?? '']));

/** Side panel for one contact: details, tags, purchases, archive and unsubscribe. */
const ContactDetailModal = ({ contactId, tags, onClose, onChanged }) => {
  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState(toForm(null));
  const [busy, setBusy] = useState(null); // which action is running
  const [tagsToAdd, setTagsToAdd] = useState([]);
  const [confirmUnsubscribe, setConfirmUnsubscribe] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await GetAudienceContactAPI(contactId);
      setContact(res.data);
      setForm(toForm(res.data));
      setLoadError(null);
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'We couldn’t load this contact.'));
    } finally {
      setLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = contact && EDITABLE.some((k) => (form[k] ?? '') !== (contact[k] ?? ''));

  // Every endpoint here answers with the updated ContactDetail.
  const run = async (key, call, successMessage, { resetForm = false } = {}) => {
    setBusy(key);
    try {
      const res = await call();
      if (res?.data) {
        setContact(res.data);
        if (resetForm) setForm(toForm(res.data));
      }
      if (successMessage) toast.success(successMessage);
      onChanged();
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Something went wrong. Please try again.'));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleSave = () => {
    const payload = Object.fromEntries(EDITABLE.map((k) => [k, (form[k] || '').trim() || null]));
    run('save', () => UpdateAudienceContactAPI(contactId, payload), 'Contact saved', { resetForm: true });
  };

  const handleAddTags = async () => {
    const ok = await run(
      'addTags',
      () => AddAudienceContactTagsAPI(contactId, tagsToAdd.map((o) => o.value)),
      tagsToAdd.length === 1 ? 'Tag added' : 'Tags added'
    );
    if (ok) setTagsToAdd([]);
  };

  const handleRemoveTag = (tag) =>
    run(`removeTag-${tag.id}`, () => RemoveAudienceContactTagAPI(contactId, tag.id), `Removed “${tag.label}”`);

  const handleArchiveToggle = () =>
    contact.archived
      ? run('archive', () => RestoreAudienceContactAPI(contactId), 'Contact restored')
      : run('archive', () => ArchiveAudienceContactAPI(contactId), 'Contact archived');

  const handleUnsubscribe = async () => {
    const ok = await run('unsubscribe', () => UnsubscribeAudienceContactAPI(contactId), 'Marked as unsubscribed');
    if (ok) setConfirmUnsubscribe(false);
  };

  const availableTags = useMemo(() => {
    const onContact = new Set((contact?.tags || []).map((t) => t.id));
    return tags.filter((t) => !onContact.has(t.id));
  }, [tags, contact]);

  const name = contactName(contact);
  const status = contact?.marketingStatus;
  const canUnsubscribe = status === 'NOT_ESTABLISHED' || status === 'SUBSCRIBED';
  const purchases = contact?.purchases || [];

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const renderBody = () => {
    if (loading && !contact) {
      return (
        <div className={styles.loadingRow}>
          <LoadingSpinner size="medium" />
        </div>
      );
    }
    if (loadError && !contact) {
      return (
        <div className={styles.errorBox} role="alert">
          <span>{loadError}</span>
          <button type="button" className={styles.secondaryButton} onClick={load}>
            Try again
          </button>
        </div>
      );
    }

    return (
      <>
        {contact.archived && (
          <div className={`${styles.callout} ${styles.warningCallout}`}>
            This contact is archived, so they&rsquo;re hidden from your contact list. Restore them to bring
            them back.
          </div>
        )}

        <section className={styles.section}>
          <h3>Marketing emails</h3>
          <div className={styles.statusRow}>
            <StatusBadge status={status} />
            {status === 'UNSUBSCRIBED' && contact.unsubscribedAt && (
              <span className={styles.note}>since {formatDate(contact.unsubscribedAt)}</span>
            )}
          </div>
          <p className={styles.note}>{MARKETING_STATUS_HINTS[status] || ''}</p>
          {canUnsubscribe && (
            <button
              type="button"
              className={`${styles.ghostButton} ${styles.dangerText}`}
              style={{ marginTop: 8, paddingLeft: 0 }}
              onClick={() => setConfirmUnsubscribe(true)}
              disabled={Boolean(busy)}
            >
              Mark as unsubscribed
            </button>
          )}
        </section>

        <section className={styles.section}>
          <h3>Details</h3>
          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label htmlFor="contact-first-name">First name</label>
              <input id="contact-first-name" className={styles.input} value={form.firstName} onChange={setField('firstName')} />
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-last-name">Last name</label>
              <input id="contact-last-name" className={styles.input} value={form.lastName} onChange={setField('lastName')} />
            </div>
          </div>
          <div className={styles.field}>
            <label htmlFor="contact-phone">Phone</label>
            <input id="contact-phone" className={styles.input} type="tel" value={form.phone} onChange={setField('phone')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="contact-notes">Notes</label>
            <textarea
              id="contact-notes"
              className={styles.textarea}
              value={form.notes}
              onChange={setField('notes')}
              placeholder="Only your team can see these notes"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <dl className={styles.detailMeta}>
              <dt>Source</dt>
              <dd>{sourceLabel(contact.source)}</dd>
              <dt>Added</dt>
              <dd>{formatDate(contact.createdAt)}</dd>
            </dl>
            <div style={{ display: 'flex', gap: 8 }}>
              {dirty && (
                <button type="button" className={styles.secondaryButton} onClick={() => setForm(toForm(contact))} disabled={Boolean(busy)}>
                  Discard
                </button>
              )}
              <button type="button" className={styles.primaryButton} onClick={handleSave} disabled={!dirty || Boolean(busy)}>
                {busy === 'save' ? 'Saving…' : 'Save details'}
              </button>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h3>Tags</h3>
          {contact.tags?.length ? (
            <div className={styles.chipList}>
              {contact.tags.map((tag) => (
                <span key={tag.id} className={styles.chip} title={isAutoTag(tag) ? 'Added automatically by an auto-tagging rule' : undefined}>
                  <span>{tag.label}</span>
                  {isAutoTag(tag) && <span className={styles.autoMarker}>auto</span>}
                  <button
                    type="button"
                    className={styles.chipRemove}
                    onClick={() => handleRemoveTag(tag)}
                    disabled={Boolean(busy)}
                    aria-label={`Remove tag ${tag.label}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className={styles.note}>No tags yet.</p>
          )}
          <div className={styles.tagPickerRow}>
            <TagSelect
              inputId="contact-add-tags"
              tags={availableTags}
              value={tagsToAdd}
              onChange={setTagsToAdd}
              placeholder="Add tags…"
              noOptionsMessage={tags.length ? 'No more tags to add' : 'Create tags in the Tags tab first'}
              isDisabled={Boolean(busy)}
            />
            <button type="button" className={styles.secondaryButton} onClick={handleAddTags} disabled={!tagsToAdd.length || Boolean(busy)}>
              {busy === 'addTags' ? 'Adding…' : 'Add'}
            </button>
          </div>
        </section>

        <section className={styles.section}>
          <h3>Purchases</h3>
          {purchases.length ? (
            <ul className={styles.purchaseList}>
              {purchases.map((p) => (
                <li key={p.orderId}>
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.primaryText}>{p.eventName || 'Event'}</div>
                    <div className={styles.purchaseMeta}>
                      {formatDate(p.purchasedAt)} · {plural(p.ticketCount ?? 0, 'ticket')} · Order #{p.orderId}
                    </div>
                  </div>
                  <div className={styles.purchaseTotal}>{formatMoney(p.total)}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.note}>No purchases yet.</p>
          )}
        </section>
      </>
    );
  };

  return (
    <>
      <Modal
        variant="drawer"
        labelId="contact-detail-title"
        title={contact ? name || contact.email : 'Contact'}
        subtitle={contact && name ? contact.email : null}
        onClose={onClose}
        busy={busy === 'save'}
        escapeDisabled={confirmUnsubscribe}
        footer={
          contact && (
            <>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={handleArchiveToggle}
                disabled={Boolean(busy)}
                style={{ marginRight: 'auto' }}
              >
                {busy === 'archive' ? 'Working…' : contact.archived ? 'Restore contact' : 'Archive contact'}
              </button>
              <button type="button" className={styles.secondaryButton} onClick={onClose}>
                Close
              </button>
            </>
          )
        }
      >
        {renderBody()}
      </Modal>

      {confirmUnsubscribe && (
        <ConfirmDialog
          title="Mark as unsubscribed?"
          confirmLabel="Mark as unsubscribed"
          danger
          busy={busy === 'unsubscribe'}
          onConfirm={handleUnsubscribe}
          onCancel={() => setConfirmUnsubscribe(false)}
        >
          <p style={{ margin: 0 }}>
            {contact?.email} won&rsquo;t receive any more campaign emails from you.{' '}
            <strong>This can&rsquo;t be undone from the console.</strong> Use this when someone asks you
            directly to stop emailing them.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
};

ContactDetailModal.propTypes = {
  contactId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  onClose: PropTypes.func.isRequired,
  onChanged: PropTypes.func.isRequired,
};

export default ContactDetailModal;
