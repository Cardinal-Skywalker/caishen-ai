"""
Claude Code Executor - Invokes Claude Code CLI and manages sessions.
FIXED: Added Windows detection to use .cmd extension
"""

import asyncio
import logging
import os
import os.path  # For os.pathsep
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from .exceptions import ClaudeCodeError, SessionError


# API overload error patterns that should trigger retry
API_OVERLOAD_ERRORS = [
    "overloaded_error",
    "529",
    "service_overloaded",
    "API_ERROR",
]

# Retry configuration
MAX_RETRIES = 3
INITIAL_RETRY_DELAY = 5  # seconds
MAX_RETRY_DELAY = 60  # seconds


class ClaudeCodeExecutor:
    """Executes Claude Code CLI commands."""

    def __init__(
        self,
        project_dir: Path,
        claude_cmd: str = None,  # CHANGED: Default to None, detect below
        skip_permissions: bool = True,
    ):
        self.project_dir = project_dir

        # FIX: Auto-detect correct claude command on Windows
        if claude_cmd is None:
            if sys.platform == "win32":
                claude_cmd = "claude.cmd"
            else:
                claude_cmd = "claude"

        self.claude_cmd = claude_cmd
        self.skip_permissions = skip_permissions

        # Setup logger
        self.logger = logging.getLogger(f"{__name__}.{id(self)}")

    def _build_args(self) -> list[str]:
        """Build Claude Code command arguments."""
        args = [
            self.claude_cmd,
            "-p", "-",  # -p for print mode, - for stdin
            "--no-session-persistence",
            "--dangerously-skip-permissions",
            "--permission-mode", "acceptEdits",
        ]

        return args

    async def execute_session(
        self,
        prompt: str,
        session_timeout: Optional[int] = None,
        max_output_lines: int = 50000,
    ) -> tuple[bool, str]:
        """
        Execute a Claude Code session with the prompt.
        Automatically retries on API overload errors.

        Args:
            prompt: The prompt to send to Claude Code
            session_timeout: Optional timeout in seconds
            max_output_lines: Maximum lines of output to capture

        Returns:
            (success, output) tuple
        """
        last_error = None
        retry_delay = INITIAL_RETRY_DELAY

        for attempt in range(MAX_RETRIES):
            success, output = await self._execute_session_once(
                prompt, session_timeout, max_output_lines
            )

            # Check if this is an API overload error that should trigger retry
            if not success and self._is_api_overload_error(output):
                if attempt < MAX_RETRIES - 1:
                    self.logger.warning(
                        f"API overload detected (attempt {attempt + 1}/{MAX_RETRIES}). "
                        f"Retrying in {retry_delay} seconds..."
                    )
                    print(f"\n⚠ API overloaded (attempt {attempt + 1}/{MAX_RETRIES})")
                    print(f"  Waiting {retry_delay}s before retry...")
                    time.sleep(retry_delay)
                    retry_delay = min(retry_delay * 2, MAX_RETRY_DELAY)  # Exponential backoff
                    continue
                else:
                    self.logger.error(
                        f"API overload persisted after {MAX_RETRIES} attempts. "
                        f"Last error: {self._get_error_message(output.splitlines())}"
                    )

            return success, output

        # Should not reach here, but just in case
        return False, last_error or "Max retries exceeded"

    async def _execute_session_once(
        self,
        prompt: str,
        session_timeout: Optional[int],
        max_output_lines: int,
    ) -> tuple[bool, str]:
        cmd = self._build_args()
        start_timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        self.logger.info(f"[{start_timestamp}] Executing Claude Code: {' '.join(cmd)}")
        print(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Starting Claude Code with task prompt...")

        try:
            # Set environment
            env = os.environ.copy()
            env["CLAUDE_SKIP_PROJECT_CHECK"] = "1"

            # Run Claude Code
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
                cwd=self.project_dir,
                env=env,
            )

            # Write prompt directly to stdin and close
            self.logger.info(f"Sending prompt to Claude Code ({len(prompt)} chars)...")
            print(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Claude Code session started")
            process.stdin.write(prompt.encode())
            await process.stdin.drain()
            process.stdin.close()

            # Collect output with timeout
            output_lines = []
            start_time = datetime.now()

            self.logger.info("Claude Code is working on the task...")

            try:
                if session_timeout:
                    await asyncio.wait_for(
                        self._read_output(process.stdout, output_lines, max_output_lines),
                        timeout=session_timeout
                    )
                else:
                    await self._read_output(process.stdout, output_lines, max_output_lines)
            except asyncio.TimeoutError:
                process.kill()
                elapsed = (datetime.now() - start_time).total_seconds()
                error_msg = f"\n[TIMEOUT] Session timed out after {elapsed:.1f} seconds\n"
                output_lines.append(error_msg)
                self.logger.error(f"Session timed out after {elapsed:.1f}s")
            except asyncio.CancelledError:
                process.kill()
                self.logger.warning("Session cancelled")
                raise

            await process.wait()

            elapsed = (datetime.now() - start_time).total_seconds()
            self.logger.info(f"Claude Code session ended (exit code: {process.returncode}, elapsed: {elapsed:.1f}s)")
            print(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Claude Code session completed (exit: {process.returncode}, time: {elapsed:.1f}s)")

            # Check exit code
            if process.returncode != 0:
                self.logger.error(f"Claude Code returned non-zero exit code: {process.returncode}")
                # Log last few lines of output for debugging
                if output_lines:
                    last_lines = output_lines[-5:] if len(output_lines) > 5 else output_lines
                    self.logger.error(f"Last output: {last_lines}")
                return False, "\n".join(output_lines)

            # Log success summary
            self.logger.info(f"Task execution successful. Output lines: {len(output_lines)}")
            if output_lines:
                self.logger.debug(f"First output line: {output_lines[0][:100] if output_lines[0] else 'empty'}")

            return True, "\n".join(output_lines)

        except FileNotFoundError:
            error_msg = f"Claude Code not found at '{self.claude_cmd}'. Please ensure Claude Code is installed and in your PATH."
            self.logger.error(error_msg)
            raise ClaudeCodeError(error_msg)
        except Exception as e:
            self.logger.exception(f"Session execution failed: {e}")
            raise SessionError(f"Session execution failed: {e}")

    async def _read_output(self, stdout, output_lines: list, max_lines: int) -> None:
        """Read output from stdout line by line."""
        while len(output_lines) < max_lines:
            line = await stdout.readline()
            if not line:
                break
            decoded = line.decode("utf-8", errors="replace").rstrip()
            output_lines.append(decoded)

            # Log tool usage
            if "[Tool:" in decoded or "[Error]" in decoded:
                self.logger.debug(f"Claude: {decoded[:200]}")

    def check_claude_available(self) -> tuple[bool, str]:
        """Check if Claude Code is available."""
        # Check for claude with explicit env that includes our PATH
        env = os.environ.copy()
        if sys.platform == "win32":
            # Ensure npm and cargo are in PATH for subprocess
            npm_path = os.path.join(os.environ.get("USERPROFILE", ""), "AppData", "Roaming", "npm")
            cargo_path = os.path.join(os.environ.get("USERPROFILE", ""), ".cargo", "bin")
            current_path = env.get("PATH", "")
            if os.path.exists(npm_path):
                env["PATH"] = npm_path + os.pathsep + current_path
            if os.path.exists(cargo_path):
                env["PATH"] = cargo_path + os.pathsep + current_path

        try:
            result = subprocess.run(
                [self.claude_cmd, "--version"],
                capture_output=True,
                text=True,
                timeout=10,
                env=env,  # FIX: Pass env with correct PATH
            )
            if result.returncode == 0:
                self.logger.info(f"Claude Code available: {result.stdout.strip()}")
                return True, result.stdout.strip()
            self.logger.warning(f"Claude Code version check failed: {result.stderr.strip()}")
            return False, result.stderr.strip()
        except FileNotFoundError:
            msg = f"Claude Code not found at '{self.claude_cmd}'"
            self.logger.error(msg)
            return False, msg
        except subprocess.TimeoutExpired:
            msg = "Claude Code version check timed out"
            self.logger.error(msg)
            return False, msg
        except Exception as e:
            msg = str(e)
            self.logger.error(msg)
            return False, msg

    def _is_api_overload_error(self, output: str) -> bool:
        """Check if the output contains an API overload error."""
        if not output:
            return False
        output_lower = output.lower()
        return any(err.lower() in output_lower for err in API_OVERLOAD_ERRORS)

    def _get_error_message(self, output_lines: list) -> str:
        """Extract error message from output lines."""
        for pattern in API_OVERLOAD_ERRORS:
            for line in output_lines:
                if pattern.lower() in line.lower():
                    return line.strip()
        return output_lines[-1].strip() if output_lines else "Unknown error"