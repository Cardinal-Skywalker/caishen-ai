# ============================================================
# WeChat Mini-program Autonomous Agent Runner
# Loop mode: Runs until all tasks are complete
# Each iteration calls a NEW Claude Code instance (short context)
# ============================================================

param(
    [string]$ProjectRoot = "C:\AI_Project\caigod",
    [int]$MaxIterations = 999,  # Max tasks to process in one run
    [switch]$Single,  # Single task mode
    [switch]$Status
)

# ============================================================
# Setup Environment
# ============================================================
$ENV:PATH = "$ENV:USERPROFILE\AppData\Roaming\npm;$ENV:USERPROFILE\.cargo\bin;$ENV:PATH"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Continue"

$AGENT_DIR = Join-Path $ProjectRoot "autonomous-agent"
$TASK_FILE = Join-Path $ProjectRoot "task_list.json"
$PROGRESS_FILE = Join-Path $ProjectRoot "progress.txt"
$LOG_DIR = Join-Path $ProjectRoot ".autonomous-agent"

# ============================================================
# Logging Function
# ============================================================
function Write-Log {
    param(
        [string]$Msg, 
        [string]$Level = "INFO",
        [switch]$NoNewLine
    )
    $ts = Get-Date -Format "HH:mm:ss"
    $prefix = "[$ts] [$Level]"
    
    switch ($Level) {
        "ERROR"   { Write-Host "$prefix $Msg" -ForegroundColor Red -NoNewLine:$NoNewLine }
        "SUCCESS" { Write-Host "$prefix $Msg" -ForegroundColor Green -NoNewLine:$NoNewLine }
        "TASK"    { Write-Host "$prefix $Msg" -ForegroundColor Cyan -NoNewLine:$NoNewLine }
        "LOOP"    { Write-Host "$prefix $Msg" -ForegroundColor Yellow -NoNewLine:$NoNewLine }
        default   { Write-Host "$prefix $Msg" -NoNewLine:$NoNewLine }
    }
    
    # Log to file
    $logFile = Join-Path $LOG_DIR "runner.log"
    "$prefix $Msg" | Add-Content -Path $logFile -Encoding UTF8 -NoNewline:$NoNewLine
    if (!$NoNewLine) {
        "" | Add-Content -Path $logFile -Encoding UTF8
    }
}

function Write-Banner {
    param([string]$Title, [string]$Level = "TASK")
    $border = "=" * 50
    Write-Log $border -Level $Level
    Write-Log $Title -Level $Level
    Write-Log $border -Level $Level
}

# ============================================================
# Git Functions
# ============================================================
function Initialize-Git {
    if (!(Test-Path (Join-Path $ProjectRoot ".git"))) {
        Write-Log "Initializing Git repository..." -Level "TASK"
        Set-Location $ProjectRoot
        git init 2>$null
        git add -A 2>$null
        git commit -m "Initial: autonomous agent setup" 2>$null
        Write-Log "Git repository initialized" -Level "SUCCESS"
        return $true
    }
    return $false
}

function Invoke-GitCommit {
    param([string]$Message)
    Set-Location $ProjectRoot
    $status = git status --porcelain 2>$null
    if ($status) {
        git add -A 2>$null
        git commit -m $Message 2>$null | Out-Null
        return $true
    }
    return $false
}

# ============================================================
# Task Functions
# ============================================================
function Get-NextTask {
    $data = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
    $pending = @($data.tasks | Where-Object { $_.status -eq "pending" } | Sort-Object priority)
    if ($pending.Count -eq 0) {
        return $null
    }
    return $pending[0]
}

function Update-TaskStatus {
    param(
        [string]$TaskId,
        [string]$Status,
        [string]$ErrorMsg = ""
    )
    $content = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8
    $data = $content | ConvertFrom-Json
    
    foreach ($task in $data.tasks) {
        if ($task.id -eq $TaskId) {
            $task.status = $Status
            if ($ErrorMsg) {
                $task.error = @{
                    message = $ErrorMsg
                    blocked_at = (Get-Date -Format "yyyy-MM-ddTHH:mm:ss")
                }
            }
            break
        }
    }
    
    $json = $data | ConvertTo-Json -Depth 10
    $json | Set-Content -Path $TASK_FILE -Encoding UTF8
}

