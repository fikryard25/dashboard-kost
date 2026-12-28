import { useEffect, useMemo, useRef, useState } from 'react';
import { useToko } from '../konteks';
import { bulanDari, enamBulan, geserBulan, namaBulan, persen, rataRata, ribuan, ringkas, rp, singkat, tglPendek } from '../hitung';
import { BAGIAN, rapikan, type Hasil, type Konteks } from '../bagian';
import { Dialog, Formulir, GantiBulan, GrafikBanding, Ikon, Isian, Judul, Kartu, Kosong, Pilih, Pilihan, teks, uang } from '../ui';
import { KATEGORI, type Arah, type Bagian, type Transaksi } from '../tipe';

export interface Catatan { arah?: Arah; kategori?: string; baris?: Transaksi }
const BARU = '+baru';
export function FormTransaksi({ c = {}, tutup }: { c?: Catatan; tutup: () => void }) {
  const { d, g, hari, jalan, tambah, ubah } = useToko(), b = c.baris;
  const [arah, setArah] = useState<Arah>(c.arah ?? 'pengeluaran'), [kat, setKat] = useState(b?.kategori ?? c.kategori ?? KATEGORI[c.arah ?? 'pengeluaran'][0]);
  // Kategori buatan sendiri yang pernah dipakai ikut muncul di pilihan.
  const pilihan = [...new Set([...KATEGORI[arah], ...d[arah].map((x) => x.kategori)])];
  const kost = d.kost.filter((k) => !k.diarsipkan_pada || k.id === b?.kost_id).sort((x, y) => x.nama.localeCompare(y.nama));
  const nama = arah === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran';
  return <Formulir judul={b ? 'Ubah ' + nama.toLowerCase() : 'Catat transaksi'} tombol={'Simpan ' + nama.toLowerCase()} tutup={tutup} simpan={async (f) => {
    const isi = { jumlah: uang(f, 'jumlah'), kategori: kat === BARU ? teks(f, 'baru') : kat, kost_id: teks(f, 'kost') || null, tanggal: teks(f, 'tanggal'), catatan: teks(f, 'catatan') };
    if (!isi.jumlah) return 'Isi jumlahnya dulu.';
    if (!isi.kategori) return 'Isi nama kategorinya.';
    return jalan(() => (b ? ubah(arah, b.id, isi) : tambah(arah, [isi])), nama + ' tersimpan');
  }}>
    {!b && <div className="isian"><Pilihan label="Jenis transaksi" nilai={arah} ganti={(a) => { setArah(a); setKat(KATEGORI[a][0]); }} isi={[['pengeluaran', 'Pengeluaran'], ['pemasukan', 'Pemasukan']]} /></div>}
    {arah === 'pemasukan' && !b && <p className="redup">Untuk uang di luar sewa. Pembayaran sewa dicatat dari halaman Penghuni supaya tagihannya ikut lunas.</p>}
    <Isian label="Jumlah" nama="jumlah" awal={b?.jumlah ?? ''} uang required placeholder="0" className="isian-besar" />
    <Pilih label="Kategori" nama="kategori" value={kat} onChange={(e) => setKat(e.target.value)} isi={[...pilihan.map((k): [string, string] => [k, k]), [BARU, 'Tambah kategori baru…']]} />
    {kat === BARU && <Isian label="Nama kategori baru" nama="baru" required maxLength={30} placeholder={arah === 'pemasukan' ? 'Contoh: Sewa kantin' : 'Contoh: Keamanan'} />}
    <div className="dua"><Pilih label="Kost" nama="kost" defaultValue={b ? b.kost_id ?? '' : g.kostAktif[0]?.id ?? ''} isi={[...kost.map((k): [string, string] => [k.id, k.nama]), ['', 'Umum (semua kost)']]} /><Isian label="Tanggal" nama="tanggal" type="date" awal={b?.tanggal ?? hari} max={hari} min="2000-01-01" required /></div>
    <Isian label="Catatan (opsional)" nama="catatan" awal={b?.catatan} maxLength={200} placeholder={arah === 'pemasukan' ? 'Contoh: laundry koin' : 'Contoh: token listrik'} />
  </Formulir>;
}

