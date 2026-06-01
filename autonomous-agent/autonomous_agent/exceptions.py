"""
Custom exceptions for the autonomous agent.
"""


class AgentError(Exception):
    """Base exception for agent errors."""
    pass


class ClaudeCodeError(AgentError):
    """Raised when Claude Code is not available or fails."""
    pass


class SessionError(AgentError):
    """Raised when a session fails."""
    pass


class BlockedTaskError(AgentError):
    """Raised when a task is blocked and requires human intervention."""

    def __init__(self, task_id: str, message: str):
        self.task_id = task_id
        self.message = message
        super().__init__(f"Task {task_id} blocked: {message}")


class TaskError(AgentError):
    """Raised when a task fails."""
    pass