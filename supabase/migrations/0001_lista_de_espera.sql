create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  modelo text not null check (modelo in ('abend','mitternacht','morgen')),
  numero int not null check (numero between 1 and 144),
  nome text not null check (char_length(nome) between 2 and 80),
  email text not null check (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  gravacao text not null default '' check (char_length(gravacao) <= 14),
  criado_em timestamptz not null default now(),
  constraint reservas_numero_unico unique (modelo, numero)
);
create unique index reservas_email_modelo on public.reservas (lower(email), modelo);

-- Sem políticas de propósito: a tabela só é acessível pelas duas funções abaixo.
alter table public.reservas enable row level security;
revoke all on public.reservas from anon, authenticated;

create function public.numeros_ocupados(p_modelo text)
returns setof int language sql stable security definer set search_path = ''
as $$ select numero from public.reservas where modelo = p_modelo order by numero $$;

create function public.reservar(p_modelo text, p_numero int, p_nome text, p_email text, p_gravacao text)
returns text language plpgsql security definer set search_path = ''
as $$
declare c text;
begin
  insert into public.reservas (modelo, numero, nome, email, gravacao)
  values (p_modelo, p_numero, btrim(p_nome), lower(btrim(p_email)), btrim(coalesce(p_gravacao,'')));
  return 'ok';
exception
  when unique_violation then
    get stacked diagnostics c = constraint_name;
    return case when c = 'reservas_numero_unico' then 'numero_ocupado' else 'email_repetido' end;
  when check_violation or not_null_violation then
    return 'dados_invalidos';
end $$;

revoke execute on function public.numeros_ocupados(text) from public, authenticated;
revoke execute on function public.reservar(text,int,text,text,text) from public, authenticated;
grant execute on function public.numeros_ocupados(text) to anon;
grant execute on function public.reservar(text,int,text,text,text) to anon;
