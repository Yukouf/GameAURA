-- GameAURA : base de données Supabase (sauvegarde en ligne, profils publics, amis).
-- À coller une fois dans Supabase : SQL Editor > New query > Run.

-- Sauvegarde complète d'un joueur : lisible et modifiable par lui seul.
create table if not exists public.sauvegardes (
  id uuid primary key references auth.users on delete cascade,
  donnees jsonb not null,
  maj timestamptz not null default now()
);
alter table public.sauvegardes enable row level security;
drop policy if exists "ma sauvegarde" on public.sauvegardes;
create policy "ma sauvegarde" on public.sauvegardes
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Profil public : top 10, derniers jeux, vitrine. Visible par tous, modifiable par son propriétaire.
create table if not exists public.profils (
  id uuid primary key references auth.users on delete cascade,
  pseudo text not null unique check (pseudo ~ '^[a-z0-9_]{3,20}$'),
  carte jsonb not null default '{}',
  maj timestamptz not null default now()
);
alter table public.profils enable row level security;
drop policy if exists "profils visibles" on public.profils;
drop policy if exists "creer mon profil" on public.profils;
drop policy if exists "modifier mon profil" on public.profils;
drop policy if exists "supprimer mon profil" on public.profils;
create policy "profils visibles" on public.profils for select using (true);
create policy "creer mon profil" on public.profils for insert with check (auth.uid() = id);
create policy "modifier mon profil" on public.profils for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "supprimer mon profil" on public.profils for delete using (auth.uid() = id);

-- Qui suit qui. Chacun ne voit et ne gère que ses propres abonnements.
create table if not exists public.abonnements (
  suiveur uuid not null references auth.users on delete cascade,
  suivi uuid not null references public.profils(id) on delete cascade,
  cree timestamptz not null default now(),
  primary key (suiveur, suivi),
  check (suiveur <> suivi)
);
alter table public.abonnements enable row level security;
drop policy if exists "mes abonnements" on public.abonnements;
create policy "mes abonnements" on public.abonnements
  for all using (auth.uid() = suiveur) with check (auth.uid() = suiveur);
