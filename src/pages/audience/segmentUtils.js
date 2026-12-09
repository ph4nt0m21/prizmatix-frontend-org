import { useEffect, useState } from 'react';
import { GetAllOrganizationEventsAPI } from '../../services/allApis';
import { getUserData } from '../../utils/authUtil';
import { CONTACT_SOURCE_LABELS, MARKETING_STATUS_LABELS } from './audienceUtils';

export const MAX_CONDITIONS = 20;

/**
 * The condition fields an organiser can pick, in the order shown. `input` says which value
 * control the row shows; for LAST_PURCHASE it depends on the operator.
 */
export const SEGMENT_FIELDS = [
  {
    field: 'TAG',
    label: 'Tags',
    input: 'tags',
    operators: [
      { value: 'HAS_ANY', label: 'has any of' },
      { value: 'HAS_ALL', label: 'has all of' },
      { value: 'HAS_NONE', label: 'has none of' },
    ],
  },
  {
    field: 'EVENT',
    label: 'Bought tickets to',
    input: 'events',
    operators: [
      { value: 'BOUGHT_ANY', label: 'any of' },
      { value: 'BOUGHT_NONE', label: 'none of' },
    ],
  },
  {
    field: 'TICKET_TYPE',
    label: 'Bought ticket type',
    input: 'ticketTypes',
    operators: [{ value: 'BOUGHT_ANY', label: 'any of' }],
  },
  {
    field: 'EVENT_CITY',
    label: 'Event city',
    input: 'cities',
    operators: [{ value: 'BOUGHT_IN', label: 'bought tickets in' }],
  },
  {
    field: 'LOCATION',
    label: 'Contact’s location',
    input: 'text',
    operators: [{ value: 'CONTAINS', label: 'contains' }],
  },
  {
    field: 'SOURCE',
    label: 'How they were added',
    input: 'sources',
    operators: [{ value: 'IS_ANY', label: 'is any of' }],
  },
  {
    field: 'MARKETING_STATUS',
    label: 'Marketing status',
    input: 'statuses',
    operators: [{ value: 'IS_ANY', label: 'is any of' }],
  },
  {
    field: 'SENDABLE',
    label: 'Can be emailed',
    input: 'yesno',
    operators: [{ value: 'IS', label: 'is' }],
  },
  {
    field: 'DATE_ADDED',
    label: 'Date added',
    input: 'date',
    operators: [
      { value: 'BEFORE', label: 'before' },
      { value: 'AFTER', label: 'after' },
    ],
  },
  {
    field: 'LAST_PURCHASE',
    label: 'Last purchase',
    input: 'date',
    operators: [
      { value: 'BEFORE', label: 'before' },
      { value: 'AFTER', label: 'after' },
      { value: 'WITHIN_DAYS', label: 'in the last' },
    ],
  },
  {
    field: 'ORDER_COUNT',
    label: 'Number of orders',
    input: 'number',
    operators: [{ value: 'AT_LEAST', label: 'at least' }],
  },
];

export const fieldDef = (field) => SEGMENT_FIELDS.find((f) => f.field === field) || SEGMENT_FIELDS[0];

export const inputFor = (field, operator) => {
  if (field === 'LAST_PURCHASE' && operator === 'WITHIN_DAYS') return 'days';
  return fieldDef(field).input;
};

const MULTI_INPUTS = ['tags', 'events', 'ticketTypes', 'cities', 'sources', 'statuses'];

export const emptyValueFor = (input) => {
  if (MULTI_INPUTS.includes(input)) return [];
  if (input === 'yesno') return true;
  return '';
};

let keySeq = 0;
const nextKey = () => {
  keySeq += 1;
  return `c${keySeq}`;
};

export const newCondition = (field = 'TAG') => {
  const def = fieldDef(field);
  const operator = def.operators[0].value;
  return { key: nextKey(), field, operator, value: emptyValueFor(inputFor(field, operator)), eventIds: [] };
};

/** API condition -> editor row (numbers in inputs are kept as strings while editing). */
export const fromApiCondition = (c) => {
  const def = fieldDef(c.field);
  const operator = def.operators.some((o) => o.value === c.operator) ? c.operator : def.operators[0].value;
  const input = inputFor(def.field, operator);
  let value = c.value;
  if (MULTI_INPUTS.includes(input)) value = Array.isArray(value) ? value : [];
  else if (input === 'yesno') value = value !== false && value !== 'false';
  else value = value === null || value === undefined ? '' : String(value);
  return { key: nextKey(), field: def.field, operator, value, eventIds: [] };
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Why a row can't be used yet (null when it's complete). */
export const conditionProblem = (c) => {
  const input = inputFor(c.field, c.operator);
  switch (input) {
    case 'tags':
      return c.value.length ? null : 'Choose at least one tag';
    case 'events':
      return c.value.length ? null : 'Choose at least one event';
    case 'ticketTypes':
      return c.value.length ? null : 'Choose at least one ticket type';
    case 'cities':
      return c.value.length ? null : 'Choose at least one city';
    case 'sources':
    case 'statuses':
      return c.value.length ? null : 'Choose at least one option';
    case 'text':
      return String(c.value).trim() ? null : 'Type some text to look for';
    case 'yesno':
      return null;
    case 'date':
      return DATE_RE.test(c.value) ? null : 'Choose a date';
    case 'days': {
      const n = Number(c.value);
      return c.value !== '' && Number.isInteger(n) && n >= 1 ? null : 'Enter a number of days (1 or more)';
    }
    case 'number': {
      const n = Number(c.value);
      return c.value !== '' && Number.isInteger(n) && n >= 0 ? null : 'Enter a whole number';
    }
    default:
      return null;
  }
};

