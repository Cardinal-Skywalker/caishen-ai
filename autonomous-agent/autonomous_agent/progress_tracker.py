"""
Progress Tracker - Logs progress to file.
"""

from datetime import datetime, timezone
from pathlib import Path


class ProgressTracker:
    """Tracks and logs progress."""

    def __init__(self, progress_file: Path):
        self.progress_file = progress_file

    def log_progress(self, completed: int, total: int) -> None:
        """Log overall progress."""
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        percentage = (completed / total * 100) if total > 0 else 0
        message = f"[{timestamp}] Progress: {completed}/{total} ({percentage:.1f}%)\n"

        with open(self.progress_file, "a", encoding="utf-8") as f:
            f.write(message)

    def log_session_start(self, session_number: int, task_id: str, task_description: str) -> None:
        """Log session start."""
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        message = f"[{timestamp}] SESSION {session_number} START - Task: {task_id}\n"
        message += f"[{timestamp}] Description: {task_description[:100]}...\n"

        with open(self.progress_file, "a", encoding="utf-8") as f:
            f.write(message)

    def log_task_claimed(self, task_id: str) -> None:
        """Log task claimed."""
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        message = f"[{timestamp}] Task claimed: {task_id}\n"

        with open(self.progress_file, "a", encoding="utf-8") as f:
            f.write(message)

    def log_task_completed(self, task_id: str) -> None:
        """Log task completed."""
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        message = f"[{timestamp}] Task completed: {task_id}\n"

        with open(self.progress_file, "a", encoding="utf-8") as f:
            f.write(message)

    def log_task_blocked(self, task_id: str, error: str) -> None:
        """Log task blocked."""
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        message = f"[{timestamp}] Task blocked: {task_id}\n"
        message += f"[{timestamp}] Error: {error[:200]}...\n"

        with open(self.progress_file, "a", encoding="utf-8") as f:
            f.write(message)