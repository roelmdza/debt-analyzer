create extension if not exists "pgcrypto";

create table if not exists debtors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists statements (
  id uuid primary key default gen_random_uuid(),
  period_start date,
  period_end date,
  statement_date date,
  card_name text,
  balance numeric,
  credit_limit numeric,
  currency text default 'USD',
  created_at timestamptz not null default now()
);

create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  statement_id uuid not null references statements(id) on delete cascade,
  txn_date date not null,
  description text not null,
  amount numeric not null,
  currency text default 'USD',
  merchant text,
  category text,
  created_at timestamptz not null default now()
);

create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references transactions(id) on delete cascade,
  debtor_id uuid not null references debtors(id) on delete cascade,
  amount numeric not null,
  percent numeric,
  created_at timestamptz not null default now()
);

create table if not exists manual_transactions (
  id uuid primary key default gen_random_uuid(),
  statement_id uuid not null references statements(id) on delete cascade,
  debtor_id uuid not null references debtors(id) on delete cascade,
  txn_date date not null default current_date,
  description text not null,
  amount numeric not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_statement on transactions(statement_id);
create index if not exists idx_assignments_transaction on assignments(transaction_id);
create index if not exists idx_assignments_debtor on assignments(debtor_id);
create index if not exists idx_manual_transactions_debtor on manual_transactions(debtor_id);
create index if not exists idx_manual_transactions_statement on manual_transactions(statement_id);
