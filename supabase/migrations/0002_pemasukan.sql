-- Pemasukan di luar sewa, kategori bebas, dan transaksi umum (tidak terikat satu kost).
-- Jalankan sekali di SQL Editor, setelah 0001_awal.sql.

begin;

create table public.pemasukan (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kost_id uuid, -- kosong = umum, untuk semua kost
  tanggal date not null check (tanggal between '2000-01-01' and '2100-01-01'),
  kategori text not null check (char_length(btrim(kategori)) between 1 and 30),
  jumlah bigint not null check (jumlah between 1 and 10000000000),
  catatan text not null default '' check (char_length(catatan) <= 200),
  dibuat_pada timestamptz not null default now(),
  foreign key (kost_id, pemilik_id) references public.kost (id, pemilik_id)
    deferrable initially deferred
);
create index on public.pemasukan (pemilik_id);
create index on public.pemasukan (kost_id);
create trigger batas before insert on public.pemasukan for each row execute function public.cek_batas(20000);

alter table public.pemasukan enable row level security;
revoke all on table public.pemasukan from public, anon, authenticated;
grant select, insert, update, delete on table public.pemasukan to authenticated;
create policy "hanya pemilik" on public.pemasukan for all to authenticated
  using ((select auth.uid()) = pemilik_id) with check ((select auth.uid()) = pemilik_id);

alter table public.pengeluaran alter column kost_id drop not null;
alter table public.pengeluaran drop constraint pengeluaran_kategori_check;
alter table public.pengeluaran add constraint pengeluaran_kategori_check
  check (char_length(btrim(kategori)) between 1 and 30);

commit;