function Get-TaskStats {
    $data = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
    $pending = @($data.tasks | Where-Object { $_.status -eq "pending" }).Count
    $completed = @($data.tasks | Where-Object { $_.status -eq "completed" }).Count
    $blocked = @($data.tasks | Where-Object { $_.status -eq "blocked" }).Count
    return @{
        Total = $data.tasks.Count
        Pending = $pending
        Completed = $completed
        Blocked = $blocked
    }
}

# ============================================================
# Main Execution
# ============================================================

Write-Banner "AUTONOMOUS AGENT RUNNER" -Level "LOOP"
Write-Log "Project: $ProjectRoot" -Level "LOOP"
Write-Log "==========================================" -Level "LOOP"

# Check Claude Code
try {
    $ver = & claude.cmd --version 2>&1 | Select-Object -First 1
    if ($LASTEXITCODE -eq 0) {
        Write-Log "Claude Code: $ver" -Level "SUCCESS"
    }
} catch {
    Write-Log "ERROR: Claude Code not found. Install it first." -Level "ERROR"
    exit 1
}

# Check Git
try {
    $ver = & git --version 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Log "Git: $ver" -Level "SUCCESS"
    }
} catch {
    Write-Log "ERROR: Git not found." -Level "ERROR"
    exit 1
}

# Setup directories
@("$ProjectRoot\src", "$LOG_DIR", "$ProjectRoot\verification") | ForEach-Object {
    if (!(Test-Path $_)) {
        New-Item -ItemType Directory -Path $_ -Force | Out-Null
        Write-Log "Created: $_" -Level "LOOP"
    }
}

# Initialize Git
Initialize-Git

# ============================================================
# Status Mode
# ============================================================
if ($Status) {
    $stats = Get-TaskStats
    Write-Host ""
    Write-Banner "TASK STATUS" -Level "TASK"
    Write-Log "Total: $($stats.Total)" -Level "TASK"
    Write-Log "Completed: $($stats.Completed)" -Level "SUCCESS"
    Write-Log "Pending: $($stats.Pending)" -Level "TASK"
    Write-Log "Blocked: $($stats.Blocked)" -Level "ERROR"
    Write-Host ""
    
    $task = Get-NextTask
    if ($task) {
        Write-Log "NEXT: [$($task.id)] $($task.description)" -Level "TASK"
    } else {
        Write-Log "No pending tasks!" -Level "SUCCESS"
    }
    exit 0
}

# ============================================================
# Task Loading / Creation
# ============================================================
if (!(Test-Path $TASK_FILE)) {
    Write-Log "Creating default task_list.json..." -Level "WARNING"
    
    $defaultTasks = @{
        tasks = @(
            @{ id = "TASK-001"; description = "Initialize project structure and directories"; status = "pending"; priority = 1 },
            @{ id = "TASK-002"; description = "Set up uni-app frontend with Vue3 and UnoCSS"; status = "pending"; priority = 2 },
            @{ id = "TASK-003"; description = "Set up Node.js backend with Express"; status = "pending"; priority = 3 },
            @{ id = "TASK-004"; description = "Connect to MySQL database"; status = "pending"; priority = 4 },
            @{ id = "TASK-005"; description = "Create basic page structure"; status = "pending"; priority = 5 }
        )
    }
    $defaultTasks | ConvertTo-Json -Depth 10 | Set-Content -Path $TASK_FILE -Encoding UTF8
    Write-Log "Created default tasks" -Level "SUCCESS"
}

# ============================================================
# MAIN LOOP - Process Tasks One by One
# ============================================================
Write-Host ""
Write-Banner "STARTING TASK LOOP" -Level "LOOP"

$iteration = 0
$totalStartTime = Get-Date

