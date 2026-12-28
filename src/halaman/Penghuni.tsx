import { useState } from 'react';
import { useToko } from '../konteks';
import { periodeBerjalan, rapikanWa, rp, tglPendek, type Orang, type TagihanHitung } from '../hitung';
import { Avatar, Baris, Dialog, Formulir, Ikon, Isian, Judul, Kartu, Kosong, Lencana, Pilih, Pilihan, teks, uang } from '../ui';

const PERIODE: [number, string][] = [[1, '1 bulan'], [3, '3 bulan'], [6, '6 bulan'], [12, '1 tahun']];
const per = (n: number) => (n === 1 ? 'bulan' : PERIODE.find((p) => p[0] === n)![1]);
const SALAH_WA = 'Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.';

function FormPenghuni({ kamarId, tutup }: { kamarId?: string; tutup: () => void }) {
  const { g, hari, jalan, sumber, segarkan } = useToko();
  const kosong = g.kamarAktif.filter((k) => !g.isiKamar.has(k.id)), namaKost = new Map(g.kostAktif.map((k) => [k.id, k.nama]));
  const [kamar, setKamar] = useState(kosong.find((k) => k.id === kamarId)?.id ?? kosong[0]?.id ?? ''), [masuk, setMasuk] = useState(hari), [periode, setPeriode] = useState(1);
  const harga = (kosong.find((k) => k.id === kamar)?.harga ?? 0) * periode, lama = /^\d{4}-\d\d-\d\d$/.test(masuk) && masuk < hari && periodeBerjalan(masuk, periode, hari) !== masuk;
  if (!kosong.length) return <Dialog judul="Tambah penghuni" tutup={tutup}><Kosong aksi={<a className="tbl utama" href="#/kost">Buka Kost</a>}>Belum ada kamar kosong. Tambahkan kamar dulu.</Kosong></Dialog>;
  return <Formulir judul="Tambah penghuni" tombol="Simpan penghuni" tutup={tutup} simpan={async (f) => {
    const no_wa = rapikanWa(teks(f, 'wa')); if (no_wa === null) return SALAH_WA;
    return jalan(async () => { await sumber.tambahPenghuni({ nama: teks(f, 'nama'), no_wa, kamar_id: kamar, tanggal_masuk: masuk, tagih_mulai: lama && teks(f, 'sejak') === 'kini' ? periodeBerjalan(masuk, periode, hari) : masuk, harga_sewa: uang(f, 'harga'), periode_bulan: periode, deposit: uang(f, 'deposit') }); await segarkan(); }, 'Penghuni tersimpan');
  }}>
    <Isian label="Nama penghuni" nama="nama" required maxLength={80} placeholder="Nama lengkap" />
    <Isian label="Nomor WhatsApp" nama="wa" type="tel" placeholder="0812 3456 7890" bantu="Dipakai untuk tombol Ingatkan. Boleh dikosongkan." />
    <Pilih label="Kamar" nama="kamar" value={kamar} onChange={(e) => setKamar(e.target.value)} isi={kosong.map((k) => [k.id, `${k.nomor}, ${namaKost.get(k.kost_id)}`])} />
    <div className="dua"><Isian label="Tanggal masuk" nama="masuk" type="date" required min="2000-01-01" max="2099-12-31" value={masuk} awal={undefined} onChange={(e) => setMasuk(e.target.value)} />
      <Pilih label="Bayar tiap" nama="periode" value={periode} onChange={(e) => setPeriode(Number(e.target.value))} isi={PERIODE} /></div>
    <div className="dua"><Isian key={kamar + periode} label={'Sewa per ' + per(periode)} nama="harga" awal={harga} uang required /><Isian label="Deposit" nama="deposit" uang placeholder="0" bantu="Dicatat terpisah dari laba." /></div>
    {lama && <Pilih label="Buat tagihan" nama="sejak" isi={[['kini', 'Mulai periode sekarang'], ['awal', 'Sejak tanggal masuk']]} bantu="Pilih yang kedua kalau ingin mengisi riwayat lama satu per satu." />}
  </Formulir>;
}

