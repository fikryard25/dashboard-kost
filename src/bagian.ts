import { angka, desimal, persen, rp, type Gabungan, type Ringkasan } from './hitung';

// Daftar bagian yang bisa ditambahkan di Keuangan. Rumusnya di sini, angkanya diisi pemilik kost.
export interface Konteks { r: Ringkasan; g: Gabungan; rataLaba: number; rataBiaya: number; omzetTahun: number; lainTahun: number; deposit: number; tahun: string; potongan: number; perKost: { nama: string; r: Ringkasan }[] }
export interface Hasil { besar: string; baris: [string, string][]; potongan?: number }
export interface Isian { k: string; label: string; tipe: 'rp' | 'persen' | 'bulat' | 'teks'; contoh: string }
export interface Definisi { nama: string; desc: string; isian: Isian[]; judul: string; rumus: string; awal?: Record<string, string>; hitung(v: Record<string, string>, c: Konteks): Hasil | null }

const koma = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const sewaBulanan = (c: Konteks) => c.g.aktif.reduce((a, o) => a + o.sewa.harga_sewa / o.sewa.periode_bulan, 0);

export const BAGIAN: Record<string, Definisi> = {
  tunggakan: { nama: 'Tunggakan', desc: 'Sewa belum dibayar, menurut lama telat', isian: [], judul: 'Belum dibayar', rumus: 'tagihan − pembayaran, dikelompokkan dari tanggal jatuh tempo.',
    hitung(_, c) {
      const t = c.g.tagihan.filter((x) => x.sisa > 0), j = (a: number, b: number) => rp(t.filter((x) => x.telat >= a && x.telat <= b).reduce((s, x) => s + x.sisa, 0));
      return { besar: j(0, 1e9), baris: [['Belum jatuh tempo', j(0, 0)], ['Telat 1–7 hari', j(1, 7)], ['Telat 8–30 hari', j(8, 30)], ['Telat lebih dari 30 hari', j(31, 1e9)]] };
    } },
  kinerja: { nama: 'Kinerja kost', desc: 'Kamar terisi, sewa tertagih, dan margin laba', isian: [], judul: 'Kamar terisi', rumus: 'terisi ÷ semua kamar; terbayar ÷ tagihan; laba ÷ uang masuk.',
    hitung(_, c) {
      const isi = c.g.kamarAktif.filter((k) => c.g.isiKamar.has(k.id)).length, semua = c.g.kamarAktif.length;
      const kosong = c.g.kamarAktif.filter((k) => !c.g.isiKamar.has(k.id)).reduce((a, k) => a + k.harga, 0);
      return semua ? { besar: persen(isi, semua) + '%', baris: [['Terisi', `${isi} dari ${semua} kamar`], ['Sewa tertagih', c.r.tagihan ? persen(c.r.tagihan - c.r.belum, c.r.tagihan) + '%' : 'Belum ada tagihan'],
        ['Margin laba', c.r.masuk ? persen(c.r.laba, c.r.masuk) + '%' : 'Belum ada uang masuk'], ['Biaya per kamar terisi', isi ? rp(c.r.keluar / isi) : '–'], ['Potensi hilang dari kamar kosong', rp(kosong)]] } : null;
    } },
  pajak: { nama: 'Pajak penghasilan', desc: 'PPh final pemilik kost perorangan', judul: 'Pajak setahun', awal: { batas: '500.000.000', tarif: '0,5' },
    isian: [{ k: 'omzet', label: 'Omzet kost setahun', tipe: 'rp', contoh: 'Kosong = dari catatan' }, { k: 'lain', label: 'Omzet usaha lain', tipe: 'rp', contoh: '0' }, { k: 'batas', label: 'Batas bebas pajak', tipe: 'rp', contoh: '500.000.000' }, { k: 'tarif', label: 'Tarif (%)', tipe: 'persen', contoh: '0,5' }],
    rumus: '(omzet kost + usaha lain − batas bebas) × tarif. Di bawah batas, pajaknya Rp0. Pastikan tarif dan syaratnya ke kantor pajak.',
    hitung(v, c) {
      const o = (angka(v.omzet) || c.omzetTahun) + angka(v.lain), b = angka(v.batas);
      if (!v.tarif || !v.batas) return null;
      if (o > 4_800_000_000) return { besar: 'Perlu dicek', baris: [['Total omzet', rp(o)], ['Batas skema ini', 'Rp4,8 miliar']] };
      const x = Math.max(0, o - b) * desimal(v.tarif) / 100;
      return { besar: rp(x), potongan: x / 12, baris: [[angka(v.omzet) ? 'Total omzet' : 'Omzet tercatat ' + c.tahun, rp(o)], [o > b ? 'Di atas batas' : 'Sisa sebelum kena pajak', rp(Math.abs(o - b))], ['Sisihkan per bulan', rp(x / 12)], ...(c.lainTahun ? [['Pemasukan di luar sewa (belum dihitung)', rp(c.lainTahun)] as [string, string]] : [])] };
    } },
  cadangan: { nama: 'Dana cadangan', desc: 'Simpanan untuk perbaikan mendadak', isian: [{ k: 'persen', label: 'Sisihkan dari uang masuk (%)', tipe: 'persen', contoh: 'Contoh: 5' }], judul: 'Sisihkan bulan ini', rumus: 'uang masuk × persen.',
    hitung(v, c) { const p = desimal(v.persen), x = c.r.masuk * p / 100; return p ? { besar: rp(x), potongan: x, baris: [['Uang masuk', rp(c.r.masuk)]] } : null; } },
  kas: { nama: 'Uang bebas dipakai', desc: 'Saldo rekening tanpa uang titipan', isian: [{ k: 'saldo', label: 'Saldo rekening', tipe: 'rp', contoh: 'Lihat di bank' }, { k: 'simpan', label: 'Simpanan lain', tipe: 'rp', contoh: '0' }], judul: 'Boleh dipakai', rumus: 'saldo − deposit penghuni − simpanan lain.',
    hitung(v, c) { const s = angka(v.saldo); return v.saldo ? { besar: rp(s - c.deposit - angka(v.simpan)), baris: [['Deposit penghuni (titipan)', rp(c.deposit)], ['Simpanan lain', rp(angka(v.simpan))]] } : null; } },
  pbb: { nama: 'PBB', desc: 'Pajak bumi dan bangunan, dicicil per bulan', isian: [{ k: 'tahun', label: 'PBB setahun', tipe: 'rp', contoh: 'Lihat di SPPT' }], judul: 'Sisihkan per bulan', rumus: 'PBB setahun ÷ 12.',
    hitung(v) { const t = angka(v.tahun); return t ? { besar: rp(t / 12), potongan: t / 12, baris: [['PBB setahun', rp(t)]] } : null; } },
  cicilan: { nama: 'Cicilan bank', desc: 'KPR atau pinjaman untuk membangun kost', isian: [{ k: 'bulan', label: 'Cicilan per bulan', tipe: 'rp', contoh: '2.000.000' }, { k: 'sisa', label: 'Sisa berapa bulan', tipe: 'bulat', contoh: '60' }], judul: 'Sisa yang harus dibayar', rumus: 'cicilan per bulan × sisa bulan.',
    hitung(v, c) { const b = angka(v.bulan), s = angka(v.sisa); return b ? { besar: s ? rp(b * s) : 'Isi sisa bulan', potongan: b, baris: [['Potongan per bulan', rp(b)], ['Porsi dari laba', c.r.laba > 0 ? persen(b, c.r.laba) + '%' : '–']] } : null; } },
  daerah: { nama: 'Pajak daerah', desc: 'Kalau pemda di kotamu memungut pajak kost', isian: [{ k: 'tarif', label: 'Tarif dari pemda (%)', tipe: 'persen', contoh: 'Tanya Bapenda' }], judul: 'Dipungut dari penghuni', rumus: 'uang sewa masuk × tarif. Ini uang titipan, jadi tidak mengurangi laba.',
    hitung(v, c) { const p = desimal(v.tarif); return p ? { besar: rp(c.r.sewa * p / 100), baris: [['Uang sewa masuk', rp(c.r.sewa)]] } : null; } },
  barang: { nama: 'Ganti barang', desc: 'AC, kasur, atau pompa yang perlu diganti nanti', isian: [{ k: 'harga', label: 'Harga satuan', tipe: 'rp', contoh: '4.000.000' }, { k: 'jumlah', label: 'Jumlah', tipe: 'bulat', contoh: '6' }, { k: 'umur', label: 'Umur pakai (tahun)', tipe: 'bulat', contoh: '8' }], judul: 'Sisihkan per bulan', rumus: 'harga × jumlah ÷ (umur pakai × 12).',
    hitung(v) { const t = angka(v.harga) * angka(v.jumlah), y = angka(v.umur); return t && y ? { besar: rp(t / y / 12), potongan: t / y / 12, baris: [['Total harga', rp(t)], ['Diganti setiap', y + ' tahun']] } : null; } },
  impas: { nama: 'Titik impas', desc: 'Minimal kamar terisi supaya tidak rugi', isian: [], judul: 'Minimal terisi', rumus: '(rata-rata biaya + potongan bulanan) ÷ rata-rata sewa per kamar.',
    hitung(_, c) { const n = c.g.aktif.length, s = n ? sewaBulanan(c) / n : 0, t = c.rataBiaya + c.potongan; return s ? { besar: Math.ceil(t / s) + ' kamar', baris: [['Yang harus ditutup per bulan', rp(t)], ['Rata-rata sewa per kamar', rp(s)], ['Terisi sekarang', n + ' kamar']] } : null; } },
  depan: { nama: 'Perkiraan laba', desc: 'Laba per bulan kalau semua penghuni membayar', isian: [], judul: 'Perkiraan laba per bulan', rumus: 'sewa bulanan penghuni aktif − rata-rata biaya 6 bulan.',
    hitung(_, c) { const s = sewaBulanan(c); return s ? { besar: rp(s - c.rataBiaya), baris: [[`Sewa ${c.g.aktif.length} penghuni`, rp(s)], ['Rata-rata biaya', rp(c.rataBiaya)]] } : null; } },
  perkost: { nama: 'Laba per kost', desc: 'Bandingkan laba antar kost', isian: [], judul: 'Kost dengan laba terbesar', rumus: 'uang masuk − biaya, dihitung untuk tiap kost.',
    hitung(_, c) { const x = [...c.perKost].sort((a, b) => b.r.laba - a.r.laba); return x.length ? { besar: x[0].nama, baris: x.map((k) => [k.nama, rp(k.r.laba)]) } : null; } },
  modal: { nama: 'Balik modal', desc: 'Berapa lama modalmu kembali', isian: [{ k: 'awal', label: 'Modal awal', tipe: 'rp', contoh: 'Tanah, bangunan, isi' }], judul: 'Perkiraan balik modal', rumus: 'modal awal ÷ (rata-rata laba 6 bulan × 12).',
    hitung(v, c) { const a = angka(v.awal), y = c.rataLaba * 12; return a ? (y > 0 ? { besar: koma(a / y) + ' tahun', baris: [['Perkiraan laba setahun', rp(y)], ['Imbal hasil per tahun', koma(y / a * 100) + '%']] } : { besar: 'Belum bisa dihitung', baris: [['Rata-rata laba', rp(c.rataLaba)]] }) : null; } },
  target: { nama: 'Target laba', desc: 'Bandingkan laba dengan targetmu', isian: [{ k: 'laba', label: 'Target laba per bulan', tipe: 'rp', contoh: '7.000.000' }], judul: 'Tercapai', rumus: 'laba bulan ini ÷ target.',
    hitung(v, c) { const t = angka(v.laba); return t ? { besar: persen(Math.max(0, c.r.laba), t) + '%', baris: [['Laba bulan ini', rp(c.r.laba)], [t > c.r.laba ? 'Kurang' : 'Lebih', rp(Math.abs(t - c.r.laba))]] } : null; } },
  sendiri: { nama: 'Buat sendiri', desc: 'Potongan bulanan lain, misalnya asuransi', isian: [{ k: 'nama', label: 'Nama', tipe: 'teks', contoh: 'Asuransi' }, { k: 'bulan', label: 'Jumlah per bulan', tipe: 'rp', contoh: '100.000' }], judul: 'Potongan per bulan', rumus: 'jumlahnya langsung dikurangkan dari laba.',
    hitung(v) { const b = angka(v.bulan); return b ? { besar: rp(b), potongan: b, baris: [['Setahun', rp(b * 12)]] } : null; } },
};

/** Merapikan isian saat diketik. */
export function rapikan(tipe: Isian['tipe'], t: string) {
  if (tipe === 'teks') return t.slice(0, 40);
  if (tipe === 'persen') return t.replace(/[^\d.,]/g, '').slice(0, 6);
  const n = t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, tipe === 'bulat' ? 4 : 13);
  return tipe === 'rp' ? n.replace(/\B(?=(\d{3})+$)/g, '.') : n;
}
