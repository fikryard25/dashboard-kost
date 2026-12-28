import { useMemo, useState } from 'react';
import { useToko } from '../konteks';
import { blnPanjang, bulanDari, enamBulan, namaBulan, persen, ringkas, rp, singkat, tglLengkap } from '../hitung';
import { Avatar, GrafikBulan, Ikon, Judul, Kartu, Ke, Kosong } from '../ui';
import { FormTransaksi } from './Keuangan';

export function Beranda() {
  const { d, g, hari } = useToko();
  const bln = bulanDari(hari), [pilih, setPilih] = useState(5), [catat, setCatat] = useState(false);
  const x = useMemo(() => enamBulan(d, g, bln), [d, g, bln]);
  const r = x[5], lalu = x[4], lihat = x[pilih];
  const adaKost = g.kostAktif.length > 0, adaKamar = g.kamarAktif.length > 0;
  if (!g.aktif.length && !d.pembayaran.length && !d.pengeluaran.length && !d.pemasukan.length) return <>
    <Judul judul="Selamat datang" sub="Tiga langkah sebelum dashboardmu terisi." />
    <ol className="langkah">
      {([['Tambah kost', 'Nama, alamat, dan titik di peta.', adaKost, 'kost'], ['Tambah kamar', 'Nomor dan harga sewanya.', adaKamar, 'kost'], ['Tambah penghuni', 'Tagihannya langsung dibuat otomatis.', false, 'penghuni']] as const).map(([n, k, ok, ke], i, a) =>
        <li key={n} className={ok ? 'ok' : ''}><span className="no">{ok ? <Ikon n="cek" s={20} /> : i + 1}</span><div><h2>{n}</h2><p className="redup">{k}</p></div>{!ok && a.slice(0, i).every((q) => q[2]) && <a className="tbl utama" href={'#/' + ke}>Mulai</a>}</li>)}
    </ol></>;
  const ubah = lalu.laba > 0 ? Math.round((r.laba - lalu.laba) / lalu.laba * 100) : null;
  const perKost = g.kostAktif.map((k) => ({ k, r: ringkas(d, g, bln, k.id) })).filter((q) => q.r.tagihan > 0);
  const jml = { lunas: 0, telat: 0, belum: 0, kosong: 0 };
  for (const k of g.kamarAktif) jml[(g.isiKamar.get(k.id)?.status ?? 'kosong') as keyof typeof jml]++;
  const tagih = g.orang.filter((o) => o.sisa > 0), maks = r.kategori[0]?.jumlah ?? 1;
  return <>
    <Judul judul="Beranda" sub={tglLengkap(hari)}><button className="tbl utama" onClick={() => setCatat(true)} disabled={!adaKost}><Ikon n="tambah" s={20} />Catat transaksi</button></Judul>
    <div className="petak tiga">
      <section className="kartu biru">
        <svg aria-hidden="true" viewBox="0 0 440 210" preserveAspectRatio="xMidYMin slice"><path d="M-20 210L150 60l170 150M120 250L300 92l180 158M210 268L330 160l130 116" /></svg>
        <div className="kartu-kepala"><span className="pil">{namaBulan(bln)}</span><Ke ke="keuangan" label="Buka keuangan" /></div>
        <div><p>Laba bulan ini</p><p className="raksasa">{rp(r.laba)}</p><p className="kalimat">{ubah === null ? 'Uang masuk dikurangi biaya operasional' : ubah === 0 ? `Sama dengan ${blnPanjang(lalu.bln)}` : `${ubah < 0 ? 'Turun' : 'Naik'} ${Math.abs(ubah)}% dari ${blnPanjang(lalu.bln)}`}{r.belum > 0 && `. ${singkat(r.belum)} sewa bulan ini belum masuk.`}</p></div>
      </section>
      <Kartu judul="Sewa terkumpul" aksi={<Ke ke="penghuni" label="Buka penghuni" />} kelas="kolom">
        {r.tagihan ? <><div className="kartu-kepala"><span className="raksasa">{persen(r.tagihan - r.belum, r.tagihan)}%</span><span className="pil abu">Sisa {singkat(r.belum)}</span></div>
          <div className="bawah">{perKost.slice(0, 4).map(({ k, r: q }) => <div key={k.id} className="kemajuan"><div><span>{k.nama}</span><b>{persen(q.tagihan - q.belum, q.tagihan)}%</b></div><span className="lintasan"><i style={{ width: persen(q.tagihan - q.belum, q.tagihan) + '%' }} /></span></div>)}{perKost.length > 4 && <p className="redup">dan {perKost.length - 4} kost lain</p>}</div></>
          : <Kosong>Belum ada tagihan bulan ini.</Kosong>}
      </Kartu>
      <Kartu judul="Uang masuk" aksi={<Ke ke="keuangan" label="Buka keuangan" />} kelas="kolom">
        <div className="angka-bulan"><span className="besar">{rp(lihat.masuk)}</span><span className="redup">{namaBulan(lihat.bln)}</span></div>
        <div className="bawah"><GrafikBulan x={x} pilih={pilih} ganti={setPilih} /><div className="legenda"><span className="o">Laba <b>{singkat(lihat.laba)}</b></span><span className="h">Keluar <b>{singkat(lihat.keluar)}</b></span></div></div>
      </Kartu>
      <Kartu judul="Kamar" aksi={<Ke ke="kost" label="Buka kost" />} kelas="kolom">
        <p><span className="besar">{g.kamarAktif.length - jml.kosong}</span> <span className="redup">dari {g.kamarAktif.length} kamar terisi</span></p>
        <div className="denah">{g.kamarAktif.slice(0, 28).map((k) => { const o = g.isiKamar.get(k.id), s = o?.status ?? 'kosong'; return <a key={k.id} className={s} href={o ? '#/penghuni/' + o.penghuni.id : '#/kost/' + k.kost_id} title={o?.penghuni.nama ?? 'Kosong'} aria-label={`Kamar ${k.nomor}, ${o ? o.penghuni.nama + ', ' + s : 'kosong'}`}>{k.nomor}</a>; })}</div>
        {g.kamarAktif.length > 28 && <p className="redup">dan {g.kamarAktif.length - 28} kamar lain</p>}
        <div className="legenda bawah"><span className="b">Lunas <b>{jml.lunas}</b></span><span className="t">Telat <b>{jml.telat}</b></span><span className="o">Belum bayar <b>{jml.belum}</b></span><span className="h">Kosong <b>{jml.kosong}</b></span></div>
      </Kartu>
      <Kartu judul="Perlu ditagih" sub={tagih.length ? `${tagih.length} penghuni` : undefined} aksi={<Ke ke="penghuni" label="Buka penghuni" />}>
        {tagih.length ? <div className="daftar">{tagih.slice(0, 4).map((o) => <a key={o.penghuni.id} href={'#/penghuni/' + o.penghuni.id}><Avatar nama={o.penghuni.nama} /><span className="isi"><b>{o.penghuni.nama}</b><small>Kamar {o.kamar.nomor}</small></span><span className="kanan"><b>{singkat(o.sisa)}</b><small className={o.status === 'telat' || o.tertua!.telat ? 'merah' : ''}>{o.tertua!.telat ? `Telat ${o.tertua!.telat} hari` : 'Belum jatuh tempo'}</small></span></a>)}</div> : <Kosong>Semua sewa sudah lunas.</Kosong>}
      </Kartu>
      <Kartu judul="Pengeluaran" aksi={<Ke ke="keuangan" label="Buka keuangan" />} kelas="kolom">
        <p className="besar">{rp(r.keluar)}</p>
        {r.kategori.length ? <div className="kategori bawah">{r.kategori.slice(0, 4).map((k) => <div key={k.nama}><span className="tiang"><i style={{ height: Math.max(14, k.jumlah / maks * 100) + '%' }}>{persen(k.jumlah, r.keluar)}%</i></span><span>{k.nama}</span><small>{singkat(k.jumlah)}</small></div>)}</div> : <Kosong>Belum ada pengeluaran bulan ini.</Kosong>}
      </Kartu>
    </div>
    {catat && <FormTransaksi tutup={() => setCatat(false)} />}
  </>;
}