/** Editor row -> API condition { field, operator, value }. */
export const toApiCondition = (c) => {
  const input = inputFor(c.field, c.operator);
  let { value } = c;
  if (input === 'text') value = String(value).trim();
  if (input === 'days' || input === 'number') value = Number(value);
  if (input === 'yesno') value = Boolean(value);
  return { field: c.field, operator: c.operator, value };
};

export const toDefinition = (match, conditions) => ({
  match,
  conditions: conditions.filter((c) => !conditionProblem(c)).map(toApiCondition),
});

/* ---------------- Plain-language summary ---------------- */

const quote = (s) => `“${s}”`;

const joinList = (items, word) => {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
};

/** "2026-12-03" -> "3 Dec 2026", read as a calendar date (no timezone shift). */
export const formatDay = (ymd) => {
  if (!DATE_RE.test(ymd || '')) return ymd || '';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * One phrase per condition that reads after "Contacts who", e.g. `are tagged “VIP” or “Auckland”`.
 * lookups = { tagName(id), eventName(id), ticketTypeName(id) }
 */
export const describeCondition = (c, lookups) => {
  const { tagName, eventName, ticketTypeName } = lookups;
  const v = c.value;
  switch (c.field) {
    case 'TAG': {
      const names = v.map((id) => quote(tagName(id)));
      if (c.operator === 'HAS_ALL') return `are tagged ${joinList(names, 'and')}`;
      if (c.operator === 'HAS_NONE') return `aren’t tagged ${joinList(names, 'or')}`;
      return `are tagged ${joinList(names, 'or')}`;
    }
    case 'EVENT': {
      const names = v.map((id) => eventName(id));
      if (c.operator === 'BOUGHT_NONE') return `never bought tickets to ${joinList(names, 'or')}`;
      return `bought tickets to ${joinList(names, 'or')}`;
    }
    case 'TICKET_TYPE':
      return `bought a ${joinList(v.map((id) => ticketTypeName(id)), 'or')} ticket`;
    case 'EVENT_CITY':
      return `bought tickets to an event in ${joinList(v, 'or')}`;
    case 'LOCATION':
      return `have a location containing ${quote(String(v).trim())}`;
    case 'SOURCE':
      return `were added by ${joinList(v.map((s) => (CONTACT_SOURCE_LABELS[s] || s).toLowerCase()), 'or')}`;
    case 'MARKETING_STATUS':
      return `have the status ${joinList(v.map((s) => quote(MARKETING_STATUS_LABELS[s] || s)), 'or')}`;
    case 'SENDABLE':
      return v ? 'can be emailed' : 'can’t be emailed';
    case 'DATE_ADDED':
      return `were added ${c.operator === 'BEFORE' ? 'before' : 'after'} ${formatDay(v)}`;
    case 'LAST_PURCHASE':
      if (c.operator === 'WITHIN_DAYS') {
        const n = Number(v);
        return `bought a ticket in the last ${n === 1 ? 'day' : `${n} days`}`;
      }
      return `last bought a ticket ${c.operator === 'BEFORE' ? 'before' : 'after'} ${formatDay(v)}`;
    case 'ORDER_COUNT': {
      const n = Number(v);
      return `have at least ${n} ${n === 1 ? 'order' : 'orders'}`;
    }
    default:
      return c.field;
  }
};

/* ---------------- Events ---------------- */

/** The organisation's events (newest first), without those waiting in the Deleted box. */
export const useOrganizationEvents = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const organizationId = getUserData()?.organizationId;
    if (!organizationId) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    GetAllOrganizationEventsAPI(organizationId)
      .then((res) => {
        if (cancelled) return;
        const list = (Array.isArray(res.data) ? res.data : []).filter((e) => !e.pendingDeletionAt);
        list.sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0));
        setEvents(list);
      })
      .catch(() => {
        if (!cancelled) setError('We couldn’t load your events.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { events, loading, error };
};

/** Distinct venue cities of the given events, sorted. */
export const eventCities = (events) => {
  const seen = new Map();
  events.forEach((e) => {
    const city = (e.location?.city || '').trim();
    if (city && !seen.has(city.toLowerCase())) seen.set(city.toLowerCase(), city);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
};
