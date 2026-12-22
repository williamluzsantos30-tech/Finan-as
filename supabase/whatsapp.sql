-- ============================================================================
-- Minhas Financas — caixa de entrada do WhatsApp (OPCIONAL)
--
-- Rode este SQL DEPOIS do schema.sql, e so se voce for ligar o WhatsApp.
-- Supabase Studio -> SQL Editor -> cole tudo -> Run.
--
-- POR QUE UMA TABELA SEPARADA, e nao gravar direto em `financas`:
-- `financas` guarda TUDO num jsonb so. Se o webhook tivesse que ler o blob,
-- mexer e gravar de volta, duas coisas quebrariam:
--   1. corrida com o app — voce edita no celular enquanto a mensagem chega, e
--      um dos dois lados perde o que fez;
--   2. o servidor passaria a ler suas financas inteiras so pra anotar
--      "mercado 240", o que e muito poder pra pouca necessidade.
-- Aqui o webhook so EMPILHA texto cru. Quem interpreta e o app, que ja tem
-- suas contas, categorias e regras aprendidas na mao.
-- ============================================================================

-- ---------------------------------------------------------------- de quem e
-- Diz de qual conta e cada numero de telefone. Sem isso o webhook nao sabe
-- em qual caixa colocar a mensagem — e, mais importante, mensagem de numero
-- desconhecido e simplesmente descartada.
create table if not exists public.entrada_remetente (
  telefone   text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  apelido    text,
  criado_em  timestamptz not null default now()
);

alter table public.entrada_remetente enable row level security;

drop policy if exists "dono le remetente" on public.entrada_remetente;
create policy "dono le remetente" on public.entrada_remetente
  for select using (auth.uid() = user_id);

drop policy if exists "dono gerencia remetente" on public.entrada_remetente;
create policy "dono gerencia remetente" on public.entrada_remetente
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ------------------------------------------------------- a caixa de entrada
create table if not exists public.entrada_mensagem (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  texto         text not null,
  origem        text not null default 'whatsapp',
  -- id da mensagem no WhatsApp: a Meta reenvia o mesmo evento quando acha que
  -- nao entregou, e sem isto um "mercado 240" viraria dois lancamentos
  externo_id    text,
  recebido_em   timestamptz not null default now(),
  -- preenchido pelo app quando aquela mensagem ja virou lancamento
  consumido_em  timestamptz
);

create unique index if not exists entrada_mensagem_externo
  on public.entrada_mensagem (origem, externo_id)
  where externo_id is not null;

create index if not exists entrada_mensagem_pendente
  on public.entrada_mensagem (user_id, recebido_em)
  where consumido_em is null;

alter table public.entrada_mensagem enable row level security;

-- O app le e marca como consumida. Nao ha policy de INSERT de proposito: quem
-- insere e a funcao, com a service_role, que passa por cima do RLS. Assim
-- ninguem com a chave anon consegue plantar lancamento na sua conta.
drop policy if exists "dono le entrada" on public.entrada_mensagem;
create policy "dono le entrada" on public.entrada_mensagem
  for select using (auth.uid() = user_id);

drop policy if exists "dono atualiza entrada" on public.entrada_mensagem;
create policy "dono atualiza entrada" on public.entrada_mensagem
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "dono apaga entrada" on public.entrada_mensagem;
create policy "dono apaga entrada" on public.entrada_mensagem
  for delete using (auth.uid() = user_id);

-- ------------------------------------------------------------------- limpeza
-- Mensagem consumida ha mais de 30 dias nao serve pra nada: o lancamento ja
-- existe no app. Rode quando lembrar, ou agende em Database -> Cron.
create or replace function public.limpar_entradas_antigas()
returns void
language sql
as $$
  delete from public.entrada_mensagem
  where consumido_em is not null
    and consumido_em < now() - interval '30 days';
$$;

-- ============================================================================
-- DEPOIS DE RODAR: diga ao sistema qual numero e o seu.
-- Troque o telefone pelo seu com DDI e DDD, so digitos, do jeito que o
-- WhatsApp manda (ex.: 5531999998888). O user_id sai de Authentication -> Users.
--
--   insert into public.entrada_remetente (telefone, user_id, apelido)
--   values ('5531999998888', 'cole-aqui-o-seu-user-id', 'meu celular');
-- ============================================================================
