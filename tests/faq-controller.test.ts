import { describe, expect, it } from 'vitest';
import {
  buildFaqSearch,
  filterFaqItems,
  normalizeFaqQuery,
  readFaqStateFromUrl,
  resolveFaqCategory,
} from '../src/scripts/informasi-page';

const faq = [
  { q: 'Bagaimana cara cek hasil seleksi?', a: 'Buka halaman Cek Hasil, masukkan nama lengkap dan kelas.' },
  { q: 'Nama saya tidak ditemukan, apa yang harus dilakukan?', a: 'Periksa ejaan nama, spasi, dan kelas. Hubungi pengurus untuk koreksi data.' },
  { q: 'Saya lolos seleksi. Apa langkah selanjutnya?', a: 'Pantau informasi orientasi dari pengurus PMR Wira.' },
  { q: 'Apakah portal ini menyimpan data rahasia?', a: 'Portal statis, data terbatas untuk pengumuman seleksi.' },
];

describe('FAQ controller (kategori + query)', () => {
  it('normalisasi query: lowercase, trim, collapse whitespace', () => {
    expect(normalizeFaqQuery('  CEK   HASIL  ')).toBe('cek hasil');
    expect(normalizeFaqQuery('\nNama\t\tTidak Ditemukan ')).toBe('nama tidak ditemukan');
  });

  it('query kosong menampilkan semua item pada kategori aktif', () => {
    expect(filterFaqItems(faq, 'semua', '')).toHaveLength(faq.length);
    expect(filterFaqItems(faq, 'semua', '   ')).toHaveLength(faq.length);
    // kategori "lolos" hanya item orientasi/lolos
    expect(filterFaqItems(faq, 'lolos', '')).toHaveLength(1);
  });

  it('filter gabungan kategori + query bersifat derived dari sumber', () => {
    const hasil = filterFaqItems(faq, 'data', 'tidak ditemukan');
    expect(hasil).toHaveLength(1);
    expect(hasil[0].q).toContain('Nama saya');

    // query mempersempit hasil kategori
    const sempit = filterFaqItems(faq, 'hasil', 'koreksi');
    expect(sempit).toEqual([]);
  });

  it('tidak ada hasil saat query tidak cocok', () => {
    expect(filterFaqItems(faq, 'semua', 'tidakadaqueryini')).toEqual([]);
  });

  it('tahan terhadap data bukan array / kategori aneh', () => {
    expect(filterFaqItems(undefined, 'semua', 'cek')).toEqual([]);
    expect(resolveFaqCategory('aneh')).toBe('semua');
    expect(resolveFaqCategory('')).toBe('semua');
    expect(resolveFaqCategory(null)).toBe('semua');
  });

  it('URL sync ringan: baca/tulis q dan kategori dengan aman', () => {
    expect(readFaqStateFromUrl('?q=cek%20hasil&kategori=hasil')).toEqual({ q: 'cek hasil', category: 'hasil' });
    expect(readFaqStateFromUrl('?kategori=aneh&q=')).toEqual({ q: '', category: 'semua' });
    expect(buildFaqSearch('', { q: 'nama kelas', category: 'data' })).toBe('?q=nama+kelas&kategori=data');
    expect(buildFaqSearch('?q=lama&kategori=hasil', { q: '', category: 'semua' })).toBe('');
  });
});
