#!/usr/bin/env python3
"""
Fixed run script that patches PATH before importing autonomous_agent.
This makes 'claude' command resolvable on Windows.
"""

import sys
import os
from pathlib import Path

# ============================================================================
# FIX: Setup Windows PATH BEFORE any imports
# ============================================================================
if sys.platform == "win32":
    # Add npm global packages to PATH (where claude.cmd lives)
    npm_path = os.path.join(os.environ.get("USERPROFILE", ""), "AppData", "Roaming", "npm")
    if os.path.exists(npm_path):
        os.environ["PATH"] = npm_path + os.pathsep + os.environ.get("PATH", "")

    # Add Rust cargo to PATH
    cargo_path = os.path.join(os.environ.get("USERPROFILE", ""), ".cargo", "bin")
    if os.path.exists(cargo_path):
        os.environ["PATH"] = cargo_path + os.pathsep + os.environ.get("PATH", "")

    # Force UTF-8 encoding forstdout
    try:
        sys.stdout.reconfigure(encoding='utf-8', newline='\n')
    except Exception:
        pass

# Now import and run the original script
sys.path.insert(0, str(Path(__file__).parent.parent))

from scripts import run as original_run

if __name__ == "__main__":
    original_run.main()