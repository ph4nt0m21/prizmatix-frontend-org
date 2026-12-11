import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, NavLink, useParams } from 'react-router-dom';
import { GetAudienceSummaryAPI, GetAudienceTagsAPI } from '../../services/allApis';
import ContactsTab from './components/contactsTab';
import TagsTab from './components/tagsTab';
import AutoTaggingTab from './components/autoTaggingTab';
import SegmentsTab from './components/segmentsTab';
import ImportsTab from './components/importsTab';
import { TagColorContext } from './components/tagChip';
import { apiErrorMessage } from './audienceUtils';
import styles from './audience.module.scss';

const TABS = [
  { id: 'contacts', label: 'Contacts' },
  { id: 'tags', label: 'Tags' },
  { id: 'segments', label: 'Segments' },
  { id: 'imports', label: 'Imports' },
  { id: 'auto-tagging', label: 'Auto-tagging' },
];

const SummaryStrip = ({ summary }) => {
  const items = [
    { label: 'Contacts', value: summary?.totalContacts },
    { label: 'Unsubscribed', value: summary?.unsubscribed },
    { label: 'Tags', value: summary?.tags },
    { label: 'Auto-tag rules', value: summary?.rules },
  ];
  return (
    <div className={styles.summaryStrip}>
      {items.map((item) => (
        <div key={item.label} className={styles.summaryItem}>
          <span className={styles.summaryLabel}>{item.label}</span>
          <span className={styles.summaryValue}>
            {item.value === undefined || item.value === null ? '—' : Number(item.value).toLocaleString('en-NZ')}
          </span>
        </div>
      ))}
    </div>
  );
};

/**
 * Audience: the organisation's contacts, their tags and the rules that tag buyers automatically.
 * The tab lives in the URL (/audience/contacts, /audience/tags, /audience/segments,
 * /audience/imports, /audience/auto-tagging).
 */
const AudiencePage = () => {
  const { tab } = useParams();
  const [summary, setSummary] = useState(null);
  const [tags, setTags] = useState([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsError, setTagsError] = useState(null);

  const reloadSummary = useCallback(async () => {
    try {
      const res = await GetAudienceSummaryAPI();
      setSummary(res.data || null);
    } catch (err) {
      // The strip is a nice-to-have; the tabs show their own errors.
      console.error('Failed to load audience summary', err);
    }
  }, []);

  const reloadTags = useCallback(async () => {
    try {
      // Archived tags are loaded too: the Tags tab lists them and chips keep their colour.
      const res = await GetAudienceTagsAPI({ includeArchived: true });
      const list = Array.isArray(res.data) ? res.data : [];
      list.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
      setTags(list);
      setTagsError(null);
      return list;
    } catch (err) {
      setTagsError(apiErrorMessage(err, 'We couldn’t load your tags.'));
      return null;
    } finally {
      setTagsLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadSummary();
    reloadTags();
  }, [reloadSummary, reloadTags]);

  // Anything that changes contacts, tags or rules refreshes the counts that depend on it.
  const handleDataChanged = useCallback(
    ({ tags: tagsChanged = true } = {}) => {
      reloadSummary();
      if (tagsChanged) reloadTags();
    },
    [reloadSummary, reloadTags]
  );

  // Pickers only offer tags that aren't archived.
  const activeTags = useMemo(() => tags.filter((t) => !t.archived), [tags]);
  const tagColors = useMemo(() => new Map(tags.map((t) => [t.id, t.color || null])), [tags]);

  if (!TABS.some((t) => t.id === tab)) {
    return <Navigate to="/audience/contacts" replace />;
  }

  const shared = { tags, activeTags, tagsLoading, tagsError, reloadTags, onDataChanged: handleDataChanged };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.pageHeader}>
          <h1>Audience</h1>
          <p>
            Everyone who has bought a ticket from you, plus anyone you add or import yourself. Tags and
            segments are private to your organisation, and a ticket purchase on its own isn&rsquo;t
            marketing consent.
          </p>
        </div>

        <SummaryStrip summary={summary} />

        <nav className={styles.tabs} aria-label="Audience sections">
          {TABS.map((t) => (
            <NavLink
              key={t.id}
              to={`/audience/${t.id}`}
              className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
            >
              {t.label}
            </NavLink>
          ))}
        </nav>

        <TagColorContext.Provider value={tagColors}>
          {tab === 'contacts' && <ContactsTab {...shared} />}
          {tab === 'tags' && <TagsTab {...shared} />}
          {tab === 'segments' && <SegmentsTab {...shared} />}
          {tab === 'imports' && <ImportsTab {...shared} />}
          {tab === 'auto-tagging' && <AutoTaggingTab {...shared} />}
        </TagColorContext.Provider>
      </div>
    </div>
  );
};

export default AudiencePage;
