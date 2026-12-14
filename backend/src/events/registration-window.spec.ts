import type { events } from '../db/schema.js';
import { registrationWindow } from './events.service.js';

type EventRow = typeof events.$inferSelect;
const now = new Date('2026-06-01T10:00:00Z');
const hours = (h: number) => new Date(now.getTime() + h * 3_600_000);

const event = (overrides: Partial<EventRow> = {}) =>
  ({
    status: 'published',
    startsAt: hours(24),
    endsAt: hours(27),
    registrationDeadline: null,
    capacity: null,
    ...overrides,
  }) as EventRow;

describe('registrationWindow', () => {
  it('is open for a published, future event with seats', () => {
    expect(registrationWindow(event({ capacity: 10 }), 9, now)).toEqual({ open: true, reason: null });
  });

  it('is closed when a moderator closed it, even with seats and time left', () => {
    expect(registrationWindow(event({ registrationClosedAt: hours(-1) }), 0, now).reason).toBe('closed');
  });

  it('is closed when full (pending + confirmed seats)', () => {
    expect(registrationWindow(event({ capacity: 10 }), 10, now).reason).toBe('full');
  });

  it('has no limit without a capacity', () => {
    expect(registrationWindow(event(), 5000, now).open).toBe(true);
  });

  it('closes at the registration deadline', () => {
    expect(registrationWindow(event({ registrationDeadline: hours(-1) }), 0, now).reason).toBe(
      'deadline_passed',
    );
  });

  it('stays open while the event is running, closes once it has ended', () => {
    expect(registrationWindow(event({ startsAt: hours(-1), endsAt: hours(2) }), 0, now).open).toBe(true);
    expect(registrationWindow(event({ startsAt: hours(-3), endsAt: hours(-1) }), 0, now).reason).toBe('ended');
  });

  it('is closed for pending, rejected and cancelled events', () => {
    for (const status of ['pending', 'rejected', 'cancelled'] as const) {
      expect(registrationWindow(event({ status }), 0, now).reason).toBe('not_published');
    }
  });
});
