import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import ScannerPage from './scannerPage';
import { GetAttendeeScanner, CheckInAttendeeAPI, VerifyQrCodeAPI } from '../../services/allApis';

jest.mock('../../services/allApis', () => ({
  GetAllOrganizationEventsAPI: jest.fn(),
  GetAttendeeScanner: jest.fn(),
  CheckInAttendeeAPI: jest.fn(),
  CheckoutAttendeeAPI: jest.fn(),
  VerifyQrCodeAPI: jest.fn(),
}));
jest.mock('../../utils/authUtil', () => ({
  getUserData: () => ({ role: 'ROLE_SCANNER', assignedEventId: 5 }),
}));

// The search/filter/export bar pulls in PDF libraries jsdom cannot load; it is not under test.
jest.mock('../reports/components/toolbar', () => () => null);

// The camera: start() hands back the "code decoded" callback so a test can scan.
let mockDecoded;
jest.mock('html5-qrcode', () => ({
  Html5QrcodeScannerState: { SCANNING: 2 },
  Html5Qrcode: class {
    start(_camera, _config, onDecoded) {
      mockDecoded = onDecoded;
      return Promise.resolve();
    }
    getState() {
      return 1;
    }
    stop() {
      return Promise.resolve();
    }
    clear() {}
  },
}));

const row = (ticketId, attendeeName, checkedIn = false) => ({
  ticketId,
  attendeeName,
  ticketType: 'General',
  checkedIn,
  orderId: 100 + ticketId,
});

/** Loads the list, scans order #101 (Ana) and closes the pop-up: the state door staff work in. */
const renderAfterOneScan = async () => {
  render(<ScannerPage />);
  await screen.findByText('Ana');
  fireEvent.click(screen.getByRole('button', { name: /open scanner/i }));
  await waitFor(() => expect(mockDecoded).toBeDefined());
  await act(async () => {
    await mockDecoded('Order ID: 101');
  });
  const popup = await screen.findByRole('dialog');
  fireEvent.click(within(popup).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
};

beforeEach(() => {
  jest.clearAllMocks();
  mockDecoded = undefined;
  GetAttendeeScanner.mockResolvedValue({
    data: [row(1, 'Ana'), row(2, 'Ben'), row(3, 'Cy'), row(4, 'Dee', true)],
  });
  VerifyQrCodeAPI.mockResolvedValue({
    data: { orderId: 101, eventName: 'Test Night', attendees: [row(1, 'Ana')] },
  });
  CheckInAttendeeAPI.mockResolvedValue({ data: {} });
});

test('Check In All shows how many it covers and checks nobody in until confirmed', async () => {
  await renderAfterOneScan();

  fireEvent.click(screen.getByRole('button', { name: 'Check In All (3)' }));

  const confirm = await screen.findByRole('alertdialog');
  expect(within(confirm).getByText('Check in 3 attendees?')).toBeInTheDocument();
  expect(within(confirm).getByText(/3 of the 4 in the list have not been checked in yet/)).toBeInTheDocument();
  expect(CheckInAttendeeAPI).not.toHaveBeenCalled();

  // Second step: the button stays off until the count itself is typed.
  const confirmButton = within(confirm).getByRole('button', { name: 'Check in 3' });
  const field = within(confirm).getByLabelText(/Type 3 to confirm/);
  expect(confirmButton).toBeDisabled();
  fireEvent.change(field, { target: { value: '4' } });
  expect(confirmButton).toBeDisabled();
  fireEvent.submit(field);
  expect(CheckInAttendeeAPI).not.toHaveBeenCalled();

  fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(CheckInAttendeeAPI).not.toHaveBeenCalled();
});

test('typing the count and confirming checks in exactly the people counted', async () => {
  await renderAfterOneScan();

  fireEvent.click(screen.getByRole('button', { name: 'Check In All (3)' }));
  const confirm = await screen.findByRole('alertdialog');
  fireEvent.change(within(confirm).getByLabelText(/Type 3 to confirm/), { target: { value: '3' } });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Check in 3' }));

  await screen.findByText('Checked in 3 attendee(s) successfully.');
  expect(CheckInAttendeeAPI.mock.calls.map(([id]) => id).sort()).toEqual([1, 2, 3]);
  // Recorded as one bulk check-in: every ticket carries the same batch id.
  const hows = CheckInAttendeeAPI.mock.calls.map(([, how]) => how);
  expect(hows.every((how) => how.method === 'BULK')).toBe(true);
  expect(hows[0].batchId).toBeTruthy();
  expect(new Set(hows.map((how) => how.batchId)).size).toBe(1);
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Check In All' })).toBeInTheDocument();
});

test('a partial failure reports what worked and what did not', async () => {
  CheckInAttendeeAPI.mockImplementation((id) =>
    id === 2 ? Promise.reject(new Error('network')) : Promise.resolve({ data: {} })
  );
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await renderAfterOneScan();

  fireEvent.click(screen.getByRole('button', { name: 'Check In All (3)' }));
  const confirm = await screen.findByRole('alertdialog');
  fireEvent.change(within(confirm).getByLabelText(/Type 3 to confirm/), { target: { value: '3' } });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Check in 3' }));

  await screen.findByText('Checked in 2, but 1 of 3 could not be checked in. Please try them again.');
  expect(screen.getByRole('button', { name: 'Check In All (1)' })).toBeInTheDocument();
  console.error.mockRestore();
});

test('a check-in from the scan pop-up is recorded as scanned, one from the list as not scanned', async () => {
  render(<ScannerPage />);
  await screen.findByText('Ana');
  fireEvent.click(screen.getByRole('button', { name: /open scanner/i }));
  await waitFor(() => expect(mockDecoded).toBeDefined());
  await act(async () => {
    await mockDecoded('Order ID: 101');
  });

  const popup = await screen.findByRole('dialog');
  fireEvent.click(within(popup).getByRole('button', { name: /check in/i }));
  await waitFor(() => expect(CheckInAttendeeAPI).toHaveBeenCalledWith(1, { method: 'SCAN' }));
  fireEvent.click(within(popup).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  // Ben's row in the list below: nobody scanned his code.
  const benRow = screen.getByRole('row', { name: /Ben/ });
  fireEvent.click(within(benRow).getByRole('button', { name: /check in/i }));
  await waitFor(() => expect(CheckInAttendeeAPI).toHaveBeenCalledWith(2, { method: 'LIST' }));
});
