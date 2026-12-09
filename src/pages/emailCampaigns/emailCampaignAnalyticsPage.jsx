import React, { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Chart from 'react-apexcharts';
import { toast } from 'react-toastify';
import {
  GetEmailCampaignByIdAPI,
  GetEmailCampaignAnalyticsAPI,
  GetEmailCampaignRecipientsAPI,
  DownloadEmailCampaignRecipientsCsvAPI,
} from '../../services/allApis';
import {
  apiErrorMessage,
  campaignStatusOf,
  downloadBlob,
  exclusionPhrase,
  fmtNum,
  formatNzDateTime,
  formatRate,
  NZ_TIME_ZONE,
  OPENS_NOTE_FALLBACK,
  parseServerDate,
  plural,
  snapshotSentence,
  STATUS_META,
  totalExcluded,
} from './campaignV1Utils';
import v1 from './campaignV1.module.scss';
import styles from './emailCampaignAnalyticsPage.module.scss';

// Categorical slots 1 and 2 of the shared chart palette: one hue per series, fixed order.
const SERIES_COLOURS = { opens: '#257de0', clicks: '#f47230' };

const RECIPIENT_FILTERS = [
  { key: '', label: 'Everyone' },
  { key: 'opened', label: 'Opened' },
  { key: 'clicked', label: 'Clicked' },
  { key: 'bounced', label: 'Bounced' },
  { key: 'unsubscribed', label: 'Unsubscribed' },
  { key: 'failed', label: "Couldn't send" },
];

const RECIPIENT_STATUS = {
  SENT: 'Sent',
  DELIVERED: 'Delivered',
  FAILED: "Couldn't send",
  BOUNCED: 'Bounced',
  COMPLAINED: 'Marked as spam',
};

const PAGE_SIZE = 25;

const shortDateTime = (value) => {
  const date = parseServerDate(value);
  if (!date) return '';
  return date.toLocaleString('en-NZ', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: NZ_TIME_ZONE,
  });
};

const bucketLabel = (value, bucket, narrow = false) => {
  const date = parseServerDate(value);
  if (!date) return '';
  return bucket === 'DAY'
    ? date.toLocaleDateString('en-NZ', { weekday: narrow ? undefined : 'short', day: 'numeric', month: 'short', timeZone: NZ_TIME_ZONE })
    : date.toLocaleString('en-NZ', { day: 'numeric', month: 'short', hour: 'numeric', hour12: true, timeZone: NZ_TIME_ZONE });
};

const NARROW_QUERY = '(max-width: 640px)';

