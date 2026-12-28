-- Dashboard Kost: tabel, aturan keamanan, dan fungsi.
-- Jalankan sekali di Supabase: SQL Editor > tempel semua > Run.
--
-- Prinsip keamanan:
-- 1. Setiap baris punya pemilik_id. RLS hanya mengizinkan pemiliknya.
-- 2. Relasi antar tabel ikut membawa pemilik_id, jadi data tidak bisa
--    ditautkan ke kost milik orang lain walau id-nya diketahui.
-- 3. Pengunjung tanpa login (anon) tidak punya izin sama sekali.
-- 4. Panjang teks, nilai uang, dan jumlah baris dibatasi.

begin;

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions;

-- ---------- Tabel ----------

create table public.kost (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nama text not null check (char_length(btrim(nama)) between 1 and 80),
  alamat text not null default '' check (char_length(alamat) <= 200),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  diarsipkan_pada timestamptz,
  dibuat_pada timestamptz not null default now(),
  check ((lat is null) = (lng is null)),
  unique (id, pemilik_id)
);

create table public.kamar (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kost_id uuid not null,
  nomor text not null check (char_length(btrim(nomor)) between 1 and 20),
  harga bigint not null check (harga between 0 and 1000000000),
  diarsipkan_pada timestamptz,
  dibuat_pada timestamptz not null default now(),
  unique (id, pemilik_id),
  foreign key (kost_id, pemilik_id) references public.kost (id, pemilik_id)
    deferrable initially deferred
);
create unique index kamar_nomor_unik on public.kamar (kost_id, lower(btrim(nomor)))
  where diarsipkan_pada is null;

create table public.penghuni (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nama text not null check (char_length(btrim(nama)) between 1 and 80),
  no_wa text not null default '' check (no_wa ~ '^(62[0-9]{8,13})?$'),
  dibuat_pada timestamptz not null default now(),
  unique (id, pemilik_id)
);

create table public.sewa (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kamar_id uuid not null,
  penghuni_id uuid not null,
  tanggal_masuk date not null check (tanggal_masuk between '2000-01-01' and '2100-01-01'),
  tagih_mulai date not null,
  tanggal_keluar date,
  harga_sewa bigint not null check (harga_sewa between 0 and 10000000000),
  periode_bulan smallint not null default 1 check (periode_bulan in (1, 3, 6, 12)),
  deposit_diterima bigint not null default 0 check (deposit_diterima between 0 and 10000000000),
  deposit_dikembalikan bigint not null default 0 check (deposit_dikembalikan >= 0),
  dibuat_pada timestamptz not null default now(),
  check (tagih_mulai >= tanggal_masuk),
  check (tanggal_keluar is null or tanggal_keluar >= tanggal_masuk),
  check (deposit_dikembalikan <= deposit_diterima),
  unique (id, pemilik_id),
  foreign key (kamar_id, pemilik_id) references public.kamar (id, pemilik_id)
    deferrable initially deferred,
  foreign key (penghuni_id, pemilik_id) references public.penghuni (id, pemilik_id)
    deferrable initially deferred,
  constraint kamar_tidak_dobel exclude using gist (
    kamar_id with =, daterange(tanggal_masuk, coalesce(tanggal_keluar, 'infinity'::date), '[)') with &&),
  constraint penghuni_tidak_dobel exclude using gist (
    penghuni_id with =, daterange(tanggal_masuk, coalesce(tanggal_keluar, 'infinity'::date), '[)') with &&)
);

create table public.tagihan (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sewa_id uuid not null,
  periode_mulai date not null,
  jatuh_tempo date not null,
  jumlah bigint not null check (jumlah between 0 and 10000000000),
  dibuat_pada timestamptz not null default now(),
  unique (id, pemilik_id),
  unique (sewa_id, periode_mulai),
  foreign key (sewa_id, pemilik_id) references public.sewa (id, pemilik_id)
    deferrable initially deferred
);

create table public.pembayaran (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tagihan_id uuid not null,
  tanggal date not null check (tanggal between '2000-01-01' and '2100-01-01'),
  jumlah bigint not null check (jumlah between 1 and 10000000000),
  metode text not null default 'transfer' check (metode in ('transfer', 'tunai', 'lainnya')),
  dibuat_pada timestamptz not null default now(),
  foreign key (tagihan_id, pemilik_id) references public.tagihan (id, pemilik_id)
    deferrable initially deferred
);

