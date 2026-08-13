import { useState } from 'react';
import TaskCard from './TaskCard';

export default function Column({ column, columns, onAddTask, onEditTask, onDeleteTask, onMoveTask }) {
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const taskId = Number(e.dataTransfer.getData('text/plain'));
    const task = column.tasks.find((t) => t.id === taskId);
    if (task) return; 
    onMoveTask({ id: taskId }, column.id);
  };

  return (
    <div
      className={`column ${dragOver ? 'column-drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <div className="column-header">
        <h2>{column.name}</h2>
        <span className="column-count">{column.tasks.length}</span>
      </div>

      <div className="column-tasks">
        {column.tasks.length === 0 && <p className="column-empty">No tasks here.</p>}
        {column.tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            columns={columns}
            onEdit={onEditTask}
            onDelete={onDeleteTask}
            onMove={onMoveTask}
          />
        ))}
      </div>

      <button className="add-task-btn" onClick={() => onAddTask(column.id)}>
        + Add task
      </button>
    </div>
  );
}
