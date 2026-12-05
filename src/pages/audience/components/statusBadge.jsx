import React from 'react';
import PropTypes from 'prop-types';
import { statusLabel } from '../audienceUtils';
import styles from '../audience.module.scss';

const StatusBadge = ({ status = 'NOT_ESTABLISHED' }) => (
  <span className={`${styles.badge} ${styles[`status_${status}`] || styles.status_NOT_ESTABLISHED}`}>
    {statusLabel(status)}
  </span>
);

StatusBadge.propTypes = { status: PropTypes.string };

export default StatusBadge;
