import { bulanDari, hariIni, jadwal, tambahBulan, tambahHari } from './hitung';
import type { Data, Sewa, Sumber } from './tipe';

const id = () => crypto.randomUUID();
const galat = (message: string, code = 'P0001') => Object.assign(new Error(message), { code });

function contoh(): Data {
  const h = hariIni(), awal = bulanDari(h) + '-01';
  const d: Data = { kost: [], kamar: [], penghuni: [], sewa: [], tagihan: [], pembayaran: [], pengeluaran: [], pemasukan: [], bagian_keuangan: [] };
  const kost = (nama: string, alamat: string, lat: number, lng: number) => { const k = { id: id(), nama, alamat, lat, lng, diarsipkan_pada: null }; d.kost.push(k); return k.id; };
  const m = kost('Kost Melati', 'Jl. Contoh Melati No. 12', -6.9034, 107.6181), n = kost('Kost Kenanga', 'Jl. Contoh Kenanga No. 5', -6.8915, 107.6107);
  // [nama, sudah berapa bulan, selisih hari jatuh tempo dari hari ini, 'L' lunas / 'T' belum / 'S' sebagian]
  const isi: [string, string, number, ([string, number, number, string] | null)[]][] = [
    [m, 'A', 1000000, [['Andi Pratama', 11, -9, 'L'], ['Siti Rahma', 9, -4, 'L'], ['Budi Santoso', 5, -18, 'T'], ['Yoga Saputra', 10, -2, 'L'], null, ['Fajar Nugroho', 7, -12, 'L'], ['Dewi Lestari', 6, 2, 'T'], ['Putri Ayu', 8, -6, 'L']]],
    [n, 'B', 850000, [['Hendra Wijaya', 11, -14, 'L'], ['Rina Marlina', 7, -8, 'S'], ['Agus Salim', 9, -10, 'L'], null, ['Lina Kartika', 6, -1, 'L'], ['Bayu Firmansyah', 3, -5, 'L']]],
  ];
  for (const [kost_id, huruf, harga, orang] of isi) orang.forEach((o, i) => {
    const kamar = { id: id(), kost_id, nomor: huruf + (i + 1), harga, diarsipkan_pada: null }; d.kamar.push(kamar);
    if (!o) return;
    const p = { id: id(), nama: o[0], no_wa: '' }; d.penghuni.push(p);
    const masuk = tambahBulan(tambahHari(h, o[2]), -o[1]);
    const s: Sewa = { id: id(), kamar_id: kamar.id, penghuni_id: p.id, tanggal_masuk: masuk, tagih_mulai: masuk, tanggal_keluar: null, harga_sewa: harga, periode_bulan: 1, deposit_diterima: 500000, deposit_dikembalikan: 0 };
    d.sewa.push(s);
    const j = jadwal(s, tambahHari(h, 7));
    j.forEach((t, x) => {
      const g = { id: id(), sewa_id: s.id, periode_mulai: t, jatuh_tempo: t, jumlah: harga }; d.tagihan.push(g);
      const akhir = x === j.length - 1;
      if (akhir && o[3] === 'T') return;
      const tgl = t > h ? h : t;
      d.pembayaran.push({ id: id(), tagihan_id: g.id, tanggal: tgl, jumlah: akhir && o[3] === 'S' ? 400000 : harga, metode: 'transfer' });
    });
  });
  for (let b = 5; b >= 0; b--) for (const [kost_id, x] of [[m, 1], [n, 0.62]] as [string, number][]) {
    const bl = tambahBulan(awal, -b), tgl = (k: number) => { const t = tambahHari(bl, k); return t > h ? h : t; };
    const biaya = (kategori: string, jumlah: number, k: number, catatan = '') => d.pengeluaran.push({ id: id(), kost_id, tanggal: tgl(k), kategori, jumlah: Math.round(jumlah / 1000) * 1000, catatan });
    biaya('Listrik', 1150000 * x * (1 + (b % 3) * 0.04), 19, 'Tagihan listrik'); biaya('Air', 280000 * x, 17); biaya('Internet', 350000, 4);
    if (b % 2 === 0 && x === 1) biaya('Perbaikan', 300000 + b * 90000, 22, 'Servis AC');
  }
  for (let b = 5; b >= 0; b--) { const t = tambahHari(tambahBulan(awal, -b), 9), tanggal = t > h ? h : t;
    d.pemasukan.push({ id: id(), kost_id: m, tanggal, kategori: 'Laundry', jumlah: 240000 + (b % 3) * 35000, catatan: 'Laundry koin' }, { id: id(), kost_id: n, tanggal, kategori: 'Parkir', jumlah: 150000, catatan: 'Parkir mobil' }); }
  const w = new Date().toISOString();
  d.bagian_keuangan = ['tunggakan', 'pajak', 'kinerja'].map((jenis) => ({ id: id(), jenis, angka: (jenis === 'pajak' ? { batas: '500.000.000', tarif: '0,5' } : {}) as Record<string, string>, dibuat_pada: w }));
  return d;
}

