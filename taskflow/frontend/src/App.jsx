import { useEffect, useState, useMemo } from 'react';
import { api, ApiError } from './api/client';
import Column from './components/Column';
import FilterBar from './components/FilterBar';
import TaskFormModal from './components/TaskFormModal';
import './app.css';

const BOARD_ID = 1; // single-board app, per assignment scope

export default function App() {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  const [priorityFilter, setPriorityFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [modalState, setModalState] = useState(null);
  // modalState: { mode: 'create' | 'edit', columnId?, task? } | null

  async function loadBoard() {
    setLoading(true);
    setError('');
    try {
      const data = await api.getBoard(BOARD_ID);
      setBoard(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load the board. Please refresh the page.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBoard();
  }, []);

  function flashBanner(msg) {
    setBanner(msg);
    setTimeout(() => setBanner(''), 3000);
  }

  async function handleCreateTask(payload) {
    const task = await api.createTask(payload);
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((c) =>
        c.id === task.column_id ? { ...c, tasks: [task, ...c.tasks] } : c
      ),
    }));
    flashBanner('Task created.');
  }

  async function handleUpdateTask(id, updates) {
    const updated = await api.updateTask(id, updates);
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((c) => ({
        ...c,
        tasks: c.tasks.map((t) => (t.id === id ? updated : t)),
      })),
    }));
    flashBanner('Task updated.');
  }

  async function handleDeleteTask(task) {
    if (!window.confirm(`Delete "${task.title}"? This can't be undone.`)) return;
    try {
      await api.deleteTask(task.id);
      setBoard((prev) => ({
        ...prev,
        columns: prev.columns.map((c) => ({
          ...c,
          tasks: c.tasks.filter((t) => t.id !== task.id),
        })),
      }));
      flashBanner('Task deleted.');
    } catch (err) {
      flashBanner(err.message || 'Failed to delete task.');
    }
  }

  async function handleMoveTask(task, newColumnId) {
    // optimistic update
    const prevBoard = board;
    setBoard((prev) => {
      let moved = null;
      const strippedColumns = prev.columns.map((c) => {
        const found = c.tasks.find((t) => t.id === task.id);
        if (found) moved = found;
        return { ...c, tasks: c.tasks.filter((t) => t.id !== task.id) };
      });
      if (!moved) return prev;
      const updatedMoved = { ...moved, column_id: newColumnId };
      return {
        ...prev,
        columns: strippedColumns.map((c) =>
          c.id === newColumnId ? { ...c, tasks: [updatedMoved, ...c.tasks] } : c
        ),
      };
    });

    try {
      await api.moveTask(task.id, newColumnId);
    } catch (err) {
      setBoard(prevBoard); // roll back on failure
      flashBanner(err.message || 'Failed to move task.');
    }
  }

  const filteredColumns = useMemo(() => {
    if (!board) return [];
    return board.columns.map((c) => ({
      ...c,
      tasks: c.tasks.filter((t) => {
        const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
        const matchesSearch = t.title.toLowerCase().includes(search.trim().toLowerCase());
        return matchesPriority && matchesSearch;
      }),
    }));
  }, [board, priorityFilter, search]);

  if (loading) {
    return (
      <div className="state-screen">
        <div className="state-spinner" />
        <p>Loading board…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-screen">
        <p>{error}</p>
        <button className="btn-primary" onClick={loadBoard}>
          Retry
        </button>
      </div>
    );
  }

  const totalTasks = board.columns.reduce((sum, c) => sum + c.tasks.length, 0);

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-brand">
          <div className="app-logo">TF</div>
          <div>
            <h1>{board.name}</h1>
            <p className="app-subtitle">TaskFlow board</p>
          </div>
        </div>
        <div className="app-header-meta">
          {totalTasks} {totalTasks === 1 ? 'task' : 'tasks'} · {board.columns.length} columns
        </div>
      </header>

      <FilterBar
        priorityFilter={priorityFilter}
        setPriorityFilter={setPriorityFilter}
        search={search}
        setSearch={setSearch}
      />

      {banner && <div className="banner">{banner}</div>}

      <div className="board">
        {filteredColumns.map((column) => (
          <Column
            key={column.id}
            column={column}
            columns={board.columns}
            onAddTask={(columnId) => setModalState({ mode: 'create', columnId })}
            onEditTask={(task) => setModalState({ mode: 'edit', task })}
            onDeleteTask={handleDeleteTask}
            onMoveTask={handleMoveTask}
          />
        ))}
      </div>

      {modalState && (
        <TaskFormModal
          mode={modalState.mode}
          initialColumnId={modalState.columnId}
          task={modalState.task}
          onClose={() => setModalState(null)}
          onSubmit={modalState.mode === 'create' ? handleCreateTask : handleUpdateTask}
        />
      )}
    </div>
  );
}
