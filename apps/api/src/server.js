import express from 'express';
import cors from 'cors';
import debtorsRouter from './routes/debtors.js';
import manualTransactionsRouter from './routes/manual-transactions.js';
import statementsRouter from './routes/statements.js';
import transactionsRouter from './routes/transactions.js';
import reportsRouter from './routes/reports.js';

const app = express();

const corsOriginRaw = process.env.CORS_ORIGIN || '*';
const corsOrigins =
  corsOriginRaw === '*'
    ? '*'
    : corsOriginRaw
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }

      if (corsOrigins === '*') {
        return callback(null, true);
      }

      if (corsOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    }
  })
);
app.use(express.json({ limit: '4mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/debtors', debtorsRouter);
app.use('/manual-transactions', manualTransactionsRouter);
app.use('/statements', statementsRouter);
app.use('/', transactionsRouter);
app.use('/reports', reportsRouter);

app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on ${port}`);
});
