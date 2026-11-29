-- Store an optional booking-recurrence preference on each client.
-- This records cadence and day only; it does not create appointments.
-- Apply after the core agenda migration in the intended Supabase project.
do $$
declare
  has_recurrence_frequency boolean;
  has_recurrence_day boolean;
  actual_constraint_definition text;
  expected_constraint_definition text;
  actual_constraint_validated boolean;
begin
  perform pg_catalog.set_config('lock_timeout', '5s', true);

  if to_regclass('public.clients') is null then
    raise exception 'Expected public.clients; apply the core agenda migration first';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_class c
    where c.oid = 'public.clients'::regclass
      and c.relrowsecurity
  ) then
    raise exception 'Row-level security must be enabled on public.clients';
  end if;

  if exists (
    select 1
    from (values
      ('id', 'uuid'::regtype),
      ('owner_id', 'uuid'::regtype),
      ('first_name', 'text'::regtype),
      ('last_name', 'text'::regtype),
      ('phone', 'text'::regtype),
      ('whatsapp_consent', 'boolean'::regtype),
      ('notes', 'text'::regtype),
      ('created_at', 'timestamptz'::regtype)
    ) expected(column_name, column_type)
    where not exists (
      select 1
      from pg_catalog.pg_attribute a
      where a.attrelid = 'public.clients'::regclass
        and a.attname = expected.column_name
        and a.atttypid = expected.column_type
        and not a.attisdropped
    )
  ) then
    raise exception 'public.clients does not match the expected owner-scoped client schema';
  end if;

  select exists (
    select 1 from pg_catalog.pg_attribute a
    where a.attrelid = 'public.clients'::regclass
      and a.attname = 'recurrence_frequency'
      and not a.attisdropped
  ) into has_recurrence_frequency;

  select exists (
    select 1 from pg_catalog.pg_attribute a
    where a.attrelid = 'public.clients'::regclass
      and a.attname = 'recurrence_day'
      and not a.attisdropped
  ) into has_recurrence_day;

  if has_recurrence_frequency <> has_recurrence_day then
    raise exception 'Only one client recurrence column exists; inspect the schema before continuing';
  end if;

  if has_recurrence_frequency and (
    not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = 'public.clients'::regclass
        and a.attname = 'recurrence_frequency'
        and a.atttypid = 'text'::regtype
        and not a.attisdropped
    )
    or not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = 'public.clients'::regclass
        and a.attname = 'recurrence_day'
        and a.atttypid = 'smallint'::regtype
        and not a.attisdropped
    )
  ) then
    raise exception 'Existing client recurrence columns have unexpected types';
  end if;

  alter table public.clients
    add column if not exists recurrence_frequency text,
    add column if not exists recurrence_day smallint;

  create temporary table client_recurrence_expected_constraint (
    recurrence_frequency text,
    recurrence_day smallint,
    constraint clients_recurrence_fields_check check (
      (recurrence_frequency is null and recurrence_day is null)
      or (
        recurrence_frequency is not null
        and recurrence_day is not null
        and (
          (recurrence_frequency = 'weekly' and recurrence_day between 1 and 7)
          or (recurrence_frequency = 'monthly' and recurrence_day between 1 and 31)
        )
      )
    )
  );

  select pg_catalog.pg_get_constraintdef(c.oid)
  into expected_constraint_definition
  from pg_catalog.pg_constraint c
  where c.conrelid = 'pg_temp.client_recurrence_expected_constraint'::regclass
    and c.conname = 'clients_recurrence_fields_check';

  if not found then
    raise exception 'Could not construct the expected client recurrence constraint definition';
  end if;

  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated
  into actual_constraint_definition, actual_constraint_validated
  from pg_catalog.pg_constraint c
  where c.conrelid = 'public.clients'::regclass
    and c.conname = 'clients_recurrence_fields_check';

  if not found then
    alter table public.clients
      add constraint clients_recurrence_fields_check check (
        (recurrence_frequency is null and recurrence_day is null)
        or (
          recurrence_frequency is not null
          and recurrence_day is not null
          and (
            (recurrence_frequency = 'weekly' and recurrence_day between 1 and 7)
            or (recurrence_frequency = 'monthly' and recurrence_day between 1 and 31)
          )
        )
      );
  elsif actual_constraint_definition is distinct from expected_constraint_definition
      or actual_constraint_validated is distinct from true then
    raise exception 'Existing clients_recurrence_fields_check has an unexpected or unvalidated definition';
  end if;

  drop table pg_temp.client_recurrence_expected_constraint;

  comment on column public.clients.recurrence_frequency is
    'Optional client booking preference: weekly or monthly; does not generate appointments.';
  comment on column public.clients.recurrence_day is
    'ISO weekday (1 Monday–7 Sunday) for weekly preferences, or calendar day (1–31) for monthly preferences.';

end;
$$;