function FormBayar({ o, t, tutup }: { o: Orang; t: TagihanHitung; tutup: () => void }) {
  const { hari, jalan, tambah } = useToko();
  return <Formulir judul="Catat pembayaran" tombol="Simpan pembayaran" tutup={tutup} simpan={async (f) => {
    const jumlah = uang(f, 'jumlah'); if (!jumlah) return 'Isi jumlah pembayaran.'; if (jumlah > t.sisa) return `Paling banyak ${rp(t.sisa)}.`;
    return jalan(() => tambah('pembayaran', [{ tagihan_id: t.id, tanggal: teks(f, 'tanggal'), jumlah, metode: teks(f, 'metode') }]), jumlah === t.sisa ? 'Tagihan lunas' : 'Pembayaran tersimpan');
  }}>
    <p className="redup">{o.penghuni.nama}, kamar {o.kamar.nomor}. Sisa {rp(t.sisa)} untuk periode {tglPendek(t.periode_mulai)}.</p>
    <Isian label="Jumlah" nama="jumlah" awal={t.sisa} uang required bantu="Kurangi kalau baru dibayar sebagian." />
    <div className="dua"><Isian label="Tanggal bayar" nama="tanggal" type="date" awal={hari} max={hari} min="2000-01-01" required /><Pilih label="Cara bayar" nama="metode" isi={[['transfer', 'Transfer'], ['tunai', 'Tunai'], ['lainnya', 'Lainnya']]} /></div>
  </Formulir>;
}

function FormUbah({ o, tutup }: { o: Orang; tutup: () => void }) {
  const { jalan, ubah } = useToko();
  return <Formulir judul="Ubah data penghuni" tombol="Simpan perubahan" tutup={tutup} simpan={async (f) => {
    const no_wa = rapikanWa(teks(f, 'wa')); if (no_wa === null) return SALAH_WA;
    return jalan(async () => { await ubah('penghuni', o.penghuni.id, { nama: teks(f, 'nama'), no_wa }); await ubah('sewa', o.sewa.id, { harga_sewa: uang(f, 'harga'), deposit_diterima: uang(f, 'deposit') }); }, 'Perubahan tersimpan');
  }}>
    <Isian label="Nama penghuni" nama="nama" awal={o.penghuni.nama} required maxLength={80} />
    <Isian label="Nomor WhatsApp" nama="wa" type="tel" awal={o.penghuni.no_wa && '0' + o.penghuni.no_wa.slice(2)} />
    <div className="dua"><Isian label={'Sewa per ' + per(o.sewa.periode_bulan)} nama="harga" awal={o.sewa.harga_sewa} uang required bantu="Berlaku untuk tagihan berikutnya." /><Isian label="Deposit" nama="deposit" awal={o.sewa.deposit_diterima} uang /></div>
  </Formulir>;
}

function FormKeluar({ o, tutup }: { o: Orang; tutup: () => void }) {
  const { hari, jalan, sumber, segarkan } = useToko();
  return <Formulir judul={`${o.penghuni.nama} keluar?`} tombol="Catat keluar" bahaya tutup={tutup} simpan={async (f) => {
    const dep = uang(f, 'deposit'); if (dep > o.sewa.deposit_diterima) return `Deposit yang diterima hanya ${rp(o.sewa.deposit_diterima)}.`;
    return jalan(async () => { await sumber.akhiriSewa(o.sewa.id, teks(f, 'tanggal'), dep); await segarkan(); }, 'Penghuni sudah keluar');
  }}>
    <p>Kamar {o.kamar.nomor} jadi kosong. Riwayat pembayarannya tetap tersimpan, dan tagihan setelah tanggal keluar dihapus.</p>
    {o.sisa > 0 && <p className="peringatan">Masih ada tunggakan {rp(o.sisa)}.</p>}
    <div className="dua"><Isian label="Tanggal keluar" nama="tanggal" type="date" awal={hari} min={o.sewa.tanggal_masuk} max={hari > o.sewa.tanggal_masuk ? hari : o.sewa.tanggal_masuk} required /><Isian label="Deposit dikembalikan" nama="deposit" awal={o.sewa.deposit_diterima} uang bantu={'Diterima ' + rp(o.sewa.deposit_diterima)} /></div>
  </Formulir>;
}

const linkWa = (o: Orang, t: TagihanHitung) => `https://wa.me/${o.penghuni.no_wa}?text=${encodeURIComponent(`Halo ${o.penghuni.nama}, mengingatkan sewa kamar ${o.kamar.nomor} ${o.kost.nama} sebesar ${rp(t.sisa)} ${t.telat ? 'sudah' : ''} jatuh tempo tanggal ${tglPendek(t.jatuh_tempo)}. Terima kasih.`.replace('  ', ' '))}`;

