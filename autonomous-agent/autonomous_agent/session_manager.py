"""
Session Manager - Tracks session information.
"""

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional


@dataclass
class Session:
    """Represents a single session."""
    session_number: int
    task_id: str
    task_description: str
    status: str = "in_progress"  # in_progress, completed, error, timeout
    start_time: str = ""
    end_time: str = ""
    output_log: str = ""

    def __post_init__(self):
        if not self.start_time:
            self.start_time = datetime.now(timezone.utc).isoformat()


class SessionManager:
    """Manages sessions."""

    def __init__(self):
        self.sessions = []
        self.total_sessions = 0

    def start_session(
        self,
        session_number: int,
        task_id: str,
        task_description: str,
    ) -> Session:
        """Start a new session."""
        session = Session(
            session_number=session_number,
            task_id=task_id,
            task_description=task_description,
        )
        self.sessions.append(session)
        self.total_sessions = session_number
        return session

    def end_session(
        self,
        status: str,
        output_log: str = "",
    ) -> None:
        """End the current session."""
        if self.sessions:
            current = self.sessions[-1]
            current.status = status
            current.end_time = datetime.now(timezone.utc).isoformat()
            current.output_log = output_log

    def get_current_session(self) -> Optional[Session]:
        """Get the current session."""
        if self.sessions:
            return self.sessions[-1]
        return None

    def get_session_history(self) -> list[Session]:
        """Get all sessions."""
        return self.sessions