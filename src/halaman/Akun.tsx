import { useState } from 'react';
import { useToko } from '../konteks';
import { Baris, Formulir, Isian, Judul, Kartu, Kosong, teks } from '../ui';

/** Sel yang diawali = + - @ bisa dijalankan sebagai rumus oleh Excel, jadi diberi tanda kutip. */
export const selCsv = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
function unduh(nama: string, isi: string, tipe: string) {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([isi], { type: tipe }));
  a.href = u; a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}

export function Akun() {
  const { d, g, hari, sumber, jalan, ubah } = useToko();
  const [hapus, setHapus] = useState(false);
  const csv = () => {
    const t = new Map(d.tagihan.map((x) => [x.id, x])), o = new Map(g.orang.map((x) => [x.sewa.id, x])), k = new Map(d.kost.map((x) => [x.id, x.nama]));
    const b = [...d.pembayaran.map((p) => { const q = o.get(t.get(p.tagihan_id)?.sewa_id ?? ''); return [p.tanggal, 'Masuk', 'Sewa', q?.kost.nama, q?.kamar.nomor, q?.penghuni.nama, p.jumlah]; }), ...d.pemasukan.map((p) => [p.tanggal, 'Masuk', p.kategori, k.get(p.kost_id ?? '') ?? 'Umum', '', p.catatan, p.jumlah]), ...d.pengeluaran.map((p) => [p.tanggal, 'Keluar', p.kategori, k.get(p.kost_id ?? '') ?? 'Umum', '', p.catatan, -p.jumlah])].sort((x, y) => String(x[0]).localeCompare(String(y[0])));
    unduh(`transaksi-kost-${hari}.csv`, '\ufeff' + [['Tanggal', 'Jenis', 'Kategori', 'Kost', 'Kamar', 'Keterangan', 'Jumlah'], ...b].map((r) => r.map(selCsv).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  };
  const arsipKost = d.kost.filter((k) => k.diarsipkan_pada), arsipKamar = d.kamar.filter((k) => k.diarsipkan_pada && g.kostAktif.some((x) => x.id === k.kost_id));
  return <>
    <Judul judul="Akun" sub={sumber.email} />
    <div className="petak dua-kolom">
      <Kartu judul="Data kamu" kelas="kolom"><p>Unduh catatanmu kapan saja sebagai cadangan.</p><button className="tbl penuh" onClick={csv}>Unduh transaksi (CSV untuk Excel)</button><button className="tbl penuh" onClick={() => unduh(`dashboard-kost-${hari}.json`, JSON.stringify(d, null, 2), 'application/json')}>Unduh semua data (JSON)</button><a className="tautan" href="#/privasi">Kebijakan privasi</a></Kartu>
      <Kartu judul="Sesi" kelas="kolom">{sumber.demo ? <><p>Kamu sedang memakai data contoh. Perubahanmu tidak disimpan.</p><button className="tbl utama penuh" onClick={() => sumber.keluar(false)}>Keluar dari demo</button></> : <><p>Pakai yang kedua kalau HP hilang atau kamu login di perangkat orang lain.</p><button className="tbl penuh" onClick={() => jalan(() => sumber.keluar(false))}>Keluar</button><button className="tbl penuh" onClick={() => jalan(() => sumber.keluar(true))}>Keluar dari semua perangkat</button></>}</Kartu>
      <Kartu judul="Arsip">{arsipKost.length + arsipKamar.length ? <>{arsipKost.map((k) => <Baris key={k.id} a={k.nama} sub="Kost" b={<button className="tautan" onClick={() => jalan(() => ubah('kost', k.id, { diarsipkan_pada: null }), 'Kost dipulihkan')}>Pulihkan</button>} />)}{arsipKamar.map((k) => <Baris key={k.id} a={'Kamar ' + k.nomor} sub={d.kost.find((x) => x.id === k.kost_id)?.nama} b={<button className="tautan" onClick={() => jalan(() => ubah('kamar', k.id, { diarsipkan_pada: null }), 'Kamar dipulihkan')}>Pulihkan</button>} />)}</> : <Kosong>Belum ada kost atau kamar yang diarsipkan.</Kosong>}</Kartu>
      {!sumber.demo && <Kartu judul="Hapus akun" kelas="kolom"><p>Semua kost, penghuni, dan catatan keuanganmu dihapus permanen.</p><button className="tbl garis-merah penuh" onClick={() => setHapus(true)}>Hapus akun saya</button></Kartu>}
    </div>
    {hapus && <Formulir judul="Hapus akun permanen?" tombol="Hapus akun dan semua data" bahaya tutup={() => setHapus(false)} simpan={async (f) => teks(f, 'yakin').toUpperCase() !== 'HAPUS' ? 'Ketik HAPUS untuk melanjutkan.' : jalan(() => sumber.hapusAkun())}><p>Ini tidak bisa dibatalkan. Unduh datamu dulu kalau masih dibutuhkan.</p><Isian label="Ketik HAPUS" nama="yakin" required /></Formulir>}
  </>;
}
