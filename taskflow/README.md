# TaskFlow — Task Board

A small full-stack Trello-style task board built for the TaskFlow take-home assignment.

* **Frontend:** React (Vite)
* **Backend:** Node.js + Express
* **Database:** SQLite (via `better-sqlite3`)
* **Tests:** Jest + Supertest
* **Frontend Deployment:** Vercel
* **Backend Deployment:** Render

## 🔗 Live Demo

**Frontend:** https://prachimaurya075-taskflow-6fed-ashy.vercel.app/

**Backend API:** https://taskflowbackend-mxji.onrender.com

---

## 1. Project structure

```text
taskflow/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── schema.sql       # table definitions (PK, FK, NOT NULL, CHECK)
│   │   │   ├── connection.js    # opens the SQLite file, runs schema.sql on boot
│   │   │   ├── queries.js       # all raw SQL lives here (the "query layer")
│   │   │   └── seed.js          # inserts a demo board/columns/tasks
│   │   ├── routes/
│   │   │   ├── boards.js        # GET board, GET task-counts, GET tasks-by-priority
│   │   │   └── tasks.js         # POST/PUT/PATCH/DELETE task
│   │   ├── app.js               # express app (exported for tests)
│   │   └── server.js            # starts the http server
│   ├── tests/
│   │   └── tasks.test.js
│   └── package.json
└── frontend/
    ├── src/
    │   ├── api/client.js        # fetch wrapper, turns failed requests into readable errors
    │   ├── components/          # Column, TaskCard, TaskFormModal, FilterBar
    │   ├── App.jsx              # board state, optimistic updates
    │   └── app.css
    └── package.json
```

---

## 2. How to run it (fresh clone)

You need **Node.js 18+** installed. No separate database server is needed — SQLite is just a file.

### Backend

```bash
cd backend
npm install
npm run seed
npm run dev
```

The API starts on:

```text
http://localhost:4000
```

### Frontend

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open:

```text
http://localhost:5173
```

You should see the **Product Launch** demo board with 3 columns and 7 tasks.

### Running backend tests

```bash
cd backend
npm test
```

---

## 3. Deployment

The application is deployed as separate frontend and backend services.

### Frontend — Vercel

The React/Vite frontend is deployed on Vercel.

**Live Frontend:**

https://prachimaurya075-taskflow-6fed-ashy.vercel.app/

The production frontend uses the `VITE_API_URL` environment variable to communicate with the deployed backend.

```text
VITE_API_URL=https://taskflowbackend-mxji.onrender.com/api
```

### Backend — Render

The Node.js + Express backend is deployed on Render.

**Backend API:**

https://taskflowbackend-mxji.onrender.com

The frontend communicates with the backend through the `/api` routes.

---

## 4. Database design

`backend/src/db/schema.sql` has the full schema. Summary:

```sql
boards(id PK, name NOT NULL, created_at)
columns(id PK, board_id FK -> boards.id, name NOT NULL, position)
tasks(id PK, column_id FK -> columns.id, title NOT NULL CHECK(not blank),
      description, priority NOT NULL CHECK(Low/Medium/High), created_at)
```

* **A task's "status" is just which column it belongs to** (`column_id`) — there's no separate status column, since the column *is* the status. Moving a task = updating `tasks.column_id`.
* Foreign keys have `ON DELETE CASCADE`, so deleting a board cleans up its columns and tasks (not exposed in the UI, but keeps the DB consistent if you delete manually).
* `title` has both a backend JS check (`isBlank()` in `routes/tasks.js`) and a `CHECK` constraint in SQL, so an empty title can't get in even from a raw SQL insert.
* Indexes on `columns.board_id`, `tasks.column_id`, and `tasks.priority` since those are the columns we filter/join on most.

### The two required non-trivial queries

Both live in `backend/src/db/queries.js` as real SQL (not "fetch everything, filter in JS"):

**1. Count of tasks per column on a board** — `getTaskCountsPerColumn(boardId)`

```sql
SELECT c.id AS column_id, c.name AS column_name, COUNT(t.id) AS task_count
FROM columns c
LEFT JOIN tasks t ON t.column_id = c.id
WHERE c.board_id = ?
GROUP BY c.id, c.name
ORDER BY c.position ASC
```

Exposed at:

```text
GET /api/boards/:id/task-counts
```

**2. Tasks with a given priority, newest first** — `getTasksByPriority(boardId, priority)`

```sql
SELECT t.* FROM tasks t
JOIN columns c ON c.id = t.column_id
WHERE c.board_id = ? AND t.priority = ?
ORDER BY t.created_at DESC
```

Exposed at:

```text
GET /api/boards/:id/tasks-by-priority?priority=High
```

---

## 5. API summary

| Method | Route                                             | Purpose                                                        |
| ------ | ------------------------------------------------- | -------------------------------------------------------------- |
| GET    | `/api/boards/:id`                                 | board + columns + tasks                                        |
| GET    | `/api/boards/:id/task-counts`                     | tasks per column                                               |
| GET    | `/api/boards/:id/tasks-by-priority?priority=High` | filtered, newest-first                                         |
| POST   | `/api/tasks`                                      | create task (`columnId`, `title`, `description?`, `priority?`) |
| PUT    | `/api/tasks/:id`                                  | edit task                                                      |
| PATCH  | `/api/tasks/:id/move`                             | move task (`columnId`)                                         |
| DELETE | `/api/tasks/:id`                                  | delete task                                                    |

Validation (empty title, unknown column, invalid priority) is enforced **server-side** in `routes/tasks.js`, not just in the React form — the form check is only there for a fast UI response.

---

## 6. Frontend notes

* Single board view (board id `1`), matching the "no multi-board/user" scope.
* **Move a task** two ways: a dropdown on each card (the required "simple control"), and drag-and-drop between columns (added since it wasn't much extra work on top of the dropdown — the dropdown still works if you'd rather grade that).
* Moving a task is **optimistic**: the UI updates instantly, and rolls back with an error banner if the backend call fails.
* Filtering by priority and searching by title both happen client-side over the already-loaded board (`useMemo` in `App.jsx`) — fine at this scale; would move server-side if the board got large.
* `api/client.js` centralizes fetch calls so every request failure (network down, 4xx, 5xx, non-JSON body) turns into a readable message instead of an unhandled promise rejection or a blank screen.

---

## 7. Assumptions & decisions

* Single hard-coded board (`BOARD_ID = 1`) since multi-board/user support was explicitly out of scope.
* `priority` defaults to `Medium` if not provided when creating a task.
* Deleting a task asks for confirmation via `window.confirm` — simplest option for a scope that excludes visual polish.
* Used `better-sqlite3` (synchronous) instead of an async SQLite driver — for a single-file, low-concurrency app it keeps the query code simple and still shows real SQL rather than ORM magic.

---

## 8. What I'd add with more time

* Move filtering/search to the backend (query params on `GET /api/boards/:id`) so it scales past one page load.
* Toast/undo for delete instead of a native `confirm()`.
* Reordering tasks within a column (currently new/moved tasks go to the top).
* Persistent cloud database instead of SQLite for a production-scale deployment.
* Authentication and multi-user/multi-board support.

---

## 9. Time spent

Roughly building this took a few focused hours across backend (schema, routes, tests) and frontend (components, styling, wiring).

---

## 10. Something interesting

`better-sqlite3` is fully synchronous — no `await` on queries — which initially feels wrong for a Node server, but it actually makes the query layer (`queries.js`) much easier to read and test, since SQLite itself is fast enough locally that the sync API isn't a real bottleneck for an app like this.
