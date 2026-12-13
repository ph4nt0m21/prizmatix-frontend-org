export const PUBLIC_EVENT_BASE_URL = 'https://www.prizmatix.nz/events';

/** Public help article explaining every Prizmatix fee. */
export const FEES_HELP_URL = 'https://www.prizmatix.nz/fees';
export const ORGANISER_TERMS_URL = 'https://www.prizmatix.nz/organiser-terms';
export const PRIVACY_POLICY_URL = 'https://www.prizmatix.nz/privacy';

/** Public customer-facing URL for an event (slug preferred, id fallback). */
export const getPublicEventUrl = (event = {}) => {
  const publicPath = event.slug || event.id;
  if (!publicPath) return null;
  return `${PUBLIC_EVENT_BASE_URL}/${publicPath}`;
};

export const copyPublicEventLink = async (event = {}) => {
  const url = getPublicEventUrl(event);
  if (!url) return false;
  await navigator.clipboard.writeText(url);
  return true;
};
