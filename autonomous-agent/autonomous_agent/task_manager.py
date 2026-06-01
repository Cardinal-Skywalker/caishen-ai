"""
Task Manager - Handles task persistence and state management.
"""

import json
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional


@dataclass
class Task:
    """Represents a single task."""
    id: str
    description: str
    status: str = "pending"  # pending, in_progress, completed, blocked
    priority: int = 1
    created_at: str = ""
    notes: list = field(default_factory=list)
    error: dict = field(default_factory=dict)
    started_at: str = ""
    completed_at: str = ""

    def __post_init__(self):
        if not self.created_at:
            self.created_at = datetime.now(timezone.utc).isoformat()


class TaskManager:
    """Manages tasks and their states."""

    def __init__(self, task_file: Path):
        self.task_file = task_file
        self.tasks = []
        self._load_tasks()

    def _load_tasks(self) -> None:
        """Load tasks from JSON file."""
        if self.task_file.exists():
            try:
                with open(self.task_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.tasks = [Task(**t) for t in data.get("tasks", [])]
            except json.JSONDecodeError as e:
                print(f"Warning: Failed to load tasks: {e}")
                self.tasks = []
        else:
            self.tasks = []

    def _save_tasks(self) -> None:
        """Save tasks to JSON file."""
        data = {
            "tasks": [asdict(t) for t in self.tasks],
            "metadata": {
                "total": len(self.tasks),
                "pending": len(self.get_tasks_by_status("pending")),
                "in_progress": len(self.get_tasks_by_status("in_progress")),
                "completed": len(self.get_tasks_by_status("completed")),
                "blocked": len(self.get_tasks_by_status("blocked")),
            }
        }
        with open(self.task_file, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

    def get_tasks_by_status(self, status: str) -> list[Task]:
        """Get all tasks with a specific status."""
        return [t for t in self.tasks if t.status == status]

    def get_task(self, task_id: str) -> Optional[Task]:
        """Get a specific task by ID."""
        for task in self.tasks:
            if task.id == task_id:
                return task
        return None

    def claim_task(self, task_id: str) -> bool:
        """Mark a task as in_progress."""
        task = self.get_task(task_id)
        if task and task.status == "pending":
            task.status = "in_progress"
            task.started_at = datetime.now(timezone.utc).isoformat()
            self._save_tasks()
            return True
        return False

    def complete_task(self, task_id: str) -> bool:
        """Mark a task as completed."""
        task = self.get_task(task_id)
        if task:
            task.status = "completed"
            task.completed_at = datetime.now(timezone.utc).isoformat()
            self._save_tasks()
            return True
        return False

    def block_task(self, task_id: str, error_message: str, error_details: str = "") -> bool:
        """Mark a task as blocked with error information."""
        task = self.get_task(task_id)
        if task:
            task.status = "blocked"
            task.error = {
                "message": error_message,
                "details": error_details,
                "blocked_at": datetime.now(timezone.utc).isoformat(),
            }
            self._save_tasks()
            return True
        return False

    def reset_task(self, task_id: str) -> bool:
        """Reset a task to pending status."""
        task = self.get_task(task_id)
        if task:
            task.status = "pending"
            task.error = {}
            task.started_at = ""
            task.completed_at = ""
            self._save_tasks()
            return True
        return False

    def get_progress(self) -> "Progress":
        """Get current progress statistics."""
        pending = len(self.get_tasks_by_status("pending"))
        in_progress = len(self.get_tasks_by_status("in_progress"))
        completed = len(self.get_tasks_by_status("completed"))
        blocked = len(self.get_tasks_by_status("blocked"))
        total = len(self.tasks)

        return Progress(
            total=total,
            pending=pending,
            in_progress=in_progress,
            completed=completed,
            blocked=blocked,
        )


@dataclass
class Progress:
    """Represents task progress statistics."""
    total: int = 0
    pending: int = 0
    in_progress: int = 0
    completed: int = 0
    blocked: int = 0

    @property
    def completion_percentage(self) -> float:
        """Calculate completion percentage."""
        if self.total == 0:
            return 0.0
        return (self.completed / self.total) * 100