function Detail({ o }: { o: Orang }) {
  const { d, jalan, hapus, ubah, sumber, segarkan } = useToko();
  const [form, setForm] = useState<null | 'ubah' | 'keluar' | 'hapus'>(null), [bayar, setBayar] = useState<TagihanHitung | null>(null), [ganti, setGanti] = useState<TagihanHitung | null>(null), [batal, setBatal] = useState<string | null>(null), [semua, setSemua] = useState(false);
  const t = o.tertua, punyaBayar = o.tagihan.some((x) => x.dibayar > 0), aktif = o.status !== 'keluar';
  return <Kartu kelas="detail">
    <div className="profil"><Avatar nama={o.penghuni.nama} besar /><div><h2>{o.penghuni.nama}</h2><p className="redup">Kamar {o.kamar.nomor}, {o.kost.nama}</p></div><a className="bulat hanya-hp" href="#/penghuni" aria-label="Kembali ke daftar"><Ikon n="tutup" s={18} /></a></div>
    <div className="kotak sorot"><div className="kartu-kepala"><small>{t ? 'Belum dibayar' : 'Tagihan'}</small><Lencana s={o.status} teks={t?.telat ? `Telat ${t.telat} hari` : undefined} /></div>
      <p className="besar">{rp(o.sisa)}</p>
      {t ? <><p className="redup">{o.tagihan.filter((x) => x.sisa > 0).length > 1 ? 'Paling lama' : 'Jatuh tempo'} {tglPendek(t.jatuh_tempo)}{o.sisa !== t.sisa && `, ${rp(t.sisa)}`}</p>
        <button className="tbl utama penuh" onClick={() => setBayar(t)}><Ikon n="cek" s={20} />Catat pembayaran</button>
        {o.penghuni.no_wa ? <a className="tbl penuh" target="_blank" rel="noopener noreferrer" href={linkWa(o, t)}><Ikon n="wa" s={20} />Ingatkan via WhatsApp</a> : <button className="tbl penuh" onClick={() => setForm('ubah')}>Isi nomor WhatsApp untuk mengingatkan</button>}</> : <p className="redup">Tidak ada yang perlu ditagih.</p>}</div>
    <Baris a="Masuk" b={tglPendek(o.sewa.tanggal_masuk)} />{o.sewa.tanggal_keluar && <Baris a="Keluar" b={tglPendek(o.sewa.tanggal_keluar)} />}
    <Baris a="Sewa" b={`${rp(o.sewa.harga_sewa)} per ${per(o.sewa.periode_bulan)}`} /><Baris a="Deposit" b={rp(o.sewa.deposit_diterima)} sub={aktif ? undefined : `Dikembalikan ${rp(o.sewa.deposit_dikembalikan)}`} />
    <Baris a="WhatsApp" b={o.penghuni.no_wa ? '0' + o.penghuni.no_wa.slice(2) : 'Belum diisi'} />
    <div className="dua jarak-atas"><button className="tbl gelap" onClick={() => setForm('ubah')}>Ubah data</button>{aktif ? <button className="tbl garis-merah" onClick={() => setForm('keluar')}>Keluar kost</button> : !punyaBayar && <button className="tbl garis-merah" onClick={() => setForm('hapus')}>Hapus</button>}</div>
    {aktif && !punyaBayar && <button className="tautan merah" onClick={() => setForm('hapus')}>Salah input? Hapus penghuni</button>}
    <h3>Riwayat tagihan</h3>
    {!o.tagihan.length && <p className="redup">Tagihan dibuat 7 hari sebelum jatuh tempo.</p>}
    {o.tagihan.slice(0, semua ? undefined : 6).map((x) => <div key={x.id} className="riwayat"><div><b>{tglPendek(x.jatuh_tempo)}</b><Lencana s={x.status} /></div><div><span className="redup">{x.dibayar && x.sisa > 0 ? `${rp(x.dibayar)} dari ${rp(x.jumlah)}` : rp(x.jumlah)}</span><span>{x.sisa > 0 && x.id !== t?.id && <button className="tautan" onClick={() => setBayar(x)}>Bayar</button>}<button className="tautan" onClick={() => setGanti(x)}>Ubah</button></span></div>
      {d.pembayaran.filter((p) => p.tagihan_id === x.id).map((p) => <div key={p.id} className="bayar"><span>{tglPendek(p.tanggal)}, {p.metode}, {rp(p.jumlah)}</span><button className="tautan merah" onClick={() => setBatal(p.id)}>Batalkan</button></div>)}</div>)}
    {o.tagihan.length > 6 && !semua && <button className="tautan" onClick={() => setSemua(true)}>Lihat {o.tagihan.length - 6} tagihan lain</button>}
    {bayar && <FormBayar o={o} t={bayar} tutup={() => setBayar(null)} />}{form === 'ubah' && <FormUbah o={o} tutup={() => setForm(null)} />}{form === 'keluar' && <FormKeluar o={o} tutup={() => setForm(null)} />}
    {form === 'hapus' && <Formulir judul={`Hapus ${o.penghuni.nama}?`} tombol="Hapus permanen" bahaya tutup={() => setForm(null)} simpan={() => jalan(async () => { await sumber.hapusPenghuni(o.penghuni.id); await segarkan(); location.hash = '#/penghuni'; }, 'Penghuni dihapus')}><p>Data dan tagihannya dihapus permanen. Pakai ini hanya untuk data yang salah input.</p></Formulir>}
    {ganti && <Formulir judul="Ubah jumlah tagihan" tombol="Simpan" tutup={() => setGanti(null)} simpan={(f) => jalan(() => ubah('tagihan', ganti.id, { jumlah: uang(f, 'jumlah') }), 'Tagihan diubah')}><Isian label="Jumlah tagihan" nama="jumlah" awal={ganti.jumlah} uang required bantu="Untuk potongan harga atau tambahan. Isi 0 untuk membebaskan." /></Formulir>}
    {batal && <Formulir judul="Batalkan pembayaran?" tombol="Batalkan pembayaran" bahaya tutup={() => setBatal(null)} simpan={() => jalan(() => hapus('pembayaran', batal), 'Pembayaran dibatalkan')}><p>Pembayaran ini dihapus dan tagihannya kembali belum lunas.</p></Formulir>}
  </Kartu>;
}

