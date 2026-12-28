// Menguji aturan database dengan PostgreSQL sungguhan (PGlite), tanpa perlu Supabase.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const TABEL = ['kost', 'kamar', 'penghuni', 'sewa', 'tagihan', 'pembayaran', 'pengeluaran', 'pemasukan', 'bagian_keuangan'];
let db: PGlite;

/** Menjalankan perintah sebagai pengguna tertentu, seperti yang dilakukan API Supabase. */
async function sebagai(uid: string | null, sql: string, p: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? '']);
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
    return (await tx.query<any>(sql, p)).rows;
  });
}
const gagal = (p: Promise<unknown>, pola: RegExp) => expect(p).rejects.toThrow(pola);
const id: Record<string, string> = {};

beforeAll(async () => {
  db = await PGlite.create({ extensions: { btree_gist } });
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}');
    -- Meniru proyek Supabase lama yang otomatis membuka semua tabel dan fungsi:
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync('supabase/migrations/' + f, 'utf8'));
  for (const u of [A, B]) {
    id['kost' + u] = (await sebagai(u, `insert into kost (nama) values ('Kost') returning id`))[0].id;
    id['kamar' + u] = (await sebagai(u, `insert into kamar (kost_id, nomor, harga) values ($1, 'A1', 1000000) returning id`, [id['kost' + u]]))[0].id;
    id['ph' + u] = (await sebagai(u, `select tambah_penghuni('Budi', '628123456789', $1, current_date, current_date, 1000000, 1, 500000) id`, [id['kamar' + u]]))[0].id;
    id['tag' + u] = (await sebagai(u, `select id from tagihan`))[0].id;
    id['sewa' + u] = (await sebagai(u, `select id from sewa`))[0].id;
    await sebagai(u, `insert into pembayaran (tagihan_id, tanggal, jumlah) values ($1, current_date, 400000)`, [id['tag' + u]]);
    await sebagai(u, `insert into pengeluaran (kost_id, tanggal, kategori, jumlah) values ($1, current_date, 'Air', 1000)`, [id['kost' + u]]);
    await sebagai(u, `insert into pemasukan (kost_id, tanggal, kategori, jumlah) values ($1, current_date, 'Laundry', 1000)`, [id['kost' + u]]);
    await sebagai(u, `insert into bagian_keuangan (jenis) values ('pajak')`);
  }
}, 60000);

describe('data antar pemilik terpisah', () => {
  for (const t of TABEL) {
    it(`${t}: hanya melihat, mengubah, dan menghapus milik sendiri`, async () => {
      const r = await sebagai(A, `select pemilik_id from ${t}`);
      expect(r.length).toBe(1);
      expect(r[0].pemilik_id).toBe(A);
      expect(await sebagai(A, `update ${t} set dibuat_pada = now() where pemilik_id = '${B}' returning id`)).toEqual([]);
      expect(await sebagai(A, `delete from ${t} where pemilik_id = '${B}' returning id`)).toEqual([]);
      expect((await sebagai(B, `select id from ${t}`)).length).toBe(1);
    });
    it(`${t}: tidak bisa menyerahkan data ke akun lain`, () =>
      gagal(sebagai(A, `update ${t} set pemilik_id = '${B}'`), /row-level security/));
    it(`${t}: pengunjung tanpa login ditolak`, async () => {
      await gagal(sebagai(null, `select * from ${t}`), /permission denied/);
      await gagal(sebagai(null, `delete from ${t}`), /permission denied/);
    });
    it(`${t}: tidak bisa truncate`, () => gagal(sebagai(A, `truncate ${t} cascade`), /permission denied/));
  }
  it('tidak bisa membuat data atas nama orang lain', () =>
    gagal(sebagai(A, `insert into kost (nama, pemilik_id) values ('x', '${B}')`), /row-level security/));
  it('tidak bisa menautkan ke kost, kamar, sewa, atau tagihan orang lain', async () => {
    await gagal(sebagai(A, `insert into kamar (kost_id, nomor, harga) values ($1, 'Z', 1)`, [id['kost' + B]]), /foreign key/);
    await gagal(sebagai(A, `insert into pengeluaran (kost_id, tanggal, kategori, jumlah) values ($1, current_date, 'Air', 1)`, [id['kost' + B]]), /foreign key/);
    await gagal(sebagai(A, `insert into pemasukan (kost_id, tanggal, kategori, jumlah) values ($1, current_date, 'x', 1)`, [id['kost' + B]]), /foreign key/);
    await gagal(sebagai(A, `insert into tagihan (sewa_id, periode_mulai, jatuh_tempo, jumlah) values ($1, '2020-01-01', '2020-01-01', 1)`, [id['sewa' + B]]), /foreign key/);
    await gagal(sebagai(A, `insert into pembayaran (tagihan_id, tanggal, jumlah) values ($1, current_date, 1)`, [id['tag' + B]]), /LEBIH/);
    await gagal(sebagai(A, `select tambah_penghuni('X', '', $1, current_date, current_date, 1, 1, 0)`, [id['kamar' + B]]), /KAMAR/);
  });
  it('fungsi tidak menyentuh data orang lain', async () => {
    await gagal(sebagai(A, `select akhiri_sewa($1, current_date, 0)`, [id['sewa' + B]]), /SEWA/);
    await sebagai(A, `select hapus_penghuni($1)`, [id['ph' + B]]);
    expect((await sebagai(B, `select id from penghuni`)).length).toBe(1);
  });
  it('fungsi tidak bisa dipanggil tanpa login', async () => {
    for (const f of ['buat_tagihan()', 'hapus_akun()', `hapus_penghuni('${A}')`, `akhiri_sewa('${A}', current_date, 0)`])
      await gagal(sebagai(null, `select ${f}`), /permission denied/);
  });
});

