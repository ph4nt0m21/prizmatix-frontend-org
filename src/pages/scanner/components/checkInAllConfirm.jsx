import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiAlertTriangle, FiCheck, FiX } from 'react-icons/fi';
import styles from './scanResultModal.module.scss';

// "Check In All" above the list checks in everyone listed without a scan. It
// sits one tap away from normal door work and looks like the pop-up's "Check in
// all N" for a single order, so it always asks first and says how many people
// it is about to mark as arrived. A second step, typing that number, makes it
// something that cannot be done by a stray tap.
const CheckInAllConfirm = ({ count, total, noun, eventName, filtered, busy, onConfirm, onCancel }) => {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel, busy]);

  const [typed, setTyped] = useState('');
  const matches = typed.trim() === String(count);

  const submit = (e) => {
    e.preventDefault();
    if (matches && !busy) onConfirm();
  };

  const people = `${noun}${count === 1 ? '' : 's'}`;
  const list = filtered ? 'the filtered list' : 'the list';

  return createPortal(
    <div className={styles.backdrop} onClick={busy ? undefined : onCancel}>
      <form
        className={styles.modal}
        onSubmit={submit}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="check-in-all-title"
        aria-describedby="check-in-all-text"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <div className={styles.headerText}>
            <h2 id="check-in-all-title">
              Check in {count} {people}?
            </h2>
            {eventName && <p className={styles.eventName}>{eventName}</p>}
          </div>
          <button
            type="button"
            className={styles.iconButton}
            onClick={onCancel}
            disabled={busy}
            aria-label="Close"
          >
            <FiX size={20} />
          </button>
        </div>

        <div className={`${styles.status} ${styles.warning}`}>
          <FiAlertTriangle size={20} />
          <span>
            This marks {count === 1 ? `the ${noun}` : `all ${count} ${people}`} as arrived without
            scanning {count === 1 ? 'their ticket' : 'their tickets'}.
          </span>
        </div>

        <p id="check-in-all-text" className={styles.confirmText}>
          {count} of the {total} in {list} {count === 1 ? 'has' : 'have'} not been checked in yet.
          After this, {count === 1 ? 'that QR code' : 'their QR codes'} will show as already used at
          the door. To check in one order, scan its QR code instead.
        </p>

        <label className={styles.confirmField}>
          <span>
            Type <strong>{count}</strong> to confirm
          </span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={busy}
            autoFocus
          />
        </label>

        <div className={styles.footer}>
          <button type="button" className={styles.scanNextButton} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={styles.checkInAllButton} disabled={busy || !matches}>
            <FiCheck /> {busy ? 'Checking in…' : `Check in ${count}`}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};

export default CheckInAllConfirm;
