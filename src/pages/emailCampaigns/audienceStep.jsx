import React, { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Select from 'react-select';
import { PreviewEmailCampaignAudienceAPI } from '../../services/allApis';
import {
  apiErrorMessage,
  audienceHasInclude,
  EXCLUSION_EXPLANATIONS,
  exclusionPhrase,
  fmtNum,
  formatNzDate,
  plural,
  totalExcluded,
} from './campaignV1Utils';
import styles from './campaignV1.module.scss';

const SELECT_STYLES = {
  control: (base, state) => ({
    ...base,
    minHeight: 44,
    borderRadius: 8,
    borderColor: state.isFocused ? '#7c3aed' : '#d1d5db',
    boxShadow: state.isFocused ? '0 0 0 3px #ede9fe' : 'none',
    backgroundColor: state.isDisabled ? '#f3f4f6' : '#fff',
    '&:hover': { borderColor: '#7c3aed' },
  }),
  multiValue: (base) => ({ ...base, backgroundColor: '#ede9fe', borderRadius: 4 }),
  multiValueLabel: (base) => ({ ...base, color: '#4c1d95' }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected ? '#7c3aed' : state.isFocused ? '#f5f3ff' : '#fff',
    color: state.isSelected ? '#fff' : '#111827',
  }),
  menu: (base) => ({ ...base, zIndex: 20 }),
};

/**
 * Live estimate of who an audience reaches. Debounced so several quick changes make one
 * request; answers to older requests are dropped.
 */