/** True on phone-width screens; follows resizes and rotation. */
const useNarrowScreen = () => {
  const [narrow, setNarrow] = useState(() => Boolean(window.matchMedia?.(NARROW_QUERY).matches));
  useEffect(() => {
    const mq = window.matchMedia?.(NARROW_QUERY);
    if (!mq) return undefined;
    const onChange = () => setNarrow(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return narrow;
};

const StatCard = ({ label, value, sub, muted }) => (
  <div className={v1.statCard}>
    <p className={v1.statLabel}>{label}</p>
    <p className={`${v1.statValue} ${muted ? v1.statValueMuted : ''}`}>{value}</p>
    {sub && <p className={v1.statSub}>{sub}</p>}
  </div>
);

const Funnel = ({ snapshot, delivery, engagement, deliveryTracking }) => {
  const excludedCount = snapshot ? totalExcluded(snapshot.excluded) : 0;
  const selected = snapshot ? Number(snapshot.selected) || 0 : null;
  const sent = Number(delivery?.sent) || 0;
  const base = Math.max(selected ?? 0, sent, 1);
  const delivered = deliveryTracking ? delivery?.delivered : null;

  const rows = [];
  if (snapshot) rows.push({ key: 'selected', label: 'Selected', value: selected, help: 'Everyone your audience matched.' });
  if (snapshot) {
    rows.push({
      key: 'excluded',
      label: 'Left out before sending',
      value: excludedCount,
      excluded: true,
      help: excludedCount
        ? `${exclusionPhrase(snapshot.excluded)}. They were never emailed, so these are not delivery failures.`
        : 'Nobody was left out.',
    });
  }
  rows.push({
    key: 'sent',
    label: 'Sent',
    value: sent,
    help: Number(delivery?.failed) > 0 ? `${fmtNum(delivery.failed)} couldn't be sent.` : null,
  });
  rows.push({
    key: 'delivered',
    label: 'Delivered',
    value: delivered,
    help: delivered == null ? 'Not reported by the email provider for this campaign.' : null,
  });
  rows.push({ key: 'opened', label: 'Opened', value: engagement?.uniqueOpens, help: 'People, estimated.' });
  rows.push({ key: 'clicked', label: 'Clicked a link', value: engagement?.uniqueClicks, help: 'People.' });

  return (
    <ol className={styles.funnel}>
      {rows.map((r) => {
        const known = r.value !== null && r.value !== undefined;
        const pct = known ? Math.max(0, Math.min(100, (Number(r.value) / base) * 100)) : 0;
        return (
          <li key={r.key} className={r.excluded ? styles.funnelExcluded : undefined}>
            <span className={styles.funnelLabel}>{r.label}</span>
            <span className={styles.funnelTrack} aria-hidden="true">
              <span
                className={r.excluded ? styles.funnelBarExcluded : styles.funnelBar}
                style={{ width: known && Number(r.value) > 0 ? `max(${pct}%, 4px)` : 0 }}
              />
            </span>
            <span className={styles.funnelValue}>{known ? fmtNum(r.value) : 'Not reported'}</span>
            {r.help && <span className={styles.funnelHelp}>{r.help}</span>}
          </li>
        );
      })}
    </ol>
  );
};

const TimelineChart = ({ timeline }) => {
  const [asTable, setAsTable] = useState(false);
  const points = useMemo(() => (Array.isArray(timeline?.points) ? timeline.points : []), [timeline]);
  const bucket = timeline?.bucket === 'DAY' ? 'DAY' : 'HOUR';
  const narrow = useNarrowScreen();
  const categories = useMemo(() => points.map((p) => bucketLabel(p.t, bucket, narrow)), [points, bucket, narrow]);
  const tableLabels = useMemo(() => points.map((p) => bucketLabel(p.t, bucket)), [points, bucket]);

  const options = useMemo(
    () => ({
      chart: { type: 'line', toolbar: { show: false }, zoom: { enabled: false }, fontFamily: 'inherit' },
      colors: [SERIES_COLOURS.opens, SERIES_COLOURS.clicks],
      stroke: { width: 2, curve: 'straight' },
      markers: { size: points.length <= 2 ? 5 : 0, hover: { size: 5 } },
      dataLabels: { enabled: false },
      legend: { show: true, position: 'top', horizontalAlign: 'left', labels: { colors: '#374151' } },
      grid: { borderColor: '#F3F4F6' },
      xaxis: {
        categories,
        tickAmount: Math.min(narrow ? 3 : 8, Math.max(1, categories.length - 1)),
        tickPlacement: 'on',
        labels: {
          style: { colors: '#6B7280', fontSize: '12px' },
          rotate: narrow && bucket === 'HOUR' ? -45 : 0,
          rotateAlways: narrow && bucket === 'HOUR',
          hideOverlappingLabels: true,
        },
        title: { text: bucket === 'DAY' ? 'Day (NZ time)' : 'Hour (NZ time)', style: { color: '#6B7280', fontWeight: 500 } },
        tooltip: { enabled: false },
      },
      yaxis: {
        min: 0,
        forceNiceScale: true,
        labels: { style: { colors: '#6B7280', fontSize: '12px' }, formatter: (v) => fmtNum(Math.round(v)) },
        title: { text: 'Count', style: { color: '#6B7280', fontWeight: 500 } },
      },
      tooltip: { shared: true, intersect: false },
    }),
    [categories, bucket, points.length, narrow]
  );

  const series = useMemo(
    () => [
      { name: 'Opens', data: points.map((p) => Number(p.opens) || 0) },
      { name: 'Clicks', data: points.map((p) => Number(p.clicks) || 0) },
    ],
    [points]
  );

  if (points.length === 0) {
    return <p className={styles.emptyText}>No opens or clicks yet.</p>;
  }

  return (
    <div>
      <div className={styles.sectionTools}>
        <button type="button" className={styles.textButton} onClick={() => setAsTable((t) => !t)}>
          {asTable ? 'Show as chart' : 'Show as table'}
        </button>
      </div>
      {asTable ? (
        <div className={styles.tableScroll}>
          <table className={styles.dataTable}>
            <thead>
              <tr>
                <th scope="col">{bucket === 'DAY' ? 'Day' : 'Hour'} (NZ time)</th>
                <th scope="col" className={styles.num}>Opens</th>
                <th scope="col" className={styles.num}>Clicks</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={p.t}>
                  <td>{tableLabels[i]}</td>
                  <td className={styles.num}>{fmtNum(p.opens)}</td>
                  <td className={styles.num}>{fmtNum(p.clicks)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.chartBox} role="img" aria-label="Opens and clicks over time. Use Show as table for the numbers.">
          <Chart options={options} series={series} type="line" height={280} />
        </div>
      )}
    </div>
  );
};

const RecipientsTable = ({ campaignId }) => {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    GetEmailCampaignRecipientsAPI(campaignId, { page, size: PAGE_SIZE, filter })
      .then((res) => {
        if (!cancelled) {
          setData(res.data || null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(apiErrorMessage(err, "We couldn't load the recipients."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [campaignId, filter, page]);

  const download = async () => {
    setDownloading(true);
    try {
      const res = await DownloadEmailCampaignRecipientsCsvAPI(campaignId);
      downloadBlob(res.data, `campaign-${campaignId}-recipients.csv`);
    } catch {
      toast.error("We couldn't download the CSV.");
    } finally {
      setDownloading(false);
    }
  };

  const rows = data?.content || [];
  const totalPages = Number(data?.totalPages) || 0;
  const total = Number(data?.totalElements) || 0;

  return (
    <div>
      <div className={styles.recipientsTools}>
        <div className={styles.filterTabs} role="tablist" aria-label="Filter recipients">
          {RECIPIENT_FILTERS.map((f) => (
            <button
              key={f.key || 'all'}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={filter === f.key ? styles.filterActive : ''}
              onClick={() => {
                setFilter(f.key);
                setPage(0);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button type="button" className={styles.outlineButton} onClick={download} disabled={downloading}>
          {downloading ? 'Downloading...' : 'Download CSV'}
        </button>
      </div>

      {error ? (
        <p className={v1.errorText}>{error}</p>
      ) : (
        <div className={`${styles.tableScroll} ${loading ? styles.loadingFade : ''}`} aria-busy={loading}>
          <table className={`${styles.dataTable} ${styles.recipientTable}`}>
            <thead>
              <tr>
                <th scope="col">Recipient</th>
                <th scope="col">Status</th>
                <th scope="col">Opened</th>
                <th scope="col">Clicked</th>
                <th scope="col">Last activity</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className={styles.emptyCell}>Nobody here yet.</td>
                </tr>
              )}
              {rows.map((r, i) => (
                <tr key={`${r.email}-${i}`}>
                  <td data-label="Recipient">
                    <div className={styles.cellBody}>
                      <span className={styles.recipientEmail}>{r.email}</span>
                      {r.name && <span className={styles.recipientName}>{r.name}</span>}
                    </div>
                  </td>
                  <td data-label="Status">
                    <div className={styles.cellBody}>
                    {RECIPIENT_STATUS[r.status] || r.status || '—'}
                    {r.unsubscribedAt && (
                      <span className={styles.cellSub}>Unsubscribed {shortDateTime(r.unsubscribedAt)}</span>
                    )}
                    {r.bouncedAt && r.status !== 'BOUNCED' && (
                      <span className={styles.cellSub}>Bounced {shortDateTime(r.bouncedAt)}</span>
                    )}
                    </div>
                  </td>
                  <td data-label="Opened">
                    {r.openedAt ? (
                      <div className={styles.cellBody}>
                        {shortDateTime(r.openedAt)}
                        {Number(r.openCount) > 1 && <span className={styles.cellSub}>{fmtNum(r.openCount)} times</span>}
                      </div>
                    ) : (
                      <span className={styles.muted}>{'—'}</span>
                    )}
                  </td>
                  <td data-label="Clicked">
                    {r.clickedAt ? (
                      <div className={styles.cellBody}>
                        {shortDateTime(r.clickedAt)}
                        {Number(r.clickCount) > 1 && <span className={styles.cellSub}>{fmtNum(r.clickCount)} clicks</span>}
                      </div>
                    ) : (
                      <span className={styles.muted}>{'—'}</span>
                    )}
                  </td>
                  <td data-label="Last activity">{shortDateTime(r.lastActivityAt) || <span className={styles.muted}>{'—'}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={styles.pager}>
        <span>
          {fmtNum(total)} {plural(total, 'person', 'people')}
          {totalPages > 1 && ` · page ${page + 1} of ${totalPages}`}
        </span>
        <div>
          <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0 || loading}>
            Previous
          </button>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={loading || page + 1 >= totalPages}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};

const EmailCampaignAnalyticsPage = () => {
  const { campaignId } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.allSettled([GetEmailCampaignByIdAPI(campaignId), GetEmailCampaignAnalyticsAPI(campaignId)]).then(
      ([campaignRes, analyticsRes]) => {
        if (cancelled) return;
        if (campaignRes.status === 'fulfilled') setCampaign(campaignRes.value.data || null);
        if (analyticsRes.status === 'fulfilled') {
          setAnalytics(analyticsRes.value.data || null);
          setError(null);
        } else {
          setError(apiErrorMessage(analyticsRes.reason, "We couldn't load the results for this campaign."));
        }
        setLoading(false);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [campaignId]);

  const status = analytics?.status || (campaign ? campaignStatusOf(campaign) : null);
  const meta = status ? STATUS_META[status] : null;
  const delivery = analytics?.delivery || {};
  const engagement = analytics?.engagement || {};
  const rates = analytics?.rates || {};
  const tracking = Boolean(analytics?.deliveryTracking) && delivery.delivered != null;
  const denominatorWords = rates.denominator === 'DELIVERED' ? 'delivered emails' : 'emails sent';
  const sentAt = analytics?.sentAt || campaign?.sentAt;
  const bounceRate = Number(delivery.sent) > 0 ? Number(delivery.bounced || 0) / Number(delivery.sent) : null;

  return (
    <div className={styles.page}>
      <div className={styles.breadcrumbs}>
        <RouterLink to="/campaigns">Email Campaigns</RouterLink>
        <span aria-hidden="true">›</span>
        <span>Results</span>
      </div>

      <div className={styles.card}>
        <header className={styles.header}>
          <div className={styles.headerMain}>
            <h1>{campaign?.campaignName || 'Campaign results'}</h1>
            {meta && <span className={`${v1.statusChip} ${v1[`chip_${meta.tone}`]}`}>{meta.label}</span>}
          </div>
          {campaign?.subject && <p className={styles.subject}>Subject: {campaign.subject}</p>}
          {sentAt && <p className={styles.metaLine}>Sent {formatNzDateTime(sentAt)} (NZ time)</p>}
          {status === 'BLOCKED' && campaign?.blockedReason && (
            <p className={v1.blockedReason}>Kept, not sent: {campaign.blockedReason}</p>
          )}
        </header>

        {loading && <p className={styles.emptyText}>Loading results&hellip;</p>}
        {!loading && error && <p className={v1.errorText}>{error}</p>}

        {!loading && analytics && (
          <>
            {analytics.snapshot && <p className={styles.snapshot}>{snapshotSentence(analytics.snapshot)}</p>}

            <section aria-labelledby="headline-title" className={styles.section}>
              <h2 id="headline-title" className={styles.sectionTitle}>Headline numbers</h2>
              <p className={styles.sectionIntro}>
                Rates are worked out from {denominatorWords}
                {rates.denominator === 'DELIVERED'
                  ? ', because your email provider reported deliveries for this campaign.'
                  : tracking
                  ? '.'
                  : ', because deliveries weren’t reported for this campaign.'}{' '}
                Opened and clicked count people, not emails.
              </p>
              <div className={`${v1.cardGrid} ${styles.headlineGrid}`}>
                <StatCard
                  label="Sent"
                  value={fmtNum(delivery.sent)}
                  sub={[
                    analytics.snapshot ? `Of ${fmtNum(analytics.snapshot.final)} who could be emailed` : null,
                    Number(delivery.failed) > 0 ? `${fmtNum(delivery.failed)} couldn't be sent` : null,
                  ]
                    .filter(Boolean)
                    .join('. ')}
                />
                {tracking ? (
                  <StatCard
                    label="Delivered"
                    value={fmtNum(delivery.delivered)}
                    sub={`${formatRate(rates.deliveryRate)} of emails sent`}
                  />
                ) : (
                  <StatCard
                    label="Delivered"
                    value="Not reported"
                    muted
                    sub="Your email provider hasn't reported deliveries for this campaign."
                  />
                )}
                <StatCard
                  label="Opened"
                  value={fmtNum(engagement.uniqueOpens)}
                  sub={`${formatRate(rates.openRate)} of ${denominatorWords}. ${fmtNum(engagement.totalOpens)} opens in total.`}
                />
                <StatCard
                  label="Clicked"
                  value={fmtNum(engagement.uniqueClicks)}
                  sub={`${formatRate(rates.clickRate)} of ${denominatorWords}. ${formatRate(rates.clickToOpenRate)} of people who opened.`}
                />
                <StatCard
                  label="Unsubscribed"
                  value={fmtNum(engagement.unsubscribes)}
                  sub={`${formatRate(rates.unsubscribeRate)} of ${denominatorWords}`}
                />
                <StatCard
                  label="Bounced"
                  value={fmtNum(delivery.bounced)}
                  sub={bounceRate != null ? `${formatRate(bounceRate)} of emails sent` : null}
                />
                <StatCard label="Complaints" value={fmtNum(delivery.complaints)} sub="Marked as spam" />
              </div>
            </section>

            <section aria-labelledby="funnel-title" className={styles.section}>
              <h2 id="funnel-title" className={styles.sectionTitle}>From audience to clicks</h2>
              <p className={styles.sectionIntro}>
                People left out before sending couldn&apos;t receive campaigns (for example, they unsubscribed).
                They weren&apos;t emailed, so they aren&apos;t delivery failures.
              </p>
              <Funnel
                snapshot={analytics.snapshot}
                delivery={delivery}
                engagement={engagement}
                deliveryTracking={tracking}
              />
            </section>

            <section aria-labelledby="timeline-title" className={styles.section}>
              <h2 id="timeline-title" className={styles.sectionTitle}>Opens and clicks over time</h2>
              <TimelineChart timeline={analytics.timeline} />
            </section>

            <section aria-labelledby="links-title" className={styles.section}>
              <h2 id="links-title" className={styles.sectionTitle}>Links</h2>
              {Array.isArray(analytics.links) && analytics.links.length > 0 ? (
                <div className={styles.tableScroll}>
                  <table className={`${styles.dataTable} ${styles.linkTable}`}>
                    <thead>
                      <tr>
                        <th scope="col">Link</th>
                        <th scope="col" className={styles.num}>People who clicked</th>
                        <th scope="col" className={styles.num}>Total clicks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.links.map((l) => (
                        <tr key={l.index}>
                          <td data-label="Link">
                            <div className={styles.cellBody}>
                              <span className={styles.linkLabel}>{l.label || `Link ${Number(l.index) + 1}`}</span>
                              <span className={styles.linkUrl}>{l.url}</span>
                            </div>
                          </td>
                          <td data-label="People who clicked" className={styles.num}>{fmtNum(l.uniqueClickers)}</td>
                          <td data-label="Total clicks" className={styles.num}>{fmtNum(l.totalClicks)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className={styles.emptyText}>This email had no tracked links.</p>
              )}
              <p className={styles.sectionNote}>Unsubscribe links aren&apos;t counted here.</p>
            </section>

            <section aria-labelledby="recipients-title" className={styles.section}>
              <h2 id="recipients-title" className={styles.sectionTitle}>Recipients</h2>
              <RecipientsTable campaignId={campaignId} />
            </section>

            <p className={styles.opensNote}>{analytics.openTrackingNote || OPENS_NOTE_FALLBACK}</p>
          </>
        )}
      </div>
    </div>
  );
};

export default EmailCampaignAnalyticsPage;
