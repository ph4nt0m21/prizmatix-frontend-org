import React from 'react';
import PropTypes from 'prop-types';
import TagChip from './tagChip';
import { isAutoTag } from '../audienceUtils';
import styles from '../audience.module.scss';

const MAX_CHIPS = 3;

export const TagChips = ({ tags }) => {
  if (!tags?.length) return <span className={styles.mutedText}>No tags</span>;
  const shown = tags.slice(0, MAX_CHIPS);
  return (
    <div className={styles.chipList}>
      {shown.map((tag) => (
        <TagChip key={tag.id} tag={tag} title={isAutoTag(tag) ? `${tag.label} (added automatically)` : tag.label}>
          {isAutoTag(tag) && <span className={styles.autoMarker}>auto</span>}
        </TagChip>
      ))}
      {tags.length > MAX_CHIPS && <span className={styles.chipMore}>+{tags.length - MAX_CHIPS}</span>}
    </div>
  );
};

TagChips.propTypes = { tags: PropTypes.arrayOf(PropTypes.object) };

/** "Prizmatix account" / "Follows you" markers under a contact's email. */
export const AccountMarkers = ({ contact }) => {
  if (!contact?.hasCustomerAccount && !contact?.following) return null;
  return (
    <div className={styles.markerRow}>
      {contact.hasCustomerAccount && (
        <span className={styles.marker} title="This email address has a Prizmatix account">
          Prizmatix account
        </span>
      )}
      {contact.following && (
        <span className={`${styles.marker} ${styles.markerFollow}`} title="They follow your organisation on Prizmatix">
          Follows you
        </span>
      )}
    </div>
  );
};

AccountMarkers.propTypes = { contact: PropTypes.object };
