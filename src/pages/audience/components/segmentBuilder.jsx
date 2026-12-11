import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Select from 'react-select';
import CreatableSelect from 'react-select/creatable';
import { FiPlus, FiX } from 'react-icons/fi';
import {
  CreateAudienceSegmentAPI,
  GetEventTicketStructuresAPI,
  PreviewAudienceSegmentAPI,
  UpdateAudienceSegmentAPI,
} from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import Modal from './modal';
import StatusBadge from './statusBadge';
import SendableBadge from './sendableBadge';
import TagSelect, { selectStyles, toTagOption } from './tagSelect';
import {
  CONTACT_SOURCE_LABELS,
  MARKETING_STATUS_LABELS,
  apiErrorMessage,
  contactName,
  formatNumber,
  plural,
  useDebouncedValue,
} from '../audienceUtils';
import {
  MAX_CONDITIONS,
  SEGMENT_FIELDS,
  conditionProblem,
  describeCondition,
  emptyValueFor,
  eventCities,
  fieldDef,
  fromApiCondition,
  inputFor,
  newCondition,
  toDefinition,
} from '../segmentUtils';
import styles from '../audience.module.scss';

const PREVIEW_DELAY = 600;

const portal = typeof document !== 'undefined' ? document.body : null;
const multiProps = {
  isMulti: true,
  styles: selectStyles,
  menuPortalTarget: portal,
  menuPlacement: 'auto',
  classNamePrefix: 'rs',
};

const SOURCE_OPTIONS = Object.entries(CONTACT_SOURCE_LABELS).map(([value, label]) => ({ value, label }));
const STATUS_OPTIONS = Object.entries(MARKETING_STATUS_LABELS).map(([value, label]) => ({ value, label }));

/**
 * Create or edit a segment: a saved set of conditions that picks contacts. Organisers choose a
 * field, a comparison and a value per row; the preview on the side shows who matches right now.
 */
