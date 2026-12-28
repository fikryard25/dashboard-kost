import { describe, expect, it } from 'vitest';
import { angka, enamBulan, gabung, jadwal, periodeBerjalan, rapikanWa, ringkas, rp, singkat, tambahBulan } from '../src/hitung';
import { BAGIAN, rapikan, type Konteks } from '../src/bagian';
import { bacaKoordinat } from '../src/lokasi';
import type { Data } from '../src/tipe';

const d: Data = {
  kost: [{ id: 'k', nama: 'Melati', alamat: '', lat: null, lng: null, diarsipkan_pada: null }],
  kamar: [{ id: 'a1', kost_id: 'k', nomor: 'A1', harga: 1000000, diarsipkan_pada: null }, { id: 'a10', kost_id: 'k', nomor: 'A10', harga: 900000, diarsipkan_pada: null }, { id: 'a2', kost_id: 'k', nomor: 'A2', harga: 900000, diarsipkan_pada: null }],
  penghuni: [{ id: 'p', nama: 'Budi', no_wa: '' }, { id: 'q', nama: 'Ani', no_wa: '' }],
  sewa: [
    { id: 's', kamar_id: 'a1', penghuni_id: 'p', tanggal_masuk: '2026-11-10', tagih_mulai: '2026-11-10', tanggal_keluar: null, harga_sewa: 1000000, periode_bulan: 1, deposit_diterima: 500000, deposit_dikembalikan: 0 },
    { id: 'r', kamar_id: 'a2', penghuni_id: 'q', tanggal_masuk: '2026-12-30', tagih_mulai: '2026-12-30', tanggal_keluar: null, harga_sewa: 2700000, periode_bulan: 3, deposit_diterima: 0, deposit_dikembalikan: 0 }],
  tagihan: [
    { id: 't1', sewa_id: 's', periode_mulai: '2026-11-10', jatuh_tempo: '2026-11-10', jumlah: 1000000 },
    { id: 't2', sewa_id: 's', periode_mulai: '2026-12-10', jatuh_tempo: '2026-12-10', jumlah: 1000000 },
    { id: 't3', sewa_id: 'r', periode_mulai: '2026-12-30', jatuh_tempo: '2026-12-30', jumlah: 2700000 }],
  pembayaran: [{ id: 'b1', tagihan_id: 't1', tanggal: '2026-12-01', jumlah: 1000000, metode: 'tunai' }, { id: 'b2', tagihan_id: 't2', tanggal: '2026-12-12', jumlah: 400000, metode: 'tunai' }],
  pengeluaran: [{ id: 'e', kost_id: 'k', tanggal: '2026-12-05', kategori: 'Air', jumlah: 300000, catatan: '' }],
  pemasukan: [{ id: 'm', kost_id: null, tanggal: '2026-12-06', kategori: 'Laundry', jumlah: 100000, catatan: '' }],
  bagian_keuangan: [],
};
const g = gabung(d, '2026-12-28'), r = ringkas(d, g, '2026-12');
const c: Konteks = { r, g, rataLaba: 1000000, rataBiaya: 300000, omzetTahun: 1400000, lainTahun: 100000, deposit: 500000, tahun: '2026', potongan: 200000, perKost: [{ nama: 'Melati', r }] };

