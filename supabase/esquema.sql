-- Finanzas David v2. Se puede ejecutar varias veces: crea lo que falta y no borra datos.
create table if not exists public.cuentas (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, nombre text not null, tipo text default 'Banco', saldo_inicial numeric not null default 0, saldo_real numeric, saldo_real_fecha date, color text, ambito text default 'Personal', activa boolean default true, orden int default 0, created_at timestamptz default now());
create table if not exists public.movimientos (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, tipo text not null, monto numeric not null, fecha date not null, categoria text, cuenta text, descripcion text default '', fijo_variable text, ambito text default 'Personal', reembolsable boolean default false, cuenta_destino text, created_at timestamptz default now());
create table if not exists public.gastos_fijos (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, nombre text not null, monto numeric not null, dia_pago int default 1, categoria text, frecuencia text default 'Mensual', pagado_mes text, ambito text default 'Personal', created_at timestamptz default now());
create table if not exists public.deudas (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, entidad text not null, tipo text, valor_total numeric default 0, valor_cuota numeric not null, dia_pago int default 1, cuotas_totales int default 1, cuotas_pagadas int default 0, fecha_inicio date default current_date, tasa_interes numeric, notas text default '', ambito text default 'Personal', created_at timestamptz default now());
create table if not exists public.metas (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, nombre text not null, objetivo numeric not null, actual numeric default 0, fecha_limite date, ambito text default 'Personal', created_at timestamptz default now());
create table if not exists public.presupuestos (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, categoria text not null, limite numeric not null, created_at timestamptz default now());
create table if not exists public.cobros (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, cliente text not null, concepto text default '', valor numeric not null check (valor > 0), fecha_vence date not null, telefono text default '', recurrente boolean default false, notas text default '', ambito text default 'PubliFuturo', created_at timestamptz default now());

-- Columnas nuevas sobre las tablas de la versión 1
alter table public.movimientos add column if not exists fijo_id uuid, add column if not exists periodo date, add column if not exists cobro_id uuid, add column if not exists deuda_id uuid, add column if not exists cliente text, add column if not exists origen text;
alter table public.gastos_fijos add column if not exists fecha_inicio date, add column if not exists mes_pago int;
alter table public.presupuestos add column if not exists ambito text default 'Personal';

-- La versión 1 podía tener reglas que rechazan los nuevos tipos, categorías o frecuencias: se quitan.
do $$ declare r record; begin
  for r in select conrelid::regclass t, conname from pg_constraint where contype = 'c' and conrelid in ('public.movimientos'::regclass, 'public.gastos_fijos'::regclass) loop
    execute format('alter table %s drop constraint %I', r.t, r.conname);
  end loop;
  -- Un presupuesto por categoría Y ámbito, no uno por categoría.
  for r in select conname from pg_constraint where contype = 'u' and conrelid = 'public.presupuestos'::regclass loop
    execute format('alter table public.presupuestos drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.movimientos add constraint mov_tipo check (tipo in ('ingreso','gasto','pago_deuda','transferencia')) not valid, add constraint mov_monto check (monto > 0) not valid;
create index if not exists mov_user_fecha on public.movimientos (user_id, fecha desc);
-- Impide registrar dos veces el mismo vencimiento de un pago fijo.
create unique index if not exists mov_fijo_periodo on public.movimientos (user_id, fijo_id, periodo) where fijo_id is not null;

-- Seguridad: cada usuario solo ve y modifica sus filas. Se eliminan políticas anteriores por si alguna era abierta.
do $$ declare t text; p record; begin
  foreach t in array array['cuentas','movimientos','gastos_fijos','deudas','metas','presupuestos','cobros'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop execute format('drop policy %I on public.%I', p.policyname, t); end loop;
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy solo_dueno on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then execute format('alter publication supabase_realtime add table public.%I', t); end if;
  end loop;
end $$;
select 'Listo' as estado, (select count(*) from public.movimientos) as movimientos, (select count(*) from public.cuentas) as cuentas;
