import { toast } from 'react-toastify';
import { GetAudienceImportErrorsAPI, GetAudienceImportTemplateAPI } from '../../services/allApis';
import { blobErrorMessage, downloadBlob } from './audienceUtils';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 20000;

export const IMPORT_TARGETS = [
  { value: 'EMAIL', label: 'Email' },
  { value: 'FIRST_NAME', label: 'First name' },
  { value: 'LAST_NAME', label: 'Last name' },
  { value: 'PHONE', label: 'Phone' },
  { value: 'LOCATION', label: 'Location' },
  { value: 'TAGS', label: 'Tags' },
  { value: 'CONSENT', label: 'Marketing consent' },
  { value: 'IGNORE', label: 'Don’t import' },
];

export const IMPORT_STATUS_LABELS = {
  UPLOADED: 'Not checked yet',
  PREVIEWED: 'Checked, not started',
  QUEUED: 'Waiting to start',
  PROCESSING: 'Importing',
  COMPLETED: 'Done',
  COMPLETED_WITH_ERRORS: 'Done, some rows skipped',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
};

export const isRunning = (status) => status === 'QUEUED' || status === 'PROCESSING';
export const isNotStarted = (status) => status === 'UPLOADED' || status === 'PREVIEWED';
export const isFinished = (status) =>
  status === 'COMPLETED' || status === 'COMPLETED_WITH_ERRORS' || status === 'FAILED' || status === 'CANCELLED';

/** Client-side checks before uploading; returns a sentence or null. */
export const checkImportFile = (file) => {
  if (!file) return 'Choose a file.';
  if (!/\.csv$/i.test(file.name || '')) return 'That isn’t a CSV file. Save your spreadsheet as CSV (UTF-8) and try again.';
  if (file.size > MAX_IMPORT_BYTES) return 'That file is bigger than 5 MB. Split it into smaller files and import them one at a time.';
  if (file.size === 0) return 'That file is empty.';
  return null;
};

export const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Starting mapping: the server's suggestion (or the saved one); unknown headers are ignored. */
export const initialMapping = (imp) => {
  const headers = imp?.headers || [];
  const source = imp?.mapping || imp?.suggestedMapping || {};
  const valid = new Set(IMPORT_TARGETS.map((t) => t.value));
  return Object.fromEntries(headers.map((h) => [h, valid.has(source[h]) ? source[h] : 'IGNORE']));
};

/** Problem with a mapping (exactly one EMAIL), or null. */
export const mappingProblem = (mapping) => {
  const emails = Object.values(mapping).filter((t) => t === 'EMAIL').length;
  if (emails === 0) return 'Choose which column holds the email address.';
  if (emails > 1) return 'Only one column can be the email address.';
  return null;
};

/** Up to three non-empty example values for each column. */
export const sampleValues = (imp, columnIndex) =>
  (imp?.sampleRows || [])
    .map((row) => (Array.isArray(row) ? row[columnIndex] : undefined))
    .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
    .slice(0, 3);

export const downloadTemplate = async () => {
  try {
    const res = await GetAudienceImportTemplateAPI();
    downloadBlob(res.data, 'prizmatix-contacts-template.csv');
  } catch (err) {
    toast.error(await blobErrorMessage(err, 'We couldn’t download the template. Please try again.'));
  }
};

export const downloadErrorReport = async (imp) => {
  try {
    const res = await GetAudienceImportErrorsAPI(imp.id);
    const base = (imp.fileName || 'import').replace(/\.csv$/i, '');
    downloadBlob(res.data, `${base}-errors.csv`);
  } catch (err) {
    toast.error(await blobErrorMessage(err, 'We couldn’t download the error report. Please try again.'));
  }
};
