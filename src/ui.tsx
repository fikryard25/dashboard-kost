import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { angka, blnSingkat, namaBulan, ribuan, rp, type Ringkasan, type Status } from './hitung';
import { rapikan } from './bagian';

const J: Record<string, ReactNode> = {
  rumah: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  pin: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.500" r="2.500" /></>,
  orang: <><circle cx="9" cy="8" r="3.500" /><path d="M2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.200.8 3.500 2.800 3.500 5.500" /></>,
  uang: <path d="M4 20h16M7 16v-5M12 16V5M17 16V9" />, tambah: <path d="M12 5v14M5 12h14" />, tutup: <path d="M6 6l12 12M18 6L6 18" />,
  panah: <path d="M7 17L17 7M9 7h8v8" />, kiri: <path d="M15 5l-7 7 7 7" />, kanan: <path d="M9 5l7 7-7 7" />,
  cari: <><circle cx="11" cy="11" r="6.500" /><path d="M16 16l4 4" /></>, wa: <path d="M4 20l1.300-4A8 8 0 1 1 8.300 19z" />, cek: <path d="M5 12.500l4.500 4.500L19 7.500" />,
};
export const Ikon = ({ n, s = 22 }: { n: string; s?: number }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round">{J[n]}</svg>;

export const Judul = ({ judul, sub, children }: { judul: string; sub?: string; children?: ReactNode }) =>
  <header className="judul"><div><h1>{judul}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="aksi">{children}</div>}</header>;
export const Kartu = ({ judul, sub, aksi, kelas = '', children }: { judul?: string; sub?: string; aksi?: ReactNode; kelas?: string; children: ReactNode }) =>
  <section className={'kartu ' + kelas}>{judul && <div className="kartu-kepala"><div><h2>{judul}</h2>{sub && <p className="redup">{sub}</p>}</div>{aksi}</div>}{children}</section>;
export const Ke = ({ ke, label }: { ke: string; label: string }) => <a className="bulat" href={'#/' + ke} aria-label={label}><Ikon n="panah" s={20} /></a>;

const NAMA: Record<Status | 'kosong', string> = { lunas: 'Lunas', belum: 'Belum bayar', telat: 'Telat', keluar: 'Sudah keluar', kosong: 'Kosong' };
export const Lencana = ({ s, teks }: { s: Status | 'kosong'; teks?: string }) => <span className={'lencana ' + s}>{teks ?? NAMA[s]}</span>;
const RONA = ['a', 'b', 'c', 'd'];
export const Avatar = ({ nama, besar }: { nama: string; besar?: boolean }) => <span aria-hidden="true" className={`avatar ${RONA[[...nama].reduce((a, c) => a + c.charCodeAt(0), 0) % 4]}${besar ? ' besar' : ''}`}>{nama.trim().split(/\s+/).slice(0, 2).map((x) => [...x][0]).join('').toUpperCase()}</span>;
export const Baris = ({ a, b, sub }: { a: ReactNode; b: ReactNode; sub?: string }) => <div className="baris"><span>{a}{sub && <small>{sub}</small>}</span><span>{b}</span></div>;
export const Kosong = ({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) => <div className="hampa"><p>{children}</p>{aksi}</div>;
export const Pilihan = <T extends string>({ isi, nilai, ganti, label }: { isi: [T, string][]; nilai: T; ganti: (v: T) => void; label: string }) =>
  <div className="pilihan" role="group" aria-label={label}>{isi.map(([v, t]) => <button key={v} type="button" aria-pressed={v === nilai} onClick={() => ganti(v)}>{t}</button>)}</div>;
export const GantiBulan = ({ bln, geser, maju }: { bln: string; geser: (n: number) => void; maju: boolean }) =>
  <div className="ganti-bulan"><button className="bulat" aria-label="Bulan sebelumnya" onClick={() => geser(-1)}><Ikon n="kiri" s={20} /></button><span aria-live="polite">{namaBulan(bln)}</span><button className="bulat" aria-label="Bulan berikutnya" disabled={!maju} onClick={() => geser(1)}><Ikon n="kanan" s={20} /></button></div>;

export function Dialog({ judul, tutup, lebar, children }: { judul: string; tutup: () => void; lebar?: boolean; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const x = r.current!; x.showModal(); return () => x.close(); }, []);
  return <dialog ref={r} className={lebar ? 'lebar' : ''} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); tutup(); }}>
    <div className="kartu-kepala"><h2 id={id}>{judul}</h2><button type="button" className="bulat" aria-label="Tutup" onClick={tutup}><Ikon n="tutup" s={18} /></button></div>{children}</dialog>;
}