describe('hitungan', () => {
  it('uang masuk dari tanggal bayar, deposit tidak ikut', () => {
    expect(r).toMatchObject({ sewa: 1400000, lain: 100000, masuk: 1500000, keluar: 300000, laba: 1200000, tagihan: 3700000, belum: 3300000 });
    expect(ringkas(d, g, '2026-11').masuk).toBe(0);
    expect(ringkas(d, g, '2026-12', 'k').masuk).toBe(1400000);
    expect(r.kategoriMasuk).toEqual([{ nama: 'Sewa', jumlah: 1400000 }, { nama: 'Laundry', jumlah: 100000 }]);
  });
  it('status penghuni', () => {
    expect(g.orang.map((o) => [o.penghuni.nama, o.status, o.sisa])).toEqual([['Budi', 'telat', 600000], ['Ani', 'belum', 2700000]]);
    expect(g.orang[0].tertua!.telat).toBe(18);
    expect(g.kamarAktif.map((k) => k.nomor)).toEqual(['A1', 'A2', 'A10']);
  });
  it('tanggal', () => {
    expect(tambahBulan('2024-01-31', 1)).toBe('2024-02-29');
    expect(tambahBulan('2026-01-15', -1)).toBe('2025-12-15');
    expect(jadwal({ tanggal_masuk: '2024-01-31', tagih_mulai: '2024-02-29', tanggal_keluar: '2024-04-30', periode_bulan: 1 }, '2030-01-01')).toEqual(['2024-02-29', '2024-03-31']);
    expect(periodeBerjalan('2025-03-10', 1, '2026-12-28')).toBe('2026-12-10');
    expect(enamBulan(d, g, '2026-02').map((x) => x.bln)[0]).toBe('2025-09');
  });
  it('koordinat dari teks dan tautan', () => {
    expect(['-6.9, 107.6', 'https://www.google.com/maps/place/X/@-6.91,107.61,17z/data=!3d-6.9034!4d107.6181', 'https://maps.google.com/?q=-6.5,107.5', 'Jalan 12', '95.5, 10'].map(bacaKoordinat)).toEqual([{ lat: -6.9, lng: 107.6 }, { lat: -6.9034, lng: 107.6181 }, { lat: -6.5, lng: 107.5 }, null, null]);
  });
  it('format', () => {
    expect([rp(-1500000), singkat(5470000), singkat(450000), angka('Rp1.000')]).toEqual(['−Rp1.500.000', '5,47 jt', '450 rb', 1000]);
    expect(['0812-3456-7890', '+62 812 3456 7890', '81234567890', 'abc', '123'].map(rapikanWa)).toEqual(['6281234567890', '6281234567890', '6281234567890', '', null]);
    expect([rapikan('rp', '0015000x'), rapikan('persen', '0,5%')]).toEqual(['15.000', '0,5']);
  });
});

describe('bagian keuangan', () => {
  const h = (j: string, v: Record<string, string> = {}) => BAGIAN[j].hitung(v, c);
  it('pajak', () => {
    const v = { batas: '500.000.000', tarif: '0,5' };
    expect(h('pajak', v)).toMatchObject({ besar: 'Rp0', potongan: 0 });
    expect(h('pajak', { ...v, omzet: '620.000.000' })).toMatchObject({ besar: 'Rp600.000', potongan: 50000 });
    expect(h('pajak', { ...v, omzet: '400.000.000', lain: '200.000.000' })!.besar).toBe('Rp500.000');
    expect(h('pajak', { ...v, omzet: '5.000.000.000' })!.potongan).toBeUndefined();
  });
  it('lainnya', () => {
    expect(h('cadangan', { persen: '5' })!.potongan).toBe(75000);
    expect(h('pbb', { tahun: '2.400.000' })!.potongan).toBe(200000);
    expect(h('barang', { harga: '4.000.000', jumlah: '6', umur: '8' })!.potongan).toBe(250000);
    expect(h('cicilan', { bulan: '2.000.000', sisa: '60' })).toMatchObject({ besar: 'Rp120.000.000', potongan: 2000000 });
    expect(h('kas', { saldo: '2.000.000' })!.besar).toBe('Rp1.500.000');
    expect(h('impas')!.besar).toBe('1 kamar');
    expect(h('depan')!.besar).toBe('Rp1.600.000');
    expect(h('modal', { awal: '120.000.000' })!.besar).toBe('10 tahun');
    expect(h('tunggakan')).toMatchObject({ besar: 'Rp3.300.000' });
    for (const j of Object.keys(BAGIAN)) expect(() => h(j)).not.toThrow();
  });
});
