import { describe, expect, it } from 'vitest';
import config from '../public/data/site-config.json';
import { filterFaq } from '../src/lib/participants';

const faq = (config as { faq: Array<{ q: string; a: string }> }).faq;

describe('pencarian FAQ', () => {
  it('menampilkan semua item untuk query kosong', () => {
    expect(filterFaq(faq, '').length).toBe(faq.length);
    expect(filterFaq(faq, '   ').length).toBe(faq.length);
  });

  it('memfilter berdasarkan kata kunci pada pertanyaan', () => {
    const hasil = filterFaq(faq, 'cek hasil');
    expect(hasil.length).toBeGreaterThan(0);
    expect(hasil.every((x) => (x.q + x.a).toLowerCase().includes('cek hasil'))).toBe(true);
  });

  it('memfilter berdasarkan kata kunci pada jawaban', () => {
    const hasil = filterFaq(faq, 'koreksi');
    expect(hasil.length).toBeGreaterThan(0);
    expect(hasil.every((x) => (x.q + x.a).toLowerCase().includes('koreksi'))).toBe(true);
  });

  it('mengabaikan huruf besar dan spasi di sekitar query', () => {
    expect(filterFaq(faq, '  CEK HASIL  ')).toEqual(filterFaq(faq, 'cek hasil'));
  });

  it('mengembalikan array kosong saat tidak ada yang cocok', () => {
    expect(filterFaq(faq, 'tidakadaqueryini')).toEqual([]);
  });

  it('tahan terhadap data FAQ yang bukan array', () => {
    expect(filterFaq(undefined, 'cek')).toEqual([]);
  });
});
