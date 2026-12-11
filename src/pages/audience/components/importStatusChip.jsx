import React from 'react';
import PropTypes from 'prop-types';
import { IMPORT_STATUS_LABELS } from '../importUtils';
import styles from '../audience.module.scss';

const ImportStatusChip = ({ status }) => (
  <span className={`${styles.badge} ${styles[`import_${status}`] || ''}`}>{IMPORT_STATUS_LABELS[status] || status}</span>
);

ImportStatusChip.propTypes = { status: PropTypes.string };

export default ImportStatusChip;
