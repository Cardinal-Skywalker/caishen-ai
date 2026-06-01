#!/usr/bin/env python3
"""
Command-line interface for the autonomous agent.
FIXED: Added Windows PATH setup before imports
"""

import argparse
import asyncio
import sys
import os
import os.path
from pathlib import Path

# ============================================================================
# FIX: Setup Windows PATH BEFORE any imports from autonomous_agent
# This makes 'claude' command resolvable on Windows
# ============================================================================
if sys.platform == "win32":
    # Helper for path separator
    pathsep = os.pathsep

    # Add npm global packages to PATH (where claude.cmd lives)
    npm_path = os.path.join(os.environ.get("USERPROFILE", ""), "AppData", "Roaming", "npm")
    if os.path.exists(npm_path):
        os.environ["PATH"] = npm_path + pathsep + os.environ.get("PATH", "")

    # Add Rust cargo to PATH
    cargo_path = os.path.join(os.environ.get("USERPROFILE", ""), ".cargo", "bin")
    if os.path.exists(cargo_path):
        os.environ["PATH"] = cargo_path + pathsep + os.environ.get("PATH", "")

    # Force UTF-8 encoding for stdout to handle Unicode emojis
    try:
        sys.stdout.reconfigure(encoding='utf-8', newline='\n')
    except Exception:
        pass
    try:
        sys.stderr.reconfigure(encoding='utf-8', newline='\n')
    except Exception:
        pass

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from autonomous_agent.orchestrator import Orchestrator
from autonomous_agent.exceptions import BlockedTaskError, AgentError


def load_prompt(path: Path) -> str:
    """Load a prompt from file."""
    if path.exists():
        return path.read_text(encoding="utf-8")
    return ""


class AutonomousAgentCLI:
    """CLI for the autonomous agent."""

    def __init__(self, project_dir: Path):
        self.project_dir = project_dir
        self.orchestrator = None

    async def run(self, init_prompt: str, coding_prompt: str) -> None:
        """Run the agent."""
        try:
            await self.orchestrator.run_loop(init_prompt, coding_prompt)
        except BlockedTaskError as e:
            print(f"\n⚠ Task blocked: {e.task_id}")
            print(f"Error: {e.message}")
            sys.exit(1)
        except AgentError as e:
            print(f"\n❌ Agent error: {e}")
            sys.exit(1)
        except Exception as e:
            print(f"\n❌ Unexpected error: {e}")
            sys.exit(1)

    async def resume(self) -> None:
        """Resume from blocked state."""
        print("Resume functionality not yet implemented.")
        print("To resume, edit task_list.json and set blocked tasks to 'pending'")
        print("Then run: autonomous-agent run --project-dir", self.project_dir)

    def status(self) -> None:
        """Show current status."""
        if self.orchestrator:
            self.orchestrator.print_status()
        else:
            print("Orchestrator not initialized.")

    def list_tasks(self, status_filter: str = None) -> None:
        """List tasks."""
        if not self.orchestrator:
            print("Orchestrator not initialized.")
            return

        tasks = self.orchestrator.task_manager.tasks

        if status_filter and status_filter != "all":
            tasks = [t for t in tasks if t.status == status_filter]

        print(f"\n{'=' * 60}")
        print(f"  TASKS ({len(tasks)} total)")
        print(f"{'=' * 60}")

        for task in tasks:
            print(f"\n[{task.status.upper()}] {task.id}")
            print(f"  Priority: {task.priority}")
            print(f"  Description: {task.description[:80]}...")
            if task.error:
                print(f"  Error: {task.error.get('message', 'Unknown')[:50]}...")

        print(f"\n{'=' * 60}\n")


async def main():
    parser = argparse.ArgumentParser(
        description="Autonomous Agent for WeChat Mini-program",
    )
    parser.add_argument(
        "command",
        choices=["run", "status", "list", "resume", "init"],
        help="Command to run"
    )
    parser.add_argument(
        "--project-dir",
        type=Path,
        default=Path.cwd(),
        help="Project directory (default: current directory)"
    )
    parser.add_argument(
        "--task-file",
        type=Path,
        help="Path to task list JSON file"
    )
    parser.add_argument(
        "--progress-file",
        type=Path,
        help="Path to progress log file"
    )
    parser.add_argument(
        "--max-iterations",
        type=int,
        help="Maximum number of task iterations (default: unlimited)"
    )
    parser.add_argument(
        "--session-timeout",
        type=int,
        default=18000,  # 5 hours
        help="Session timeout in seconds (default: 18000 = 5 hours)"
    )
    parser.add_argument(
        "--task-filter",
        choices=["pending", "completed", "blocked", "all"],
        default="all",
        help="Filter tasks by status (for list command)"
    )
    parser.add_argument(
        "--skip-permissions",
        action="store_true",
        default=True,
        help="Skip Claude Code permission checks (for autonomous operation)"
    )
    parser.add_argument(
        "--no-skip-permissions",
        action="store_false",
        dest="skip_permissions",
        help="Do not skip permission checks (will prompt for each permission)"
    )

    args = parser.parse_args()

    # Resolve paths
    project_dir = args.project_dir.resolve()
    task_file = args.task_file or project_dir / "task_list.json"
    progress_file = args.progress_file or project_dir / "progress.txt"

    timeout_hours = args.session_timeout / 3600
    print(f"""
{'=' * 60}
  AUTONOMOUS AGENT FOR WECHAT MINI-PROGRAM
{'=' * 60}
  Project:  {project_dir}
  Task:     {task_file}
  Progress: {progress_file}
  Timeout:  {args.session_timeout}s ({timeout_hours:.1f} hours)
  Skip Perms: {args.skip_permissions}
{'=' * 60}
""")

    # Create orchestrator with options
    orchestrator = Orchestrator(
        project_dir=project_dir,
        task_file=task_file,
        progress_file=progress_file,
        session_timeout=args.session_timeout,
        max_iterations=args.max_iterations,
        skip_permissions=args.skip_permissions,
    )
    cli = AutonomousAgentCLI(project_dir)
    cli.orchestrator = orchestrator

    if args.command == "status":
        cli.status()

    elif args.command == "list":
        status = None if args.task_filter == "all" else args.task_filter
        cli.list_tasks(status)

    elif args.command == "resume":
        await cli.resume()

    elif args.command == "init":
        print("Running initialization...")
        print("(This may take several minutes)\n")
        init_prompt_path = Path(__file__).parent.parent / "prompts" / "initializer.md"
        init_prompt = load_prompt(init_prompt_path)
        await cli.run(init_prompt, "")

    elif args.command == "run":
        # Load prompts
        claude_md_path = project_dir / "CLAUDE.md"
        init_prompt_path = Path(__file__).parent.parent / "prompts" / "initializer.md"

        init_prompt = load_prompt(init_prompt_path)

        # Use CLAUDE.md as the coding prompt
        if claude_md_path.exists():
            coding_prompt = load_prompt(claude_md_path)
        else:
            print("Error: CLAUDE.md not found in project directory")
            print("Run 'autonomous-agent init' first to initialize")
            sys.exit(1)

        await cli.run(init_prompt, coding_prompt)


if __name__ == "__main__":
    asyncio.run(main())