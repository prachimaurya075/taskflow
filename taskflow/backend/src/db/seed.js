const db = require('./connection');

function seed() {
  const existing = db.prepare('SELECT COUNT(*) AS n FROM boards').get();
  if (existing.n > 0) {
    console.log('Database already has data. Skipping seed. (Delete taskflow.db to reseed.)');
    return;
  }

  const insertBoard = db.prepare('INSERT INTO boards (name) VALUES (?)');
  const boardId = insertBoard.run('Product Launch').lastInsertRowid;

  const insertColumn = db.prepare(
    'INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)'
  );
  const todoId = insertColumn.run(boardId, 'To Do', 0).lastInsertRowid;
  const inProgressId = insertColumn.run(boardId, 'In Progress', 1).lastInsertRowid;
  const doneId = insertColumn.run(boardId, 'Done', 2).lastInsertRowid;

  const insertTask = db.prepare(
    `INSERT INTO tasks (column_id, title, description, priority) VALUES (?, ?, ?, ?)`
  );

  insertTask.run(todoId, 'Write landing page copy', 'Draft hero + feature sections', 'High');
  insertTask.run(todoId, 'Set up analytics', null, 'Medium');
  insertTask.run(todoId, 'Research competitor pricing', 'Look at 3-4 similar products', 'Low');

  insertTask.run(inProgressId, 'Design onboarding flow', 'Figma mockups for first-run experience', 'High');
  insertTask.run(inProgressId, 'API integration for payments', null, 'Medium');

  insertTask.run(doneId, 'Project kickoff meeting', 'Aligned on scope and timeline', 'Medium');
  insertTask.run(doneId, 'Domain + hosting setup', null, 'Low');

  console.log(`Seeded board ${boardId} with 3 columns and 7 tasks.`);
}

seed();