describe('aturan data', () => {
  it('pembayaran tidak bisa melebihi sisa', async () => {
    await gagal(sebagai(A, `insert into pembayaran (tagihan_id, tanggal, jumlah) values ($1, current_date, 600001)`, [id['tag' + A]]), /LEBIH/);
    await gagal(sebagai(A, `update tagihan set jumlah = 399999`), /KURANG/);
  });
  it('satu kamar tidak bisa disewa dua orang sekaligus', () =>
    gagal(sebagai(A, `select tambah_penghuni('Ani', '', $1, current_date, current_date, 1, 1, 0)`, [id['kamar' + A]]), /kamar_tidak_dobel/));
  it('penghuni yang sudah pernah membayar tidak bisa dihapus', () =>
    gagal(sebagai(A, `select hapus_penghuni($1)`, [id['ph' + A]]), /RIWAYAT/));
  it('kost yang masih berisi kamar tidak bisa dihapus', () =>
    gagal(sebagai(A, `delete from kost`), /foreign key/));
  it('nilai tidak wajar ditolak', async () => {
    await gagal(sebagai(A, `insert into kost (nama) values ('  ')`), /check/);
    await gagal(sebagai(A, `insert into kost (nama) values (repeat('x', 81))`), /check/);
    await gagal(sebagai(A, `insert into penghuni (nama, no_wa) values ('x', 'javascript:1')`), /check/);
    await gagal(sebagai(A, `insert into bagian_keuangan (jenis, angka) values ('kas', jsonb_build_object('a', repeat('x', 2000)))`), /check/);
    await gagal(sebagai(A, `insert into kamar (kost_id, nomor, harga) values ($1, 'B', -1)`, [id['kost' + A]]), /check/);
  });
  it('transaksi umum dan kategori sendiri diterima, kategori kosong ditolak', async () => {
    for (const t of ['pemasukan', 'pengeluaran']) {
      const r = await sebagai(A, `insert into ${t} (tanggal, kategori, jumlah) values (current_date, 'Keamanan', 5) returning id`);
      await sebagai(A, `delete from ${t} where id = $1`, [r[0].id]);
      await gagal(sebagai(A, `insert into ${t} (tanggal, kategori, jumlah) values (current_date, ' ', 5)`), /check/);
    }
  });
  it('jumlah data per akun dibatasi', async () => {
    await gagal(sebagai(A, `insert into kost (nama) select 'k' || n from generate_series(1, 30) n`), /BATAS/);
    await sebagai(A, `insert into bagian_keuangan (jenis) values ('sendiri'), ('sendiri')`);
    await gagal(sebagai(A, `insert into bagian_keuangan (jenis) values ('pajak')`), /bagian_unik/);
  });
  it('tagihan dibuat sekali per periode dan aman untuk tanggal 31', async () => {
    const k = (await sebagai(B, `insert into kamar (kost_id, nomor, harga) values ($1, 'C1', 1) returning id`, [id['kost' + B]]))[0].id;
    const p = (await sebagai(B, `select tambah_penghuni('Cici', '', $1, '2024-01-31', '2024-01-31', 1000, 1, 0) id`, [k]))[0].id;
    expect((await sebagai(B, `select buat_tagihan() n`))[0].n).toBe(0);
    const t = (await sebagai(B, `select t.periode_mulai::text d from tagihan t join sewa s on s.id = t.sewa_id where s.penghuni_id = $1 order by 1 limit 4`, [p])).map((x) => x.d);
    expect(t).toEqual(['2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30']);
    await sebagai(B, `select akhiri_sewa(s.id, '2024-03-31', 0) from sewa s where s.penghuni_id = $1`, [p]);
    expect((await sebagai(B, `select 1 from tagihan t join sewa s on s.id = t.sewa_id where s.penghuni_id = $1`, [p])).length).toBe(2);
    await sebagai(B, `select tambah_penghuni('Didi', '', $1, '2024-03-31', current_date, 1000, 12, 0)`, [k]);
  });
});

it('hapus akun hanya menghapus akun sendiri beserta seluruh datanya', async () => {
  await sebagai(A, `select hapus_akun()`);
  for (const t of TABEL) {
    expect((await db.query<any>(`select count(*)::int n from ${t} where pemilik_id = '${A}'`)).rows[0].n).toBe(0);
    expect((await db.query<any>(`select count(*)::int n from ${t} where pemilik_id = '${B}'`)).rows[0].n).toBeGreaterThan(0);
  }
  expect((await db.query<any>(`select id from auth.users`)).rows).toEqual([{ id: B }]);
});
