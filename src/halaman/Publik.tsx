import { useState } from 'react';
import { KUNCI_GOOGLE } from '../lokasi';
import { klien, masukGoogle, pesanGalat } from '../supabase';

const kontak = import.meta.env.VITE_KONTAK as string | undefined;
export const Logo = () => <span className="logo"><svg aria-hidden="true" width="30" height="30" viewBox="0 0 30 30"><path d="M2 13L15 2l13 11v15H2z" fill="#2F33F5" /><rect x="11" y="17" width="8" height="11" fill="#F2F4F5" /></svg>Dashboard Kost</span>;

export function Masuk({ demo, galatAwal }: { demo: () => void; galatAwal: string }) {
  const [sibuk, setSibuk] = useState(false), [galat, setGalat] = useState(galatAwal);
  const login = async () => { setSibuk(true); setGalat(''); try { await masukGoogle(); } catch (e) { setGalat(pesanGalat(e)); setSibuk(false); } };
  return <main className="masuk"><div className="masuk-kiri"><Logo /><div><h1>Tahu siapa yang belum bayar, tanpa buka buku catatan.</h1><p>Kamar, penghuni, tagihan, dan laba semua kostmu dalam satu tempat.</p></div>
    <div className="masuk-tombol"><button className="tbl utama" disabled={!klien || sibuk} onClick={login}>{sibuk ? 'Membuka Google…' : 'Masuk dengan Google'}</button><button className="tbl" onClick={demo}>Coba dengan data contoh</button>
      <p className="galat" role="alert">{galat || (!klien ? 'Login belum diaktifkan. Kamu tetap bisa mencoba data contoh.' : '')}</p></div>
    <p className="redup">Kami hanya memakai nama dan email Google-mu untuk login. <a href="#/privasi">Kebijakan privasi</a></p></div>
    <div className="masuk-kanan" aria-hidden="true"><svg viewBox="0 0 440 440" preserveAspectRatio="xMidYMid slice"><path d="M-20 260L150 110l170 150v220M120 300L300 142l180 158M210 480V318l120-108 130 116" /></svg><div className="denah">{'LLTLKLBLLTLKLL'.split('').map((s, i) => <span key={i} className={{ L: 'lunas', T: 'telat', B: 'belum', K: 'kosong' }[s]}>{i < 8 ? 'A' + (i + 1) : 'B' + (i - 7)}</span>)}</div></div></main>;
}

export const Privasi = () => <main className="dokumen"><a className="tautan" href="#/">Kembali</a><h1>Kebijakan privasi</h1>
  <h2>Data yang disimpan</h2><p>Dari akun Google: nama, email, dan foto profil, hanya untuk login. Dari kamu: data kost, kamar, penghuni (nama dan nomor WhatsApp), tagihan, pembayaran, pemasukan, pengeluaran, dan angka yang kamu isi di Keuangan. Kami tidak meminta foto KTP.</p>
  <h2>Siapa yang bisa melihatnya</h2><p>Pengguna lain tidak bisa melihat datamu. Database memeriksa kepemilikan di setiap permintaan. Pengelola aplikasi secara teknis punya akses ke database untuk keperluan perawatan, dan tidak menjual atau membagikan datamu.</p>
  <h2>Layanan yang dipakai</h2><p>Google untuk login, Supabase untuk database, Cloudflare untuk menayangkan aplikasi, dan {KUNCI_GOOGLE ? 'Google Maps' : 'OpenStreetMap'} untuk peta. Saat peta dibuka atau lokasi dicari, layanan peta itu menerima alamat IP, area yang kamu lihat, dan kata yang kamu cari. WhatsApp hanya terbuka kalau kamu menekan Ingatkan.</p>
  <h2>Data penghuni</h2><p>Kamu yang mengisi data penghuni, jadi beri tahu mereka bahwa datanya dicatat untuk pengelolaan sewa, dan isi seperlunya saja.</p>
  <h2>Mengunduh dan menghapus</h2><p>Semua data bisa diunduh atau dihapus permanen dari halaman Akun kapan saja.{kontak && <> Pertanyaan lain: <a href={'mailto:' + kontak}>{kontak}</a>.</>}</p></main>;