function KartuBagian({ b, v, h, setV, buang }: { b: Bagian; v: Record<string, string>; h: Hasil | null; setV: (v: Record<string, string>) => void; buang: () => void }) {
  const D = BAGIAN[b.jenis];
  return <Kartu judul={b.jenis === 'sendiri' && v.nama ? v.nama : D.nama} aksi={<button className="bulat" aria-label={`Hapus bagian ${D.nama}`} onClick={buang}><Ikon n="tutup" s={18} /></button>} kelas="kolom">
    {D.isian.length > 0 && <div className="dua">{D.isian.map((i) => <div key={i.k} className="isian"><label htmlFor={b.id + i.k}>{i.label}</label><input id={b.id + i.k} autoComplete="off" inputMode={i.tipe === 'teks' ? 'text' : i.tipe === 'persen' ? 'decimal' : 'numeric'} placeholder={i.contoh} value={v[i.k] ?? ''} onChange={(e) => setV({ ...v, [i.k]: rapikan(i.tipe, e.target.value) })} /></div>)}</div>}
    <div className="kotak hasil"><small>{D.judul}</small><p className="besar">{h ? h.besar : D.isian.length ? 'Isi angkanya dulu' : 'Belum ada data'}</p>{h?.baris.map(([a, c]) => <div key={a} className="baris"><span>{a}</span><span>{c}</span></div>)}</div>
    <p className="rumus bawah">Rumus: {D.rumus}</p></Kartu>;
}

/** Rincian per kategori, dengan tombol tambah dan kategori umum yang belum dicatat. */
function KartuKategori({ judul, arah, isi, total, catat, saran = [] }: { judul: string; arah: Arah; isi: { nama: string; jumlah: number }[]; total: number; catat: (c: Catatan) => void; saran?: string[] }) {
  const belum = saran.filter((n) => !isi.some((k) => k.nama === n));
  return <Kartu judul={judul} sub={rp(total)} aksi={<button className="tbl kecil" onClick={() => catat({ arah })}><Ikon n="tambah" s={18} />{arah === 'pemasukan' ? 'Tambah pemasukan' : 'Tambah biaya'}</button>}>
    {isi.map((k) => <div key={k.nama} className={'kemajuan ' + arah}><div><span>{k.nama}</span><b>{rp(k.jumlah)}</b></div><span className="lintasan"><i style={{ width: persen(k.jumlah, total) + '%' }} /></span></div>)}
    {!isi.length && !belum.length && <Kosong>Belum ada catatan di bulan ini.</Kosong>}
    {belum.length > 0 && <div className="belum">{belum.map((n) => <div key={n} className="baris"><span>{n}</span><button className="tautan" aria-label={'Catat ' + n} onClick={() => catat({ arah, kategori: n })}>Catat</button></div>)}</div>}
  </Kartu>;
}

