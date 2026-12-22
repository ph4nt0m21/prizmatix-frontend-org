import React from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import styles from './bulkCheckInNotice.module.scss';
import { formatCheckInTime } from '../../../../../utils/checkInUtil';

// "Check In All" on the door scanner marks a whole list as arrived in one go.
// When that has happened at this event, say so at the top of the Attendees tab:
// how many, which login, and when. Otherwise it is only visible attendee by
// attendee, and everyone else looking at the list would take those check-ins
// for real scans.
const BulkCheckInNotice = ({ bulkCheckIns }) => {
  if (!bulkCheckIns || bulkCheckIns.length === 0) return null;

  return (
    <div className={styles.notice} role="status">
      <FiAlertTriangle className={styles.icon} aria-hidden />
      <div>
        <p className={styles.title}>
          {bulkCheckIns.length === 1
            ? 'A bulk check-in was used at this event'
            : `Bulk check-in was used ${bulkCheckIns.length} times at this event`}
        </p>
        <ul className={styles.list}>
          {bulkCheckIns.map((batch) => (
            <li key={batch.batchId}>
              {batch.count === 1
                ? '1 attendee was checked in with Check In All'
                : `${batch.count} attendees were checked in at once`}{' '}
              by {batch.actorName || 'Unknown'} on {formatCheckInTime(batch.at)}.
            </li>
          ))}
        </ul>
        <p className={styles.hint}>
          These attendees were marked as arrived without their tickets being scanned. Open an attendee to
          see their check-in history.
        </p>
      </div>
    </div>
  );
};

export default BulkCheckInNotice;
