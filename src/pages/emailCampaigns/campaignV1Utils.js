// Shared helpers for the email campaign screens (list, builder, analytics).

export const NZ_TIME_ZONE = 'Pacific/Auckland';

export const OPENS_NOTE_FALLBACK =
  'Opens are estimated: some email apps load images automatically, others block them.';

// ---------------- errors ----------------

/** The API answers errors as { message, code } (older endpoints: plain text). */
export const apiErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === 'string' && data) return data;
  return data?.message || fallback;
};

export const apiErrorCode = (err) => {
  const data = err?.response?.data;
  return data && typeof data === 'object' ? data.code || null : null;
};

export const isCampaignsUnavailable = (err) =>
  err?.response?.status === 403 && apiErrorCode(err) === 'CAMPAIGNS_UNAVAILABLE';

export const isAlreadySent = (err) =>
  err?.response?.status === 409 && apiErrorCode(err) === 'ALREADY_SENT';

// ---------------- numbers ----------------

export const fmtNum = (n) =>
  n === null || n === undefined || Number.isNaN(Number(n)) ? '—' : Number(n).toLocaleString('en-NZ');

/** Rates arrive as fractions 0..1, or null when there's nothing to divide by. */
export const formatRate = (rate) => {
  if (rate === null || rate === undefined || Number.isNaN(Number(rate))) return '—';
  const pct = Number(rate) * 100;
  if (pct === 0) return '0%';
  if (pct < 0.1) return '<0.1%';
  if (pct < 10) return `${Number(pct.toFixed(1))}%`;
  return `${Math.round(pct)}%`;
};

export const plural = (n, one, many) => (Number(n) === 1 ? one : many);

// ---------------- dates ----------------

