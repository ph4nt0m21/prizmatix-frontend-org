import React, { useEffect, useState } from 'react';
import styles from './orderDetailsModal.module.scss';
import { FiX, FiCheck } from 'react-icons/fi';
import { GetCheckInHistoryAPI } from '../../../../../services/allApis';
import { checkInMethodLabel, formatCheckInTime } from '../../../../../utils/checkInUtil';

const describeEntry = (entry) => {
  if (entry.action === 'UNDONE') return `Check-in undone by ${entry.actorName || 'Unknown'}`;
  const how = entry.method ? ` · ${checkInMethodLabel(entry.method)}` : '';
  return `Checked in by ${entry.actorName || 'Unknown'}${how}`;
};

const AttendeeDetailsModal = ({ eventId, attendee, onClose, onCheckIn, onCheckOut }) => {
  // null while loading, [] when there is none, 'error' when it could not be read.
  const [history, setHistory] = useState(null);
  const ticketId = attendee?.ticketId;
  const isCheckedIn = !!attendee?.isCheckedIn;

  // Who checked this attendee in or undid it, oldest first. Read again after a
  // check-in or undo made here, so the new line appears.
  useEffect(() => {
    if (!ticketId || !eventId) return undefined;
    let cancelled = false;
    setHistory(null);
    GetCheckInHistoryAPI(eventId, ticketId)
      .then((response) => {
        if (!cancelled) setHistory(response.data || []);
      })
      .catch((err) => {
        console.error('Failed to load check-in history:', err);
        if (!cancelled) setHistory('error');
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, ticketId, isCheckedIn]);

  if (!attendee) return null;

  return (
    <>
      <div className={styles.overlay} onClick={onClose}></div>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3>{attendee.name}</h3>
          <p>Attendee Details</p>
          <button onClick={onClose} className={styles.closeButton}>
            <FiX />
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h4>Attendee</h4>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Full Name</span>
              <span className={styles.infoValue}>{attendee.name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>E-Mail</span>
              <span className={styles.infoValue}>{attendee.email}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Order</span>
              <span className={styles.infoValue}>{attendee.orderId}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Order Date</span>
              <span className={styles.infoValue}>{attendee.orderDate}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Ticket Type</span>
              <span className={styles.infoValue}>{attendee.ticketType}</span>
            </div>
          </div>

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h4>Check-in</h4>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Status</span>
              <span className={styles.infoValue}>{isCheckedIn ? 'Checked In' : 'Not Checked In'}</span>
            </div>
            {isCheckedIn && (
              <>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Checked In At</span>
                  <span className={styles.infoValue}>{attendee.checkedInAtText || 'Not recorded'}</span>
                </div>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Checked In By</span>
                  <span className={styles.infoValue}>{attendee.checkedInBy || 'Not recorded'}</span>
                </div>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>How</span>
                  <span className={styles.infoValue}>{attendee.checkInMethodText || 'Not recorded'}</span>
                </div>
              </>
            )}

            <div className={styles.checkInHistory}>
              <span className={styles.infoLabel}>History</span>
              {history === null && <p className={styles.historyNote}>Loading…</p>}
              {history === 'error' && (
                <p className={styles.historyNote}>The check-in history could not be loaded.</p>
              )}
              {Array.isArray(history) && history.length === 0 && (
                <p className={styles.historyNote}>
                  {isCheckedIn
                    ? 'Checked in before check-in history was recorded.'
                    : 'No check-ins recorded.'}
                </p>
              )}
              {Array.isArray(history) && history.length > 0 && (
                <ul className={styles.historyList}>
                  {history.map((entry, index) => (
                    <li key={`${entry.at}-${index}`}>
                      <span className={styles.historyWhen}>{formatCheckInTime(entry.at)}</span>
                      <span>{describeEntry(entry)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          {attendee.isCheckedIn ? (
            <button className={styles.downloadInvoice} onClick={() => onCheckOut(attendee.ticketId)}>
              <FiCheck /> Checked In — Undo
            </button>
          ) : (
            <button className={styles.downloadInvoice} onClick={() => onCheckIn(attendee.ticketId)}>
              Check In
            </button>
          )}
        </div>
      </div>
    </>
  );
};

export default AttendeeDetailsModal;
