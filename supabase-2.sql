-- GameAURA, mise à jour 2 : avis publics par jeu (page commune de chaque jeu) et suppression de compte.
-- À coller une fois dans Supabase : SQL Editor > New query > Run. Sans danger si on le relance.

-- Un avis par joueur et par jeu, publié seulement si le profil du joueur est public.
create table if not exists public.avis (
  user_id uuid not null references public.profils(id) on delete cascade,
  jeu text not null check (jeu ~ '^[a-z0-9-]{1,120}$'),
  titre text not null check (char_length(titre) <= 200),
  cover text not null default '' check (char_length(cover) <= 600),
  note numeric(2,1) check (note is null or (note >= 0.5 and note <= 5)),
  critique text not null default '' check (char_length(critique) <= 500),
  top_rang smallint check (top_rang is null or (top_rang between 1 and 10)),
  maj timestamptz not null default now(),
  primary key (user_id, jeu)
);
create index if not exists avis_jeu on public.avis (jeu);
alter table public.avis enable row level security;
drop policy if exists "avis visibles" on public.avis;
drop policy if exists "mes avis" on public.avis;
create policy "avis visibles" on public.avis for select using (true);
create policy "mes avis" on public.avis for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- « Supprimer mon compte » : efface le compte et, par cascade, la sauvegarde, le profil, les avis et les abonnements.
create or replace function public.supprimer_mon_compte()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'non connecté';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