export function Keuangan() {
  const { d, g, hari, jalan, tambah, ubah, hapus } = useToko();
  const kini = bulanDari(hari), [bln, setBln] = useState(kini), [pilih, setPilih] = useState(5);
  const [catat, setCatat] = useState<Catatan | null>(null), [buang, setBuang] = useState<{ arah: Arah; p: Transaksi } | null>(null), [semua, setSemua] = useState(false), [buangB, setBuangB] = useState<Bagian | null>(null), [banyak, setBanyak] = useState(10), [sibuk, setSibuk] = useState(false);
  // Isian bagian disimpan sesaat setelah berhenti mengetik.
  const [draf, setDraf] = useState<Record<string, Record<string, string>>>({}), tunda = useRef(new Map<string, { w: number; kirim: () => void }>());
  useEffect(() => { const t = tunda.current, f = () => { for (const x of t.values()) { clearTimeout(x.w); x.kirim(); } t.clear(); }; addEventListener('pagehide', f); return () => { removeEventListener('pagehide', f); f(); }; }, []);
  const isi = (b: Bagian, v: Record<string, string>) => {
    setDraf((x) => ({ ...x, [b.id]: v })); clearTimeout(tunda.current.get(b.id)?.w);
    const kirim = () => { tunda.current.delete(b.id); void jalan(() => ubah('bagian_keuangan', b.id, { angka: v })); };
    tunda.current.set(b.id, { w: window.setTimeout(kirim, 700), kirim });
  };
  const bagian = useMemo(() => d.bagian_keuangan.filter((b) => BAGIAN[b.jenis]).sort((a, b) => a.dibuat_pada.localeCompare(b.dibuat_pada)), [d.bagian_keuangan]);
  const x = useMemo(() => enamBulan(d, g, bln), [d, g, bln]), r = x[5];

  const { hasil, potongan, daftarPotongan } = useMemo(() => {
    const tahun = bln.slice(0, 4), K: Konteks = { r, g, tahun, potongan: 0, rataLaba: rataRata(x, (q) => q.laba), rataBiaya: rataRata(x, (q) => q.keluar),
      omzetTahun: d.pembayaran.filter((p) => p.tanggal.startsWith(tahun)).reduce((a, p) => a + p.jumlah, 0), deposit: g.aktif.reduce((a, o) => a + o.sewa.deposit_diterima, 0),
      lainTahun: d.pemasukan.filter((p) => p.tanggal.startsWith(tahun)).reduce((a, p) => a + p.jumlah, 0),
      perKost: g.kostAktif.map((k) => ({ nama: k.nama, r: ringkas(d, g, bln, k.id) })) };
    const umum = ringkas({ ...d, pembayaran: [], pengeluaran: d.pengeluaran.filter((p) => !p.kost_id), pemasukan: d.pemasukan.filter((p) => !p.kost_id) }, g, bln);
    if (umum.masuk || umum.keluar) K.perKost.push({ nama: 'Umum', r: umum });
    const hasil = new Map<string, Hasil | null>(), daftarPotongan: { nama: string; n: number }[] = [];
    // Titik impas dihitung terakhir karena memakai jumlah semua potongan.
    for (const b of [...bagian].sort((a, c) => Number(a.jenis === 'impas') - Number(c.jenis === 'impas'))) {
      const v = draf[b.id] ?? b.angka, h = BAGIAN[b.jenis].hitung(v, K); hasil.set(b.id, h);
      if (h?.potongan) { K.potongan += h.potongan; daftarPotongan.push({ nama: (b.jenis === 'sendiri' && v.nama) || BAGIAN[b.jenis].nama, n: h.potongan }); }
    }
    return { hasil, potongan: K.potongan, daftarPotongan };
  }, [d, g, x, r, bln, bagian, draf]);
  const sisa = r.laba - potongan;

  const transaksi = useMemo(() => {
    const t = new Map(g.tagihan.map((q) => [q.id, q])), o = new Map(g.orang.map((q) => [q.sewa.id, q])), k = new Map(d.kost.map((q) => [q.id, q.nama]));
    return [...d.pembayaran.map((p) => { const q = o.get(t.get(p.tagihan_id)?.sewa_id ?? ''); return { id: p.id, tanggal: p.tanggal, ket: 'Sewa ' + (q?.penghuni.nama ?? ''), kat: 'Sewa', kost: q?.kost.nama ?? '', n: p.jumlah, asal: null as null | { arah: Arah; p: Transaksi } }; }),
      ...(['pemasukan', 'pengeluaran'] as const).flatMap((arah) => d[arah].map((p) => ({ id: p.id, tanggal: p.tanggal, ket: p.catatan || p.kategori, kat: p.kategori, kost: p.kost_id ? k.get(p.kost_id) ?? '' : 'Umum', n: arah === 'pemasukan' ? p.jumlah : -p.jumlah, asal: { arah, p } })))]
      .filter((q) => bulanDari(q.tanggal) === bln).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [d, g, bln]);
  const gulir = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const katalog = Object.entries(BAGIAN).filter(([j]) => j === 'sendiri' || !bagian.some((b) => b.jenis === j));
  const tambahB = async (jenis: string) => { if (sibuk) return; setSibuk(true); const ok = await jalan(() => tambah('bagian_keuangan', [{ jenis, angka: BAGIAN[jenis].awal ?? {} }]), BAGIAN[jenis].nama + ' ditambahkan'); setSibuk(false); if (ok === true) { setSemua(false); gulir('bagian'); } };
  const tombolBagian = ([j, D]: (typeof katalog)[number]) => <button key={j} disabled={sibuk} onClick={() => tambahB(j)}><span><b>{D.nama}</b><small>{D.desc}</small><em className={D.isian.length ? 'isi' : ''}>{D.isian.length ? 'Kamu isi angkanya' : 'Otomatis dari catatan'}</em></span><span className="plus"><Ikon n="tambah" s={18} /></span></button>;
  const lihat = x[pilih], maks = Math.max(1, lihat.masuk, lihat.keluar);

  return <>
    <Judul judul="Keuangan"><GantiBulan bln={bln} maju={bln < kini} geser={(n) => { setBln(geserBulan(bln, n)); setPilih(5); setBanyak(10); }} /><button className="tbl utama" onClick={() => setCatat({})}><Ikon n="tambah" s={20} />Catat transaksi</button></Judul>
    <div className="petak empat angka4">
      <div className="kartu biru2"><p>Laba</p><p className="besar">{rp(r.laba)}</p><small>Uang masuk dikurangi biaya</small></div>
      <div className="kartu"><p>Uang masuk</p><p className="besar">{rp(r.masuk)}</p><small>{r.lain ? `Sewa ${singkat(r.sewa)}, lainnya ${singkat(r.lain)}` : `Tagihan bulan ini ${rp(r.tagihan)}`}</small></div>
      <div className="kartu"><p>Biaya operasional</p><p className="besar">{rp(r.keluar)}</p><small>{r.kategori.length} kategori</small></div>
      <div className="kartu"><p>Sisa bersih</p><p className={'besar' + (sisa < 0 ? ' merah' : '')}>{rp(sisa)}</p><small>{potongan ? 'Setelah potongan ' + singkat(potongan) : 'Belum ada potongan'}</small></div>
    </div>
    <Kartu judul="Pemasukan dan pengeluaran" sub="Klik bulan untuk membandingkan."><div className="banding-isi"><GrafikBanding x={x} pilih={pilih} ganti={setPilih} />
      <div className="banding-angka"><p className="redup">{namaBulan(lihat.bln)}</p>
        <div className="kemajuan pemasukan"><div><span>Pemasukan</span><b>{rp(lihat.masuk)}</b></div><span className="lintasan"><i style={{ width: lihat.masuk / maks * 100 + '%' }} /></span></div>
        <div className="kemajuan pengeluaran"><div><span>Pengeluaran</span><b>{rp(lihat.keluar)}</b></div><span className="lintasan"><i style={{ width: lihat.keluar / maks * 100 + '%' }} /></span></div>
        <div className="kotak"><small>{lihat.laba < 0 ? 'Lebih besar pengeluaran' : 'Selisih (laba)'}</small><p className={'besar' + (lihat.laba < 0 ? ' merah' : '')}>{rp(lihat.laba)}</p><small>{lihat.masuk ? `Dari tiap Rp100 yang masuk, Rp${ribuan(lihat.keluar / lihat.masuk * 100)} keluar lagi.` : 'Belum ada pemasukan di bulan ini.'}</small></div>
        {pilih === 5 && daftarPotongan.length > 0 && <div>{daftarPotongan.map((p, i) => <div key={i} className="baris"><span>{p.nama}</span><span>{rp(-p.n)}</span></div>)}<div className="baris"><b>Sisa bersih</b><span>{rp(sisa)}</span></div></div>}
      </div></div></Kartu>
    <div className="petak dua-kolom"><KartuKategori judul="Pemasukan" arah="pemasukan" isi={r.kategoriMasuk} total={r.masuk} catat={setCatat} />
      <KartuKategori judul="Biaya operasional" arah="pengeluaran" isi={r.kategori} total={r.keluar} catat={setCatat} saran={KATEGORI.pengeluaran.slice(0, 5)} /></div>

    <div className="judul kecil" id="bagian"><div><h2>Bagian pilihanmu</h2><p>Isi angkanya, hasilnya dihitung otomatis.</p></div><button className="tbl gelap" onClick={() => setSemua(true)}><Ikon n="tambah" s={20} />Tambah bagian</button></div>
    {bagian.length ? <div className="petak tiga">{bagian.map((b) => <KartuBagian key={b.id} b={b} v={draf[b.id] ?? b.angka} h={hasil.get(b.id) ?? null} setV={(v) => isi(b, v)} buang={() => setBuangB(b)} />)}</div> : <Kartu><Kosong>Belum ada bagian. Pilih dari daftar di bawah.</Kosong></Kartu>}
    <section className="kartu"><div className="kartu-kepala"><div><h2>Tambah bagian</h2><p className="redup">Rumusnya sudah disiapkan. Pilih yang sesuai dengan kostmu.</p></div>{katalog.length > 4 && <button className="tbl kecil polos" onClick={() => setSemua(true)}>Lihat semua ({katalog.length})</button>}</div><div className="katalog empat-saja">{katalog.slice(0, 4).map(tombolBagian)}</div></section>
    <Kartu judul="Transaksi" sub={namaBulan(bln)}>{transaksi.length ? <><div className="transaksi" role="table" aria-label="Transaksi"><div role="row" className="kepala"><span role="columnheader">Keterangan</span><span role="columnheader">Tanggal</span><span role="columnheader">Kategori</span><span role="columnheader">Kost</span><span role="columnheader">Jumlah</span><span role="columnheader"><span className="sr">Aksi</span></span></div>
      {transaksi.slice(0, banyak).map((t) => <div role="row" key={t.id}><b role="cell">{t.ket}</b><span role="cell">{tglPendek(t.tanggal)}</span><span role="cell">{t.kat}</span><span role="cell">{t.kost}</span><b role="cell" className={t.n > 0 ? 'hijau' : ''}>{t.n > 0 ? '+' : ''}{rp(t.n)}</b><span role="cell">{t.asal && <><button className="tautan" onClick={() => setCatat({ arah: t.asal!.arah, baris: t.asal!.p })}>Ubah</button><button className="tautan merah" onClick={() => setBuang(t.asal)}>Hapus</button></>}</span></div>)}</div>{transaksi.length > banyak && <button className="tbl" onClick={() => setBanyak(banyak + 25)}>Tampilkan lagi</button>}</> : <Kosong>Belum ada transaksi di bulan ini.</Kosong>}</Kartu>
    {semua && <Dialog judul="Semua bagian" lebar tutup={() => setSemua(false)}><div className="katalog">{katalog.map(tombolBagian)}</div></Dialog>}
    {catat && <FormTransaksi c={catat} tutup={() => setCatat(null)} />}
    {buang && <Formulir judul={`Hapus ${buang.arah}?`} tombol="Hapus" bahaya tutup={() => setBuang(null)} simpan={() => jalan(() => hapus(buang.arah, buang.p.id), 'Transaksi dihapus')}><p>{buang.p.kategori}, {rp(buang.p.jumlah)}, {tglPendek(buang.p.tanggal)}. Ini tidak bisa dibatalkan.</p></Formulir>}
    {buangB && <Formulir judul={`Hapus bagian ${BAGIAN[buangB.jenis].nama}?`} tombol="Hapus bagian" bahaya tutup={() => setBuangB(null)} simpan={() => { clearTimeout(tunda.current.get(buangB.id)?.w); tunda.current.delete(buangB.id); return jalan(() => hapus('bagian_keuangan', buangB.id), 'Bagian dihapus'); }}><p>Angka yang kamu isi di bagian ini ikut terhapus. Catatan sewa dan pengeluaran tidak berubah.</p></Formulir>}
  </>;
}
