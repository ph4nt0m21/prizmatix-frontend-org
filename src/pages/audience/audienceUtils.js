import { useEffect, useState } from 'react';

export const MARKETING_STATUS_LABELS = {
  NOT_ESTABLISHED: 'No consent recorded',
  SUBSCRIBED: 'Subscribed',
  UNSUBSCRIBED: 'Unsubscribed',
  SUPPRESSED: 'Suppressed',
};

export const MARKETING_STATUS_HINTS = {
  NOT_ESTABLISHED: 'Buying a ticket is not marketing consent. This person hasn’t said yes or no to marketing emails.',
  SUBSCRIBED: 'This person has agreed to receive marketing emails.',
  UNSUBSCRIBED: 'This person opted out. They won\u2019t receive campaign emails, and they can\u2019t be re-subscribed from the console.',
  SUPPRESSED: 'Campaign emails to this address are blocked, for example after a bounce or a spam report.',
};

export const CONTACT_SOURCE_LABELS = {
  PURCHASE: 'Ticket purchase',
  COMPLIMENTARY: 'Complimentary ticket',
  MANUAL: 'Added by you',
  IMPORT: 'Import',
};

export const statusLabel = (status) => MARKETING_STATUS_LABELS[status] || status || '—';
export const sourceLabel = (source) => CONTACT_SOURCE_LABELS[source] || source || '—';

/** The API answers errors as { message } (or occasionally plain text). */
export const apiErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  return data?.message || fallback;
};

export const contactName = (contact) =>
  [contact?.firstName, contact?.lastName].filter(Boolean).join(' ').trim();

/** Backend timestamps may come without a timezone; treat those as UTC. */
const parseDate = (value) => {
  if (!value) return null;
  const text = String(value);
  const hasZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(text);
  const date = new Date(/T\d/.test(text) && !hasZone ? `${text}Z` : text);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value) => {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatMoney = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-NZ', { style: 'currency', currency: 'NZD' });
};

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const isAutoTag = (tag) => Array.isArray(tag?.sources) && tag.sources.includes('AUTO_PURCHASE');

export const useDebouncedValue = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
};
