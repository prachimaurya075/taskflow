const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// Allow tests to point at an in-memory / separate file DB via env var.
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', '..', 'taskflow.db');

const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

function initSchema() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
}

initSchema();

module.exports = db;