export function sumberDemo(selesai: () => void): Sumber {
  const d = contoh();
  const tagih = () => { for (const s of d.sewa) for (const t of jadwal(s, tambahHari(hariIni(), 7)))
    if (!d.tagihan.some((x) => x.sewa_id === s.id && x.periode_mulai === t)) d.tagihan.push({ id: id(), sewa_id: s.id, periode_mulai: t, jatuh_tempo: t, jumlah: s.harga_sewa }); };
  return {
    demo: true, email: 'Mode demo',
    async muat() { tagih(); return structuredClone(d); },
    async tambah(t, isi) {
      const baru = isi.map((x) => {
        if (t === 'kamar' && d.kamar.some((k) => !k.diarsipkan_pada && k.kost_id === (x as any).kost_id && k.nomor.toLowerCase() === (x as any).nomor.toLowerCase())) throw galat('', '23505');
        if (t === 'pembayaran') {
          const p = x as any, g = d.tagihan.find((q) => q.id === p.tagihan_id)!;
          if (d.pembayaran.filter((q) => q.tagihan_id === g.id).reduce((a, q) => a + q.jumlah, 0) + p.jumlah > g.jumlah) throw galat('LEBIH');
        }
        return { ...(t === 'kost' || t === 'kamar' ? { diarsipkan_pada: null } : {}), ...(t === 'bagian_keuangan' ? { dibuat_pada: new Date().toISOString() } : {}), id: id(), ...x } as any;
      });
      (d[t] as any[]).push(...baru); return structuredClone(baru);
    },
    async ubah(t, i, isi) {
      const x = (d[t] as any[]).find((q) => q.id === i);
      if (t === 'tagihan' && 'jumlah' in isi && (isi as any).jumlah < d.pembayaran.filter((q) => q.tagihan_id === i).reduce((a, q) => a + q.jumlah, 0)) throw galat('KURANG');
      Object.assign(x, isi); return structuredClone(x);
    },
    async hapus(t, i) {
      if ((t === 'kost' && (d.kamar.some((k) => k.kost_id === i) || [...d.pengeluaran, ...d.pemasukan].some((k) => k.kost_id === i))) || (t === 'kamar' && d.sewa.some((s) => s.kamar_id === i))) throw galat('', '23503');
      (d[t] as any[]) = (d[t] as any[]).filter((q) => q.id !== i);
    },
    async tambahPenghuni(p) {
      if (d.sewa.some((s) => s.kamar_id === p.kamar_id && (!s.tanggal_keluar || s.tanggal_keluar > p.tanggal_masuk))) throw galat('', '23P01');
      const o = { id: id(), nama: p.nama, no_wa: p.no_wa }; d.penghuni.push(o);
      d.sewa.push({ id: id(), kamar_id: p.kamar_id, penghuni_id: o.id, tanggal_masuk: p.tanggal_masuk, tagih_mulai: p.tagih_mulai, tanggal_keluar: null, harga_sewa: p.harga_sewa, periode_bulan: p.periode_bulan, deposit_diterima: p.deposit, deposit_dikembalikan: 0 });
    },
    async akhiriSewa(i, tgl, dep) {
      Object.assign(d.sewa.find((s) => s.id === i)!, { tanggal_keluar: tgl, deposit_dikembalikan: dep });
      d.tagihan = d.tagihan.filter((t) => t.sewa_id !== i || t.periode_mulai < tgl || d.pembayaran.some((p) => p.tagihan_id === t.id));
    },
    async hapusPenghuni(i) {
      const s = new Set(d.sewa.filter((x) => x.penghuni_id === i).map((x) => x.id)), t = new Set(d.tagihan.filter((x) => s.has(x.sewa_id)).map((x) => x.id));
      if (d.pembayaran.some((p) => t.has(p.tagihan_id))) throw galat('RIWAYAT');
      d.tagihan = d.tagihan.filter((x) => !t.has(x.id)); d.sewa = d.sewa.filter((x) => !s.has(x.id)); d.penghuni = d.penghuni.filter((x) => x.id !== i);
    },
    async hapusAkun() { selesai(); },
    async keluar() { selesai(); },
  };
}
