import React, { createContext, useContext } from 'react';
import PropTypes from 'prop-types';
import { tagChipStyle } from '../audienceUtils';
import styles from '../audience.module.scss';

// tag id -> colour, provided by the Audience page so chips on contacts (which carry only
// id and label) still show the tag's colour.
export const TagColorContext = createContext(new Map());

/** A tag shown as a chip in the tag's colour (or the default purple when it has none). */
const TagChip = ({ tag, children = null, title }) => {
  const colors = useContext(TagColorContext);
  const color = tag.color !== undefined ? tag.color : colors.get(tag.id);
  return (
    <span className={styles.chip} style={tagChipStyle(color)} title={title || tag.label}>
      <span>{tag.label}</span>
      {children}
    </span>
  );
};

TagChip.propTypes = {
  tag: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    label: PropTypes.string,
    color: PropTypes.string,
  }).isRequired,
  children: PropTypes.node,
  title: PropTypes.string,
};

export default TagChip;
