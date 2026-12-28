import { useMemo, useState } from 'react';
import { useToko } from '../konteks';
import { bulanDari, persen, ringkas, rp } from '../hitung';
import { Formulir, Ikon, Isian, Judul, Kartu, Kosong, Lencana, teks, uang } from '../ui';
import { CariLokasi, Peta } from '../Peta';
import type { Kamar, Kost } from '../tipe';

function FormKost({ kost, tutup }: { kost?: Kost; tutup: () => void }) {
  const { jalan, tambah, ubah } = useToko();
  const [t, setT] = useState(kost?.lat != null ? { lat: kost.lat, lng: kost.lng! } : null), [cari, setCari] = useState(''), [alamat, setAlamat] = useState(kost?.alamat ?? '');
  const titik = useMemo(() => (t ? [{ id: 'x', nama: 'Lokasi kost', ...t }] : []), [t]);
  const lokasi = () => {
    if (!navigator.geolocation) return setCari('Perangkat ini tidak mendukung lokasi.');
    setCari('Mencari lokasimu…');
    navigator.geolocation.getCurrentPosition((p) => { setT({ lat: p.coords.latitude, lng: p.coords.longitude }); setCari(''); }, () => setCari('Lokasi tidak bisa dibaca. Ketuk langsung di peta.'), { enableHighAccuracy: true, timeout: 15000 });
  };
  return <Formulir judul={kost ? 'Ubah kost' : 'Tambah kost'} tombol="Simpan kost" tutup={tutup} simpan={(f) => {
    const isi = { nama: teks(f, 'nama'), alamat: alamat.trim(), lat: t?.lat ?? null, lng: t?.lng ?? null };
    return jalan(() => (kost ? ubah('kost', kost.id, isi) : tambah('kost', [isi])), 'Kost tersimpan');
  }}>
    <Isian label="Nama kost" nama="nama" awal={kost?.nama} required maxLength={80} placeholder="Contoh: Kost Melati" />
    <Isian label="Alamat" nama="alamat" value={alamat} onChange={(e) => setAlamat(e.target.value)} maxLength={200} placeholder="Nama jalan dan nomor" />
    <CariLokasi pilih={(lat, lng, a) => { setT({ lat, lng }); if (a && !alamat.trim()) setAlamat(a.slice(0, 200)); }} />
    <div className="isian"><span className="label">Lokasi di peta</span><div className="peta-kecil"><Peta titik={titik} tandai={(lat, lng) => setT({ lat, lng })} label="Peta untuk menandai lokasi kost" /></div><small role="status">{cari || (t ? 'Ketuk peta atau geser pin untuk memindahkan.' : 'Ketuk peta untuk menandai lokasi. Boleh dilewati.')}</small></div>
    <button type="button" className="tbl penuh" onClick={lokasi}><Ikon n="pin" s={20} />Pakai lokasi saya sekarang</button>
  </Formulir>;
}

function FormKamar({ kost, kamar, tutup }: { kost: Kost; kamar?: Kamar; tutup: () => void }) {
  const { jalan, tambah, ubah } = useToko();
  return <Formulir judul={kamar ? 'Ubah kamar ' + kamar.nomor : 'Tambah kamar'} tombol="Simpan kamar" tutup={tutup} simpan={async (f) => {
    const harga = uang(f, 'harga'), nomor = [...new Set(teks(f, 'nomor').split(',').map((x) => x.trim()).filter(Boolean))];
    if (!nomor.length || nomor.some((n) => n.length > 20)) return 'Isi nomor kamar, paling panjang 20 huruf.';
    if (kamar && nomor.length > 1) return 'Isi satu nomor saja.';
    if (nomor.length > 50) return 'Paling banyak 50 kamar sekaligus.';
    return jalan(() => (kamar ? ubah('kamar', kamar.id, { nomor: nomor[0], harga }) : tambah('kamar', nomor.map((n) => ({ kost_id: kost.id, nomor: n, harga })))), 'Kamar tersimpan');
  }}>
    <Isian label="Nomor kamar" nama="nomor" awal={kamar?.nomor} required placeholder={kamar ? '' : 'A1, A2, A3'} bantu={kamar ? undefined : 'Beberapa kamar sekaligus? Pisahkan dengan koma.'} />
    <Isian label="Harga sewa per bulan" nama="harga" awal={kamar?.harga ?? ''} uang required placeholder="1.000.000" bantu={kamar ? 'Sewa penghuni yang sekarang tidak ikut berubah.' : undefined} />
  </Formulir>;
}