const SegmentBuilder = ({ segment = null, tags, activeTags, events, eventsLoading, onClose, onSaved }) => {
  const isEdit = Boolean(segment?.id);
  const [name, setName] = useState(segment?.name || '');
  const [description, setDescription] = useState(segment?.description || '');
  const [match, setMatch] = useState(segment?.definition?.match === 'ANY' ? 'ANY' : 'ALL');
  const [conditions, setConditions] = useState(() => {
    const list = (segment?.definition?.conditions || []).map(fromApiCondition);
    return list.length ? list : [newCondition('TAG')];
  });
  const [showProblems, setShowProblems] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Ticket types per event id: array once loaded, 'loading', or 'error'.
  const [ticketTypes, setTicketTypes] = useState({});
  const requestedTypes = useRef(new Set());

  const loadTicketTypes = useCallback((eventIds) => {
    eventIds.forEach((id) => {
      const key = String(id);
      if (requestedTypes.current.has(key)) return;
      requestedTypes.current.add(key);
      setTicketTypes((prev) => ({ ...prev, [key]: 'loading' }));
      GetEventTicketStructuresAPI(id)
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data.filter((t) => t && t.isDeleted !== true) : [];
          setTicketTypes((prev) => ({ ...prev, [key]: list }));
        })
        .catch(() => {
          requestedTypes.current.delete(key);
          setTicketTypes((prev) => ({ ...prev, [key]: 'error' }));
        });
    });
  }, []);

  // A saved ticket-type condition doesn't record which events its types belong to, so load
  // every event's ticket types once and work that out.
  const needsTypeLookup = useMemo(
    () => conditions.some((c) => c.field === 'TICKET_TYPE' && c.value.length && !c.eventIds.length),
    [conditions]
  );
  useEffect(() => {
    if (needsTypeLookup && events.length) loadTicketTypes(events.map((e) => e.id));
  }, [needsTypeLookup, events, loadTicketTypes]);

  useEffect(() => {
    if (!needsTypeLookup) return;
    const owner = new Map();
    Object.entries(ticketTypes).forEach(([eventId, list]) => {
      if (Array.isArray(list)) list.forEach((t) => owner.set(String(t.id), eventId));
    });
    setConditions((prev) =>
      prev.map((c) => {
        if (c.field !== 'TICKET_TYPE' || c.eventIds.length || !c.value.length) return c;
        const ids = [...new Set(c.value.map((id) => owner.get(String(id))).filter(Boolean))];
        return ids.length ? { ...c, eventIds: ids.map(Number) } : c;
      })
    );
  }, [ticketTypes, needsTypeLookup]);

  /* ---------- lookups for labels and the summary ---------- */
  const tagById = useMemo(() => new Map(tags.map((t) => [String(t.id), t])), [tags]);
  const eventById = useMemo(() => new Map(events.map((e) => [String(e.id), e])), [events]);
  const ticketTypeById = useMemo(() => {
    const map = new Map();
    Object.entries(ticketTypes).forEach(([eventId, list]) => {
      if (Array.isArray(list)) list.forEach((t) => map.set(String(t.id), { ...t, eventId }));
    });
    return map;
  }, [ticketTypes]);

  const lookups = useMemo(
    () => ({
      tagName: (id) => tagById.get(String(id))?.label || 'a deleted tag',
      eventName: (id) => eventById.get(String(id))?.name || `event #${id}`,
      ticketTypeName: (id) => {
        const t = ticketTypeById.get(String(id));
        if (!t) return `ticket type #${id}`;
        const ev = eventById.get(String(t.eventId))?.name;
        return ev ? `${t.name} (${ev})` : t.name;
      },
    }),
    [tagById, eventById, ticketTypeById]
  );

  const cities = useMemo(() => eventCities(events), [events]);

  /* ---------- editing ---------- */
  const updateCondition = (key, patch) =>
    setConditions((prev) => prev.map((c) => (c.key === key ? { ...c, ...patch } : c)));

  const changeField = (key, field) => {
    const op = fieldDef(field).operators[0].value;
    updateCondition(key, { field, operator: op, value: emptyValueFor(inputFor(field, op)), eventIds: [] });
  };

  const changeOperator = (c, operator) => {
    const before = inputFor(c.field, c.operator);
    const after = inputFor(c.field, operator);
    updateCondition(c.key, { operator, value: before === after ? c.value : emptyValueFor(after) });
  };

  const addCondition = () => {
    if (conditions.length >= MAX_CONDITIONS) return;
    setConditions((prev) => [...prev, newCondition('TAG')]);
  };

  const removeCondition = (key) => setConditions((prev) => prev.filter((c) => c.key !== key));

  /* ---------- live preview ---------- */
  const definition = useMemo(() => toDefinition(match, conditions), [match, conditions]);
  const definitionKey = JSON.stringify(definition);
  const debouncedKey = useDebouncedValue(definitionKey, PREVIEW_DELAY);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);
  const previewSeq = useRef(0);

  useEffect(() => {
    const def = JSON.parse(debouncedKey);
    const seq = ++previewSeq.current;
    if (!def.conditions.length) {
      setPreview(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }
    setPreviewLoading(true);
    PreviewAudienceSegmentAPI(def)
      .then((res) => {
        if (seq !== previewSeq.current) return;
        setPreview(res.data || null);
        setPreviewError(null);
      })
      .catch((err) => {
        if (seq !== previewSeq.current) return;
        setPreviewError(apiErrorMessage(err, 'We couldn’t work out who matches. Please check the conditions.'));
      })
      .finally(() => {
        if (seq === previewSeq.current) setPreviewLoading(false);
      });
  }, [debouncedKey]);

  const previewStale = debouncedKey !== definitionKey || previewLoading;

  /* ---------- save ---------- */
  const problems = conditions.map(conditionProblem);
  const incomplete = problems.some(Boolean);

  const handleSave = async () => {
    setShowProblems(true);
    if (!name.trim()) {
      setError('Give the segment a name.');
      return;
    }
    if (!conditions.length) {
      setError('Add at least one condition.');
      return;
    }
    if (incomplete) {
      setError('Finish the highlighted conditions first.');
      return;
    }
    setSaving(true);
    setError(null);
    const body = { name: name.trim(), description: description.trim() || null, definition };
    try {
      const res = isEdit ? await UpdateAudienceSegmentAPI(segment.id, body) : await CreateAudienceSegmentAPI(body);
      onSaved(res.data, { created: !isEdit });
    } catch (err) {
      // 400 INVALID_SEGMENT comes with a sentence saying what's wrong.
      setError(apiErrorMessage(err, 'We couldn’t save this segment. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  /* ---------- value inputs ---------- */
  const renderValue = (c, idPrefix) => {
    const input = inputFor(c.field, c.operator);
    const setValue = (value) => updateCondition(c.key, { value });
    switch (input) {
      case 'tags': {
        // Archived tags can't be picked, but a saved one stays visible so it can be removed.
        const selectedArchived = c.value
          .map((id) => tagById.get(String(id)))
          .filter((t) => t && t.archived);
        const value = c.value.map((id) => {
          const t = tagById.get(String(id));
          return t ? toTagOption(t) : { value: id, label: 'Deleted tag' };
        });
        return (
          <TagSelect
            inputId={`${idPrefix}-value`}
            tags={[...activeTags, ...selectedArchived]}
            value={value}
            onChange={(opts) => setValue(opts.map((o) => o.value))}
            placeholder="Choose tags…"
            noOptionsMessage={activeTags.length ? 'No more tags' : 'Create tags in the Tags tab first'}
          />
        );
      }
      case 'events': {
        const options = events.map((e) => ({ value: e.id, label: e.name || `Event #${e.id}` }));
        const value = c.value.map((id) => options.find((o) => String(o.value) === String(id)) || { value: id, label: lookups.eventName(id) });
        return (
          <Select
            {...multiProps}
            inputId={`${idPrefix}-value`}
            options={options}
            value={value}
            onChange={(opts) => setValue((opts || []).map((o) => o.value))}
            placeholder={eventsLoading ? 'Loading events…' : 'Choose events…'}
            isLoading={eventsLoading}
            noOptionsMessage={() => 'No events'}
          />
        );
      }
      case 'ticketTypes': {
        const eventOptions = events.map((e) => ({ value: e.id, label: e.name || `Event #${e.id}` }));
        const eventValue = c.eventIds.map(
          (id) => eventOptions.find((o) => String(o.value) === String(id)) || { value: id, label: lookups.eventName(id) }
        );
        const loadingAny = c.eventIds.some((id) => ticketTypes[String(id)] === 'loading');
        const failed = c.eventIds.some((id) => ticketTypes[String(id)] === 'error');
        const groups = c.eventIds.map((id) => {
          const list = ticketTypes[String(id)];
          return {
            label: lookups.eventName(id),
            options: Array.isArray(list) ? list.map((t) => ({ value: t.id, label: t.name || `Ticket type ${t.id}` })) : [],
          };
        });
        const value = c.value.map((id) => ({ value: id, label: lookups.ticketTypeName(id) }));
        return (
          <div className={styles.stackedInputs}>
            <Select
              {...multiProps}
              inputId={`${idPrefix}-events`}
              aria-label="Events the ticket types belong to"
              options={eventOptions}
              value={eventValue}
              onChange={(opts) => {
                const ids = (opts || []).map((o) => o.value);
                loadTicketTypes(ids);
                // Drop chosen ticket types whose event was removed.
                const keep = c.value.filter((tid) => {
                  const t = ticketTypeById.get(String(tid));
                  return !t || ids.some((id) => String(id) === String(t.eventId));
                });
                updateCondition(c.key, { eventIds: ids, value: keep });
              }}
              placeholder="First choose the events…"
              isLoading={eventsLoading}
              noOptionsMessage={() => 'No events'}
            />
            <Select
              {...multiProps}
              inputId={`${idPrefix}-value`}
              aria-label="Ticket types"
              options={groups}
              value={value}
              onChange={(opts) => setValue((opts || []).map((o) => o.value))}
              placeholder={c.eventIds.length ? 'Then the ticket types…' : 'Ticket types appear once you choose events'}
              isDisabled={!c.eventIds.length}
              isLoading={loadingAny}
              noOptionsMessage={() => (failed ? 'We couldn’t load ticket types' : 'No ticket types')}
            />
          </div>
        );
      }
      case 'cities': {
        const options = cities.map((city) => ({ value: city, label: city }));
        return (
          <CreatableSelect
            {...multiProps}
            inputId={`${idPrefix}-value`}
            options={options}
            value={c.value.map((city) => ({ value: city, label: city }))}
            onChange={(opts) => setValue((opts || []).map((o) => o.value))}
            onCreateOption={(text) => {
              const city = text.trim();
              if (city && !c.value.some((v) => v.toLowerCase() === city.toLowerCase())) setValue([...c.value, city]);
            }}
            formatCreateLabel={(text) => `Use “${text.trim()}”`}
            placeholder="Choose or type a city…"
            noOptionsMessage={() => 'Type a city name'}
          />
        );
      }
      case 'sources':
      case 'statuses': {
        const options = input === 'sources' ? SOURCE_OPTIONS : STATUS_OPTIONS;
        return (
          <Select
            {...multiProps}
            inputId={`${idPrefix}-value`}
            options={options}
            value={options.filter((o) => c.value.includes(o.value))}
            onChange={(opts) => setValue((opts || []).map((o) => o.value))}
            placeholder="Choose…"
          />
        );
      }
      case 'yesno':
        return (
          <select
            id={`${idPrefix}-value`}
            className={styles.input}
            value={c.value ? 'true' : 'false'}
            onChange={(e) => setValue(e.target.value === 'true')}
          >
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        );
      case 'date':
        return (
          <input
            id={`${idPrefix}-value`}
            type="date"
            className={styles.input}
            value={c.value}
            onChange={(e) => setValue(e.target.value)}
          />
        );
      case 'days':
        return (
          <div className={styles.inputWithSuffix}>
            <input
              id={`${idPrefix}-value`}
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              className={styles.input}
              value={c.value}
              onChange={(e) => setValue(e.target.value)}
            />
            <span>days</span>
          </div>
        );
      case 'number':
        return (
          <div className={styles.inputWithSuffix}>
            <input
              id={`${idPrefix}-value`}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              className={styles.input}
              value={c.value}
              onChange={(e) => setValue(e.target.value)}
            />
            <span>orders</span>
          </div>
        );
      default:
        return (
          <input
            id={`${idPrefix}-value`}
            className={styles.input}
            value={c.value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. Auckland"
          />
        );
    }
  };

  const complete = conditions.filter((c, i) => !problems[i]);

  const renderSummary = () => {
    if (!complete.length) {
      return <p className={styles.note}>Add a condition to see who this segment picks.</p>;
    }
    return (
      <>
        {complete.length === 1 ? (
          <p className={styles.summaryLead}>Contacts who {describeCondition(complete[0], lookups)}.</p>
        ) : (
          <>
            <p className={styles.summaryLead}>
              {match === 'ALL' ? 'Contacts who match all of these:' : 'Contacts who match at least one of these:'}
            </p>
            <ul className={styles.summaryList}>
              {complete.map((c) => (
                <li key={c.key}>{describeCondition(c, lookups)}</li>
              ))}
            </ul>
          </>
        )}
        {complete.length < conditions.length && (
          <p className={styles.note}>
            {plural(conditions.length - complete.length, 'condition')} not filled in yet{' '}
            {conditions.length - complete.length === 1 ? 'isn’t' : 'aren’t'} counted.
          </p>
        )}
        <p className={styles.note}>Archived contacts are never included.</p>
      </>
    );
  };

  const renderPreview = () => {
    if (!complete.length) return null;
    if (previewError && !previewStale) {
      return (
        <div className={styles.errorBox} role="alert" style={{ marginBottom: 0 }}>
          <span>{previewError}</span>
        </div>
      );
    }
    if (!preview) {
      return (
        <div className={styles.loadingRow} style={{ padding: '16px 0' }}>
          <LoadingSpinner size="small" />
        </div>
      );
    }
    const sample = preview.sample || [];
    return (
      <div className={previewStale ? styles.previewStale : ''} aria-live="polite">
        <p className={styles.previewCount}>
          <strong>{plural(preview.contactCount ?? 0, 'contact')}</strong>
          <span aria-hidden="true"> · </span>
          <span className={styles.previewSendable}>{formatNumber(preview.sendableCount ?? 0)} can be emailed</span>
        </p>
        {sample.length > 0 ? (
          <>
            <ul className={styles.sampleList}>
              {sample.map((s) => {
                const n = contactName(s);
                return (
                  <li key={s.id || s.email}>
                    <div style={{ minWidth: 0 }}>
                      <div className={n ? styles.primaryText : styles.mutedText}>{n || 'No name'}</div>
                      <div className={styles.secondaryText}>{s.email}</div>
                    </div>
                    <div className={styles.sampleBadges}>
                      <StatusBadge status={s.marketingStatus} />
                      <SendableBadge contact={s} />
                    </div>
                  </li>
                );
              })}
            </ul>
            {(preview.contactCount ?? 0) > sample.length && (
              <p className={styles.note}>Showing {sample.length} examples.</p>
            )}
          </>
        ) : (
          <p className={styles.note}>Nobody matches yet.</p>
        )}
        <p className={styles.note} style={{ marginTop: 8 }}>
          Counts change as people buy tickets, get tagged or unsubscribe.
        </p>
      </div>
    );
  };

  return (
    <Modal
      variant="wide"
      title={isEdit ? 'Edit segment' : 'New segment'}
      labelId="segment-builder-title"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className={styles.primaryButton} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save segment' : 'Create segment'}
          </button>
        </>
      }
    >
      <div className={styles.builderLayout}>
        <div className={styles.builderMain}>
          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label htmlFor="segment-name">
                Name<span className={styles.required}>*</span>
              </label>
              <input
                id="segment-name"
                className={styles.input}
                value={name}
                maxLength={120}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Auckland psytrance fans"
                autoFocus
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="segment-description">Description</label>
              <input
                id="segment-description"
                className={styles.input}
                value={description}
                maxLength={255}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional, only your team sees this"
              />
            </div>
          </div>

          <div className={styles.matchRow}>
            <span>Include contacts who match</span>
            <div className={styles.segmented} role="radiogroup" aria-label="How conditions combine">
              {[
                { value: 'ALL', label: 'ALL' },
                { value: 'ANY', label: 'ANY' },
              ].map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={match === o.value}
                  className={match === o.value ? styles.segmentedActive : ''}
                  onClick={() => setMatch(o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <span>of these conditions</span>
          </div>

          <ol className={styles.conditionList}>
            {conditions.map((c, i) => {
              const def = fieldDef(c.field);
              const idPrefix = `cond-${c.key}`;
              const problem = showProblems ? problems[i] : null;
              return (
                <li key={c.key}>
                  {i > 0 && <div className={styles.conditionJoin}>{match === 'ALL' ? 'and' : 'or'}</div>}
                  <div className={`${styles.conditionRow} ${problem ? styles.conditionInvalid : ''}`}>
                    <div className={styles.conditionField}>
                      <select
                        id={`${idPrefix}-field`}
                        className={styles.input}
                        value={c.field}
                        onChange={(e) => changeField(c.key, e.target.value)}
                        aria-label={`Condition ${i + 1}: what to check`}
                      >
                        {SEGMENT_FIELDS.map((f) => (
                          <option key={f.field} value={f.field}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.conditionOperator}>
                      {def.operators.length > 1 ? (
                        <select
                          id={`${idPrefix}-operator`}
                          className={styles.input}
                          value={c.operator}
                          onChange={(e) => changeOperator(c, e.target.value)}
                          aria-label={`Condition ${i + 1}: how to compare`}
                        >
                          {def.operators.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={styles.operatorText}>{def.operators[0].label}</span>
                      )}
                    </div>
                    <div className={styles.conditionValue}>{renderValue(c, idPrefix)}</div>
                    <button
                      type="button"
                      className={styles.conditionRemove}
                      onClick={() => removeCondition(c.key)}
                      aria-label={`Remove condition ${i + 1}`}
                      title="Remove this condition"
                    >
                      <FiX size={16} />
                    </button>
                    {problem && <p className={styles.conditionProblem}>{problem}</p>}
                  </div>
                </li>
              );
            })}
          </ol>

          <button
            type="button"
            className={styles.secondaryButton}
            onClick={addCondition}
            disabled={conditions.length >= MAX_CONDITIONS}
          >
            <FiPlus /> Add condition
          </button>
          {conditions.length >= MAX_CONDITIONS && (
            <p className={styles.note} style={{ marginTop: 6 }}>
              A segment can have up to {MAX_CONDITIONS} conditions.
            </p>
          )}

          {error && (
            <p className={styles.fieldError} role="alert" style={{ marginTop: 12 }}>
              {error}
            </p>
          )}
        </div>

        <aside className={styles.builderSide} aria-label="Who this segment picks">
          <div className={styles.sidePanel}>
            <h3>In plain words</h3>
            {renderSummary()}
          </div>
          <div className={styles.sidePanel}>
            <h3>Who matches right now</h3>
            {renderPreview()}
            {!complete.length && <p className={styles.note}>The count appears once a condition is filled in.</p>}
          </div>
        </aside>
      </div>
    </Modal>
  );
};

SegmentBuilder.propTypes = {
  segment: PropTypes.object,
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  activeTags: PropTypes.arrayOf(PropTypes.object).isRequired,
  events: PropTypes.arrayOf(PropTypes.object).isRequired,
  eventsLoading: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};

export default SegmentBuilder;
