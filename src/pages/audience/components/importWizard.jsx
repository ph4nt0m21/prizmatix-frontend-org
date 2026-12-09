import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiDownload, FiFile, FiUploadCloud } from 'react-icons/fi';
import {
  CancelAudienceImportAPI,
  GetAudienceImportAPI,
  PreviewAudienceImportAPI,
  StartAudienceImportAPI,
  UploadAudienceImportAPI,
} from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import TagSelect, { toTagOption } from './tagSelect';
import TagChip from './tagChip';
import ImportStatusChip from './importStatusChip';
import { apiErrorMessage, formatNumber, plural } from '../audienceUtils';
import {
  IMPORT_TARGETS,
  MAX_IMPORT_ROWS,
  checkImportFile,
  downloadErrorReport,
  downloadTemplate,
  formatFileSize,
  initialMapping,
  isRunning,
  mappingProblem,
  sampleValues,
} from '../importUtils';
import styles from '../audience.module.scss';

const POLL_MS = 2000;
const MAX_PROBLEMS_SHOWN = 50;

const STEPS = [
  { id: 'upload', label: 'Upload' },
  { id: 'map', label: 'Match columns' },
  { id: 'preview', label: 'Check' },
  { id: 'import', label: 'Import' },
];

const TARGET_HINTS = {
  TAGS: 'Several tags in one cell can be separated with ; , or |. Tags that don’t exist yet are created.',
  CONSENT:
    'Yes, y, true, 1, subscribed or opted in = subscribed. No, n, false, 0, unsubscribed or opted out = unsubscribed. Anything else = no consent recorded.',
};

export const ConsentExplainer = () => (
  <div className={styles.callout}>
    <strong>Importing doesn&rsquo;t subscribe anyone on its own.</strong> People are only marked as subscribed if
    you match a marketing consent column and their row says yes, so only do that if they agreed to hear from you.
    An import never re-subscribes someone who has unsubscribed or whose emails are blocked, and it never
    replaces details you already have with blanks.
  </div>
);

