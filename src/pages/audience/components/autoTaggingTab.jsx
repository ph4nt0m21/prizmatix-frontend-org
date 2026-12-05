import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'react-toastify';
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import {
  DeleteAutoTagRuleAPI,
  GetAllOrganizationEventsAPI,
  GetAutoTagRulesAPI,
  UpdateAutoTagRuleAPI,
} from '../../../services/allApis';
import { getUserData } from '../../../utils/authUtil';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import ConfirmDialog from './confirmDialog';
import RuleModal from './ruleModal';
import { apiErrorMessage, plural } from '../audienceUtils';
import styles from '../audience.module.scss';

const taggedToast = (rule, verb) => {
  const n = Number(rule?.contactsTagged) || 0;
  toast.success(n > 0 ? `Rule ${verb}. Tagged ${plural(n, 'past buyer')}.` : `Rule ${verb}.`);
};

const AutoTaggingTab = ({ tags, reloadTags, onDataChanged }) => {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);

  const [editing, setEditing] = useState(null); // null = closed, {} = new, rule = edit
  const [toggling, setToggling] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await GetAutoTagRulesAPI();
      setRules(Array.isArray(res.data) ? res.data : []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t load your auto-tagging rules.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  // Same event list the Events page uses; events waiting in the Deleted box are left out.
  useEffect(() => {
    const organizationId = getUserData()?.organizationId;
    if (!organizationId) {
      setEventsLoading(false);
      return;
    }
    GetAllOrganizationEventsAPI(organizationId)
      .then((res) => {
        const list = (Array.isArray(res.data) ? res.data : []).filter((e) => !e.pendingDeletionAt);
        list.sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0));
        setEvents(list);
      })
      .catch(() => toast.error('We couldn’t load your events.'))
      .finally(() => setEventsLoading(false));
  }, []);

  const ruleBody = (rule, overrides = {}) => ({
    eventId: rule.eventId,
    ticketStructureId: rule.ticketStructureId ?? null,
    tagIds: (rule.tags || []).map((t) => t.id),
    enabled: rule.enabled,
    ...overrides,
  });

  const handleToggle = async (rule) => {
    setToggling(rule.id);
    try {
      const res = await UpdateAutoTagRuleAPI(rule.id, ruleBody(rule, { enabled: !rule.enabled }));
      const updated = res.data || { ...rule, enabled: !rule.enabled };
      setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
      if (updated.enabled) taggedToast(updated, 'turned on');
      else toast.success('Rule turned off. Tags already added stay.');
      onDataChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'We couldn’t update this rule.'));
    } finally {
      setToggling(null);
    }
  };

  const handleSaved = (saved, { created }) => {
    setEditing(null);
    taggedToast(saved, created ? 'created' : 'saved');
    loadRules();
    onDataChanged();
  };

  const handleDelete = async () => {
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await DeleteAutoTagRuleAPI(deleting.id);
      toast.success('Rule deleted');
      setDeleting(null);
      setRules((prev) => prev.filter((r) => r.id !== deleting.id));
      onDataChanged({ tags: false });
    } catch (err) {
      setDeleteError(apiErrorMessage(err, 'We couldn’t delete this rule.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const eventName = (rule) =>
    rule.eventName || events.find((e) => String(e.id) === String(rule.eventId))?.name || `Event #${rule.eventId}`;

  const ticketLabel = (rule) =>
    rule.ticketStructureId ? rule.ticketStructureName || 'One ticket type' : 'Any ticket type';

  const tagChips = (rule) => (
    <div className={styles.chipList}>
      {(rule.tags || []).map((t) => (
        <span key={t.id} className={styles.chip}>
          <span>{t.label}</span>
        </span>
      ))}
    </div>
  );

  const toggle = (rule) => (
    <label className={styles.switch} title={rule.enabled ? 'Turn this rule off' : 'Turn this rule on'}>
      <input
        type="checkbox"
        checked={Boolean(rule.enabled)}
        onChange={() => handleToggle(rule)}
        disabled={toggling === rule.id}
        aria-label={`Rule for ${eventName(rule)} is ${rule.enabled ? 'on' : 'off'}`}
      />
      <span className={styles.switchTrack} />
      {rule.enabled ? 'On' : 'Off'}
    </label>
  );

  const actions = (rule) => (
    <div className={styles.rowActions}>
      <button type="button" className={styles.ghostButton} onClick={() => setEditing(rule)}>
        <FiEdit2 /> Edit
      </button>
      <button
        type="button"
        className={`${styles.ghostButton} ${styles.dangerText}`}
        onClick={() => {
          setDeleteError(null);
          setDeleting(rule);
        }}
      >
        <FiTrash2 /> Delete
      </button>
    </div>
  );

  const renderList = () => {
    if (loading && !rules.length) {
      return (
        <div className={styles.loadingRow}>
          <LoadingSpinner size="medium" />
        </div>
      );
    }
    if (error && !rules.length) {
      return (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.secondaryButton} onClick={loadRules}>
            Try again
          </button>
        </div>
      );
    }
    if (!rules.length) {
      return (
        <div className={styles.stateBox}>
          <h3>No rules yet</h3>
          <p>
            For example: everyone who buys a ticket to &ldquo;Signature Social&rdquo; in Wellington gets the tag
            &ldquo;Signature Social &ndash; Wellington&rdquo;.
          </p>
          <button type="button" className={styles.primaryButton} onClick={() => setEditing({})}>
            <FiPlus /> New rule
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
                <th>Event</th>
                <th>Ticket type</th>
                <th>Adds tags</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id}>
                  <td className={`${styles.primaryText} ${rule.enabled ? '' : styles.dimmed}`}>{eventName(rule)}</td>
                  <td className={`${styles.nowrap} ${rule.enabled ? '' : styles.dimmed}`}>{ticketLabel(rule)}</td>
                  <td className={rule.enabled ? '' : styles.dimmed}>{tagChips(rule)}</td>
                  <td className={styles.nowrap}>{toggle(rule)}</td>
                  <td>{actions(rule)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          {rules.map((rule) => (
            <div key={rule.id} className={styles.mobileCard}>
              <div className={styles.mobileCardHeader}>
                <div className={rule.enabled ? '' : styles.dimmed}>
                  <div className={styles.primaryText}>{eventName(rule)}</div>
                  <div className={styles.secondaryText}>{ticketLabel(rule)}</div>
                </div>
                {toggle(rule)}
              </div>
              <div className={rule.enabled ? '' : styles.dimmed}>{tagChips(rule)}</div>
              <div className={styles.mobileActions}>{actions(rule)}</div>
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
          When someone buys a ticket, Prizmatix adds these tags to them. New rules also apply to past buyers.
        </p>
        <button type="button" className={styles.primaryButton} onClick={() => setEditing({})}>
          <FiPlus /> New rule
        </button>
      </div>

      {error && rules.length > 0 && (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
        </div>
      )}

      {renderList()}

      {editing && (
        <RuleModal
          rule={editing.id ? editing : null}
          events={events}
          eventsLoading={eventsLoading}
          tags={tags}
          reloadTags={reloadTags}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this rule?"
          confirmLabel="Delete rule"
          danger
          busy={deleteBusy}
          error={deleteError}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        >
          <p style={{ margin: 0 }}>
            New buyers of {eventName(deleting)} won&rsquo;t be tagged by this rule any more. Tags it has
            already added stay on those contacts.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
};

AutoTaggingTab.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  reloadTags: PropTypes.func.isRequired,
  onDataChanged: PropTypes.func.isRequired,
};

export default AutoTaggingTab;
