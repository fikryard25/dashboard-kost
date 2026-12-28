import type { Data, Kamar, Kost, Penghuni, Sewa, Tagihan } from './tipe';

// ---------- Tanggal (selalu WIB, format YYYY-MM-DD) ----------
export const hariIni = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
const ms = (iso: string) => Date.parse(iso + 'T00:00:00Z');
export const selisihHari = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86400000);
export const tambahHari = (iso: string, n: number) => new Date(ms(iso) + n * 86400000).toISOString().slice(0, 10);
/** Menambah bulan; tanggal 31 dijepit ke akhir bulan, sama seperti PostgreSQL. */
export function tambahBulan(iso: string, n: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const akhir = new Date(Date.UTC(y, m - 1 + n + 1, 0));
  akhir.setUTCDate(Math.min(d, akhir.getUTCDate()));
  return akhir.toISOString().slice(0, 10);
}
export const bulanDari = (iso: string) => iso.slice(0, 7);
export const geserBulan = (bln: string, n: number) => bulanDari(tambahBulan(bln + '-01', n));
const fmt = (o: Intl.DateTimeFormatOptions) => (iso: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', ...o }).format(ms(iso));
export const tglPendek = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
export const tglLengkap = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const namaBulan = (bln: string) => fmt({ month: 'long', year: 'numeric' })(bln + '-01');
export const blnPanjang = (bln: string) => fmt({ month: 'long' })(bln + '-01');
export const blnSingkat = (bln: string) => fmt({ month: 'short' })(bln + '-01');

// ---------- Angka ----------
export const ribuan = (n: number) => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+$)/g, '.');
export const rp = (n: number) => (Math.round(n) < 0 ? '−' : '') + 'Rp' + ribuan(n);
export const angka = (t: unknown) => Number(String(t ?? '').replace(/\D/g, '').slice(0, 13)) || 0;
export const desimal = (t: unknown) => parseFloat(String(t ?? '').replace(',', '.')) || 0;
export const persen = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export function singkat(n: number) {
  const a = Math.abs(n), k = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');
  return (n < 0 ? '−' : '') + (a >= 1e9 ? k(a / 1e9) + ' M' : a >= 1e6 ? k(a / 1e6) + ' jt' : a >= 1000 ? Math.round(a / 1000) + ' rb' : 'Rp' + Math.round(a));
}

// ---------- WhatsApp ----------
/** Mengubah 08xx / +62xx / 62xx menjadi 62xx. Mengembalikan null kalau tidak valid. */
export function rapikanWa(t: string) {
  const n = t.replace(/\D/g, '').replace(/^0/, '62').replace(/^8/, '628');
  return n === '' ? '' : /^62\d{8,13}$/.test(n) ? n : null;
}

/** Tanggal mulai tiap periode sewa dari tagih_mulai sampai batas (dipakai demo; aturannya sama dengan buat_tagihan di database). */
export function jadwal(s: Pick<Sewa, 'tanggal_masuk' | 'tagih_mulai' | 'tanggal_keluar' | 'periode_bulan'>, sampai: string) {
  const r: string[] = [];
  for (let n = 0; n < 1300; n++) {
    const t = tambahBulan(s.tanggal_masuk, n * s.periode_bulan);
    if (t > sampai || (s.tanggal_keluar && t >= s.tanggal_keluar)) break;
    if (t >= s.tagih_mulai) r.push(t);
  }
  return r;
}
/** Awal periode yang sedang berjalan, untuk penghuni yang sudah lama masuk. */
export function periodeBerjalan(masuk: string, periode: number, hari: string) {
  let t = masuk;
  for (let n = 1; n < 1300; n++) { const x = tambahBulan(masuk, n * periode); if (x > hari) break; t = x; }
  return t;
}

/** Pengganti Map.groupBy, yang belum ada di iPhone lama. */
function kelompok<T, K>(x: T[], f: (t: T) => K) {
  const m = new Map<K, T[]>();
  for (const t of x) { const k = f(t), a = m.get(k); if (a) a.push(t); else m.set(k, [t]); }
  return m;
}

// ---------- Gabungan data untuk layar ----------
export type Status = 'lunas' | 'belum' | 'telat' | 'keluar';
export interface TagihanHitung extends Tagihan { dibayar: number; sisa: number; status: 'lunas' | 'belum' | 'telat'; telat: number }
export interface Orang { penghuni: Penghuni; sewa: Sewa; kamar: Kamar; kost: Kost; tagihan: TagihanHitung[]; sisa: number; status: Status; tertua?: TagihanHitung }

