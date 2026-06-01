"""
Orchestrator - Main loop for the autonomous agent.
"""

import asyncio
import logging
import string
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from .executor import ClaudeCodeExecutor, INITIAL_RETRY_DELAY
from .exceptions import (
    AgentError,
    BlockedTaskError,
    ClaudeCodeError,
    SessionError,
)
from .task_manager import Task, TaskManager
from .task_manager import Progress
from .progress_tracker import ProgressTracker
from .session_manager import SessionManager


class Orchestrator:
    """Main orchestration class for the autonomous agent."""

    def __init__(
        self,
        project_dir: Path,
        task_file: Path = None,
        progress_file: Path = None,
        claude_md_path: Path = None,
        session_timeout: Optional[int] = None,
        max_iterations: Optional[int] = None,
        skip_permissions: bool = True,
    ):
        self.project_dir = project_dir
        self.task_file = task_file or project_dir / "task_list.json"
        self.progress_file = progress_file or project_dir / "progress.txt"
        self.claude_md_path = claude_md_path or project_dir / "CLAUDE.md"
        self.session_timeout = session_timeout
        self.max_iterations = max_iterations
        self.skip_permissions = skip_permissions

        # Initialize components
        self.task_manager = TaskManager(self.task_file)
        self.progress_tracker = ProgressTracker(self.progress_file)
        self.session_manager = SessionManager()
        self.mcp_tools = []  # MCP tools not used in this version

        # Setup logging
        self._setup_logging()

    def _setup_logging(self) -> None:
        """Setup logging to both file and console."""
        log_dir = self.project_dir / ".autonomous-agent"
        log_dir.mkdir(parents=True, exist_ok=True)

        log_file = log_dir / f"agent_{datetime.now().strftime('%Y%m%d_%H%M%S')}.log"

        logging.basicConfig(
            level=logging.INFO,
            format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
            handlers=[
                logging.FileHandler(log_file),
                logging.StreamHandler(),
            ],
        )

        self.logger = logging.getLogger("autonomous_agent")

    def check_prerequisites(self) -> tuple[bool, list[str]]:
        """Check if required tools are installed."""
        errors = []

        # Check for Rust
        try:
            import subprocess
            result = subprocess.run(
                ["rustc", "--version"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if result.returncode != 0:
                errors.append("Rust not found")
        except FileNotFoundError:
            errors.append("Rust not installed")
        except subprocess.TimeoutExpired:
            errors.append("Rust check timed out")

        # Check for Node.js
        try:
            result = subprocess.run(
                ["node", "--version"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if result.returncode != 0:
                errors.append("Node.js not found")
        except FileNotFoundError:
            errors.append("Node.js not installed")

        # Check for npm
        try:
            result = subprocess.run(
                ["npm", "--version"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if result.returncode != 0:
                errors.append("npm not found")
        except FileNotFoundError:
            errors.append("npm not installed")

        return len(errors) == 0, errors

    def check_claude_code(self) -> tuple[bool, str]:
        """Check if Claude Code is available."""
        executor = ClaudeCodeExecutor(self.project_dir)
        return executor.check_claude_available()

    def get_pending_task(self) -> Optional[Task]:
        """Get the next pending task in order (by task ID number)."""
        tasks = self.task_manager.get_tasks_by_status("pending")
        if not tasks:
            return None
        # Sort by task ID number (extract number from TASK-XXX)
        def get_task_number(t):
            try:
                return int(t.id.split('-')[1])
            except:
                return 0
        return min(tasks, key=get_task_number)

    def _is_api_overload_error(self, error_msg: str) -> bool:
        """Check if the error is an API overload error that should trigger retry instead of block."""
        if not error_msg:
            return False
        error_lower = error_msg.lower()
        api_overload_indicators = [
            "overloaded_error",
            "529",
            "service_overloaded",
            "api_error",
            "overload",
        ]
        return any(indicator in error_lower for indicator in api_overload_indicators)

    def print_status(self) -> None:
        """Print current status."""
        progress = self.task_manager.get_progress()

        lines = []
        lines.append("=" * 60)
        lines.append("  AUTONOMOUS AGENT STATUS")
        lines.append("=" * 60)
        lines.append(f"  Project:          {self.project_dir}")
        lines.append(f"  Task File:        {self.task_file}")
        lines.append(f"  Progress File:    {self.progress_file}")
        lines.append("")
        lines.append(f"  Total Tasks:      {progress.total}")
        lines.append(f"  Completed:        {progress.completed}")
        lines.append(f"  Pending:          {progress.pending}")
        lines.append(f"  In Progress:      {progress.in_progress}")
        lines.append(f"  Blocked:          {progress.blocked}")
        lines.append("")
        lines.append(f"  Sessions Run:     {self.session_manager.total_sessions}")
        lines.append(f"  Completion:       {progress.completion_percentage:.1f}%")
        lines.append("=" * 60)

        status = "\n".join(lines)
        print(f"\n{status}\n")
        self.logger.info(f"Status printed: {progress.completed}/{progress.total} completed")

    async def run_loop(self, init_prompt: str, coding_prompt: str) -> None:
        """
        Main orchestration loop.

        Args:
            init_prompt: Prompt for initialization session
            coding_prompt: Prompt template for coding sessions
        """
        self.logger.info("=" * 60)
        self.logger.info("AUTONOMOUS AGENT LOOP STARTING")
        self.logger.info("=" * 60)

        # Check only Claude Code (required to run the agent)
        # Skip other prerequisites (Rust, Node, npm) since TASK-001 will install them
        print("\n" + "=" * 60)
        print("  CHECKING PREREQUISITES")
        print("=" * 60)
        self.logger.info("Checking prerequisites...")

        claude_ok, claude_version = self.check_claude_code()
        if claude_ok:
            print(f"   ✓ Claude Code: {claude_version}")
            self.logger.info(f"Claude Code check passed: {claude_version}")
        else:
            print(f"   ✗ Claude Code: {claude_version}")
            self.logger.critical(f"Claude Code check failed: {claude_version}")
            return

        print("\n   Note: Development tools (Rust, Node, npm) will be installed by TASK-001")
        self.logger.info("Prerequisites check passed (Claude Code only)")

        # Initialize git if needed
        initializer = Initializer(self.project_dir)
        initializer.initialize_git()
        self.logger.info("Git initialized (if needed)")

        # Run initialization if needed
        if not self.claude_md_path.exists():
            print("\n" + "-" * 60)
            print("  RUNNING INITIALIZATION SESSION")
            print("  (This may take several minutes for first-time setup)")
            print("-" * 60)
            self.logger.info("CLAUDE.md not found - running initialization")

            success, output = await self.run_init_session(init_prompt)
            if not success:
                print("\n❌ Initialization failed")
                self.logger.critical("Initialization failed - aborting")
                return
            print("\n✓ Initialization completed")
            self.logger.info("Initialization completed successfully")
        else:
            self.logger.info("CLAUDE.md exists - skipping initialization")

        # Main loop - process all pending tasks
        iteration = 0
        total_completed = 0

        # Get current timestamp
        from datetime import datetime
        start_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        print(f"\n[{start_time}] Starting task execution loop...")
        self.logger.info(f"[{start_time}] Agent starting - will process all pending tasks")

        while True:
            iteration += 1

            # Check max iterations
            if self.max_iterations and iteration > self.max_iterations:
                print(f"\n{'=' * 60}")
                print(f"  Reached max iterations ({self.max_iterations})")
                print(f"{'=' * 60}")
                break

            # Get next task
            task = self.get_pending_task()
            if not task:
                print(f"\n[{datetime.now().strftime('%H:%M:%S')}] No more pending tasks.")
                print(f"[{datetime.now().strftime('%H:%M:%S')}] Agent loop finished - all tasks processed!")
                print(f"{'=' * 60}")
                break

            # Check for blocked tasks
            blocked = self.task_manager.get_tasks_by_status("blocked")
            if blocked:
                print(f"\n⚠ Found {len(blocked)} blocked task(s)")
                self.print_blocked_report(blocked[0])
                raise BlockedTaskError(
                    blocked[0].id,
                    blocked[0].error.get("message", "Unknown error"),
                )

            # Build coding prompt for this task using safe template substitution
            # Using string.Template to avoid issues with curly braces in code examples
            template = string.Template(coding_prompt)
            task_prompt = template.substitute(
                task_id=task.id,
                task_description=task.description,
            )

            # Print session header
            progress = self.task_manager.get_progress()
            print(f"\n[{datetime.now().strftime('%H:%M:%S')}] {'=' * 60}")
            print(f"[{datetime.now().strftime('%H:%M:%S')}] SESSION {iteration} | Task: {task.id} | Progress: {progress.completed}/{progress.total}")
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Description: {task.description[:60]}...")
            print(f"[{datetime.now().strftime('%H:%M:%S')}] {'=' * 60}")

            self.logger.info(f"Starting session {iteration} for task {task.id}")

            # Run task session
            success, output, error = await self.run_task_session(
                session_number=iteration,
                task=task,
                coding_prompt=task_prompt,
            )

            if success:
                # Mark task as completed
                self.task_manager.complete_task(task.id)
                total_completed += 1
                progress = self.task_manager.get_progress()
                self.progress_tracker.log_progress(progress.completed, progress.total)

                print(f"\n[{datetime.now().strftime('%H:%M:%S')}] ✓ Task {task.id} COMPLETED")
                print(f"  Progress: {progress.completed}/{progress.total} ({progress.completed/progress.total*100:.1f}%)")
                self.logger.info(f"Task {task.id} marked completed. Progress: {progress.completed}/{progress.total}")
                print(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Looping to check for next task...")

            else:
                # Check if this is an API overload error - don't block, let it retry
                is_api_overload = self._is_api_overload_error(error or "")

                if is_api_overload:
                    # API overload - log warning but don't block the task
                    print(f"\n⚠ Task {task.id} failed due to API overload - will retry later")
                    print(f"  Error: {error or 'API overloaded'}")
                    self.logger.warning(f"Task {task.id} failed due to API overload (non-blocking)")
                    # Don't block - just mark as pending for retry
                    # The task will be re-attempted in the next iteration or next run
                    print(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] API overload - task {task.id} will be retried later")
                    # Small delay then continue to next iteration
                    await asyncio.sleep(INITIAL_RETRY_DELAY)
                    continue
                else:
                    # Block task
                    self.task_manager.block_task(task.id, error or "Unknown error", output[-2000:])
                    self.progress_tracker.log_task_blocked(task.id, error or "Unknown error")

                    print(f"\n✗ Task {task.id} FAILED")
                    print(f"  Error: {error or 'Unknown error'}")
                    self.logger.error(f"Task {task.id} failed - blocking")
                    self.print_blocked_report(self.task_manager.get_task(task.id))
                    raise BlockedTaskError(task.id, error or "Unknown error")

            # Small delay between sessions
            await asyncio.sleep(2)

        # Final status (only reached if no tasks remain)
        self.print_status()
        self.logger.info(f"Agent loop completed. Total sessions: {iteration}, completed: {total_completed}")

    async def run_init_session(self, init_prompt: str) -> tuple[bool, str]:
        """Run initialization session."""
        executor = ClaudeCodeExecutor(
            self.project_dir,
            skip_permissions=self.skip_permissions,
        )

        try:
            success, output = await executor.execute_session(
                init_prompt,
                session_timeout=self.session_timeout,
            )

            if success:
                self.logger.info("Initialization session completed successfully")
                # Copy CLAUDE.md to project directory
                if Path(init_prompt).exists():
                    import shutil
                    shutil.copy(init_prompt, self.claude_md_path)
                    self.logger.info(f"CLAUDE.md copied to {self.claude_md_path}")

            return success, output

        except (ClaudeCodeError, SessionError) as e:
            self.logger.error(f"Initialization session failed: {e}")
            return False, str(e)

    async def run_task_session(
        self,
        session_number: int,
        task: Task,
        coding_prompt: str,
    ) -> tuple[bool, str, Optional[str]]:
        """
        Run a single task session.

        Returns:
            (success, output, error_message) tuple
        """
        self.logger.info("-" * 60)
        self.logger.info(f"SESSION {session_number} STARTING")
        self.logger.info(f"Task ID: {task.id}")
        self.logger.info(f"Task: {task.description[:100]}...")
        self.logger.info("-" * 60)

        # Get current progress before claiming
        progress_before = self.task_manager.get_progress()
        print(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Current progress: {progress_before.completed}/{progress_before.total} tasks completed")

        executor = ClaudeCodeExecutor(
            self.project_dir,
            skip_permissions=self.skip_permissions,
        )

        # Claim task
        self.task_manager.claim_task(task.id)
        self.progress_tracker.log_session_start(session_number, task.id, task.description)
        self.progress_tracker.log_task_claimed(task.id)
        print(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Task {task.id} claimed and being processed...")

        session = self.session_manager.start_session(
            session_number=session_number,
            task_id=task.id,
            task_description=task.description,
        )

        self.logger.info(f"Executing Claude Code for task {task.id}...")
        print(f"21:XX:XX [INFO] Executing Claude Code for task {task.id}...")

        try:
            success, output = await executor.execute_session(
                coding_prompt,
                session_timeout=self.session_timeout,
            )

            if success:
                self.logger.info(f"Task {task.id} execution completed (exit 0)")
                self.session_manager.end_session(status="completed", output_log=output[-5000:])
                self.progress_tracker.log_task_completed(task.id)
                return True, output, None
            else:
                self.logger.error(f"Task {task.id} execution failed (non-zero exit)")
                self.session_manager.end_session(status="error", output_log=output[-5000:])
                error_msg = "Task execution returned non-zero exit code"
                return False, output, error_msg

        except asyncio.TimeoutError:
            error_msg = f"Session timed out after {self.session_timeout} seconds"
            self.logger.error(f"Task {task.id}: {error_msg}")
            self.session_manager.end_session(status="timeout", output_log=error_msg)
            self.progress_tracker.log_task_blocked(task.id, error_msg)
            return False, "", error_msg

        except (ClaudeCodeError, SessionError) as e:
            error_msg = str(e)
            self.logger.error(f"Task {task.id} execution error: {error_msg}")
            self.session_manager.end_session(status="error", output_log=error_msg)
            return False, "", error_msg

    def print_blocked_report(self, task: Task) -> None:
        """Print detailed blocked task report."""
        print(f"""
======================================================================
  TASK BLOCKED - HUMAN INTERVENTION REQUIRED
======================================================================

  Task ID:          {task.id}
  Description:      {task.description[:200]}

  Status:           BLOCKED
  Error:            {task.error.get("message", "Unknown error")}
  Blocked At:       {task.error.get("blocked_at", "Unknown")}

  Current Progress: {self.task_manager.get_progress().completed}/{self.task_manager.get_progress().total} tasks completed
  Blocked Tasks:    {len(self.task_manager.get_tasks_by_status("blocked"))}

----------------------------------------------------------------------
  TO RESUME:
  1. Fix the issue in the project directory
  2. Review the error message above
  3. Run: autonomous-agent resume --project-dir {self.project_dir}
     OR manually edit task_list.json and set status to 'pending'
----------------------------------------------------------------------

  Log files available at:
    - {self.progress_file}
    - {self.task_file}
    - {self.project_dir}/.autonomous-agent/
======================================================================
""")


class Initializer:
    """Handles repository initialization."""

    def __init__(self, project_dir: Path):
        self.project_dir = project_dir

    def initialize_git(self) -> None:
        """Initialize git repository if needed."""
        git_dir = self.project_dir / ".git"
        if not git_dir.exists():
            import subprocess
            try:
                subprocess.run(
                    ["git", "init"],
                    cwd=self.project_dir,
                    check=True,
                    capture_output=True,
                )
                # Create initial commit
                subprocess.run(
                    ["git", "add", "-A"],
                    cwd=self.project_dir,
                    check=True,
                    capture_output=True,
                )
                subprocess.run(
                    ["git", "commit", "-m", "Initial commit"],
                    cwd=self.project_dir,
                    check=True,
                    capture_output=True,
                )
            except subprocess.CalledProcessError as e:
                print(f"Warning: Git initialization failed: {e}")