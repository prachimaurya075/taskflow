const express = require('express');
const router = express.Router();
const queries = require('../db/queries');
const db = require('../db/connection');

const VALID_PRIORITIES = ['Low', 'Medium', 'High'];

function isBlank(str) {
  return typeof str !== 'string' || str.trim().length === 0;
}

// POST /api/tasks - create a task
router.post('/', (req, res) => {
  const { columnId, title, description, priority } = req.body;

  if (!Number.isInteger(columnId)) {
    return res.status(400).json({ error: 'columnId is required and must be a number' });
  }
  if (isBlank(title)) {
    return res.status(400).json({ error: 'Title is required' });
  }
  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: 'priority must be Low, Medium, or High' });
  }

  const column = db.prepare('SELECT * FROM columns WHERE id = ?').get(columnId);
  if (!column) {
    return res.status(400).json({ error: 'columnId does not refer to an existing column' });
  }

  try {
    const task = queries.createTask({
      columnId,
      title: title.trim(),
      description,
      priority,
    });
    res.status(201).json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// PUT /api/tasks/:id - edit a task
router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const { title, description, priority } = req.body;

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }
  if (title !== undefined && isBlank(title)) {
    return res.status(400).json({ error: 'Title cannot be empty' });
  }
  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: 'priority must be Low, Medium, or High' });
  }

  try {
    const updated = queries.updateTask(id, {
      title: title !== undefined ? title.trim() : undefined,
      description,
      priority,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update task' });
  }
});

// PATCH /api/tasks/:id/move - move task to another column
router.patch('/:id/move', (req, res) => {
  const id = Number(req.params.id);
  const { columnId } = req.body;

  if (!Number.isInteger(id) || !Number.isInteger(columnId)) {
    return res.status(400).json({ error: 'Invalid task id or columnId' });
  }

  const column = db.prepare('SELECT * FROM columns WHERE id = ?').get(columnId);
  if (!column) {
    return res.status(400).json({ error: 'columnId does not refer to an existing column' });
  }

  try {
    const moved = queries.moveTask(id, columnId);
    if (!moved) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json(moved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to move task' });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }

  try {
    const deleted = queries.deleteTask(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

module.exports = router;
