import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { FiSearch, FiChevronLeft, FiChevronRight, FiUserPlus, FiMapPin } from 'react-icons/fi';
import { GetAudienceContactsAPI, GetAudienceSegmentsAPI } from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import StatusBadge from './statusBadge';
import SendableBadge from './sendableBadge';
import { AccountMarkers, TagChips } from './contactMarkers';
import ContactDetailModal from './contactDetailModal';
import AddContactModal from './addContactModal';
import BulkTagModal from './bulkTagModal';
import {
  CONTACT_SOURCE_LABELS,
  MARKETING_STATUS_LABELS,
  apiErrorMessage,
  contactName,
  formatDate,
  sourceLabel,
  useDebouncedValue,
} from '../audienceUtils';
import styles from '../audience.module.scss';

const PAGE_SIZE = 25;
const MAX_SELECTED = 1000;
const FILTER_KEYS = ['search', 'tagId', 'status', 'source', 'sendable', 'segmentId', 'location'];

const ContactsTab = ({ tags, activeTags, onDataChanged }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters live in the URL so a link from the Tags or Segments tab lands on a filtered list.
  const tagId = searchParams.get('tagId') || '';
  const status = searchParams.get('status') || '';
  const source = searchParams.get('source') || '';
  const sendable = searchParams.get('sendable') || '';
  const segmentId = searchParams.get('segmentId') || '';
  const includeArchived = searchParams.get('archived') === '1';

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [locationInput, setLocationInput] = useState(searchParams.get('location') || '');
  const location = useDebouncedValue(locationInput.trim(), 350);

  // Any filter change starts again from the first page (without a wasted fetch of the old page).
  const filterKey = JSON.stringify([search, tagId, status, source, sendable, segmentId, location, includeArchived]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 0 });
  const page = pageState.key === filterKey ? pageState.page : 0;
  const setPage = (update) =>
    setPageState({ key: filterKey, page: typeof update === 'function' ? update(page) : update });

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openContactId, setOpenContactId] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [segments, setSegments] = useState([]);
  const requestSeq = useRef(0);

  // Selected contact ids (kept across pages, cleared when the filters change).
  const [selection, setSelection] = useState({ key: filterKey, ids: new Set() });
  const selected = selection.key === filterKey ? selection.ids : new Set();
  const setSelected = (update) =>
    setSelection({ key: filterKey, ids: typeof update === 'function' ? update(selected) : update });
  const [bulkMode, setBulkMode] = useState(null); // 'add' | 'remove'

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  // Keep the debounced text filters in the URL too, without adding history entries per keystroke.
  useEffect(() => {
    if ((searchParams.get('search') || '') !== search) updateParam('search', search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  useEffect(() => {
    if ((searchParams.get('location') || '') !== location) updateParam('location', location);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  useEffect(() => {
    GetAudienceSegmentsAPI()
      .then((res) => setSegments(Array.isArray(res.data) ? res.data : []))
      .catch(() => setSegments([])); // The filter just offers fewer choices.
  }, []);

  const loadContacts = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    try {
      const res = await GetAudienceContactsAPI({
        search,
        tagId,
        status,
        source,
        sendable,
        segmentId,
        location,
        includeArchived,
        page,
        size: PAGE_SIZE,
      });
      if (seq !== requestSeq.current) return;
      setData(res.data || null);
      setError(null);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setError(apiErrorMessage(err, 'We couldn’t load your contacts. Please try again.'));
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [search, tagId, status, source, sendable, segmentId, location, includeArchived, page]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const contacts = data?.content || [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.page ?? page;
  const from = totalElements === 0 ? 0 : currentPage * PAGE_SIZE + 1;
  const to = Math.min(totalElements, currentPage * PAGE_SIZE + contacts.length);
  const hasFilters = Boolean(search || tagId || status || source || sendable || segmentId || location);

  const pageIds = contacts.map((c) => c.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOnPageSelected = pageIds.some((id) => selected.has(id));
  const tooMany = selected.size > MAX_SELECTED;

  const toggleOne = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });

  const handleContactChanged = () => {
    loadContacts();
    onDataChanged();
  };

  const handleContactAdded = (contact) => {
    setAddOpen(false);
    loadContacts();
    onDataChanged({ tags: false });
    if (contact?.id) setOpenContactId(contact.id);
  };

  const handleBulkDone = () => {
    setBulkMode(null);
    setSelected(new Set());
    loadContacts();
    onDataChanged();
  };

  const clearFilters = () => {
    setSearchInput('');
    setLocationInput('');
    const next = new URLSearchParams(searchParams);
    FILTER_KEYS.forEach((k) => next.delete(k));
    setSearchParams(next, { replace: true });
  };

  const renderName = (c) => {
    const name = contactName(c);
    return (
      <div className={styles.nameCell}>
        <div className={name ? styles.primaryText : styles.mutedText}>{name || 'No name'}</div>
        <div className={styles.secondaryText}>{c.email}</div>
      </div>
    );
  };

  const selectBox = (c) => (
    <input
      type="checkbox"
      className={styles.rowCheckbox}
      checked={selected.has(c.id)}
      onChange={() => toggleOne(c.id)}
      onClick={(e) => e.stopPropagation()}
      aria-label={`Select ${contactName(c) || c.email}`}
    />
  );

  const renderBulkBar = () =>
    selected.size > 0 && (
      <div className={styles.bulkBar} role="region" aria-label="Selected contacts">
        <span className={styles.bulkCount}>
          {selected.size.toLocaleString('en-NZ')} selected
          {tooMany && <span className={styles.bulkWarning}> · choose {MAX_SELECTED.toLocaleString('en-NZ')} or fewer</span>}
        </span>
        <div className={styles.bulkActions}>
          <button type="button" className={styles.secondaryButton} onClick={() => setBulkMode('add')} disabled={tooMany}>
            Add tags
          </button>
          <button type="button" className={styles.secondaryButton} onClick={() => setBulkMode('remove')} disabled={tooMany}>
            Remove tags
          </button>
          <button type="button" className={styles.ghostButton} onClick={() => setSelected(new Set())}>
            Clear selection
          </button>
        </div>
      </div>
    );

  const renderBody = () => {
    if (loading && !data) {
      return (
        <div className={styles.loadingRow}>
          <LoadingSpinner size="medium" />
        </div>
      );
    }
    if (!loading && contacts.length === 0) {
      if (hasFilters) {
        return (
          <div className={styles.stateBox}>
            <h3>No contacts match these filters</h3>
            <p>Try a different search, tag, segment or status.</p>
            <button type="button" className={styles.secondaryButton} onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        );
      }
      return (
        <div className={styles.stateBox}>
          <h3>No contacts yet</h3>
          <p>
            People who buy tickets to your events appear here automatically. You can also add someone
            yourself or import a list.
          </p>
          <button type="button" className={styles.primaryButton} onClick={() => setAddOpen(true)}>
            <FiUserPlus /> Add contact
          </button>
        </div>
      );
    }

    return (
      <>
        {renderBulkBar()}
        <div className={styles.tableWrapper} aria-busy={loading}>
          <table className={`${styles.table} ${styles.contactsTable}`}>
            <thead>
              <tr>
                <th className={styles.checkCell}>
                  <input
                    type="checkbox"
                    className={styles.rowCheckbox}
                    checked={allOnPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = !allOnPageSelected && someOnPageSelected;
                    }}
                    onChange={togglePage}
                    aria-label="Select all contacts on this page"
                  />
                </th>
                <th>Contact</th>
                <th>Status</th>
                <th>Campaign emails</th>
                <th>Tags</th>
                <th>Location</th>
                <th>Source</th>
                <th className={styles.numeric}>Orders</th>
                <th>Last purchase</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr
                  key={c.id}
                  className={`${styles.clickableRow} ${c.archived ? styles.archivedRow : ''} ${
                    selected.has(c.id) ? styles.selectedRow : ''
                  }`}
                  onClick={() => setOpenContactId(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.target === e.currentTarget) setOpenContactId(c.id);
                  }}
                  tabIndex={0}
                >
                  <td className={styles.checkCell}>{selectBox(c)}</td>
                  <td>
                    {renderName(c)}
                    <AccountMarkers contact={c} />
                  </td>
                  <td>
                    <div className={styles.chipList}>
                      <StatusBadge status={c.marketingStatus} />
                      {c.archived && <span className={`${styles.badge} ${styles.archivedBadge}`}>Archived</span>}
                    </div>
                  </td>
                  <td>
                    <SendableBadge contact={c} />
                  </td>
                  <td>
                    <TagChips tags={c.tags} />
                  </td>
                  <td className={styles.locationCell}>
                    {c.location ? c.location : <span className={styles.mutedText}>—</span>}
                  </td>
                  <td className={styles.nowrap}>{sourceLabel(c.source)}</td>
                  <td className={styles.numeric}>{c.orderCount ?? 0}</td>
                  <td className={styles.nowrap}>{formatDate(c.lastPurchaseAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          <label className={styles.checkboxLabel} style={{ padding: '0 4px' }}>
            <input type="checkbox" checked={allOnPageSelected} onChange={togglePage} />
            Select all on this page
          </label>
          {contacts.map((c) => (
            <div
              key={c.id}
              className={`${styles.mobileCard} ${styles.mobileCardSelectable} ${c.archived ? styles.archivedRow : ''} ${
                selected.has(c.id) ? styles.selectedRow : ''
              }`}
            >
              <label className={styles.mobileCheck}>{selectBox(c)}</label>
              <button type="button" className={styles.mobileCardBody} onClick={() => setOpenContactId(c.id)}>
                <div className={styles.mobileCardHeader}>
                  {renderName(c)}
                  <StatusBadge status={c.marketingStatus} />
                </div>
                <div className={styles.chipList}>
                  <SendableBadge contact={c} />
                  {c.location && (
                    <span className={styles.locationInline}>
                      <FiMapPin size={12} aria-hidden="true" /> {c.location}
                    </span>
                  )}
                </div>
                <AccountMarkers contact={c} />
                <TagChips tags={c.tags} />
                <div className={styles.mobileStats}>
                  <div className={styles.mobileStat}>
                    <span>Orders</span>
                    <span>{c.orderCount ?? 0}</span>
                  </div>
                  <div className={styles.mobileStat}>
                    <span>Last bought</span>
                    <span>{formatDate(c.lastPurchaseAt)}</span>
                  </div>
                  <div className={styles.mobileStat}>
                    <span>Source</span>
                    <span>{c.archived ? 'Archived' : sourceLabel(c.source)}</span>
                  </div>
                </div>
              </button>
            </div>
          ))}
        </div>

        <div className={styles.pagination}>
          <span>
            {from}–{to} of {totalElements.toLocaleString('en-NZ')}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={loading || currentPage <= 0}
            >
              <FiChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Next page"
              onClick={() => setPage((p) => p + 1)}
              disabled={loading || currentPage >= totalPages - 1}
            >
              <FiChevronRight />
            </button>
          </div>
        </div>
      </>
    );
  };

  const liveSegments = segments.filter((s) => !s.archived || String(s.id) === segmentId);

  return (
    <div>
      <div className={styles.toolbar}>
        <label className={styles.searchBar}>
          <FiSearch size={16} />
          <input
            type="search"
            placeholder="Search name, email or phone"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search contacts"
          />
        </label>
        <div className={styles.toolbarSpacer} />
        <button type="button" className={styles.primaryButton} onClick={() => setAddOpen(true)}>
          <FiUserPlus /> Add contact
        </button>
      </div>

      <div className={styles.filterRow}>
        <select
          className={styles.select}
          value={segmentId}
          onChange={(e) => updateParam('segmentId', e.target.value)}
          aria-label="Filter by segment"
        >
          <option value="">All segments</option>
          {liveSegments.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.name}
              {s.archived ? ' (archived)' : ''}
            </option>
          ))}
        </select>
        <select
          className={styles.select}
          value={tagId}
          onChange={(e) => updateParam('tagId', e.target.value)}
          aria-label="Filter by tag"
        >
          <option value="">All tags</option>
          {tags.map((t) => (
            <option key={t.id} value={String(t.id)}>
              {t.label}
              {t.archived ? ' (archived)' : ''}
            </option>
          ))}
        </select>
        <select
          className={styles.select}
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">Any status</option>
          {Object.entries(MARKETING_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          className={styles.select}
          value={sendable}
          onChange={(e) => updateParam('sendable', e.target.value)}
          aria-label="Filter by whether campaign emails can go to them"
        >
          <option value="">Emailable or not</option>
          <option value="true">Can be emailed</option>
          <option value="false">Can&rsquo;t be emailed</option>
        </select>
        <select
          className={styles.select}
          value={source}
          onChange={(e) => updateParam('source', e.target.value)}
          aria-label="Filter by source"
        >
          <option value="">Any source</option>
          {Object.entries(CONTACT_SOURCE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className={`${styles.searchBar} ${styles.locationFilter}`}>
          <FiMapPin size={15} />
          <input
            type="search"
            placeholder="Location"
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            aria-label="Filter by location"
          />
        </label>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => updateParam('archived', e.target.checked ? '1' : '')}
          />
          Show archived
        </label>
        {hasFilters && (
          <button type="button" className={styles.ghostButton} onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {error && (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.secondaryButton} onClick={loadContacts}>
            Try again
          </button>
        </div>
      )}

      {!(error && !data) && renderBody()}

      {openContactId && (
        <ContactDetailModal
          contactId={openContactId}
          tags={activeTags}
          onClose={() => setOpenContactId(null)}
          onChanged={handleContactChanged}
        />
      )}
      {addOpen && <AddContactModal onClose={() => setAddOpen(false)} onAdded={handleContactAdded} />}
      {bulkMode && (
        <BulkTagModal
          mode={bulkMode}
          contactIds={[...selected]}
          tags={bulkMode === 'add' ? activeTags : tags}
          onClose={() => setBulkMode(null)}
          onDone={handleBulkDone}
        />
      )}
    </div>
  );
};

ContactsTab.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  activeTags: PropTypes.arrayOf(PropTypes.object).isRequired,
  onDataChanged: PropTypes.func.isRequired,
};

export default ContactsTab;