create table public.pengeluaran (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kost_id uuid not null,
  tanggal date not null check (tanggal between '2000-01-01' and '2100-01-01'),
  kategori text not null check (kategori in
    ('Listrik', 'Air', 'Internet', 'Perbaikan', 'Gaji penjaga', 'Kebersihan', 'Lainnya')),
  jumlah bigint not null check (jumlah between 1 and 10000000000),
  catatan text not null default '' check (char_length(catatan) <= 200),
  dibuat_pada timestamptz not null default now(),
  foreign key (kost_id, pemilik_id) references public.kost (id, pemilik_id)
    deferrable initially deferred
);

create table public.bagian_keuangan (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jenis text not null check (jenis in ('pajak', 'cicilan', 'tunggakan', 'kinerja', 'cadangan',
    'kas', 'modal', 'pbb', 'daerah', 'barang', 'impas', 'depan', 'target', 'perkost', 'sendiri')),
  angka jsonb not null default '{}' check (jsonb_typeof(angka) = 'object' and char_length(angka::text) <= 1000),
  dibuat_pada timestamptz not null default now()
);
create unique index bagian_unik on public.bagian_keuangan (pemilik_id, jenis) where jenis <> 'sendiri';

-- ---------- Indeks ----------

create index on public.kost (pemilik_id);
create index on public.kamar (pemilik_id);
create index on public.kamar (kost_id);
create index on public.penghuni (pemilik_id);
create index on public.sewa (pemilik_id);
create index on public.sewa (penghuni_id);
create index on public.tagihan (pemilik_id);
create index on public.pembayaran (pemilik_id);
create index on public.pembayaran (tagihan_id);
create index on public.pengeluaran (pemilik_id);
create index on public.pengeluaran (kost_id);
create index on public.bagian_keuangan (pemilik_id);

-- ---------- Batas jumlah baris per akun (mencegah penyalahgunaan) ----------

create function public.cek_batas() returns trigger
language plpgsql set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from (select 1 from public.%I where pemilik_id = $1 limit %s) x',
    tg_table_name, tg_argv[0]::int) into n using new.pemilik_id;
  if n >= tg_argv[0]::int then
    raise exception 'BATAS: jumlah data % sudah mencapai batas', tg_table_name using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger batas before insert on public.kost for each row execute function public.cek_batas(30);
create trigger batas before insert on public.kamar for each row execute function public.cek_batas(600);
create trigger batas before insert on public.penghuni for each row execute function public.cek_batas(3000);
create trigger batas before insert on public.sewa for each row execute function public.cek_batas(3000);
create trigger batas before insert on public.tagihan for each row execute function public.cek_batas(30000);
create trigger batas before insert on public.pembayaran for each row execute function public.cek_batas(40000);
create trigger batas before insert on public.pengeluaran for each row execute function public.cek_batas(20000);
create trigger batas before insert on public.bagian_keuangan for each row execute function public.cek_batas(40);

-- ---------- Pembayaran tidak boleh melebihi tagihan ----------

create function public.cek_pembayaran() returns trigger
language plpgsql set search_path = '' as $$
declare total bigint; sudah bigint;
begin
  select t.jumlah into total from public.tagihan t where t.id = new.tagihan_id for update;
  select coalesce(sum(p.jumlah), 0) into sudah from public.pembayaran p
    where p.tagihan_id = new.tagihan_id and p.id <> new.id;
  if total is null or sudah + new.jumlah > total then
    raise exception 'LEBIH: pembayaran melebihi sisa tagihan' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger cek_jumlah before insert or update on public.pembayaran
  for each row execute function public.cek_pembayaran();

create function public.cek_tagihan() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.jumlah < (select coalesce(sum(p.jumlah), 0) from public.pembayaran p where p.tagihan_id = new.id) then
    raise exception 'KURANG: jumlah tagihan lebih kecil dari yang sudah dibayar' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger cek_jumlah before update of jumlah on public.tagihan
  for each row execute function public.cek_tagihan();

-- ---------- Row Level Security dan izin ----------

