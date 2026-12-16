-- Testa Aí: contas e aprovação. Rode uma vez no SQL Editor do Supabase.

create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  nome text not null default '',
  papel text not null default 'qa' check (papel in ('qa', 'admin')),
  aprovado boolean not null default false,
  criado_em timestamptz not null default now()
);

alter table public.perfis enable row level security;

-- Projetos novos do Supabase não liberam as tabelas do schema public para a API automaticamente.
grant usage on schema public to authenticated, service_role;
grant select on public.perfis to authenticated;
grant select, update on public.perfis to service_role;

-- Cada pessoa lê só o próprio perfil. Ninguém altera perfis pelo navegador: aprovação é feita no painel.
drop policy if exists "ler o proprio perfil" on public.perfis;
create policy "ler o proprio perfil" on public.perfis for select to authenticated using (id = auth.uid());

-- Só e-mails destes domínios criam conta. O trigger é "after insert" (perfis aponta para auth.users) e o
-- raise exception desfaz o cadastro, pois roda na mesma transação.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if lower(split_part(new.email, '@', 2)) not in ('qtvgroup.com', 'qtvholding.com') then
    raise exception 'dominio nao permitido';
  end if;
  insert into public.perfis (id, email, nome)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'nome', ''));
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
for each row execute function public.novo_usuario();

-- Aprovar uma pessoa (ou tornar admin) depois que ela criar a conta:
--   update public.perfis set aprovado = true where email = 'pessoa@qtvgroup.com';
--   update public.perfis set aprovado = true, papel = 'admin' where email = 'voce@qtvgroup.com';
