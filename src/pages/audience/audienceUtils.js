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
  SUPPRESSED: 'Campaign emails to this address are blocked.',
};

export const CONTACT_SOURCE_LABELS = {
  PURCHASE: 'Ticket purchase',
  COMPLIMENTARY: 'Complimentary ticket',
  MANUAL: 'Added by you',
  IMPORT: 'Import',
  CUSTOMER: 'Their Prizmatix account',
};

/** Why a contact can't be sent campaign emails (sendBlockReason). */
export const SEND_BLOCK_LABELS = {
  ARCHIVED: 'Archived',
  INVALID_EMAIL: 'Invalid email',
  SUPPRESSED: 'Suppressed',
  UNSUBSCRIBED: 'Unsubscribed',
  NO_CONSENT: 'No consent',
};

export const sendBlockLabel = (reason) => SEND_BLOCK_LABELS[reason] || 'Can\u2019t be emailed';

/** One plain sentence on whether campaign emails can go to this contact, and why. */
export const sendabilityExplanation = (contact) => {
  if (!contact) return '';
  if (contact.sendable) {
    if (contact.marketingStatus === 'SUBSCRIBED') {
      return 'Campaign emails can go to this person because they\u2019ve agreed to hear from you.';
    }
    return 'Campaign emails can go to this person because they\u2019ve bought a paid ticket from you, even though they haven\u2019t said yes to marketing.';
  }
  switch (contact.sendBlockReason) {
    case 'ARCHIVED':
      return 'Campaign emails won\u2019t go to this person while the contact is archived.';
    case 'INVALID_EMAIL':
      return 'Campaign emails won\u2019t go to this person because their email address isn\u2019t valid.';
    case 'SUPPRESSED':
      return 'Campaign emails won\u2019t go to this person because Prizmatix has blocked emails to this address.';
    case 'UNSUBSCRIBED':
      return contact.marketingStatus === 'UNSUBSCRIBED'
        ? 'Campaign emails won\u2019t go to this person because they unsubscribed.'
        : 'Campaign emails won\u2019t go to this person because they\u2019ve turned off marketing emails from all organisers in their Prizmatix account.';
    case 'NO_CONSENT':
      return 'Campaign emails won\u2019t go to this person because they haven\u2019t agreed to marketing and haven\u2019t bought a paid ticket from you.';
    default:
      return 'Campaign emails won\u2019t go to this person.';
  }
};

/** "Subscribed at checkout on 3 Dec 2026" from consentSource / consentAt. */
export const consentDescription = (contact) => {
  if (!contact || contact.marketingStatus !== 'SUBSCRIBED' || !contact.consentSource) return null;
  const on = contact.consentAt ? ` on ${formatDate(contact.consentAt)}` : '';
  switch (contact.consentSource) {
    case 'CHECKOUT':
      return `Subscribed at checkout${on}`;
    case 'IMPORT':
      return `Subscribed through an import${on}`;
    case 'MANUAL':
      return `Consent recorded by your team${on}`;
    case 'CUSTOMER':
      return `Subscribed from their Prizmatix account${on}`;
    default:
      return `Subscribed${on}`;
  }
};

/* ---------------- Tag colours ---------------- */

// Fixed palette offered when creating or editing a tag (null = no colour).
export const TAG_COLORS = [
  { value: '#7C3AED', name: 'Purple' },
  { value: '#2563EB', name: 'Blue' },
  { value: '#0891B2', name: 'Teal' },
  { value: '#16A34A', name: 'Green' },
  { value: '#CA8A04', name: 'Yellow' },
  { value: '#EA580C', name: 'Orange' },
  { value: '#DC2626', name: 'Red' },
  { value: '#DB2777', name: 'Pink' },
];

const parseHex = (hex) => {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};

const mix = (rgb, target, amount) => rgb.map((c) => Math.round(c + (target - c) * amount));
const toHex = (rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
const luminance = ([r, g, b]) => {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

/**
 * Chip colours for a tag: a pale tint as background and a darkened shade as text, so any
 * colour (including light ones like yellow) stays readable. Null colour = default purple chip.
 */
export const tagChipStyle = (color) => {
  const rgb = parseHex(color);
  if (!rgb) return undefined;
  // Darken until the text has at least ~6:1 contrast against the tint.
  const background = mix(rgb, 255, 0.86);
  let text = mix(rgb, 0, 0.35);
  for (let i = 0; i < 8 && (luminance(background) + 0.05) / (luminance(text) + 0.05) < 6; i += 1) {
    text = mix(text, 0, 0.2);
  }
  return {
    backgroundColor: toHex(background),
    color: toHex(text),
    boxShadow: `inset 0 0 0 1px ${toHex(mix(rgb, 255, 0.6))}`,
  };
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

export const formatDateTime = (value) => {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleString('en-NZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const formatNumber = (value) =>
  value === null || value === undefined || Number.isNaN(Number(value)) ? '—' : Number(value).toLocaleString('en-NZ');

/** Saves a Blob (e.g. a CSV from the API) as a file. */
export const downloadBlob = (data, fileName, type = 'text/csv') => {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Error JSON from a Blob request comes back as a Blob; read its message. */
export const blobErrorMessage = async (err, fallback) => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      return parsed?.message || fallback;
    } catch (e) {
      return fallback;
    }
  }
  return apiErrorMessage(err, fallback);
};

export const apiErrorCode = (err) => err?.response?.data?.code || null;

export const formatMoney = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-NZ', { style: 'currency', currency: 'NZD' });
};

export const plural = (n, one, many = `${one}s`) =>
  `${Number(n).toLocaleString('en-NZ')} ${Number(n) === 1 ? one : many}`;

export const isAutoTag = (tag) => Array.isArray(tag?.sources) && tag.sources.includes('AUTO_PURCHASE');

export const useDebouncedValue = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
};