do $$
declare t text;
begin
  foreach t in array array['kost', 'kamar', 'penghuni', 'sewa', 'tagihan',
    'pembayaran', 'pengeluaran', 'bagian_keuangan'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy "hanya pemilik" on public.%I for all to authenticated
      using ((select auth.uid()) = pemilik_id) with check ((select auth.uid()) = pemilik_id)', t);
  end loop;
end $$;

-- ---------- Fungsi yang dipanggil aplikasi ----------
-- Semua "security invoker": berjalan dengan izin pengguna, jadi RLS tetap berlaku.
-- Satu-satunya pengecualian adalah hapus_akun, yang hanya menghapus akun pemanggilnya.

create function public.buat_tagihan() returns integer
language sql security invoker set search_path = '' as $$
  with hari as (select (now() at time zone 'Asia/Jakarta')::date + 7 as sampai),
  baru as (
    insert into public.tagihan (pemilik_id, sewa_id, periode_mulai, jatuh_tempo, jumlah)
    select s.pemilik_id, s.id, p.tgl, p.tgl, s.harga_sewa
    from public.sewa s
    cross join hari h
    cross join lateral (
      select (s.tanggal_masuk + make_interval(months => n * s.periode_bulan))::date as tgl
      from generate_series(0, greatest(0,
        (extract(year from age(h.sampai, s.tanggal_masuk)) * 12
         + extract(month from age(h.sampai, s.tanggal_masuk)))::int / s.periode_bulan + 1)) n
    ) p
    where s.pemilik_id = (select auth.uid())
      and p.tgl >= s.tagih_mulai and p.tgl <= h.sampai
      and (s.tanggal_keluar is null or p.tgl < s.tanggal_keluar)
    on conflict (sewa_id, periode_mulai) do nothing
    returning 1
  )
  select count(*)::int from baru;
$$;

create function public.tambah_penghuni(
  p_nama text, p_no_wa text, p_kamar_id uuid, p_tanggal_masuk date, p_tagih_mulai date,
  p_harga_sewa bigint, p_periode_bulan int, p_deposit bigint
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.kamar k join public.kost o on o.id = k.kost_id
    where k.id = p_kamar_id and k.diarsipkan_pada is null and o.diarsipkan_pada is null) then
    raise exception 'KAMAR: kamar tidak ditemukan' using errcode = 'P0001';
  end if;
  insert into public.penghuni (nama, no_wa) values (btrim(p_nama), p_no_wa) returning id into v_id;
  insert into public.sewa (kamar_id, penghuni_id, tanggal_masuk, tagih_mulai, harga_sewa, periode_bulan, deposit_diterima)
    values (p_kamar_id, v_id, p_tanggal_masuk, p_tagih_mulai, p_harga_sewa, p_periode_bulan, p_deposit);
  perform public.buat_tagihan();
  return v_id;
end $$;

create function public.akhiri_sewa(p_sewa_id uuid, p_tanggal date, p_deposit_kembali bigint) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.sewa set tanggal_keluar = p_tanggal, deposit_dikembalikan = p_deposit_kembali
    where id = p_sewa_id and tanggal_keluar is null;
  if not found then
    raise exception 'SEWA: sewa tidak ditemukan atau sudah berakhir' using errcode = 'P0001';
  end if;
  -- Tagihan untuk periode setelah keluar dihapus, kecuali sudah ada pembayarannya.
  delete from public.tagihan t where t.sewa_id = p_sewa_id and t.periode_mulai >= p_tanggal
    and not exists (select 1 from public.pembayaran p where p.tagihan_id = t.id);
end $$;

create function public.hapus_penghuni(p_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (select 1 from public.pembayaran p join public.tagihan t on t.id = p.tagihan_id
    join public.sewa s on s.id = t.sewa_id where s.penghuni_id = p_id) then
    raise exception 'RIWAYAT: penghuni sudah punya pembayaran' using errcode = 'P0001';
  end if;
  delete from public.tagihan t using public.sewa s where s.id = t.sewa_id and s.penghuni_id = p_id;
  delete from public.sewa where penghuni_id = p_id;
  delete from public.penghuni where id = p_id;
end $$;

create function public.hapus_akun() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Belum login' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.cek_batas(), public.cek_pembayaran(), public.cek_tagihan()
  from public, anon, authenticated;
revoke all on function public.buat_tagihan(),
  public.tambah_penghuni(text, text, uuid, date, date, bigint, int, bigint),
  public.akhiri_sewa(uuid, date, bigint), public.hapus_penghuni(uuid), public.hapus_akun()
  from public, anon, authenticated;
grant execute on function public.buat_tagihan(),
  public.tambah_penghuni(text, text, uuid, date, date, bigint, int, bigint),
  public.akhiri_sewa(uuid, date, bigint), public.hapus_penghuni(uuid), public.hapus_akun()
  to authenticated;

commit;