export function HalamanPenghuni({ id, kamarId }: { id?: string; kamarId?: string }) {
  const { g } = useToko();
  const [f, setF] = useState<'semua' | 'telat' | 'belum' | 'lunas' | 'keluar'>('semua'), [q, setQ] = useState(''), [kost, setKost] = useState('');
  const baru = id === 'baru', buka = () => { location.hash = '#/penghuni/baru'; };
  const pilih = g.orang.find((o) => o.penghuni.id === id), diKost = (p: Orang) => !kost || p.kost.id === kost, o = pilih ?? g.aktif.find(diKost);
  const kosts = [...new Map(g.orang.map((p) => [p.kost.id, p.kost.nama]))].sort((a, b) => a[1].localeCompare(b[1]));
  const x = g.orang.filter((p) => diKost(p) && (f === 'semua' ? p.status !== 'keluar' : p.status === f) && `${p.penghuni.nama} ${p.kamar.nomor} ${p.kost.nama}`.toLowerCase().includes(q.trim().toLowerCase()));
  return <div className={pilih ? 'ada-pilihan' : ''}>
    <Judul judul="Penghuni" sub={`${g.aktif.length} penghuni di ${g.kostAktif.length} kost`}><button className="tbl utama" onClick={buka}><Ikon n="tambah" s={20} />Tambah penghuni</button></Judul>
    {!g.orang.length ? <Kartu><Kosong>Belum ada penghuni. Tagihannya akan dibuat otomatis setelah kamu menambahkan.</Kosong></Kartu> :
      <div className="petak lebar-sempit atas"><Kartu kelas="daftar-penghuni">
        <div className="saring"><input type="search" aria-label="Cari penghuni" placeholder="Cari nama atau kamar" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Saring kost" value={kost} onChange={(e) => { setKost(e.target.value); if (id) location.hash = '#/penghuni'; }}><option value="">Semua kost</option>{kosts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select><Pilihan label="Saring status" nilai={f} ganti={setF} isi={[['semua', 'Semua'], ['telat', 'Telat'], ['belum', 'Belum bayar'], ['lunas', 'Lunas'], ['keluar', 'Keluar']]} /></div>
        {x.length ? <div className="daftar">{x.map((p) => <a key={p.penghuni.id} href={'#/penghuni/' + p.penghuni.id} aria-current={p === o ? 'true' : undefined}><Avatar nama={p.penghuni.nama} /><span className="isi"><b>{p.penghuni.nama}</b><small>{p.kamar.nomor}, {p.kost.nama}</small></span><span className="kanan"><Lencana s={p.status} />{p.sisa > 0 && <small>{rp(p.sisa)}</small>}</span></a>)}</div> : <Kosong>Tidak ada penghuni yang cocok.</Kosong>}
      </Kartu>{o && <Detail key={o.penghuni.id} o={o} />}</div>}
    {baru && <FormPenghuni kamarId={kamarId} tutup={() => { location.hash = '#/penghuni'; }} />}
  </div>;
}