export const useAudiencePreview = (audience, enabled = true) => {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify(audience);
  const hasInclude = audienceHasInclude(audience);

  useEffect(() => {
    if (!enabled || !hasInclude) {
      setPreview(null);
      setError(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await PreviewEmailCampaignAudienceAPI(JSON.parse(key));
        if (!cancelled) {
          setPreview(res.data || null);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setPreview(null);
          setError(apiErrorMessage(err, "We couldn't work out the audience right now."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, enabled, hasInclude, nonce]);

  return { preview, loading, error, refresh: () => setNonce((n) => n + 1) };
};

/** "2,000 selected · 1,800 can be emailed" plus the reasons, in words. */
export const AudienceEstimate = ({ preview, loading, error, hasInclude, showSummary = true }) => {
  if (!hasInclude) {
    return (
      <div className={styles.estimate}>
        <p className={styles.estimateEmpty}>Choose who to include to see how many people this reaches.</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className={styles.estimate}>
        <p className={styles.errorText}>{error}</p>
      </div>
    );
  }
  if (!preview) {
    return (
      <div className={styles.estimate} aria-busy="true">
        <p className={styles.estimateEmpty}>Counting&hellip;</p>
      </div>
    );
  }
  const excludedCount = totalExcluded(preview.excluded);
  const reasons = Object.keys(EXCLUSION_EXPLANATIONS).filter((k) => Number(preview.excluded?.[k]) > 0);
  return (
    <div className={`${styles.estimate} ${loading ? styles.estimateStale : ''}`} aria-live="polite">
      {showSummary && preview.summary && (
        <p className={styles.estimateSummary}>
          <span className={styles.estimateLabel}>Who:</span> {preview.summary}
        </p>
      )}
      <p className={styles.estimateCounts}>
        <strong>{fmtNum(preview.selected)}</strong> selected <span aria-hidden="true">&middot;</span>{' '}
        <strong>{fmtNum(preview.sendable)}</strong> can be emailed
      </p>
      {excludedCount > 0 ? (
        <>
          <p className={styles.estimateExcluded}>
            {fmtNum(excludedCount)} {plural(excludedCount, "person can't", "people can't")} be emailed:{' '}
            {exclusionPhrase(preview.excluded)}.
          </p>
          <details className={styles.estimateDetails}>
            <summary>What these mean</summary>
            <dl>
              {reasons.map((k) => (
                <React.Fragment key={k}>
                  <dt>{exclusionPhrase({ [k]: preview.excluded[k] })}</dt>
                  <dd>{EXCLUSION_EXPLANATIONS[k]}</dd>
                </React.Fragment>
              ))}
            </dl>
          </details>
        </>
      ) : (
        <p className={styles.estimateExcluded}>Everyone selected can be emailed.</p>
      )}
      <p className={styles.estimateNote}>
        This is an estimate. The final list is worked out again when the campaign is sent, so the
        numbers can change.
      </p>
    </div>
  );
};

const PickerRow = ({ id, label, options, value, onChange, disabled, placeholder, emptyText }) => (
  <div className={styles.pickerRow}>
    <label htmlFor={id}>{label}</label>
    <Select
      inputId={id}
      isMulti
      options={options}
      value={options.filter((o) => value.includes(o.value))}
      onChange={(s) => onChange((s || []).map((o) => o.value))}
      formatOptionLabel={(o, { context }) => (context === 'menu' && o.hint ? `${o.label} (${o.hint})` : o.label)}
      placeholder={placeholder}
      noOptionsMessage={() => emptyText}
      isDisabled={disabled}
      styles={SELECT_STYLES}
      classNamePrefix="campaignSelect"
    />
  </div>
);

const AudienceStep = ({
  audience,
  onChange,
  disabled,
  events,
  tags,
  segments,
  imports,
  loadErrors,
  previewState,
  frozenText = null,
}) => {
  const inc = audience.include;
  const exc = audience.exclude;

  const setInclude = (key, value) => onChange({ ...audience, include: { ...inc, [key]: value } });
  const setExclude = (key, value) => onChange({ ...audience, exclude: { ...exc, [key]: value } });

  const eventOptions = useMemo(
    () => events.map((e) => ({ value: Number(e.id), label: e.name || `Event ${e.id}` })),
    [events]
  );

  // Archived tags and segments are hidden from pickers, unless this campaign already uses them.
  const usedTagIds = useMemo(() => new Set([...inc.tagIds, ...exc.tagIds]), [inc.tagIds, exc.tagIds]);
  const tagOptions = useMemo(
    () =>
      [...tags]
        .filter((t) => !t.archived || usedTagIds.has(Number(t.id)))
        .sort((a, b) => String(a.label).localeCompare(String(b.label)))
        .map((t) => ({
          value: Number(t.id),
          label: t.archived ? `${t.label} (archived)` : t.label,
          hint: t.contactCount != null ? `${fmtNum(t.contactCount)} ${plural(t.contactCount, 'contact', 'contacts')}` : null,
        })),
    [tags, usedTagIds]
  );

  const usedSegmentIds = useMemo(
    () => new Set([...inc.segmentIds, ...exc.segmentIds]),
    [inc.segmentIds, exc.segmentIds]
  );
  const segmentOptions = useMemo(
    () =>
      segments
        .filter((s) => !s.archived || usedSegmentIds.has(Number(s.id)))
        .map((s) => ({
          value: Number(s.id),
          label: s.archived ? `${s.name} (archived)` : s.name,
          hint:
            s.sendableCount != null
              ? `${fmtNum(s.sendableCount)} of ${fmtNum(s.contactCount)} can be emailed`
              : null,
        })),
    [segments, usedSegmentIds]
  );

  const importOptions = useMemo(
    () =>
      imports
        .filter(
          (i) =>
            ['COMPLETED', 'COMPLETED_WITH_ERRORS'].includes(i.status) || inc.importIds.includes(Number(i.id))
        )
        .map((i) => ({
          value: Number(i.id),
          label: `${i.fileName || `Import ${i.id}`}${i.createdAt ? ` · ${formatNzDate(i.createdAt)}` : ''}`,
          hint: i.result ? `${fmtNum((i.result.created || 0) + (i.result.updated || 0))} contacts` : null,
        })),
    [imports, inc.importIds]
  );

  return (
    <div className={styles.audienceLayout}>
      <div className={styles.audienceForm}>
        {/* Small screens: the full estimate sits below the form, so keep the count in view. */}
        {!frozenText && audienceHasInclude(audience) && previewState.preview && (
          <p className={styles.stickyCount} aria-hidden="true">
            <strong>{fmtNum(previewState.preview.selected)}</strong> selected &middot;{' '}
            <strong>{fmtNum(previewState.preview.sendable)}</strong> can be emailed
            {previewState.loading ? ' \u2026' : ''}
          </p>
        )}
        <fieldset className={styles.audienceBox} disabled={disabled}>
          <legend>Include</legend>
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              checked={inc.allContacts}
              onChange={(e) => setInclude('allContacts', e.target.checked)}
              disabled={disabled}
            />
            <span>
              <strong>Everyone in your audience</strong>
              <small>All your contacts. People who can&apos;t be emailed are still left out.</small>
            </span>
          </label>

          {!inc.allContacts && (
            <>
              <p className={styles.boxHint}>Or choose people who:</p>
              <PickerRow
                id="include-events"
                label="Bought tickets to"
                options={eventOptions}
                value={inc.eventIds}
                onChange={(v) => setInclude('eventIds', v)}
                disabled={disabled}
                placeholder="Choose events"
                emptyText="No events"
              />
              <PickerRow
                id="include-tags"
                label="Are tagged"
                options={tagOptions}
                value={inc.tagIds}
                onChange={(v) => setInclude('tagIds', v)}
                disabled={disabled}
                placeholder="Choose tags"
                emptyText="No tags yet"
              />
              <PickerRow
                id="include-segments"
                label="Are in these segments"
                options={segmentOptions}
                value={inc.segmentIds}
                onChange={(v) => setInclude('segmentIds', v)}
                disabled={disabled}
                placeholder="Choose segments"
                emptyText="No segments yet"
              />
              <PickerRow
                id="include-imports"
                label="Came from these imports"
                options={importOptions}
                value={inc.importIds}
                onChange={(v) => setInclude('importIds', v)}
                disabled={disabled}
                placeholder="Choose imports"
                emptyText="No finished imports"
              />
              <p className={styles.boxNote}>
                Someone who matches more than one of these gets the email once.
              </p>
            </>
          )}
        </fieldset>

        <fieldset className={styles.audienceBox} disabled={disabled}>
          <legend>Leave out</legend>
          <p className={styles.boxHint}>Leave out anyone who:</p>
          <PickerRow
            id="exclude-events"
            label="Bought tickets to"
            options={eventOptions}
            value={exc.eventIds}
            onChange={(v) => setExclude('eventIds', v)}
            disabled={disabled}
            placeholder="Choose events"
            emptyText="No events"
          />
          <PickerRow
            id="exclude-tags"
            label="Is tagged"
            options={tagOptions}
            value={exc.tagIds}
            onChange={(v) => setExclude('tagIds', v)}
            disabled={disabled}
            placeholder="Choose tags"
            emptyText="No tags yet"
          />
          <PickerRow
            id="exclude-segments"
            label="Is in these segments"
            options={segmentOptions}
            value={exc.segmentIds}
            onChange={(v) => setExclude('segmentIds', v)}
            disabled={disabled}
            placeholder="Choose segments"
            emptyText="No segments yet"
          />
        </fieldset>

        {loadErrors.length > 0 && (
          <p className={styles.errorText}>{loadErrors.join(' ')}</p>
        )}
        <p className={styles.boxNote}>
          Manage tags and segments in{' '}
          <RouterLink to="/audience/tags">Audience</RouterLink>. People who unsubscribed or can&apos;t be
          emailed are always left out, and every email has an unsubscribe link.
        </p>
      </div>

      <aside className={styles.audienceAside} aria-label="Audience estimate">
        <h3>Who this reaches</h3>
        {frozenText ? (
          <p className={styles.estimateExcluded}>{frozenText}</p>
        ) : (
          <AudienceEstimate {...previewState} hasInclude={audienceHasInclude(audience)} />
        )}
      </aside>
    </div>
  );
};

export default AudienceStep;
