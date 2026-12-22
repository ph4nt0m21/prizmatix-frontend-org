import React from 'react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import BulkCheckInNotice from './bulkCheckInNotice';
import { formatCheckInTime } from '../../../../../utils/checkInUtil';

test('says how many were checked in at once, by whom and when', () => {
  render(
    <BulkCheckInNotice
      bulkCheckIns={[{ batchId: 'a', count: 58, actorName: 'Sid', at: '2026-12-19T08:06:30Z' }]}
    />
  );

  expect(screen.getByText('A bulk check-in was used at this event')).toBeInTheDocument();
  expect(
    screen.getByText(
      `58 attendees were checked in at once by Sid on ${formatCheckInTime('2026-12-19T08:06:30Z')}.`
    )
  ).toBeInTheDocument();
});

test('lists every bulk check-in', () => {
  render(
    <BulkCheckInNotice
      bulkCheckIns={[
        { batchId: 'b', count: 1, actorName: 'door-2@example.com', at: '2026-12-19T09:40:00Z' },
        { batchId: 'a', count: 58, actorName: 'Sid', at: '2026-12-19T08:06:30Z' },
      ]}
    />
  );

  expect(screen.getByText('Bulk check-in was used 2 times at this event')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText(/1 attendee was checked in with Check In All by door-2@example.com/)).toBeInTheDocument();
});

test('shows nothing when Check In All was never used', () => {
  const { container } = render(<BulkCheckInNotice bulkCheckIns={[]} />);

  expect(container).toBeEmptyDOMElement();
});
