import { describe, expect, it } from 'vitest';
import {
  advancePublishAt,
  getPublishState,
  isPublished,
  normalizeCountdown,
} from '../src/lib/participants';

const NOW = Date.parse('2026-12-04T10:00:00.000Z');

describe('countdown publish state', () => {
  it('publishes immediately when status open and no publishAt', () => {
    expect(getPublishState({ status: 'open' }, NOW)).toBe('published');
    expect(isPublished({ status: 'open' }, NOW)).toBe(true);
  });

  it('holds results while status closed even when publishAt passed', () => {
    const a = { status: 'closed', publishAt: '2026-01-01T00:00:00.000Z' };
    expect(getPublishState(a, NOW)).toBe('closed');
    expect(isPublished(a, NOW)).toBe(false);
  });

  it('schedules results before publishAt', () => {
    const a = { status: 'open', publishAt: '2026-12-05T00:00:00.000Z' };
    expect(getPublishState(a, NOW)).toBe('scheduled');
    expect(isPublished(a, NOW)).toBe(false);
  });

  it('publishes results at publishAt', () => {
    const a = { status: 'open', publishAt: '2026-12-04T10:00:00.000Z' };
    expect(getPublishState(a, NOW)).toBe('published');
    expect(isPublished(a, NOW)).toBe(true);
  });

  it('uses status when publishAt is invalid', () => {
    expect(isPublished({ status: 'open', publishAt: 'bukan-tanggal' }, NOW)).toBe(true);
    expect(isPublished({ status: 'closed', publishAt: 'bukan-tanggal' }, NOW)).toBe(false);
  });
});

describe('countdown duration', () => {
  it('clamps out-of-range values', () => {
    expect(normalizeCountdown(-1)).toBe(3);
    expect(normalizeCountdown(99)).toBe(10);
    expect(normalizeCountdown('bukan angka')).toBe(3);
    expect(normalizeCountdown('')).toBe(3);
    expect(normalizeCountdown(0)).toBe(0);
    expect(normalizeCountdown(5)).toBe(5);
  });
});

describe('publishAt advance and postpone', () => {
  it('publishes now when scheduled in the future', () => {
    const result = advancePublishAt('2026-12-10T00:00:00.000Z', 'publish-now', 3600000, NOW);
    expect(result.publishAt).toBe(new Date(NOW).toISOString());
    expect(result.changed).toBe('advanced');
  });

  it('leaves publishAt unchanged when already in the past', () => {
    const result = advancePublishAt('2026-01-01T00:00:00.000Z', 'publish-now', 3600000, NOW);
    expect(result.publishAt).toBe(new Date(NOW).toISOString());
    expect(result.changed).toBe('unchanged');
  });

  it('advances a scheduled time by one step', () => {
    const result = advancePublishAt('2026-12-04T12:00:00.000Z', 'advance', 3600000, NOW);
    expect(result.publishAt).toBe('2026-12-04T11:00:00.000Z');
    expect(result.changed).toBe('advanced');
  });

  it('postpones a scheduled time by one step', () => {
    const result = advancePublishAt('2026-12-04T12:00:00.000Z', 'postpone', 3600000, NOW);
    expect(result.publishAt).toBe('2026-12-04T13:00:00.000Z');
    expect(result.changed).toBe('postponed');
  });

  it('uses now as base when publishAt is missing', () => {
    const result = advancePublishAt(undefined, 'postpone', 3600000, NOW);
    expect(result.publishAt).toBe('2026-12-04T11:00:00.000Z');
    expect(result.changed).toBe('postponed');
  });
});
