import React from 'react';
import PropTypes from 'prop-types';
import { sendBlockLabel, sendabilityExplanation } from '../audienceUtils';
import styles from '../audience.module.scss';

/** "Can be emailed", or the reason campaign emails won't go to this contact. */
const SendableBadge = ({ contact }) => {
  if (contact?.sendable === undefined || contact?.sendable === null) return null;
  const title = sendabilityExplanation(contact);
  if (contact.sendable) {
    return (
      <span className={`${styles.badge} ${styles.sendableYes}`} title={title}>
        Can be emailed
      </span>
    );
  }
  return (
    <span className={`${styles.badge} ${styles.sendableNo}`} title={title}>
      {sendBlockLabel(contact.sendBlockReason)}
    </span>
  );
};

SendableBadge.propTypes = { contact: PropTypes.object };

export default SendableBadge;
