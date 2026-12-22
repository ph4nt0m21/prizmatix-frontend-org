import React from 'react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import AttendeeDetailsModal from './attendeeDetailsModal';
import { GetCheckInHistoryAPI } from '../../../../../services/allApis';
import { formatCheckInTime } from '../../../../../utils/checkInUtil';

jest.mock('../../../../../services/allApis', () => ({ GetCheckInHistoryAPI: jest.fn() }));

const attendee = (over = {}) => ({
  ticketId: 11,
  name: 'Ana Reid',
  email: 'ana@example.com',
  orderId: '#500',
  orderDate: '01 Dec 2026 10:00 AM',
  ticketType: 'General',
  isCheckedIn: true,
  checkedInAtText: '19 Dec 2026 09:06 PM',
  checkedInBy: 'Sid',
  checkInMethodText: 'Check In All (bulk)',
  ...over,
});

const renderModal = (a) =>
  render(<AttendeeDetailsModal eventId={7} attendee={a} onClose={() => {}} onCheckIn={() => {}} onCheckOut={() => {}} />);

beforeEach(() => jest.clearAllMocks());

test('shows who checked the attendee in, how, and the history including an undo', async () => {
  GetCheckInHistoryAPI.mockResolvedValue({
    data: [
      { action: 'CHECKED_IN', method: 'SCAN', actorName: 'door-2@example.com', at: '2026-12-19T07:24:00Z' },
      { action: 'UNDONE', method: null, actorName: 'Sid', at: '2026-12-19T07:30:00Z' },
      { action: 'CHECKED_IN', method: 'BULK', actorName: 'Sid', at: '2026-12-19T08:06:30Z' },
    ],
  });

  renderModal(attendee());

  // The summary rows: each value is its own element, apart from the history lines below.
  expect(screen.getByText('Checked In By')).toBeInTheDocument();
  expect(screen.getByText('Sid')).toBeInTheDocument();
  expect(screen.getByText('Check In All (bulk)')).toBeInTheDocument();
  expect(screen.getByText('19 Dec 2026 09:06 PM')).toBeInTheDocument();

  expect(await screen.findByText('Checked in by door-2@example.com · Scanned')).toBeInTheDocument();
  expect(screen.getByText('Check-in undone by Sid')).toBeInTheDocument();
  expect(screen.getByText('Checked in by Sid · Check In All (bulk)')).toBeInTheDocument();
  expect(screen.getByText(formatCheckInTime('2026-12-19T08:06:30Z'))).toBeInTheDocument();
  expect(GetCheckInHistoryAPI).toHaveBeenCalledWith(7, 11);
});

test('a check-in from before the history existed says so instead of naming anyone', async () => {
  GetCheckInHistoryAPI.mockResolvedValue({ data: [] });

  renderModal(attendee({ checkedInBy: 'Not recorded', checkInMethodText: 'Not recorded' }));

  expect(await screen.findByText('Checked in before check-in history was recorded.')).toBeInTheDocument();
  // Both "Checked In By" and "How".
  expect(screen.getAllByText('Not recorded')).toHaveLength(2);
});

test('an attendee who is not checked in shows no check-in details', async () => {
  GetCheckInHistoryAPI.mockResolvedValue({ data: [] });

  renderModal(attendee({ isCheckedIn: false, checkedInAtText: '', checkedInBy: '', checkInMethodText: '' }));

  expect(await screen.findByText('No check-ins recorded.')).toBeInTheDocument();
  expect(screen.getByText('Not Checked In')).toBeInTheDocument();
  expect(screen.queryByText('Checked In By')).not.toBeInTheDocument();
});

test('a history that cannot be loaded does not hide the rest', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  GetCheckInHistoryAPI.mockRejectedValue(new Error('network'));

  renderModal(attendee());

  expect(await screen.findByText('The check-in history could not be loaded.')).toBeInTheDocument();
  expect(screen.getByText('Sid')).toBeInTheDocument();
  console.error.mockRestore();
});
