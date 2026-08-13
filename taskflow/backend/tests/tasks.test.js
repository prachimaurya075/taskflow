const path = require('path');
const fs = require('fs');

// Use a dedicated test DB file so we never touch dev data.
const TEST_DB_PATH = path.join(__dirname, 'test.db');
process.env.DB_PATH = TEST_DB_PATH;

// Clean slate before requiring the app (schema gets re-created on connection load).
if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);

const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db/connection');

let boardId, todoColumnId, doneColumnId;

beforeAll(() => {
  const board = db.prepare('INSERT INTO boards (name) VALUES (?)').run('Test Board');
  boardId = board.lastInsertRowid;

  const todo = db
    .prepare('INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)')
    .run(boardId, 'To Do', 0);
  todoColumnId = todo.lastInsertRowid;

  const done = db
    .prepare('INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)')
    .run(boardId, 'Done', 1);
  doneColumnId = done.lastInsertRowid;
});

afterAll(() => {
  db.close();
  if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
});

describe('POST /api/tasks', () => {
  test('rejects creating a task with no title', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ columnId: todoColumnId, title: '' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/title/i);
  });

  test('rejects a title that is only whitespace', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ columnId: todoColumnId, title: '   ' });

    expect(res.status).toBe(400);
  });

  test('creates a task with a valid title', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ columnId: todoColumnId, title: 'Write tests', priority: 'High' });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Write tests');
    expect(res.body.priority).toBe('High');
  });
});

describe('PATCH /api/tasks/:id/move', () => {
  test('moving a task updates its column/status', async () => {
    const created = await request(app)
      .post('/api/tasks')
      .send({ columnId: todoColumnId, title: 'Move me' });

    const taskId = created.body.id;

    const moveRes = await request(app)
      .patch(`/api/tasks/${taskId}/move`)
      .send({ columnId: doneColumnId });

    expect(moveRes.status).toBe(200);
    expect(moveRes.body.column_id).toBe(doneColumnId);

    // Confirm it persisted, not just returned in the response.
    const fetched = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    expect(fetched.column_id).toBe(doneColumnId);
  });

  test('moving a task to a non-existent column fails cleanly', async () => {
    const created = await request(app)
      .post('/api/tasks')
      .send({ columnId: todoColumnId, title: 'Another task' });

    const res = await request(app)
      .patch(`/api/tasks/${created.body.id}/move`)
      .send({ columnId: 999999 });

    expect(res.status).toBe(400);
  });
});

describe('Database query layer', () => {
  test('getTasksByPriority returns only matching, newest-first rows for known seed data', async () => {
    const queries = require('../src/db/queries');

    await request(app).post('/api/tasks').send({ columnId: todoColumnId, title: 'Low one', priority: 'Low' });
    await request(app).post('/api/tasks').send({ columnId: todoColumnId, title: 'High one', priority: 'High' });
    await request(app).post('/api/tasks').send({ columnId: todoColumnId, title: 'High two', priority: 'High' });

    const highTasks = queries.getTasksByPriority(boardId, 'High');

    expect(highTasks.length).toBeGreaterThanOrEqual(2);
    expect(highTasks.every((t) => t.priority === 'High')).toBe(true);
    // newest first
    for (let i = 0; i < highTasks.length - 1; i++) {
      expect(new Date(highTasks[i].created_at) >= new Date(highTasks[i + 1].created_at)).toBe(true);
    }
  });

  test('getTaskCountsPerColumn returns correct counts per column', async () => {
    const queries = require('../src/db/queries');
    const counts = queries.getTaskCountsPerColumn(boardId);

    const todoCount = counts.find((c) => c.column_id === todoColumnId);
    const doneCount = counts.find((c) => c.column_id === doneColumnId);

    expect(todoCount).toBeDefined();
    expect(doneCount).toBeDefined();
    expect(todoCount.task_count).toBeGreaterThan(0);
  });
});
