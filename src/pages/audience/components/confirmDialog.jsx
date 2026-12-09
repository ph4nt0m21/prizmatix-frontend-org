import React from 'react';
import PropTypes from 'prop-types';
import Modal from './modal';
import styles from '../audience.module.scss';

/** Small yes/no dialog. `error` is shown inline so a refused action (e.g. a 409) stays explained. */
const ConfirmDialog = ({
  title,
  children = null,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  confirmDisabled = false,
  error = null,
  onConfirm,
  onCancel,
}) => (
  <Modal
    title={title}
    onClose={onCancel}
    variant="small"
    busy={busy}
    labelId="audience-confirm-title"
    footer={
      <>
        <button type="button" className={styles.secondaryButton} onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={danger ? styles.dangerButton : styles.primaryButton}
          onClick={onConfirm}
          disabled={busy || confirmDisabled}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </>
    }
  >
    {children}
    {error && <p className={styles.fieldError} style={{ marginTop: 12, marginBottom: 0 }}>{error}</p>}
  </Modal>
);

ConfirmDialog.propTypes = {
  title: PropTypes.node.isRequired,
  children: PropTypes.node,
  confirmLabel: PropTypes.string,
  cancelLabel: PropTypes.string,
  danger: PropTypes.bool,
  busy: PropTypes.bool,
  confirmDisabled: PropTypes.bool,
  error: PropTypes.string,
  onConfirm: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};


export default ConfirmDialog;
