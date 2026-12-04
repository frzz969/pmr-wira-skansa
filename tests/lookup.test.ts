import { describe, expect, it } from 'vitest';
import config from '../public/data/site-config.json';
import { lookupParticipant, makeParticipantKey } from '../src/lib/participants';

const participants = (config as { participants: Record<string, string> }).participants;

describe('lookup hasil seleksi', () => {
  it('finds a lolos entry with exact nama and kelas', () => {
    expect(lookupParticipant(participants, 'Faras Fadhil Firdaus', 'XII TJKT 2'))
      .toEqual({ found: true, status: 'Lolos' });
  });

  it('finds a tidak lolos entry with exact nama and kelas', () => {
    expect(lookupParticipant(participants, 'Almira Zakiqqah', 'XII AKL 3'))
      .toEqual({ found: true, status: 'Tidak Lolos' });
  });

  it('returns not found for wrong kelas', () => {
    expect(lookupParticipant(participants, 'Faras Fadhil Firdaus', 'X TJKT 2'))
      .toEqual({ found: false });
  });

  it('returns not found for wrong nama', () => {
    expect(lookupParticipant(participants, 'Faras Fadhil', 'XII TJKT 2'))
      .toEqual({ found: false });
  });

  it('does not case-fold or fuzzy-match nama', () => {
    expect(lookupParticipant(participants, 'faras fadhil firdaus', 'XII TJKT 2'))
      .toEqual({ found: false });
  });

  it('trims surrounding whitespace before lookup', () => {
    expect(lookupParticipant(participants, '  Faras Fadhil Firdaus  ', ' XII TJKT 2 '))
      .toEqual({ found: true, status: 'Lolos' });
  });

  it('returns not found when data is missing', () => {
    expect(lookupParticipant(undefined, 'Faras Fadhil Firdaus', 'XII TJKT 2'))
      .toEqual({ found: false });
  });

  it('returns not found for an unknown status value', () => {
    expect(lookupParticipant({ [makeParticipantKey('A', 'B')]: 'Menunggu' }, 'A', 'B'))
      .toEqual({ found: false });
  });

  it('normalizes admin status variants to a result', () => {
    expect(lookupParticipant({ 'A|B': 'pass' }, 'A', 'B'))
      .toEqual({ found: true, status: 'Lolos' });
    expect(lookupParticipant({ 'A|B': 'tidak' }, 'A', 'B'))
      .toEqual({ found: true, status: 'Tidak Lolos' });
  });
});
