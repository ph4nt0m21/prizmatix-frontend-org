import React from 'react';
import PropTypes from 'prop-types';
import Select from 'react-select';
import CreatableSelect from 'react-select/creatable';
import { tagChipStyle } from '../audienceUtils';

// The menu is portalled to <body> so it isn't clipped by scrolling modals, which means
// it can't be styled through a parent class; these inline styles keep it on-brand.
export const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: 38,
    borderRadius: 8,
    borderColor: state.isFocused ? '#7c3aed' : '#d1d5db',
    boxShadow: state.isFocused ? '0 0 0 3px #ede9fe' : 'none',
    '&:hover': { borderColor: '#7c3aed' },
    fontSize: 14,
  }),
  menuPortal: (base) => ({ ...base, zIndex: 4000 }),
  menu: (base) => ({ ...base, fontSize: 14 }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected ? '#7c3aed' : state.isFocused ? '#f5f3ff' : '#fff',
    color: state.isSelected ? '#fff' : '#111827',
  }),
  // Tag options carry their colour, so selected tags look like the chips elsewhere.
  multiValue: (base, { data }) => {
    const tint = tagChipStyle(data?.color);
    return { ...base, backgroundColor: tint?.backgroundColor || '#ede9fe', borderRadius: 6 };
  },
  multiValueLabel: (base, { data }) => ({ ...base, color: tagChipStyle(data?.color)?.color || '#5b21b6' }),
  multiValueRemove: (base) => ({ ...base, color: '#6b21a8', ':hover': { backgroundColor: '#ddd6fe', color: '#4c1d95' } }),
  placeholder: (base) => ({ ...base, color: '#9ca3af' }),
};

export const toTagOption = (tag) => ({ value: tag.id, label: tag.label, color: tag.color || null });

const formatTagOption = (option, { context }) =>
  context === 'menu' && option.color ? (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span
        aria-hidden="true"
        style={{ width: 10, height: 10, borderRadius: '50%', background: option.color, flexShrink: 0 }}
      />
      {option.label}
    </span>
  ) : (
    option.label
  );

/**
 * Multi-select of the organisation's tags. With `creatable`, typing a name that doesn't exist
 * offers "Create tag …" and calls onCreate(label).
 */
const TagSelect = ({
  tags,
  value,
  onChange,
  creatable = false,
  onCreate,
  placeholder = 'Choose tags…',
  inputId,
  isDisabled = false,
  noOptionsMessage = 'No tags yet',
}) => {
  const options = tags.map(toTagOption);
  const common = {
    inputId,
    isMulti: true,
    options,
    value,
    onChange: (selected) => onChange(selected || []),
    placeholder,
    isDisabled,
    styles: selectStyles,
    menuPortalTarget: typeof document !== 'undefined' ? document.body : null,
    menuPlacement: 'auto',
    noOptionsMessage: () => noOptionsMessage,
    classNamePrefix: 'rs',
    formatOptionLabel: formatTagOption,
  };

  if (creatable) {
    return (
      <CreatableSelect
        {...common}
        onCreateOption={onCreate}
        formatCreateLabel={(text) => `Create tag “${text.trim()}”`}
        isValidNewOption={(text) => {
          const t = text.trim().toLowerCase();
          return t.length > 0 && !tags.some((tag) => tag.label.toLowerCase() === t);
        }}
      />
    );
  }
  return <Select {...common} />;
};

TagSelect.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), label: PropTypes.string })).isRequired,
  value: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.any, label: PropTypes.string })).isRequired,
  onChange: PropTypes.func.isRequired,
  creatable: PropTypes.bool,
  onCreate: PropTypes.func,
  placeholder: PropTypes.string,
  inputId: PropTypes.string,
  isDisabled: PropTypes.bool,
  noOptionsMessage: PropTypes.string,
};


export default TagSelect;
