import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { FiX } from 'react-icons/fi';
import styles from '../audience.module.scss';

/**
 * Shared dialog shell for the Audience area. Escape and a click on the backdrop close it
 * (unless `busy`, so an in-flight save can't be abandoned half way).
 */
const Modal = ({
  title,
  subtitle = null,
  onClose,
  children = null,
  footer = null,
  variant = 'default',
  busy = false,
  labelId = 'audience-modal-title',
  escapeDisabled = false,
}) => {
  const panelRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      // A select menu that handled Escape itself marks the event; leave the dialog open then.
      if (e.key === 'Escape' && !e.defaultPrevented && !busy && !escapeDisabled) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy, escapeDisabled]);

  useEffect(() => {
    // Move focus into the dialog unless a field inside it already took it (autoFocus).
    if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
      panelRef.current.focus();
    }
  }, []);

  const panelClass = [
    styles.modal,
    variant === 'small' ? styles.modalSmall : '',
    variant === 'drawer' ? styles.drawer : '',
    variant === 'wide' ? styles.modalWide : '',
  ].join(' ');

  return (
    <div
      className={`${styles.overlay} ${variant === 'drawer' ? styles.overlayDrawer : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={panelClass}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        tabIndex={-1}
      >
        <div className={styles.modalHeader}>
          <div style={{ minWidth: 0 }}>
            <h2 id={labelId}>{title}</h2>
            {subtitle && <p className={styles.modalSubtitle}>{subtitle}</p>}
          </div>
          <button type="button" className={styles.closeButton} onClick={onClose} disabled={busy} aria-label="Close">
            <FiX size={20} />
          </button>
        </div>
        <div className={styles.modalBody}>{children}</div>
        {footer && <div className={styles.modalFooter}>{footer}</div>}
      </div>
    </div>
  );
};

Modal.propTypes = {
  title: PropTypes.node.isRequired,
  subtitle: PropTypes.node,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
  footer: PropTypes.node,
  variant: PropTypes.oneOf(['default', 'small', 'drawer', 'wide']),
  busy: PropTypes.bool,
  labelId: PropTypes.string,
  // Set while a dialog is stacked on top, so Escape only closes the top one.
  escapeDisabled: PropTypes.bool,
};


export default Modal;