/** Formulir dalam dialog. Tombol dikunci selama menyimpan supaya tidak terkirim dua kali. */
export function Formulir({ judul, tombol, tutup, simpan, bahaya, children }: { judul: string; tombol: string; tutup: () => void; simpan: (f: FormData) => Promise<boolean | string>; bahaya?: boolean; children?: ReactNode }) {
  const [sibuk, setSibuk] = useState(false), [galat, setGalat] = useState('');
  const kirim = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (sibuk) return;
    const f = new FormData(e.currentTarget); setSibuk(true); setGalat('');
    const h = await simpan(f); setSibuk(false);
    if (h === true) tutup(); else setGalat(h || 'Belum tersimpan. Coba lagi.');
  };
  return <Dialog judul={judul} tutup={tutup}><form onSubmit={kirim}>{children}<p className="galat" role="alert">{galat}</p><button className={'tbl penuh ' + (bahaya ? 'bahaya' : 'utama')} disabled={sibuk}>{sibuk ? 'Menyimpan…' : tombol}</button></form></Dialog>;
}
export function Isian({ label, nama, awal = '', bantu, uang, ...p }: { label: string; nama: string; awal?: string | number; bantu?: string; uang?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <div className="isian"><label htmlFor={id}>{label}</label><input id={id} name={nama} aria-describedby={bantu && id + 'b'} {...('value' in p ? {} : { defaultValue: uang && awal !== '' ? ribuan(Number(awal)) : awal })} autoComplete="off"
    {...(uang ? { inputMode: 'numeric' as const, onInput: (e: FormEvent<HTMLInputElement>) => { e.currentTarget.value = rapikan('rp', e.currentTarget.value); } } : {})} {...p} />{bantu && <small id={id + 'b'}>{bantu}</small>}</div>;
}
export function Pilih({ label, nama, isi, bantu, ...p }: { label: string; nama: string; isi: [string | number, string][]; bantu?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return <div className="isian"><label htmlFor={id}>{label}</label><select id={id} name={nama} aria-describedby={bantu && id + 'b'} {...p}>{isi.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>{bantu && <small id={id + 'b'}>{bantu}</small>}</div>;
}
export const teks = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const uang = (f: FormData, k: string) => angka(f.get(k));

/** Batang bertumpuk: laba (polos) di atas biaya (arsiran). */
export function GrafikBulan({ x, pilih, ganti }: { x: Ringkasan[]; pilih: number; ganti: (n: number) => void }) {
  const maks = Math.max(1, ...x.map((r) => Math.max(r.masuk, r.keluar)));
  return <div className="grafik">{x.map((r, i) => <button key={r.bln} type="button" aria-pressed={i === pilih} onClick={() => ganti(i)} aria-label={ucap(r)}>
    <span className="tiang"><i className="polos" style={{ height: `${Math.max(0, r.laba) / maks * 100}%` }} /><i className="arsir" style={{ height: `${r.keluar / maks * 100}%` }} /></span>
    <span className="nm">{blnSingkat(r.bln)}</span></button>)}</div>;
}
const ucap = (r: Ringkasan) => `${namaBulan(r.bln)}: pemasukan ${rp(r.masuk)}, pengeluaran ${rp(r.keluar)}, selisih ${rp(r.laba)}`;

/** Pemasukan dan pengeluaran berdampingan untuk tiap bulan. */
export function GrafikBanding({ x, pilih, ganti }: { x: Ringkasan[]; pilih: number; ganti: (n: number) => void }) {
  const maks = Math.max(1, ...x.map((r) => Math.max(r.masuk, r.keluar)));
  return <div className="grafik banding">{x.map((r, i) => <button key={r.bln} type="button" aria-pressed={i === pilih} onClick={() => ganti(i)} aria-label={ucap(r)}>
    <span className="tiang"><i className="masuk" style={{ height: `${r.masuk / maks * 100}%` }} /><i className="keluar" style={{ height: `${r.keluar / maks * 100}%` }} /></span>
    <span className="nm">{blnSingkat(r.bln)}</span></button>)}</div>;
}
