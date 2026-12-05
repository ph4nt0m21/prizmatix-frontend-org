import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { FiSearch, FiChevronLeft, FiChevronRight, FiUserPlus } from 'react-icons/fi';
import { GetAudienceContactsAPI } from '../../../services/allApis';
import LoadingSpinner from '../../../components/common/loadingSpinner/loadingSpinner';
import StatusBadge from './statusBadge';
import ContactDetailModal from './contactDetailModal';
import AddContactModal from './addContactModal';
import {
  MARKETING_STATUS_LABELS,
  apiErrorMessage,
  contactName,
  formatDate,
  isAutoTag,
  sourceLabel,
  useDebouncedValue,
} from '../audienceUtils';
import styles from '../audience.module.scss';

const PAGE_SIZE = 25;
const MAX_CHIPS = 3;

const TagChips = ({ tags }) => {
  if (!tags?.length) return <span className={styles.mutedText}>No tags</span>;
  const shown = tags.slice(0, MAX_CHIPS);
  return (
    <div className={styles.chipList}>
      {shown.map((tag) => (
        <span key={tag.id} className={styles.chip} title={isAutoTag(tag) ? `${tag.label} (added automatically)` : tag.label}>
          <span>{tag.label}</span>
          {isAutoTag(tag) && <span className={styles.autoMarker}>auto</span>}
        </span>
      ))}
      {tags.length > MAX_CHIPS && <span className={styles.chipMore}>+{tags.length - MAX_CHIPS}</span>}
    </div>
  );
};

TagChips.propTypes = { tags: PropTypes.arrayOf(PropTypes.object) };

const ContactsTab = ({ tags, onDataChanged }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters live in the URL so a link from the Tags tab (?tagId=3) lands on a filtered list.
  const tagId = searchParams.get('tagId') || '';
  const status = searchParams.get('status') || '';
  const includeArchived = searchParams.get('archived') === '1';

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const search = useDebouncedValue(searchInput.trim(), 350);
  // Any filter change starts again from the first page (without a wasted fetch of the old page).
  const filterKey = JSON.stringify([search, tagId, status, includeArchived]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 0 });
  const page = pageState.key === filterKey ? pageState.page : 0;
  const setPage = (update) =>
    setPageState({ key: filterKey, page: typeof update === 'function' ? update(page) : update });

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openContactId, setOpenContactId] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const requestSeq = useRef(0);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  // Keep the debounced search in the URL too, without adding history entries per keystroke.
  useEffect(() => {
    const current = searchParams.get('search') || '';
    if (current !== search) updateParam('search', search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const loadContacts = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    try {
      const res = await GetAudienceContactsAPI({
        search,
        tagId,
        status,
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
  }, [search, tagId, status, includeArchived, page]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const contacts = data?.content || [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.page ?? page;
  const from = totalElements === 0 ? 0 : currentPage * PAGE_SIZE + 1;
  const to = Math.min(totalElements, currentPage * PAGE_SIZE + contacts.length);
  const hasFilters = Boolean(search || tagId || status);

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

  const clearFilters = () => {
    setSearchInput('');
    const next = new URLSearchParams(searchParams);
    ['search', 'tagId', 'status'].forEach((k) => next.delete(k));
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
            <p>Try a different search, tag or status.</p>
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
            yourself.
          </p>
          <button type="button" className={styles.primaryButton} onClick={() => setAddOpen(true)}>
            <FiUserPlus /> Add contact
          </button>
        </div>
      );
    }

    return (
      <>
        <div className={styles.tableWrapper} aria-busy={loading}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Contact</th>
                <th>Status</th>
                <th>Tags</th>
                <th>Source</th>
                <th className={styles.numeric}>Orders</th>
                <th>Last purchase</th>
                <th>Added</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr
                  key={c.id}
                  className={`${styles.clickableRow} ${c.archived ? styles.archivedRow : ''}`}
                  onClick={() => setOpenContactId(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setOpenContactId(c.id);
                  }}
                  tabIndex={0}
                >
                  <td>{renderName(c)}</td>
                  <td>
                    <div className={styles.chipList}>
                      <StatusBadge status={c.marketingStatus} />
                      {c.archived && <span className={`${styles.badge} ${styles.archivedBadge}`}>Archived</span>}
                    </div>
                  </td>
                  <td>
                    <TagChips tags={c.tags} />
                  </td>
                  <td className={styles.nowrap}>{sourceLabel(c.source)}</td>
                  <td className={styles.numeric}>{c.orderCount ?? 0}</td>
                  <td className={styles.nowrap}>{formatDate(c.lastPurchaseAt)}</td>
                  <td className={styles.nowrap}>{formatDate(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileList}>
          {contacts.map((c) => (
            <button
              type="button"
              key={c.id}
              className={`${styles.mobileCard} ${c.archived ? styles.archivedRow : ''}`}
              onClick={() => setOpenContactId(c.id)}
            >
              <div className={styles.mobileCardHeader}>
                {renderName(c)}
                <StatusBadge status={c.marketingStatus} />
              </div>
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
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => updateParam('archived', e.target.checked ? '1' : '')}
          />
          Show archived
        </label>
        <div className={styles.toolbarSpacer} />
        <button type="button" className={styles.primaryButton} onClick={() => setAddOpen(true)}>
          <FiUserPlus /> Add contact
        </button>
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
          tags={tags}
          onClose={() => setOpenContactId(null)}
          onChanged={handleContactChanged}
        />
      )}
      {addOpen && <AddContactModal onClose={() => setAddOpen(false)} onAdded={handleContactAdded} />}
    </div>
  );
};

ContactsTab.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.object).isRequired,
  onDataChanged: PropTypes.func.isRequired,
};

export default ContactsTab;