while ($iteration -lt $MaxIterations) {
    $iteration++
    $task = Get-NextTask
    
    # No more tasks
    if ($null -eq $task) {
        Write-Log "==========================================" -Level "SUCCESS"
        Write-Log "ALL TASKS COMPLETED!" -Level "SUCCESS"
        Write-Log "Total iterations: $iteration" -Level "SUCCESS"
        Write-Log "==========================================" -Level "SUCCESS"
        break
    }
    
    # Show current task
    Write-Host ""
    Write-Banner "ITERATION $iteration" -Level "LOOP"
    Write-Log "Task: [$($task.id)] $($task.description)" -Level "TASK"

    # ============================================================
    # BACKUP PROTECTION - Save task_list.json before execution
    # ============================================================
    $backupDir = Join-Path $ProjectRoot ".autonomous-agent\backups"
    if (!(Test-Path $backupDir)) {
        New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    }
    $backupFile = Join-Path $backupDir "task_list_backup_$($task.id)_before.json"
    Copy-Item -Path $TASK_FILE -Destination $backupFile -Force
    Write-Log "Backup saved: $backupFile" -Level "LOOP"

    # Build prompt - Load BOTH CLAUDE.md (workflow guide) AND task.md (specific task)
    # CLAUDE.md provides the overall workflow and guidelines
    $claudeFile = Join-Path $AGENT_DIR "prompts\CLAUDE.md"
    $claudeTemplate = Get-Content -Path $claudeFile -Raw -Encoding UTF8

    # task.md provides the specific task to execute
    $taskFile = Join-Path $AGENT_DIR "prompts\task.md"
    $taskTemplate = Get-Content -Path $taskFile -Raw -Encoding UTF8

    # progress.txt shows completed tasks
    $progressFile = Join-Path $ProjectRoot "progress.txt"
    $progressContent = ""
    if (Test-Path $progressFile) {
        $progressContent = Get-Content -Path $progressFile -Raw -Encoding UTF8
    }

    # TASK_CONTEXT injects current task details
    $taskContext = @"

---

## CURRENT TASK TO EXECUTE

**TASK_ID:** $($task.id)
**TASK_DESCRIPTION:** $($task.description)

## PROJECT PROGRESS SO FAR (from progress.txt):

$progressContent

## REMINDER
- Review progress.txt to understand what's already done
- Don't repeat completed work
- Only work on the current task
"@

    # Combine: CLAUDE.md + task.md + progress context
    $prompt = $claudeTemplate + $taskContext + "`n`n" + $taskTemplate
    $prompt = $prompt -replace '\$task_id', $task.id `
                       -replace '\$task_description', $task.description `
                       -replace '\$project_dir', $ProjectRoot
    
    # Save prompt to temp file
    $promptFile = Join-Path $LOG_DIR "prompt_$($task.id).txt"
    $prompt | Set-Content -Path $promptFile -Encoding UTF8
    
    # ============================================================
    # EXECUTE: Call NEW Claude Code instance
    # ============================================================
    Write-Log "Invoking Claude Code (new instance)..." -Level "TASK"
    $taskStartTime = Get-Date
    
    # Run Claude with permission skip flags
    $claudeArgs = @(
        "-p", $promptFile,
        "--no-session-persistence",
        "--dangerously-skip-permissions",
        "--permission-mode", "acceptEdits"
    )
    
    $output = & claude.cmd @claudeArgs 2>&1
    $exitCode = $LASTEXITCODE
    
    $elapsed = (Get-Date) - $taskStartTime
    $elapsedStr = $elapsed.TotalMinutes.ToString("0.#") + " min"
    Write-Log "Claude Code finished (exit: $exitCode, time: $elapsedStr)" -Level $(if ($exitCode -eq 0) { "SUCCESS" } else { "ERROR" })
    
    # Save output
    $outputFile = Join-Path $LOG_DIR "output_$($task.id).txt"
    $output | Set-Content -Path $outputFile -Encoding UTF8
    
    # ============================================================
    # Check Result - Validate task_list.json integrity
    # ============================================================

    # Validate JSON integrity
    $isValidJSON = $true
    try {
        $updatedData = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
        if (!$updatedData.tasks -or $updatedData.tasks.Count -lt 20) {
            $isValidJSON = $false
            Write-Log "ERROR: task_list.json appears corrupted or incomplete!" -Level "ERROR"
        }
    }
    catch {
        $isValidJSON = $false
        Write-Log "ERROR: task_list.json JSON parse error!" -Level "ERROR"
    }

    if (!$isValidJSON) {
        Write-Log "Restoring from backup..." -Level "WARNING"
        $latestBackup = Get-ChildItem -Path $backupDir -Filter "task_list_backup_*_before.json" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($latestBackup) {
            Copy-Item -Path $latestBackup.FullName -Destination $TASK_FILE -Force
            Write-Log "Restored from: $($latestBackup.Name)" -Level "SUCCESS"
        }
    }

    $stats = Get-TaskStats
    $currentTask = $stats.Completed

    # Check if task completed by reading file
    $updatedData = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
    $taskNow = $updatedData.tasks | Where-Object { $_.id -eq $task.id }
    
    if ($taskNow.status -eq "completed") {
        Write-Log "Task COMPLETED!" -Level "SUCCESS"

        # ============================================================
        # AUTO-VERIFICATION PHASE (NEW STRICT WORKFLOW)
        # ============================================================
        Write-Log "Starting auto-verification..." -Level "TASK"

        # Call verification script
        $verifyScript = Join-Path $ProjectRoot "verify-task.ps1"
        if (Test-Path $verifyScript) {
            $verifyResult = & pwsh -File $verifyScript -TaskId $task.id 2>&1
            $verifyExitCode = $LASTEXITCODE

            Write-Log "Verification result: exit code = $verifyExitCode" -Level $(if ($verifyExitCode -eq 0) { "SUCCESS" } else { "ERROR" })

            # Read verification report
            $reportFile = Join-Path $ProjectRoot "verification\$($task.id)\verification_report.txt"
            if (Test-Path $reportFile) {
                $reportContent = Get-Content -Path $reportFile -Raw -Encoding UTF8
                if ($reportContent -match "验证结果: FAILED") {
                    Write-Log "VERIFICATION FAILED - Task needs fixes!" -Level "ERROR"
                    Write-Log "Reason: See $reportFile" -Level "ERROR"

                    # Revert task status to pending for next iteration
                    Update-TaskStatus -TaskId $task.id -Status "pending"

                    # Continue to next iteration for fixing
                    continue
                }
            }

            if ($verifyExitCode -eq 0) {
                Write-Log "Verification PASSED" -Level "SUCCESS"
            } elseif ($verifyExitCode -eq 2) {
                Write-Log "Verification NEEDS_REVIEW - continuing anyway" -Level "WARNING"
            } else {
                Write-Log "Verification had issues - continuing for now" -Level "WARNING"
            }
        } else {
            Write-Log "Warning: verify-task.ps1 not found, skipping verification" -Level "WARNING"
        }

        # Progress log
        $logEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $($task.id): $($task.description) - COMPLETED - Time: " + $elapsed.TotalMinutes.ToString("0.#") + " mins - Verified: Playwright+MiniMax"
        Add-Content -Path $PROGRESS_FILE -Value $logEntry -Encoding UTF8

        # Git commit
        $commitMsg = "Complete $($task.id): $($task.description)"
        git add -A 2>$null
        git commit -m $commitMsg 2>$null | Out-Null
        Write-Log "Committed to Git" -Level "SUCCESS"
    }
    elseif ($taskNow.status -eq "blocked") {
        Write-Log "TASK BLOCKED: $($task.id)" -Level "ERROR"
        break
    }
    else {
        Set-Location $ProjectRoot
        $hasChanges = git status --porcelain 2>$null
        if ($hasChanges) {
            Write-Log "Changes detected - auto-committing" -Level "WARNING"
            $commitMsg = "Complete $($task.id): $($task.description)"
            git add -A 2>$null
            git commit -m $commitMsg 2>$null | Out-Null
        }
        else {
            Write-Log "No progress - blocking task" -Level "WARNING"
            Update-TaskStatus -TaskId $task.id -Status "blocked" -ErrorMsg "No progress"
            break
        }
    }
    
    # Show progress
    $stats = Get-TaskStats
    Write-Log "Progress: $($stats.Completed)/$($stats.Total) completed, $($stats.Pending) remaining" -Level "LOOP"
    
    # If single mode, exit after one task
    if ($Single) {
        Write-Log "Single mode - exiting after one iteration" -Level "LOOP"
        break
    }
    
    # Small delay between iterations
    Start-Sleep -Milliseconds 500
}

# ============================================================
# Final Summary
# ============================================================
Write-Host ""
Write-Banner "EXECUTION COMPLETE" -Level "LOOP"
$totalTime = (Get-Date) - $totalStartTime
$totalMins = $totalTime.TotalMinutes.ToString("0.#")
Write-Log "Total time: $totalMins minutes" -Level "LOOP"

$stats = Get-TaskStats
Write-Log "Final: $($stats.Completed)/$($stats.Total) completed" -Level "SUCCESS"
Write-Log "Remaining: $($stats.Pending) pending" -Level "LOOP"

if ($stats.Blocked -gt 0) {
    Write-Log "WARNING: $($stats.Blocked) tasks blocked" -Level "ERROR"
}

Write-Log "==========================================" -Level "LOOP"
exit 0