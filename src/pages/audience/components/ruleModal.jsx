import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  CreateAudienceTagAPI,
  CreateAutoTagRuleAPI,
  GetEventTicketStructuresAPI,
  UpdateAutoTagRuleAPI,
} from '../../../services/allApis';
import EventCombobox from '../../../components/common/eventCombobox/eventCombobox';
import Modal from './modal';
import TagSelect, { toTagOption } from './tagSelect';
import { apiErrorMessage } from '../audienceUtils';
import styles from '../audience.module.scss';

/**
 * Create or edit an auto-tagging rule. New tag names typed into the picker are kept as
 * pending options and created (via the tag endpoint) just before the rule is saved, so
 * cancelling the dialog doesn't leave stray tags behind.
 */
const RuleModal = ({ rule, events, eventsLoading, tags, reloadTags, onClose, onSaved }) => {
  const isEdit = Boolean(rule);
  const [eventId, setEventId] = useState(rule ? String(rule.eventId) : '');
  const [ticketStructureId, setTicketStructureId] = useState(
    rule?.ticketStructureId != null ? String(rule.ticketStructureId) : ''
  );
  const [selectedTags, setSelectedTags] = useState(() => (rule?.tags || []).map(toTagOption));
  const [enabled, setEnabled] = useState(rule ? Boolean(rule.enabled) : true);

  const [ticketTypes, setTicketTypes] = useState([]);
  const [ticketTypesLoading, setTicketTypesLoading] = useState(false);
  const [ticketTypesError, setTicketTypesError] = useState(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Ticket types follow the chosen event.
  useEffect(() => {
    if (!eventId) {
      setTicketTypes([]);
      return undefined;
    }
    let cancelled = false;
    setTicketTypesLoading(true);
    setTicketTypesError(null);
    GetEventTicketStructuresAPI(eventId)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data.filter((t) => t && t.isDeleted !== true) : [];
        setTicketTypes(list);
      })
      .catch(() => {
        if (!cancelled) setTicketTypesError('We couldn’t load ticket types for this event.');
      })
      .finally(() => {
        if (!cancelled) setTicketTypesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const handleEventChange = (id) => {
    if (id !== eventId) setTicketStructureId('');
    setEventId(id);
    setError(null);
  };

  const handleCreateOption = (text) => {
    const label = text.trim();
    if (!label) return;
    setSelectedTags((prev) => [...prev, { value: `new:${label}`, label, isNew: true }]);
  };

  // Creates any pending new tags and returns the full list of tag ids for the rule.
  const resolveTagIds = async () => {
    const ids = [];
    let createdAny = false;
    for (const option of selectedTags) {
      if (!option.isNew) {
        ids.push(option.value);
        continue;
      }
      try {
        const res = await CreateAudienceTagAPI(option.label);
        ids.push(res.data.id);
        createdAny = true;
      } catch (err) {
        // Someone may have created the same tag meanwhile (409); use theirs if it now exists.
        const fresh = (await reloadTags()) || tags;
        const existing = fresh.find((t) => t.label.toLowerCase() === option.label.toLowerCase());
        if (!existing) throw err;
        ids.push(existing.id);
      }
    }
    if (createdAny) reloadTags();
    return ids;
  };

  const handleSave = async () => {
    if (!eventId) {
      setError('Choose an event.');
      return;
    }
    if (!selectedTags.length) {
      setError('Choose at least one tag.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const tagIds = await resolveTagIds();
      // Remember created tags as real options in case saving the rule fails and is retried.
      setSelectedTags((prev) => prev.map((o, i) => (o.isNew ? { value: tagIds[i], label: o.label } : o)));
      const payload = {
        eventId: Number(eventId),
        ticketStructureId: ticketStructureId ? Number(ticketStructureId) : null,
        tagIds,
        enabled,
      };
      const res = isEdit ? await UpdateAutoTagRuleAPI(rule.id, payload) : await CreateAutoTagRuleAPI(payload);
      onSaved(res.data, { created: !isEdit });
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t save this rule. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit auto-tagging rule' : 'New auto-tagging rule'}
      labelId="rule-modal-title"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className={styles.primaryButton} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save rule' : 'Create rule'}
          </button>
        </>
      }
    >
      <div className={styles.field}>
        <label htmlFor="rule-event">
          When someone buys a ticket to<span className={styles.required}>*</span>
        </label>
        <EventCombobox
          id="rule-event"
          events={events}
          valueId={eventId}
          onChange={handleEventChange}
          loading={eventsLoading}
          disabled={saving}
          placeholder={eventsLoading ? 'Loading events…' : 'Search or select an event'}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="rule-ticket-type">Ticket type</label>
        <select
          id="rule-ticket-type"
          className={styles.input}
          value={ticketStructureId}
          onChange={(e) => setTicketStructureId(e.target.value)}
          disabled={!eventId || ticketTypesLoading || saving}
        >
          <option value="">{ticketTypesLoading ? 'Loading ticket types…' : 'Any ticket type'}</option>
          {ticketTypes.map((t) => (
            <option key={t.id} value={String(t.id)}>
              {t.name || `Ticket type ${t.id}`}
            </option>
          ))}
          {/* Keep a saved choice visible even if the type no longer appears in the list. */}
          {ticketStructureId && !ticketTypes.some((t) => String(t.id) === ticketStructureId) && !ticketTypesLoading && (
            <option value={ticketStructureId}>{rule?.ticketStructureName || 'Saved ticket type'}</option>
          )}
        </select>
        {ticketTypesError && <span className={styles.fieldError}>{ticketTypesError}</span>}
      </div>

      <div className={styles.field}>
        <label htmlFor="rule-tags">
          Add these tags<span className={styles.required}>*</span>
        </label>
        <TagSelect
          inputId="rule-tags"
          tags={tags}
          value={selectedTags}
          onChange={(v) => {
            setSelectedTags(v);
            setError(null);
          }}
          creatable
          onCreate={handleCreateOption}
          placeholder="Pick tags or type a new one…"
          noOptionsMessage="Type a name to create a tag"
          isDisabled={saving}
        />
      </div>

      <label className={styles.switch} style={{ marginBottom: 14 }}>
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} disabled={saving} />
        <span className={styles.switchTrack} />
        Rule is on
      </label>

      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}

      <p className={styles.note}>
        {enabled
          ? 'Saving also tags people who already bought a matching ticket.'
          : 'While the rule is off, nobody is tagged by it.'}
      </p>
    </Modal>
  );
};

RuleModal.propTypes = {
  rule: PropTypes.object,
  events: PropTypes.arrayOf(PropTypes.object).isRequired,
  eventsLoading: PropTypes.bool.isRequired,
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  reloadTags: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};

export default RuleModal;
