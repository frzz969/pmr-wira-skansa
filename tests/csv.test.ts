import { describe, expect, it } from 'vitest';
import { parseCSV, splitCSVLine } from '../src/lib/participants';

describe('import CSV', () => {
  it('menerima header nama,kelas,status', () => {
    const result = parseCSV('nama,kelas,status\nBudi,X PM 1,Lolos\nSari,X PM 2,Tidak Lolos');
    expect(result.errors).toEqual([]);
    expect(result.rows).toEqual([
      { nama: 'Budi', kelas: 'X PM 1', status: 'Lolos' },
      { nama: 'Sari', kelas: 'X PM 2', status: 'Tidak Lolos' },
    ]);
  });

  it('menerima delimiter titik koma', () => {
    const result = parseCSV('nama;kelas;status\nBudi;X PM 1;pass');
    expect(result.errors).toEqual([]);
    expect(result.rows).toEqual([{ nama: 'Budi', kelas: 'X PM 1', status: 'Lolos' }]);
  });

  it('menerima baris tanpa header', () => {
    const result = parseCSV('Budi,X PM 1,Lolos');
    expect(result.rows).toEqual([{ nama: 'Budi', kelas: 'X PM 1', status: 'Lolos' }]);
    expect(result.errors).toEqual([]);
  });

  it('menangani kutipan ganda dan koma di dalam nama', () => {
    const result = parseCSV('nama,kelas,status\n"Budi, S",X PM 1,Lolos');
    expect(result.rows[0]).toEqual({ nama: 'Budi, S', kelas: 'X PM 1', status: 'Lolos' });
    expect(result.errors).toEqual([]);
  });

  it('menolak baris tanpa kelas', () => {
    const result = parseCSV('nama,kelas,status\nBudi,,Lolos');
    expect(result.rows).toEqual([]);
    expect(result.errors[0]).toContain('Baris 2');
  });

  it('menolak status yang tidak dikenal', () => {
    const result = parseCSV('nama,kelas,status\nBudi,X PM 1,Menunggu');
    expect(result.rows).toEqual([]);
    expect(result.errors[0]).toContain('status valid');
  });

  it('melaporkan baris valid dan baris invalid sekaligus', () => {
    const result = parseCSV('nama,kelas,status\nBudi,X PM 1,Lolos\nSari,,Lolos\nAndi,X PM 3,fail');
    expect(result.rows.length).toBe(2);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0]).toContain('Baris 3');
  });

  it('menolak CSV kosong', () => {
    const result = parseCSV('   \n  ');
    expect(result.rows).toEqual([]);
    expect(result.errors).toContain('CSV kosong.');
  });

  it('membaca baris dengan CRLF', () => {
    const result = parseCSV('nama,kelas,status\r\nBudi,X PM 1,Lolos\r\n');
    expect(result.rows).toEqual([{ nama: 'Budi', kelas: 'X PM 1', status: 'Lolos' }]);
  });

  it('splitCSVLine tidak mengira delimiter ada saat tidak ada', () => {
    expect(splitCSVLine('Budi')).toEqual(['Budi']);
    expect(splitCSVLine('Budi;X PM 1;Lolos')).toEqual(['Budi', 'X PM 1', 'Lolos']);
  });
});
