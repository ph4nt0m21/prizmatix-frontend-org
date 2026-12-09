import React, { useEffect, useState } from 'react';
import { GetEmailCampaignSummaryAPI } from '../../services/allApis';
import { apiErrorMessage, fmtNum, formatRate, OPENS_NOTE_FALLBACK, toNzInputParts } from './campaignV1Utils';
import styles from './campaignV1.module.scss';

const RANGES = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom dates' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

const rangeDates = (days) => ({
  from: toNzInputParts(new Date(Date.now() - (Number(days) - 1) * DAY_MS)).date,
  to: toNzInputParts(new Date()).date,
});

const StatCard = ({ label, value, sub, muted = false }) => (
  <div className={styles.statCard}>
    <p className={styles.statLabel}>{label}</p>
    <p className={`${styles.statValue} ${muted ? styles.statValueMuted : ''}`}>{value}</p>
    {sub && <p className={styles.statSub}>{sub}</p>}
  </div>
);

/** Totals across every campaign this organisation sent in a date range. */
const CampaignSummary = () => {
  const [range, setRange] = useState('30');
  const [dates, setDates] = useState(() => rangeDates(30));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const changeRange = (value) => {
    setRange(value);
    if (value !== 'custom') setDates(rangeDates(value));
  };

  useEffect(() => {
    if (!dates.from || !dates.to || dates.from > dates.to) return undefined;
    let cancelled = false;
    setLoading(true);
    GetEmailCampaignSummaryAPI(dates.from, dates.to)
      .then((res) => {
        if (!cancelled) {
          setData(res.data || null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(apiErrorMessage(err, "We couldn't load your campaign totals."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dates.from, dates.to]);

  const rates = data?.rates || {};
  const invalidRange = dates.from && dates.to && dates.from > dates.to;

  return (
    <section className={styles.summarySection} aria-labelledby="campaign-summary-title">
      <div className={styles.summaryHeader}>
        <div>
          <h2 id="campaign-summary-title">How your campaigns did</h2>
          <p>Totals for campaigns sent in this period.</p>
        </div>
        <div className={styles.rangeControls}>
          <label>
            Period
            <select value={range} onChange={(e) => changeRange(e.target.value)}>
              {RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          {range === 'custom' && (
            <>
              <label>
                From
                <input
                  type="date"
                  value={dates.from}
                  max={dates.to}
                  onChange={(e) => setDates((d) => ({ ...d, from: e.target.value }))}
                />
              </label>
              <label>
                To
                <input
                  type="date"
                  value={dates.to}
                  min={dates.from}
                  onChange={(e) => setDates((d) => ({ ...d, to: e.target.value }))}
                />
              </label>
            </>
          )}
        </div>
      </div>

      {invalidRange && <p className={styles.errorText}>The start date needs to be before the end date.</p>}
      {error && !invalidRange && <p className={styles.errorText}>{error}</p>}

      {!error && !invalidRange && (
        <div className={styles.cardGrid} aria-busy={loading}>
          <StatCard label="Campaigns sent" value={data ? fmtNum(data.campaignsSent) : '…'} />
          <StatCard label="Recipients" value={data ? fmtNum(data.recipients) : '…'} sub="Emails sent" />
          {data && data.delivered == null ? (
            <StatCard label="Delivered" value="Not reported" muted sub="Your email provider hasn't reported deliveries." />
          ) : (
            <StatCard
              label="Delivered"
              value={data ? fmtNum(data.delivered) : '…'}
              sub={data ? `${formatRate(rates.deliveryRate)} delivery rate` : null}
            />
          )}
          <StatCard
            label="Opened"
            value={data ? fmtNum(data.uniqueOpens) : '…'}
            sub={data ? `${formatRate(rates.openRate)} open rate` : null}
          />
          <StatCard
            label="Clicked"
            value={data ? fmtNum(data.uniqueClicks) : '…'}
            sub={data ? `${formatRate(rates.clickRate)} click rate` : null}
          />
          <StatCard
            label="Unsubscribed"
            value={data ? fmtNum(data.unsubscribes) : '…'}
            sub={data ? `${formatRate(rates.unsubscribeRate)} unsubscribe rate` : null}
          />
          <StatCard label="Bounced" value={data ? fmtNum(data.bounces) : '…'} />
          <StatCard label="Complaints" value={data ? fmtNum(data.complaints) : '…'} sub="Marked as spam" />
        </div>
      )}
      <p className={styles.summaryNote}>
        Opened and clicked count people, not emails. Rates are worked out from the totals for the whole
        period. {OPENS_NOTE_FALLBACK}
      </p>
    </section>
  );
};

export default CampaignSummary;