const Stepper = ({ current }) => {
  const index = STEPS.findIndex((s) => s.id === current);
  return (
    <ol className={styles.stepper} aria-label="Import steps">
      {STEPS.map((s, i) => (
        <li
          key={s.id}
          className={`${i < index ? styles.stepDone : ''} ${i === index ? styles.stepCurrent : ''}`}
          aria-current={i === index ? 'step' : undefined}
        >
          <span className={styles.stepNumber}>{i + 1}</span>
          <span className={styles.stepLabel}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
};

Stepper.propTypes = { current: PropTypes.string.isRequired };

const Stat = ({ label, value, tone = null, hint = null }) => (
  <div className={`${styles.statBox} ${tone ? styles[`stat_${tone}`] : ''}`}>
    <span className={styles.statLabel}>{label}</span>
    <span className={styles.statValue}>{formatNumber(value ?? 0)}</span>
    {hint && <span className={styles.statHint}>{hint}</span>}
  </div>
);

Stat.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.number,
  tone: PropTypes.string,
  hint: PropTypes.string,
};

const stepForImport = (imp) => {
  if (!imp) return 'upload';
  if (imp.status === 'UPLOADED' || imp.status === 'PREVIEWED') return 'map';
  return 'import';
};

/**
 * Upload → match columns → check (a dry run that changes nothing) → import, with progress.
 * `initialImport` resumes an import from the history list.
 */
const ImportWizard = ({ initialImport = null, activeTags, tags, onExit, onDataChanged }) => {
  const [step, setStep] = useState(() => stepForImport(initialImport));
  const [imp, setImp] = useState(initialImport);
  const [mapping, setMapping] = useState(() => initialMapping(initialImport));
  const [applyTags, setApplyTags] = useState(() => {
    const ids = initialImport?.applyTagIds || [];
    return ids
      .map((id) => tags.find((t) => String(t.id) === String(id)))
      .filter((t) => t && !t.archived)
      .map(toTagOption);
  });
  const [preview, setPreview] = useState(null);

  const [busy, setBusy] = useState(null); // 'upload' | 'preview' | 'start' | 'cancel'
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [started, setStarted] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(null);
  const fileInput = useRef(null);

  /* ---------- upload ---------- */
  const handleFile = async (file) => {
    const problem = checkImportFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy('upload');
    setUploadingFile(file);
    setError(null);
    try {
      const res = await UploadAudienceImportAPI(file);
      setImp(res.data);
      setMapping(initialMapping(res.data));
      setStep('map');
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t read that file. Check it’s a CSV saved as UTF-8 and try again.'));
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  /* ---------- mapping ---------- */
  const problem = mappingProblem(mapping);

  const handleCheck = async () => {
    if (problem) {
      setError(problem);
      return;
    }
    setBusy('preview');
    setError(null);
    try {
      const res = await PreviewAudienceImportAPI(imp.id, {
        mapping,
        applyTagIds: applyTags.map((o) => o.value),
      });
      setPreview(res.data);
      setImp((prev) => ({ ...prev, status: 'PREVIEWED', mapping }));
      setStep('preview');
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t check this file. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const handleCancelImport = async () => {
    setBusy('cancel');
    try {
      await CancelAudienceImportAPI(imp.id);
      toast.success('Import cancelled. Nothing was changed.');
      onExit();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'We couldn’t cancel this import.'));
      setBusy(null);
    }
  };

  /* ---------- start + progress ---------- */
  const handleStart = async () => {
    setStarted(true); // stays disabled even if the response is slow; the server ignores repeats anyway
    setBusy('start');
    setError(null);
    try {
      const res = await StartAudienceImportAPI(imp.id);
      setImp(res.data);
      setStep('import');
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t start the import. Please try again.'));
      setStarted(false);
    } finally {
      setBusy(null);
    }
  };

  const status = imp?.status;
  const running = step === 'import' && isRunning(status);
  const notifiedDone = useRef(false);

  useEffect(() => {
    if (!running) return undefined;
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const res = await GetAudienceImportAPI(imp.id);
        if (!cancelled && res.data) setImp(res.data);
      } catch (err) {
        // A missed poll is retried on the next tick; keep the last known progress.
        if (!cancelled) setImp((prev) => ({ ...prev }));
      }
    }, POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [running, imp]);

  useEffect(() => {
    if (step === 'import' && status && !isRunning(status) && !notifiedDone.current) {
      notifiedDone.current = true;
      onDataChanged();
    }
  }, [step, status, onDataChanged]);

  /* ---------- rendering ---------- */
  const renderUpload = () => (
    <>
      <ConsentExplainer />
      <div
        className={`${styles.dropZone} ${dragOver ? styles.dropZoneActive : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (busy) return;
          const file = e.dataTransfer?.files?.[0];
          if (file) handleFile(file);
        }}
      >
        {busy === 'upload' ? (
          <>
            <LoadingSpinner size="medium" />
            <p>
              Uploading and reading {uploadingFile?.name}
              {uploadingFile ? ` (${formatFileSize(uploadingFile.size)})` : ''}…
            </p>
          </>
        ) : (
          <>
            <FiUploadCloud size={32} aria-hidden="true" />
            <p className={styles.dropTitle}>Drag a CSV file here</p>
            <p className={styles.note}>or</p>
            <button type="button" className={styles.primaryButton} onClick={() => fileInput.current?.click()}>
              Choose a CSV file
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              className={styles.visuallyHidden}
              onChange={(e) => handleFile(e.target.files?.[0])}
              aria-label="CSV file to import"
            />
          </>
        )}
      </div>
      {error && (
        <p className={styles.fieldError} role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
      <ul className={styles.ruleList}>
        <li>A CSV file saved as UTF-8, up to 5 MB and {MAX_IMPORT_ROWS.toLocaleString('en-NZ')} rows.</li>
        <li>The first row holds the column names. One column must be the email address.</li>
        <li>
          Not sure about the layout?{' '}
          <button type="button" className={styles.linkButton} onClick={downloadTemplate}>
            <FiDownload aria-hidden="true" /> Download the template
          </button>
        </li>
      </ul>
    </>
  );

  const renderMap = () => {
    const headers = imp?.headers || [];
    const targetSelect = (header, index) => (
      <select
        id={`map-${index}`}
        className={`${styles.input} ${mapping[header] === 'IGNORE' ? styles.ignoredSelect : ''}`}
        value={mapping[header] || 'IGNORE'}
        onChange={(e) => {
          setMapping((prev) => ({ ...prev, [header]: e.target.value }));
          setError(null);
        }}
        aria-label={`Import column “${header}” as`}
        disabled={Boolean(busy)}
      >
        {IMPORT_TARGETS.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </select>
    );
    const samples = (index) => {
      const values = sampleValues(imp, index);
      return values.length ? (
        <span className={styles.sampleValues}>{values.join(' · ')}</span>
      ) : (
        <span className={styles.mutedText}>Empty in the first rows</span>
      );
    };
    const usedHints = [...new Set(Object.values(mapping))].filter((t) => TARGET_HINTS[t]);

    return (
      <>
        <p className={styles.intro}>
          <FiFile aria-hidden="true" /> <strong>{imp?.fileName}</strong>
          {imp?.rowCount != null && <> · {plural(imp.rowCount, 'row')}</>}. Tell us what each column holds. We&rsquo;ve
          guessed where we could.
        </p>

        <div className={styles.tableWrapper}>
          <table className={styles.table} style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Column in your file</th>
                <th>Examples</th>
                <th style={{ width: 220 }}>Import as</th>
              </tr>
            </thead>
            <tbody>
              {headers.map((h, i) => (
                <tr key={h} className={mapping[h] === 'IGNORE' ? styles.dimmed : ''}>
                  <td className={styles.primaryText}>{h}</td>
                  <td>{samples(i)}</td>
                  <td>{targetSelect(h, i)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          {headers.map((h, i) => (
            <div key={h} className={styles.mobileCard}>
              <div>
                <div className={styles.primaryText}>{h}</div>
                <div className={styles.secondaryText}>{samples(i)}</div>
              </div>
              <div className={styles.field} style={{ marginBottom: 0 }}>
                <label htmlFor={`map-m-${i}`}>Import as</label>
                {React.cloneElement(targetSelect(h, i), { id: `map-m-${i}` })}
              </div>
            </div>
          ))}
        </div>

        {usedHints.length > 0 && (
          <ul className={styles.ruleList}>
            {usedHints.map((t) => (
              <li key={t}>
                <strong>{IMPORT_TARGETS.find((x) => x.value === t)?.label}:</strong> {TARGET_HINTS[t]}
              </li>
            ))}
          </ul>
        )}

        <div className={styles.field} style={{ marginTop: 16 }}>
          <label htmlFor="import-apply-tags">Also add these tags to everyone in this file</label>
          <TagSelect
            inputId="import-apply-tags"
            tags={activeTags}
            value={applyTags}
            onChange={setApplyTags}
            placeholder="Optional"
            noOptionsMessage={activeTags.length ? 'No more tags' : 'Create tags in the Tags tab first'}
            isDisabled={Boolean(busy)}
          />
        </div>

        {(error || problem) && (
          <p className={styles.fieldError} role="alert">
            {error || problem}
          </p>
        )}

        <div className={styles.wizardFooter}>
          <button type="button" className={styles.ghostButton} onClick={handleCancelImport} disabled={Boolean(busy)}>
            {busy === 'cancel' ? 'Cancelling…' : 'Cancel import'}
          </button>
          <div className={styles.toolbarSpacer} />
          <button type="button" className={styles.primaryButton} onClick={handleCheck} disabled={Boolean(busy) || Boolean(problem)}>
            {busy === 'preview' ? 'Checking…' : 'Check file'}
          </button>
        </div>
      </>
    );
  };

  const renderPreview = () => {
    const p = preview || {};
    const consent = p.consent || {};
    const problems = p.problems || [];
    const tagsToReuse = p.tagsToReuse || [];
    const tagsToCreate = p.tagsToCreate || [];
    return (
      <>
        <div className={`${styles.callout} ${styles.infoCallout}`}>
          <strong>Nothing has changed yet.</strong> This is what will happen when you start the import.
        </div>

        <h3 className={styles.subheading}>Rows</h3>
        <div className={styles.statGrid}>
          <Stat label="Rows in the file" value={p.totalRows} />
          <Stat label="Ready to import" value={p.validRows} tone="good" />
          <Stat label="New contacts" value={p.newContacts} />
          <Stat label="Already in your audience" value={p.existingContacts} hint="Empty details get filled in" />
          <Stat label="Repeated emails in the file" value={p.duplicateRowsInFile} />
          <Stat label="Rows with problems" value={p.errorRows} tone={p.errorRows ? 'bad' : null} hint="Skipped" />
        </div>

        <h3 className={styles.subheading}>Marketing consent</h3>
        <div className={styles.statGrid}>
          <Stat label="Will be subscribed" value={consent.subscribed} hint="Their row says yes" />
          <Stat label="Will be unsubscribed" value={consent.unsubscribed} hint="Their row says no" />
          <Stat label="No consent recorded" value={consent.notEstablished} />
          <Stat
            label="Left as they are"
            value={consent.protectedSkipped}
            hint="Already unsubscribed or blocked"
          />
        </div>

        <h3 className={styles.subheading}>Tags</h3>
        {tagsToCreate.length || tagsToReuse.length || p.tagAssignments ? (
          <div className={styles.tagPreview}>
            {tagsToCreate.length > 0 && (
              <div>
                <span className={styles.statLabel}>New tags to create</span>
                <div className={styles.chipList}>
                  {tagsToCreate.map((label) => (
                    <TagChip key={label} tag={{ id: `new-${label}`, label, color: null }} />
                  ))}
                </div>
              </div>
            )}
            {tagsToReuse.length > 0 && (
              <div>
                <span className={styles.statLabel}>Existing tags</span>
                <div className={styles.chipList}>
                  {tagsToReuse.map((t) => (
                    <TagChip key={t.id} tag={t} />
                  ))}
                </div>
              </div>
            )}
            <p className={styles.note}>
              {plural(p.tagAssignments ?? 0, 'tag')} will be added to contacts in total.
            </p>
          </div>
        ) : (
          <p className={styles.note}>No tags will be added.</p>
        )}

        {problems.length > 0 && (
          <>
            <h3 className={styles.subheading}>Rows that will be skipped</h3>
            <div className={styles.problemTable}>
              <table className={styles.table} style={{ minWidth: 0 }}>
                <thead>
                  <tr>
                    <th style={{ width: 80 }}>Row</th>
                    <th>Problem</th>
                  </tr>
                </thead>
                <tbody>
                  {problems.slice(0, MAX_PROBLEMS_SHOWN).map((pr) => (
                    <tr key={`${pr.row}-${pr.reason}`}>
                      <td className={styles.numeric}>{pr.row}</td>
                      <td>{pr.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(p.errorRows ?? problems.length) > Math.min(problems.length, MAX_PROBLEMS_SHOWN) && (
              <p className={styles.note}>
                Showing the first {Math.min(problems.length, MAX_PROBLEMS_SHOWN)}. After the import you can download a
                report of every skipped row.
              </p>
            )}
          </>
        )}

        {error && (
          <p className={styles.fieldError} role="alert" style={{ marginTop: 12 }}>
            {error}
          </p>
        )}

        <div className={styles.wizardFooter}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setError(null);
              setStep('map');
            }}
            disabled={started || Boolean(busy)}
          >
            <FiArrowLeft /> Back to columns
          </button>
          <button type="button" className={styles.ghostButton} onClick={handleCancelImport} disabled={started || Boolean(busy)}>
            {busy === 'cancel' ? 'Cancelling…' : 'Cancel import'}
          </button>
          <div className={styles.toolbarSpacer} />
          <button
            type="button"
            className={styles.primaryButton}
            onClick={handleStart}
            disabled={started || Boolean(busy) || !(p.validRows > 0)}
          >
            {busy === 'start' ? 'Starting…' : `Import ${plural(p.validRows ?? 0, 'row')}`}
          </button>
        </div>
      </>
    );
  };

  const renderImport = () => {
    const total = imp?.rowCount || 0;
    const done = Math.min(imp?.processedRows || 0, total || Infinity);
    const pct = total ? Math.round((done / total) * 100) : 0;
    const r = imp?.result;
    return (
      <>
        <div className={styles.importHeader}>
          <div>
            <div className={styles.primaryText}>{imp?.fileName}</div>
            {total > 0 && <div className={styles.secondaryText}>{plural(total, 'row')}</div>}
          </div>
          <ImportStatusChip status={status} />
        </div>

        {running && (
          <div aria-live="polite">
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={status === 'QUEUED' ? undefined : pct}
              aria-label="Import progress"
            >
              <div
                className={`${styles.progressFill} ${status === 'QUEUED' ? styles.progressWaiting : ''}`}
                style={{ width: status === 'QUEUED' ? '100%' : `${pct}%` }}
              />
            </div>
            <p className={styles.note} style={{ marginTop: 8 }}>
              {status === 'QUEUED'
                ? 'Waiting to start. This usually takes a few seconds.'
                : `Processed ${formatNumber(done)} of ${formatNumber(total)} rows (${pct}%).`}{' '}
              You can leave this page; the import carries on and appears in your import history.
            </p>
          </div>
        )}

        {status === 'FAILED' && (
          <div className={styles.errorBox} role="alert">
            <span>
              This import couldn&rsquo;t be finished. Please try again with a new upload, or contact Prizmatix support
              if it keeps happening.
            </span>
          </div>
        )}
        {status === 'CANCELLED' && <p className={styles.note}>This import was cancelled before it started.</p>}

        {r && !running && (
          <>
            <div className={styles.statGrid}>
              <Stat label="New contacts" value={r.created} tone="good" />
              <Stat label="Updated" value={r.updated} />
              <Stat label="Unchanged" value={r.unchanged} />
              <Stat label="Skipped" value={r.skipped} />
              <Stat label="Rows with errors" value={r.errors} tone={r.errors ? 'bad' : null} />
              <Stat label="New tags" value={r.tagsCreated} />
              <Stat label="Tags added" value={r.tagsAssigned} />
            </div>
          </>
        )}

        <div className={styles.wizardFooter}>
          <button type="button" className={styles.secondaryButton} onClick={onExit}>
            <FiArrowLeft /> Import history
          </button>
          <div className={styles.toolbarSpacer} />
          {!running && (r?.errors > 0 || status === 'COMPLETED_WITH_ERRORS') && (
            <button type="button" className={styles.secondaryButton} onClick={() => downloadErrorReport(imp)}>
              <FiDownload /> Download error report
            </button>
          )}
          {!running && (status === 'COMPLETED' || status === 'COMPLETED_WITH_ERRORS') && (
            <Link to="/audience/contacts?source=IMPORT" className={styles.primaryButton} style={{ textDecoration: 'none' }}>
              See contacts from imports
            </Link>
          )}
        </div>
      </>
    );
  };

  return (
    <div className={styles.wizard}>
      <div className={styles.wizardTop}>
        <button type="button" className={styles.ghostButton} onClick={onExit} disabled={Boolean(busy)} style={{ paddingLeft: 0 }}>
          <FiArrowLeft /> All imports
        </button>
        <Stepper current={step} />
      </div>
      {step === 'upload' && renderUpload()}
      {step === 'map' && renderMap()}
      {step === 'preview' && renderPreview()}
      {step === 'import' && renderImport()}
    </div>
  );
};

ImportWizard.propTypes = {
  initialImport: PropTypes.object,
  activeTags: PropTypes.arrayOf(PropTypes.object).isRequired,
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  onExit: PropTypes.func.isRequired,
  onDataChanged: PropTypes.func.isRequired,
};

export default ImportWizard;
