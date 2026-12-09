import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiDownload, FiPlus } from 'react-icons/fi';
import { CancelAudienceImportAPI, GetAudienceImportAPI, GetAudienceImportsAPI } from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import ConfirmDialog from './confirmDialog';
import ImportStatusChip from './importStatusChip';
import ImportWizard from './importWizard';
import { apiErrorMessage, formatDateTime, formatNumber } from '../audienceUtils';
import { downloadErrorReport, downloadTemplate, isNotStarted } from '../importUtils';
import styles from '../audience.module.scss';

const resultSummary = (imp) => {
  const r = imp.result;
  if (!r) return null;
  const parts = [`${formatNumber(r.created)} new`, `${formatNumber(r.updated)} updated`];
  if (r.errors) parts.push(`${formatNumber(r.errors)} with errors`);
  return parts.join(' · ');
};

/** CSV imports: a history list, and the upload → match → check → import flow. */
const ImportsTab = ({ tags, activeTags, onDataChanged }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const openParam = searchParams.get('import'); // 'new' or an import id

  const [imports, setImports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [opened, setOpened] = useState(null); // full Import for the wizard
  const [openError, setOpenError] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await GetAudienceImportsAPI();
      setImports(Array.isArray(res.data) ? res.data : []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'We couldn’t load your imports.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!openParam) load();
  }, [openParam, load]);

  // Opening an existing import loads it in full (the list leaves out the sample rows).
  useEffect(() => {
    if (!openParam || openParam === 'new') {
      setOpened(null);
      setOpenError(null);
      return undefined;
    }
    let cancelled = false;
    setOpened(null);
    setOpenError(null);
    GetAudienceImportAPI(openParam)
      .then((res) => {
        if (!cancelled) setOpened(res.data);
      })
      .catch((err) => {
        if (!cancelled) setOpenError(apiErrorMessage(err, 'We couldn’t open that import.'));
      });
    return () => {
      cancelled = true;
    };
  }, [openParam]);

  const open = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set('import', String(id));
    setSearchParams(next);
  };

  const exitWizard = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('import');
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const handleCancel = async () => {
    setCancelBusy(true);
    setCancelError(null);
    try {
      await CancelAudienceImportAPI(cancelling.id);
      toast.success('Import cancelled. Nothing was changed.');
      setCancelling(null);
      load();
    } catch (err) {
      setCancelError(apiErrorMessage(err, 'We couldn’t cancel this import.'));
    } finally {
      setCancelBusy(false);
    }
  };

  if (openParam === 'new') {
    return (
      <ImportWizard key="new" tags={tags} activeTags={activeTags} onExit={exitWizard} onDataChanged={onDataChanged} />
    );
  }
  if (openParam) {
    if (openError) {
      return (
        <div className={styles.errorBox} role="alert">
          <span>{openError}</span>
          <button type="button" className={styles.secondaryButton} onClick={exitWizard}>
            Back to imports
          </button>
        </div>
      );
    }
    if (!opened) {
      return (
        <div className={styles.loadingRow}>
          <LoadingSpinner size="medium" />
        </div>
      );
    }
    return (
      <ImportWizard
        key={opened.id}
        initialImport={opened}
        tags={tags}
        activeTags={activeTags}
        onExit={exitWizard}
        onDataChanged={onDataChanged}
      />
    );
  }

  const actions = (imp) => (
    <div className={styles.rowActions}>
      {isNotStarted(imp.status) ? (
        <>
          <button type="button" className={styles.ghostButton} onClick={() => open(imp.id)}>
            Continue
          </button>
          <button
            type="button"
            className={`${styles.ghostButton} ${styles.dangerText}`}
            onClick={() => {
              setCancelError(null);
              setCancelling(imp);
            }}
          >
            Cancel
          </button>
        </>
      ) : (
        <button type="button" className={styles.ghostButton} onClick={() => open(imp.id)}>
          View
        </button>
      )}
      {imp.result?.errors > 0 && (
        <button type="button" className={styles.ghostButton} onClick={() => downloadErrorReport(imp)}>
          <FiDownload /> Errors
        </button>
      )}
    </div>
  );

  const renderList = () => {
    if (loading && !imports.length) {
      return (
        <div className={styles.loadingRow}>
          <LoadingSpinner size="medium" />
        </div>
      );
    }
    if (error && !imports.length) {
      return (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.secondaryButton} onClick={load}>
            Try again
          </button>
        </div>
      );
    }
    if (!imports.length) {
      return (
        <div className={styles.stateBox}>
          <h3>No imports yet</h3>
          <p>
            Bring in contacts from a spreadsheet, for example a mailing list from another ticketing site. You&rsquo;ll
            see exactly what will change before anything is imported.
          </p>
          <button type="button" className={styles.primaryButton} onClick={() => open('new')}>
            <FiPlus /> New import
          </button>
        </div>
      );
    }
    return (
      <>
        <div className={styles.tableWrapper}>
          <table className={styles.table} style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th>File</th>
                <th>Status</th>
                <th className={styles.numeric}>Rows</th>
                <th>Result</th>
                <th>Uploaded</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {imports.map((imp) => (
                <tr key={imp.id}>
                  <td className={styles.primaryText}>{imp.fileName}</td>
                  <td>
                    <ImportStatusChip status={imp.status} />
                  </td>
                  <td className={styles.numeric}>{formatNumber(imp.rowCount)}</td>
                  <td className={styles.nowrap}>{resultSummary(imp) || <span className={styles.mutedText}>—</span>}</td>
                  <td>
                    <div className={styles.nowrap}>{formatDateTime(imp.createdAt)}</div>
                    {imp.uploadedBy && <div className={styles.secondaryText}>{imp.uploadedBy}</div>}
                  </td>
                  <td>{actions(imp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          {imports.map((imp) => (
            <div key={imp.id} className={styles.mobileCard}>
              <div className={styles.mobileCardHeader}>
                <div>
                  <div className={styles.primaryText}>{imp.fileName}</div>
                  <div className={styles.secondaryText}>
                    {formatDateTime(imp.createdAt)}
                    {imp.uploadedBy ? ` · ${imp.uploadedBy}` : ''}
                  </div>
                </div>
                <ImportStatusChip status={imp.status} />
              </div>
              <div className={styles.secondaryText}>
                {formatNumber(imp.rowCount)} rows{resultSummary(imp) ? ` · ${resultSummary(imp)}` : ''}
              </div>
              <div className={styles.mobileActions}>{actions(imp)}</div>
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
          Import contacts from a CSV file. Importing never subscribes anyone by itself and never undoes an
          unsubscribe.{' '}
          <button type="button" className={styles.linkButton} onClick={downloadTemplate}>
            Download the template
          </button>
        </p>
        <button type="button" className={styles.primaryButton} onClick={() => open('new')}>
          <FiPlus /> New import
        </button>
      </div>

      {error && imports.length > 0 && (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
        </div>
      )}

      {renderList()}

      {cancelling && (
        <ConfirmDialog
          title="Cancel this import?"
          confirmLabel="Cancel import"
          cancelLabel="Keep it"
          danger
          busy={cancelBusy}
          error={cancelError}
          onConfirm={handleCancel}
          onCancel={() => setCancelling(null)}
        >
          <p style={{ margin: 0 }}>
            {cancelling.fileName} hasn&rsquo;t been imported, so nothing in your audience changes. You&rsquo;d need to
            upload the file again to import it later.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
};

ImportsTab.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  activeTags: PropTypes.arrayOf(PropTypes.object).isRequired,
  onDataChanged: PropTypes.func.isRequired,
};

export default ImportsTab;