export function gabung(d: Data, hari: string) {
  const bayar = new Map<string, number>();
  for (const p of d.pembayaran) bayar.set(p.tagihan_id, (bayar.get(p.tagihan_id) ?? 0) + p.jumlah);
  const tagihan: TagihanHitung[] = d.tagihan.map((t) => {
    const dibayar = bayar.get(t.id) ?? 0, sisa = t.jumlah - dibayar, telat = Math.max(0, selisihHari(t.jatuh_tempo, hari));
    return { ...t, dibayar, sisa, telat, status: sisa <= 0 ? 'lunas' : telat > 0 ? 'telat' : 'belum' };
  });
  const perSewa = kelompok(tagihan, (t) => t.sewa_id);
  const kamar = new Map(d.kamar.map((k) => [k.id, k])), kost = new Map(d.kost.map((k) => [k.id, k]));
  const sewaTerakhir = new Map<string, Sewa>();
  for (const s of d.sewa) { const l = sewaTerakhir.get(s.penghuni_id); if (!l || s.tanggal_masuk > l.tanggal_masuk) sewaTerakhir.set(s.penghuni_id, s); }
  const orang: Orang[] = [];
  for (const p of d.penghuni) {
    const s = sewaTerakhir.get(p.id), k = s && kamar.get(s.kamar_id), o = k && kost.get(k.kost_id);
    if (!s || !k || !o) continue;
    const t = (perSewa.get(s.id) ?? []).sort((a, b) => b.jatuh_tempo.localeCompare(a.jatuh_tempo));
    const belum = t.filter((x) => x.sisa > 0), tertua = belum.at(-1);
    orang.push({ penghuni: p, sewa: s, kamar: k, kost: o, tagihan: t, tertua, sisa: belum.reduce((a, x) => a + x.sisa, 0),
      status: s.tanggal_keluar ? 'keluar' : belum.some((x) => x.status === 'telat') ? 'telat' : belum.length ? 'belum' : 'lunas' });
  }
  const urut = { telat: 0, belum: 1, lunas: 2, keluar: 3 };
  orang.sort((a, b) => urut[a.status] - urut[b.status] || a.penghuni.nama.localeCompare(b.penghuni.nama));
  const aktif = orang.filter((o) => o.status !== 'keluar');
  const kostAktif = d.kost.filter((k) => !k.diarsipkan_pada).sort((a, b) => a.nama.localeCompare(b.nama));
  const idAktif = new Set(kostAktif.map((k) => k.id));
  const kamarAktif = d.kamar.filter((k) => !k.diarsipkan_pada && idAktif.has(k.kost_id))
    .sort((a, b) => a.nomor.localeCompare(b.nomor, 'id', { numeric: true }));
  return { tagihan, orang, aktif, kostAktif, kamarAktif, isiKamar: new Map(aktif.map((o) => [o.kamar.id, o])) };
}
export type Gabungan = ReturnType<typeof gabung>;

/** Uang masuk = pembayaran sewa menurut tanggal bayar + pemasukan lain; tagihan dari jatuh temponya. Deposit tidak pernah ikut. */
export function ringkas(d: Data, g: Gabungan, bln: string, kostId?: string) {
  const kamarKost = new Map(d.kamar.map((k) => [k.id, k.kost_id]));
  const sewaKost = new Map(d.sewa.map((s) => [s.id, kamarKost.get(s.kamar_id)]));
  const tagSewa = new Map(d.tagihan.map((t) => [t.id, sewaKost.get(t.sewa_id)]));
  const cocok = (k?: string | null) => !kostId || k === kostId;
  const jml = <T,>(x: T[], f: (t: T) => number) => x.reduce((a, t) => a + f(t), 0);
  const sewa = jml(d.pembayaran.filter((p) => bulanDari(p.tanggal) === bln && cocok(tagSewa.get(p.tagihan_id))), (p) => p.jumlah);
  const biaya = d.pengeluaran.filter((p) => bulanDari(p.tanggal) === bln && cocok(p.kost_id));
  const keluar = jml(biaya, (p) => p.jumlah);
  const lainnya = d.pemasukan.filter((p) => bulanDari(p.tanggal) === bln && cocok(p.kost_id)), lain = jml(lainnya, (p) => p.jumlah), masuk = sewa + lain;
  const tag = g.tagihan.filter((t) => bulanDari(t.jatuh_tempo) === bln && cocok(sewaKost.get(t.sewa_id)));
  const per = (x: typeof biaya) => [...kelompok(x, (b) => b.kategori)].map(([nama, y]) => ({ nama, jumlah: jml(y, (p) => p.jumlah) })).sort((a, b) => b.jumlah - a.jumlah);
  const kategori = per(biaya), kategoriMasuk = [...(sewa ? [{ nama: 'Sewa', jumlah: sewa }] : []), ...per(lainnya)];
  return { bln, sewa, lain, masuk, keluar, laba: masuk - keluar, tagihan: jml(tag, (t) => t.jumlah), belum: jml(tag, (t) => t.sisa), kategori, kategoriMasuk };
}
export type Ringkasan = ReturnType<typeof ringkas>;

export const enamBulan = (d: Data, g: Gabungan, bln: string) => [-5, -4, -3, -2, -1, 0].map((n) => ringkas(d, g, geserBulan(bln, n)));
/** Rata-rata hanya dari bulan yang sudah ada catatannya. */
export function rataRata(x: Ringkasan[], f: (r: Ringkasan) => number) {
  const isi = x.slice(Math.max(0, x.findIndex((r) => r.masuk || r.keluar)));
  return x.some((r) => r.masuk || r.keluar) ? isi.reduce((a, r) => a + f(r), 0) / isi.length : 0;
}
