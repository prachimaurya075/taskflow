const PRIORITY_CLASS = {
  Low: 'priority-low',
  Medium: 'priority-medium',
  High: 'priority-high',
};

export default function TaskCard({ task, columns, onEdit, onDelete, onMove }) {
  return (
    <div className="task-card" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(task.id))}>
      <div className="task-card-top">
        <span className={`priority-badge ${PRIORITY_CLASS[task.priority]}`}>{task.priority}</span>
        <div className="task-card-actions">
          <button className="icon-btn" onClick={() => onEdit(task)} title="Edit task" aria-label="Edit task">
            ✎
          </button>
          <button className="icon-btn danger" onClick={() => onDelete(task)} title="Delete task" aria-label="Delete task">
            ✕
          </button>
        </div>
      </div>
      <p className="task-title">{task.title}</p>
      {task.description && <p className="task-description">{task.description}</p>}
      <div className="task-card-bottom">
        <select
          className="move-select"
          value={task.column_id}
          onChange={(e) => onMove(task, Number(e.target.value))}
          aria-label="Move task to column"
        >
          {columns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