export function HalamanKost({ id }: { id?: string }) {
  const { d, g, hari, jalan, ubah, hapus } = useToko();
  const [form, setForm] = useState<null | 'kost' | 'ubah' | 'arsip' | 'kamar' | Kamar>(null), [arsipKamar, setArsipKamar] = useState<Kamar | null>(null);
  const kost = g.kostAktif.find((k) => k.id === id) ?? g.kostAktif[0];
  const titik = useMemo(() => g.kostAktif.filter((k) => k.lat != null).map((k) => ({ id: k.id, nama: k.nama, lat: k.lat!, lng: k.lng! })), [g.kostAktif]);
  const tutup = () => setForm(null);
  const tombol = <button className="tbl utama" onClick={() => setForm('kost')}><Ikon n="tambah" s={20} />Tambah kost</button>;
  if (!kost) return <><Judul judul="Kost" sub="Belum ada kost">{tombol}</Judul><Kartu><Kosong>Tambahkan kost pertamamu, lalu isi kamarnya.</Kosong></Kartu>{form === 'kost' && <FormKost tutup={tutup} />}</>;
  const kamar = g.kamarAktif.filter((k) => k.kost_id === kost.id), isi = kamar.filter((k) => g.isiKamar.has(k.id)).length, r = ringkas(d, g, bulanDari(hari), kost.id);
  /** Hapus permanen hanya kalau belum punya riwayat; selain itu diarsipkan. */
  const buang = (t: 'kost' | 'kamar', x: string, adaRiwayat: boolean) => adaRiwayat ? ubah(t, x, { diarsipkan_pada: new Date().toISOString() }) : hapus(t, x);
  return <>
    <Judul judul="Kost" sub={`${g.kostAktif.length} kost, ${g.kamarAktif.length} kamar`}>{tombol}</Judul>
    {g.kostAktif.length > 1 && <nav className="pilihan jarak" aria-label="Pilih kost">{g.kostAktif.map((k) => <a key={k.id} href={'#/kost/' + k.id} aria-current={k.id === kost.id ? 'true' : undefined}>{k.nama}</a>)}</nav>}
    <div className="petak lebar-sempit">
      <section className="kartu tipis"><div className="peta-besar">{titik.length ? <Peta titik={titik} aktif={kost.id} pilih={(x) => { location.hash = '#/kost/' + x; }} label="Peta lokasi kost" /> : <Kosong aksi={<button className="tbl" onClick={() => setForm('ubah')}>Tandai lokasi</button>}>Lokasi kost belum ditandai.</Kosong>}</div></section>
      <Kartu judul={kost.nama} sub={kost.alamat || 'Alamat belum diisi'} aksi={<button className="tautan" onClick={() => setForm('ubah')}>Ubah</button>} kelas="kolom">
        <div><p className="redup">Laba bulan ini</p><p className="besar">{rp(r.laba)}</p></div>
        <div className="dua"><div className="kotak"><small>Uang masuk</small><b>{rp(r.masuk)}</b></div><div className="kotak"><small>Uang keluar</small><b>{rp(r.keluar)}</b></div></div>
        <div className="kemajuan bawah"><div><span>Kamar terisi</span><b>{isi} dari {kamar.length}</b></div><span className="lintasan"><i style={{ width: persen(isi, kamar.length) + '%' }} /></span></div>
        <div className="baris-tombol">{kost.lat != null && <a className="tautan" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${kost.lat},${kost.lng}`}>Buka di Google Maps</a>}<button className="tautan merah" onClick={() => setForm('arsip')}>{kamar.length ? 'Arsipkan' : 'Hapus'}</button></div>
      </Kartu>
    </div>
    <Kartu judul={'Kamar di ' + kost.nama} aksi={<button className="tbl kecil" onClick={() => setForm('kamar')}><Ikon n="tambah" s={18} />Tambah kamar</button>}>
      {kamar.length ? <div className="kamar">{kamar.map((k) => { const o = g.isiKamar.get(k.id); return <article key={k.id} className={o ? '' : 'kosong-kamar'}>
        <div className="kartu-kepala"><h3>{k.nomor}</h3><Lencana s={o?.status ?? 'kosong'} /></div>
        <p>{o ? <a href={'#/penghuni/' + o.penghuni.id}>{o.penghuni.nama}</a> : 'Belum ada penghuni'}</p><p className="redup">{rp(k.harga)} per bulan</p>
        <div className="baris-tombol"><button className="tautan" onClick={() => setForm(k)}>Ubah</button>{!o && <><a className="tautan" href={'#/penghuni/baru/' + k.id}>Isi kamar</a><button className="tautan merah" onClick={() => setArsipKamar(k)}>Hapus</button></>}</div></article>; })}</div>
        : <Kosong>Belum ada kamar di kost ini.</Kosong>}
    </Kartu>
    {form === 'kost' && <FormKost tutup={tutup} />}{form === 'ubah' && <FormKost kost={kost} tutup={tutup} />}
    {form === 'kamar' && <FormKamar kost={kost} tutup={tutup} />}{form && typeof form === 'object' && <FormKamar kost={kost} kamar={form} tutup={tutup} />}
    {form === 'arsip' && (() => { const ada = d.kamar.some((k) => k.kost_id === kost.id) || [...d.pengeluaran, ...d.pemasukan].some((p) => p.kost_id === kost.id);
      return <Formulir judul={`${ada ? 'Arsipkan' : 'Hapus'} ${kost.nama}?`} tombol={ada ? 'Arsipkan kost' : 'Hapus kost'} bahaya tutup={tutup} simpan={async () => isi ? 'Masih ada penghuni di kost ini. Catat keluar dulu.' : jalan(() => buang('kost', kost.id, ada), ada ? 'Kost diarsipkan' : 'Kost dihapus')}><p>{ada ? 'Kost ini hilang dari daftar, tapi laporan lamanya tetap ada. Bisa dipulihkan dari halaman Akun.' : 'Kost ini belum punya data, jadi akan dihapus permanen.'}</p></Formulir>; })()}
    {arsipKamar && (() => { const ada = d.sewa.some((s) => s.kamar_id === arsipKamar.id);
      return <Formulir judul={`Hapus kamar ${arsipKamar.nomor}?`} tombol={ada ? 'Arsipkan kamar' : 'Hapus kamar'} bahaya tutup={() => setArsipKamar(null)} simpan={() => jalan(() => buang('kamar', arsipKamar.id, ada), ada ? 'Kamar diarsipkan' : 'Kamar dihapus')}><p>{ada ? 'Kamar ini pernah disewa, jadi hanya diarsipkan supaya laporan lama tidak rusak.' : 'Kamar ini belum pernah disewa, jadi akan dihapus permanen.'}</p></Formulir>; })()}
  </>;
}
