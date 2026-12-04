import { describe, expect, it } from 'vitest';
import config from '../public/data/site-config.json';
import { makeParticipantKey, normalizeStatus } from '../src/lib/participants';

describe('site-config', () => {
  it('keeps all 49 participant entries', () => {
    const participants = (config as { participants: Record<string, string> }).participants;
    expect(Object.keys(participants).length).toBe(49);
    expect(participants['Faras Fadhil Firdaus|XII TJKT 2']).toBe('Lolos');
    expect(participants['Almira Zakiqqah|XII AKL 3']).toBe('Tidak Lolos');
    expect(participants['Nadine CANTIK CAKEP MANIS KAWAI|VIRGO']).toBe('Tidak Lolos');
  });

  it('keeps lookup keys in Nama|Kelas form', () => {
    const participants = (config as { participants: Record<string, string> }).participants;
    for (const key of Object.keys(participants)) {
      expect(key).toContain('|');
      expect(key).toBe(key.trim());
    }
  });

  it('keeps only recognized status values', () => {
    const participants = (config as { participants: Record<string, string> }).participants;
    for (const value of Object.values(participants)) {
      expect(['Lolos', 'Tidak Lolos']).toContain(value);
    }
  });

  it('has announcement and schedule sections', () => {
    const c = config as any;
    expect(c.announcement?.status).toBe('open');
    expect(Array.isArray(c.faq)).toBe(true);
    expect(c.schedule?.orientation?.location).toBeTruthy();
  });
});

describe('participant helpers', () => {
  it('builds lookup key', () => {
    expect(makeParticipantKey('  Nama  ', ' X PM 1 ')).toBe('Nama|X PM 1');
  });

  it('normalizes status', () => {
    expect(normalizeStatus('lolos')).toBe('Lolos');
    expect(normalizeStatus('pass')).toBe('Lolos');
    expect(normalizeStatus('TIDAK LOLOS')).toBe('Tidak Lolos');
    expect(normalizeStatus('fail')).toBe('Tidak Lolos');
    expect(normalizeStatus('')).toBe('');
    expect(normalizeStatus(' unknown ')).toBe('');
  });
});
