const db = require('./connection');

// ---- Board / Column reads ----

function getBoardWithColumnsAndTasks(boardId) {
  const board = db.prepare('SELECT * FROM boards WHERE id = ?').get(boardId);
  if (!board) return null;

  const columns = db
    .prepare('SELECT * FROM columns WHERE board_id = ? ORDER BY position ASC')
    .all(boardId);

  const tasks = db
    .prepare(
      `SELECT t.* FROM tasks t
       JOIN columns c ON c.id = t.column_id
       WHERE c.board_id = ?
       ORDER BY t.created_at DESC`
    )
    .all(boardId);

  const tasksByColumn = {};
  for (const t of tasks) {
    if (!tasksByColumn[t.column_id]) tasksByColumn[t.column_id] = [];
    tasksByColumn[t.column_id].push(t);
  }

  return {
    ...board,
    columns: columns.map((c) => ({ ...c, tasks: tasksByColumn[c.id] || [] })),
  };
}

// ---- REQUIRED QUERY 1 ----
// Count of tasks per column on a given board (GROUP BY + JOIN, done in SQL,
// not by fetching everything and counting in JS).
function getTaskCountsPerColumn(boardId) {
  return db
    .prepare(
      `SELECT c.id AS column_id, c.name AS column_name, COUNT(t.id) AS task_count
       FROM columns c
       LEFT JOIN tasks t ON t.column_id = c.id
       WHERE c.board_id = ?
       GROUP BY c.id, c.name
       ORDER BY c.position ASC`
    )
    .all(boardId);
}

// ---- REQUIRED QUERY 2 ----
// Tasks with a given priority on a board, newest first.
function getTasksByPriority(boardId, priority) {
  return db
    .prepare(
      `SELECT t.* FROM tasks t
       JOIN columns c ON c.id = t.column_id
       WHERE c.board_id = ? AND t.priority = ?
       ORDER BY t.created_at DESC`
    )
    .all(boardId, priority);
}

// ---- Task CRUD ----

function createTask({ columnId, title, description, priority }) {
  const stmt = db.prepare(
    `INSERT INTO tasks (column_id, title, description, priority)
     VALUES (?, ?, ?, ?)`
  );
  const info = stmt.run(columnId, title, description || null, priority || 'Medium');
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);
}

function getTaskById(id) {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
}

function updateTask(id, { title, description, priority }) {
  const existing = getTaskById(id);
  if (!existing) return null;

  db.prepare(
    `UPDATE tasks SET title = ?, description = ?, priority = ? WHERE id = ?`
  ).run(
    title !== undefined ? title : existing.title,
    description !== undefined ? description : existing.description,
    priority !== undefined ? priority : existing.priority,
    id
  );
  return getTaskById(id);
}

function moveTask(id, columnId) {
  const existing = getTaskById(id);
  if (!existing) return null;
  db.prepare('UPDATE tasks SET column_id = ? WHERE id = ?').run(columnId, id);
  return getTaskById(id);
}

function deleteTask(id) {
  const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  return info.changes > 0;
}

function columnBelongsToBoard(columnId, boardId) {
  const row = db
    .prepare('SELECT 1 FROM columns WHERE id = ? AND board_id = ?')
    .get(columnId, boardId);
  return !!row;
}

module.exports = {
  getBoardWithColumnsAndTasks,
  getTaskCountsPerColumn,
  getTasksByPriority,
  createTask,
  getTaskById,
  updateTask,
  moveTask,
  deleteTask,
  columnBelongsToBoard,
};
