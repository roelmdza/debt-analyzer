insert into debtors (name) values
  ('Ana Perez'),
  ('Carlos Diaz');

insert into statements (period_start, period_end, statement_date, card_name, balance, credit_limit, currency)
values ('2026-01-01', '2026-01-31', '2026-02-02', 'Visa Platino', 1875.40, 5000, 'USD');

insert into transactions (statement_id, txn_date, description, amount, currency, merchant, category)
select id, '2026-01-03', 'SUPER MART 1842', 143.20, 'USD', 'Super Mart', 'Supermercado'
from statements limit 1;

insert into transactions (statement_id, txn_date, description, amount, currency, merchant, category)
select id, '2026-01-05', 'UBER TRIP 0129', 22.15, 'USD', 'Uber', 'Transporte'
from statements limit 1;

insert into transactions (statement_id, txn_date, description, amount, currency, merchant, category)
select id, '2026-01-09', 'STREAMING PRO', 12.99, 'USD', 'Streaming Pro', 'Suscripciones'
from statements limit 1;
