import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GetEmailCampaignEligibilityAPI } from '../../services/allApis';
import { formatNzDate } from './campaignV1Utils';
import styles from './campaignV1.module.scss';

const RULE_FALLBACK =
  'Campaigns are available while you have a live event and for one month after it ends.';

/**
 * Whether this organisation may create, edit, test, schedule or send campaigns right now.
 * `allowed` stays true while unknown (loading, or the check itself failed): the server
 * still refuses with CAMPAIGNS_UNAVAILABLE, and that answer refreshes this.
 */
export const useCampaignEligibility = () => {
  const [eligibility, setEligibility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await GetEmailCampaignEligibilityAPI();
      if (mounted.current) {
        setEligibility(res.data || null);
        setError(false);
      }
    } catch {
      if (mounted.current) setError(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  const allowed = !(eligibility && eligibility.eligible === false);
  return { eligibility, loading, error, allowed, refresh };
};

const unavailableReason = (eligibility) => {
  const event = eligibility?.qualifyingEvent;
  if (event?.name && eligibility?.expiresAt) {
    return `Access ended on ${formatNzDate(eligibility.expiresAt)}, one month after ${event.name} ended.`;
  }
  if (event?.name && event?.endAt) {
    return `${event.name} ended on ${formatNzDate(event.endAt)}, more than a month ago.`;
  }
  return "You don't have a live event, and none of your events ended in the last month.";
};

/** Green line when campaigns are on; a clear panel when they're not. */
export const CampaignAccessNotice = ({ eligibility, loading, error, compact = false }) => {
  const navigate = useNavigate();
  if (loading && !eligibility) return null;

  if (error && !eligibility) {
    return (
      <p className={styles.accessUnknown} role="status">
        We couldn&apos;t check whether campaigns are available right now. You can keep working;
        we&apos;ll tell you if a send isn&apos;t allowed.
      </p>
    );
  }
  if (!eligibility) return null;

  if (eligibility.eligible) {
    const event = eligibility.qualifyingEvent;
    let text = 'Campaigns are on.';
    if (eligibility.reason === 'ACTIVE_EVENT' && event?.name) {
      text = `Campaigns are on — you have a live event: ${event.name}.`;
    } else if (eligibility.reason === 'RECENT_EVENT' && eligibility.expiresAt) {
      text = `Campaigns are on until ${formatNzDate(eligibility.expiresAt)}${
        event?.name ? `, one month after ${event.name} ended` : ''
      }.`;
    }
    return (
      <p className={styles.accessOn} role="status">
        <span className={styles.accessDot} aria-hidden="true" />
        {text}
      </p>
    );
  }

  return (
    <section className={`${styles.accessPanel} ${compact ? styles.accessPanelCompact : ''}`} role="status">
      <div className={styles.accessPanelText}>
        <h2>Email campaigns are currently unavailable</h2>
        <p>{unavailableReason(eligibility)}</p>
        <p>{eligibility.message || RULE_FALLBACK}</p>
        <p className={styles.accessPanelMuted}>
          You can still look at your campaigns and their results. To create, test, schedule or send
          a campaign, publish an event.
        </p>
      </div>
      <button type="button" className={styles.primaryButton} onClick={() => navigate('/events/create')}>
        Create an event
      </button>
    </section>
  );
};