/** Server LocalDateTime values are UTC without an offset; mark them as UTC when reading. */
export const parseServerDate = (value) => {
  if (!value) return null;
  const text = String(value);
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(text);
  const date = new Date(hasZone ? text : `${text}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatNzDate = (value) => {
  const date = value instanceof Date ? value : parseServerDate(value);
  if (!date) return '';
  return date.toLocaleDateString('en-NZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: NZ_TIME_ZONE,
  });
};

export const formatNzDateTime = (value) => {
  const date = value instanceof Date ? value : parseServerDate(value);
  if (!date) return '';
  return date.toLocaleString('en-NZ', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: NZ_TIME_ZONE,
  });
};

const nzParts = (date) => {
  const parts = new Intl.DateTimeFormat('en-NZ', {
    timeZone: NZ_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
};

const pad = (n) => String(n).padStart(2, '0');

/** Minutes NZ is ahead of UTC at a given instant (+780 in summer, +720 in winter). */
const nzOffsetMinutes = (date) => {
  const p = nzParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
};

/** "YYYY-MM-DD" + "HH:mm" as New Zealand wall-clock time -> "YYYY-MM-DDTHH:mm:00+13:00". */
export const nzWallTimeToIso = (dateStr, timeStr) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '') || !/^\d{2}:\d{2}$/.test(timeStr || '')) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const wallAsUtc = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes settle the offset either side of a daylight-saving change.
  let offset = nzOffsetMinutes(new Date(wallAsUtc - 13 * 60 * 60000));
  offset = nzOffsetMinutes(new Date(wallAsUtc - offset * 60000));
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return `${dateStr}T${timeStr}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
};

/** A Date as NZ { date: "YYYY-MM-DD", time: "HH:mm" } for the date and time inputs. */
export const toNzInputParts = (date) => {
  const p = nzParts(date);
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
};

// ---------------- audience ----------------

export const emptyAudience = () => ({
  include: { allContacts: false, eventIds: [], tagIds: [], segmentIds: [], importIds: [] },
  exclude: { eventIds: [], tagIds: [], segmentIds: [] },
});

const ids = (list) =>
  (Array.isArray(list) ? list : []).map(Number).filter((id) => Number.isFinite(id));

export const normaliseAudience = (audience) => {
  const base = emptyAudience();
  if (!audience) return base;
  const inc = audience.include || {};
  const exc = audience.exclude || {};
  return {
    include: {
      allContacts: Boolean(inc.allContacts),
      eventIds: ids(inc.eventIds),
      tagIds: ids(inc.tagIds),
      segmentIds: ids(inc.segmentIds),
      importIds: ids(inc.importIds),
    },
    exclude: {
      eventIds: ids(exc.eventIds),
      tagIds: ids(exc.tagIds),
      segmentIds: ids(exc.segmentIds),
    },
  };
};

/** Legacy EVENT_BUYERS / TAGGED_CONTACTS campaigns open as "include these events / tags". */
export const audienceFromCampaign = (campaign) => {
  if (campaign?.audience) return normaliseAudience(campaign.audience);
  const audience = emptyAudience();
  if (campaign?.recipientType === 'TAGGED_CONTACTS') {
    audience.include.tagIds = ids(
      Array.isArray(campaign.tagIds) ? campaign.tagIds : (campaign.tags || []).map((t) => t.id)
    );
  } else {
    audience.include.eventIds = ids(campaign?.eventIds);
  }
  return audience;
};

export const audienceHasInclude = (audience) => {
  const inc = audience?.include || {};
  return Boolean(
    inc.allContacts ||
      inc.eventIds?.length ||
      inc.tagIds?.length ||
      inc.segmentIds?.length ||
      inc.importIds?.length
  );
};

/** One event and nothing else: the only audience where @EventName has one clear value. */
export const isSingleEventAudience = (audience) => {
  const inc = audience?.include || {};
  return (
    !inc.allContacts &&
    inc.eventIds?.length === 1 &&
    !inc.tagIds?.length &&
    !inc.segmentIds?.length &&
    !inc.importIds?.length
  );
};

const EXCLUSION_WORDS = {
  unsubscribed: (n) => `${fmtNum(n)} unsubscribed`,
  suppressed: (n) => `${fmtNum(n)} blocked from campaign emails`,
  noConsent: (n) => `${fmtNum(n)} without marketing permission`,
  invalidEmail: (n) => `${fmtNum(n)} with an invalid email address`,
  archived: (n) => `${fmtNum(n)} archived`,
};

export const EXCLUSION_EXPLANATIONS = {
  unsubscribed: 'Unsubscribed from your emails, or turned off marketing emails in their Prizmatix account.',
  suppressed: 'Campaign emails to this address are blocked.',
  noConsent: "Haven't agreed to marketing emails and haven't bought a paid ticket from you.",
  invalidEmail: "The email address isn't valid.",
  archived: 'You archived the contact.',
};

export const totalExcluded = (excluded) =>
  Object.keys(EXCLUSION_WORDS).reduce((sum, key) => sum + (Number(excluded?.[key]) || 0), 0);

/** "120 unsubscribed, 45 blocked from campaign emails and 20 without marketing permission" */
export const exclusionPhrase = (excluded) => {
  const parts = Object.keys(EXCLUSION_WORDS)
    .map((key) => ({ key, n: Number(excluded?.[key]) || 0 }))
    .filter((p) => p.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((p) => EXCLUSION_WORDS[p.key](p.n));
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
};

/** The send snapshot in one sentence. */
export const snapshotSentence = (snapshot) => {
  if (!snapshot) return '';
  const selected = Number(snapshot.selected) || 0;
  const excludedCount = totalExcluded(snapshot.excluded);
  const notEmailed = excludedCount
    ? ` — ${fmtNum(excludedCount)} not emailed: ${exclusionPhrase(snapshot.excluded)}`
    : '';
  if (snapshot.sent === null || snapshot.sent === undefined) {
    return `${fmtNum(snapshot.final)} of ${fmtNum(selected)} selected can be emailed${notEmailed}.`;
  }
  const failed = Number(snapshot.failed) || 0;
  const failedText = failed ? ` ${fmtNum(failed)} couldn't be sent.` : '';
  return `${fmtNum(snapshot.sent)} sent of ${fmtNum(selected)} selected${notEmailed}.${failedText}`;
};

// ---------------- statuses ----------------

export const STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'draft' },
  SCHEDULED: { label: 'Scheduled', tone: 'scheduled' },
  QUEUED: { label: 'Queued', tone: 'sending' },
  SENDING: { label: 'Sending', tone: 'sending' },
  SENT: { label: 'Sent', tone: 'sent' },
  BLOCKED: { label: 'Blocked', tone: 'blocked' },
  FAILED: { label: 'Failed', tone: 'failed' },
  CANCELLED: { label: 'Cancelled', tone: 'draft' },
};

export const STATUS_HELP = {
  DRAFT: 'Not sent yet. You can still change it.',
  SCHEDULED: 'Will be sent automatically at the scheduled time.',
  QUEUED: 'Waiting to start sending.',
  SENDING: 'Being sent now.',
  SENT: 'Finished sending.',
  BLOCKED: 'Kept, not sent.',
  FAILED: "Sending didn't finish.",
  CANCELLED: 'Cancelled. It will not be sent.',
};

/** Status from the API, or worked out from the older fields for campaigns saved before statuses. */
export const campaignStatusOf = (c) => {
  if (c?.status && STATUS_META[c.status]) return c.status;
  if (c?.sent) return c.sendStartedAt && !c.sendFinishedAt ? 'SENDING' : 'SENT';
  if (c?.scheduledAt && ['AT', 'SCHEDULE', 'SCHEDULED'].includes(String(c.sendType).toUpperCase())) {
    return 'SCHEDULED';
  }
  return 'DRAFT';
};

export const statusLabel = (c) => {
  const status = campaignStatusOf(c);
  const base = STATUS_META[status].label;
  if (status === 'SCHEDULED' && c?.scheduledAt) return `${base} · ${formatNzDateTime(c.scheduledAt)}`;
  return base;
};

export const isEditableStatus = (status) => status === 'DRAFT';

export const hasResults = (status) => ['SENDING', 'SENT', 'FAILED'].includes(status);

/** Triggers a browser download of a Blob. */
export const downloadBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
