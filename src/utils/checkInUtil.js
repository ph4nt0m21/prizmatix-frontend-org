import { format } from 'date-fns';

// How a ticket was checked in. The door apps send one of these with each
// check-in and the server stores it with who did it.
export const CHECK_IN_METHODS = {
  SCAN: 'SCAN', // one ticket, from the pop-up after scanning its order's QR code
  ORDER_GROUP: 'ORDER_GROUP', // "Check in all N" in that pop-up
  LIST: 'LIST', // one ticket, picked from an attendee list without a scan
  BULK: 'BULK', // "Check In All": everyone in the loaded list at once
};

const METHOD_LABELS = {
  SCAN: 'Scanned',
  ORDER_GROUP: 'Order group (one QR code)',
  LIST: 'From the list, no scan',
  BULK: 'Check In All (bulk)',
};

/** What the organiser reads. Older check-ins have no method on record. */
export const checkInMethodLabel = (method) => METHOD_LABELS[method] || 'Not recorded';

/** One id shared by every ticket of a single "Check In All" press. */
export const newCheckInBatchId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Older browsers on a door phone: unique enough to group one press.
  return `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

/** A check-in instant in the viewer's own time, or '' when there is none. */
export const formatCheckInTime = (instant) => {
  if (!instant) return '';
  const date = new Date(instant);
  return Number.isNaN(date.getTime()) ? '' : format(date, 'dd MMM yyyy hh:mm a');
};
