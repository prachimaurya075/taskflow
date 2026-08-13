const express = require('express');
const cors = require('cors');
const boardsRouter = require('./routes/boards');
const tasksRouter = require('./routes/tasks');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/boards', boardsRouter);
app.use('/api/tasks', tasksRouter);

// The frontend runs separately on port 5173. Show a useful response when the
// API server itself is opened directly in a browser.
app.get('/', (req, res) => {
  res.json({
    name: 'TaskFlow API',
    health: '/api/health',
    board: '/api/boards/1',
  });
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Fallback error handler - so a thrown error never sends a raw stack trace / blank screen
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

module.exports = app;
