const express = require('express');
const router = express.Router();
const queries = require('../db/queries');

// GET /api/boards/:id - full board with columns + tasks
router.get('/:id', (req, res) => {
  const boardId = Number(req.params.id);
  if (!Number.isInteger(boardId)) {
    return res.status(400).json({ error: 'Invalid board id' });
  }

  try {
    const board = queries.getBoardWithColumnsAndTasks(boardId);
    if (!board) {
      return res.status(404).json({ error: 'Board not found' });
    }
    res.json(board);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load board' });
  }
});

// GET /api/boards/:id/task-counts - required query 1
router.get('/:id/task-counts', (req, res) => {
  const boardId = Number(req.params.id);
  if (!Number.isInteger(boardId)) {
    return res.status(400).json({ error: 'Invalid board id' });
  }
  try {
    const counts = queries.getTaskCountsPerColumn(boardId);
    res.json(counts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load task counts' });
  }
});

// GET /api/boards/:id/tasks-by-priority?priority=High - required query 2
router.get('/:id/tasks-by-priority', (req, res) => {
  const boardId = Number(req.params.id);
  const { priority } = req.query;
  const validPriorities = ['Low', 'Medium', 'High'];

  if (!Number.isInteger(boardId)) {
    return res.status(400).json({ error: 'Invalid board id' });
  }
  if (!validPriorities.includes(priority)) {
    return res.status(400).json({ error: 'priority must be Low, Medium, or High' });
  }

  try {
    const tasks = queries.getTasksByPriority(boardId, priority);
    res.json(tasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load tasks by priority' });
  }
});

module.exports = router;
