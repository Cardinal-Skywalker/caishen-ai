# ============================================================
# WeChat Mini-program Autonomous Agent Runner
# NEW WORKFLOW: Developer → Verifier → Fixer Loop
# Each iteration: Develop → Verify → Fix (until pass) → Next Task
# ============================================================

param(
    [string]$ProjectRoot = "C:\AI_Project\caigod",
    [int]$MaxIterations = 999,
    [switch]$Single,
    [switch]$Status
)

# ============================================================
# Setup Environment
# ============================================================
$ENV:PATH = "$ENV:USERPROFILE\AppData\Roaming\npm;$ENV:USERPROFILE\.cargo\bin;C:\Program Files\nodejs;$ENV:PATH"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Continue"

$AGENT_DIR = Join-Path $ProjectRoot "autonomous-agent"
$TASK_FILE = Join-Path $ProjectRoot "task_list.json"
$PROGRESS_FILE = Join-Path $ProjectRoot "progress.txt"
$LOG_DIR = Join-Path $ProjectRoot ".autonomous-agent"

# Prompts
$CLAUDE_FILE = Join-Path $AGENT_DIR "prompts\CLAUDE.md"
$TASK_TEMPLATE = Join-Path $AGENT_DIR "prompts\task.md"
$VERIFIER_FILE = Join-Path $AGENT_DIR "prompts\verification.md"
$FIXER_FILE = Join-Path $AGENT_DIR "prompts\fixer.md"

# ============================================================
# Logging Functions
# ============================================================
function Write-Log {
    param([string]$Msg, [string]$Level = "INFO", [switch]$NoNewLine)
    $ts = Get-Date -Format "HH:mm:ss"
    $prefix = "[$ts] [$Level]"

    switch ($Level) {
        "ERROR"   { Write-Host "$prefix $Msg" -ForegroundColor Red -NoNewLine:$NoNewLine }
        "SUCCESS" { Write-Host "$prefix $Msg" -ForegroundColor Green -NoNewLine:$NoNewLine }
        "TASK"    { Write-Host "$prefix $Msg" -ForegroundColor Cyan -NoNewLine:$NoNewLine }
        "DEV"     { Write-Host "$prefix $Msg" -ForegroundColor Yellow -NoNewLine:$NoNewLine }
        "VERIFY"  { Write-Host "$prefix $Msg" -ForegroundColor Magenta -NoNewLine:$NoNewLine }
        "FIX"     { Write-Host "$prefix $Msg" -ForegroundColor DarkYellow -NoNewLine:$NoNewLine }
        default   { Write-Host "$prefix $Msg" -NoNewLine:$NoNewLine }
    }

    $logFile = Join-Path $LOG_DIR "runner.log"
    "$prefix $Msg" | Add-Content -Path $logFile -Encoding UTF8 -NoNewline:$NoNewLine
    if (!$NoNewLine) { "" | Add-Content -Path $logFile -Encoding UTF8 }
}

function Write-Banner {
    param([string]$Title, [string]$Level = "TASK")
    $border = "=" * 60
    Write-Log $border -Level $Level
    Write-Log $Title -Level $Level
    Write-Log $border -Level $Level
}

# ============================================================
# Git Functions
# ============================================================
# Add git to PATH
$env:PATH = "C:\Program Files\Git\cmd;" + $env:PATH

function Initialize-Git {
    if (!(Test-Path (Join-Path $ProjectRoot ".git"))) {
        Write-Log "Initializing Git..." -Level "TASK"
        Set-Location $ProjectRoot
        git init 2>$null
        git add -A 2>$null
        git commit -m "Initial setup" 2>$null
        Write-Log "Git initialized" -Level "SUCCESS"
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
    if ($pending.Count -eq 0) { return $null }
    return $pending[0]
}

function Get-TaskStats {
    $data = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
    return @{
        Total = $data.tasks.Count
        Pending = @($data.tasks | Where-Object { $_.status -eq "pending" }).Count
        Completed = @($data.tasks | Where-Object { $_.status -eq "completed" }).Count
        Blocked = @($data.tasks | Where-Object { $_.status -eq "blocked" }).Count
    }
}

function Update-TaskStatus {
    param([string]$TaskId, [string]$Status, [string]$ErrorMsg = "")
    $content = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8
    $data = $content | ConvertFrom-Json

    foreach ($task in $data.tasks) {
        if ($task.id -eq $TaskId) {
            $task.status = $Status
            if ($ErrorMsg) {
                $task.error = @{ message = $ErrorMsg; blocked_at = (Get-Date -Format "yyyy-MM-ddTHH:mm:ss") }
            }
            break
        }
    }

    $data | ConvertTo-Json -Depth 10 | Set-Content -Path $TASK_FILE -Encoding UTF8
}

function Backup-TaskList {
    param([string]$TaskId)
    $backupDir = Join-Path $ProjectRoot ".autonomous-agent\backups"
    if (!(Test-Path $backupDir)) {
        New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    }
    $backupFile = Join-Path $backupDir "task_list_backup_${TaskId}_before.json"
    Copy-Item -Path $TASK_FILE -Destination $backupFile -Force
    Write-Log "Backup: $backupFile" -Level "DEV"
}

function Restore-TaskList {
    param([string]$TaskId)
    $backupDir = Join-Path $ProjectRoot ".autonomous-agent\backups"
    $latestBackup = Get-ChildItem -Path $backupDir -Filter "task_list_backup_${TaskId}_before.json" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($latestBackup) {
        Copy-Item -Path $latestBackup.FullName -Destination $TASK_FILE -Force
        Write-Log "Restored from: $($latestBackup.Name)" -Level "ERROR"
        return $true
    }
    return $false
}

function Validate-TaskList {
    $isValid = $true
    try {
        $updatedData = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
        if (!$updatedData.tasks -or $updatedData.tasks.Count -lt 20) {
            $isValid = $false
            Write-Log "task_list.json appears incomplete!" -Level "ERROR"
        }
    }
    catch {
        $isValid = $false
        Write-Log "task_list.json JSON parse error!" -Level "ERROR"
    }
    return $isValid
}

# ============================================================
# Claude Code Executor Functions
# ============================================================

function Invoke-ClaudeDeveloper {
    param([string]$TaskId, [string]$Description, [string]$ProjectDir)

    Write-Log "===== DEVELOPER PHASE =====" -Level "DEV"
    Write-Log "Task: [$TaskId] $Description" -Level "DEV"

    # Load prompts
    $claudePrompt = Get-Content -Path $CLAUDE_FILE -Raw -Encoding UTF8
    $taskPrompt = Get-Content -Path $TASK_TEMPLATE -Raw -Encoding UTF8
    $progressContent = ""
    if (Test-Path $PROGRESS_FILE) {
        $progressContent = Get-Content -Path $PROGRESS_FILE -Raw -Encoding UTF8
    }

    # Build context
    $context = @"

---

## CURRENT TASK

**TASK_ID:** $TaskId
**TASK_DESCRIPTION:** $Description

## PROGRESS SO FAR:
$progressContent

## REMINDER
- Complete exactly ONE task
- Use Playwright for verification
- Update only "status" field when done
"@

    $fullPrompt = $claudePrompt + "`n`n" + $context + "`n`n" + $taskPrompt
    $fullPrompt = $fullPrompt -replace '\$task_id', $TaskId `
                           -replace '\$task_description', $Description `
                           -replace '\$project_dir', $ProjectDir

    $promptFile = Join-Path $LOG_DIR "prompt_$TaskId.txt"
    $fullPrompt | Set-Content -Path $promptFile -Encoding UTF8

    # Execute Claude
    Write-Log "Calling Claude Code (developer)..." -Level "DEV"
    $startTime = Get-Date

    $claudeArgs = @("-p", $promptFile, "--no-session-persistence", "--dangerously-skip-permissions")
    $output = & claude.cmd @claudeArgs 2>&1
    $exitCode = $LASTEXITCODE

    $elapsed = (Get-Date) - $startTime
    $elapsedStr = [math]::Round($elapsed.TotalMinutes, 1).ToString() + " min"
    Write-Log "Developer finished (exit: $exitCode, time: $elapsedStr)" -Level "SUCCESS"

    # Save output
    $outputFile = Join-Path $LOG_DIR "output_$TaskId.txt"
    $output | Set-Content -Path $outputFile -Encoding UTF8

    return @{
        ExitCode = $exitCode
        Elapsed = $elapsedStr
        Output = $output
    }
}

function Invoke-ClaudeVerifier {
    param([string]$TaskId)

    Write-Log "===== VERIFIER PHASE =====" -Level "VERIFY"

    $verifyDir = Join-Path $ProjectRoot "verification\$TaskId"
    if (!(Test-Path $verifyDir)) {
        New-Item -ItemType Directory -Path $verifyDir -Force | Out-Null
    }

    # Load verifier prompt
    $verifierPrompt = Get-Content -Path $VERIFIER_FILE -Raw -Encoding UTF8

    # Load task requirements
    $taskData = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
    $taskInfo = $taskData.tasks | Where-Object { $_.id -eq $TaskId } | Select-Object -First 1

    # Load project doc
    $caigodDoc = ""
    $caigodPath = Join-Path $ProjectRoot "caigod.md"
    if (Test-Path $caigodPath) {
        $caigodDoc = Get-Content -Path $caigodPath -Raw -Encoding UTF8
    }

    # Build context
    $context = @"

---

## VERIFICATION CONTEXT

**TASK_ID:** $TaskId
**TASK_DESCRIPTION:** $($taskInfo.description)
**ACCEPTANCE:** $($taskInfo.details.acceptance)
**PRIORITY:** $($taskInfo.priority)

**VERIFICATION_DIR:** $verifyDir

**PROJECT REQUIREMENTS (from caigod.md):**
$caigodDoc

## YOUR JOB
1. First read: verification/$TaskId/screenshot.png
2. Use mcp__MiniMax__understand_image to analyze
3. Compare with acceptance criteria
4. Generate: verification/$TaskId/verification_report.txt
5. Output: PASSED / FAILED / NEEDS_REVIEW

## EXIT WHEN DONE
After generating report, just say "VERIFIER_COMPLETE" and exit.
"@

    $fullPrompt = $verifierPrompt + "`n`n" + $context

    $promptFile = Join-Path $LOG_DIR "verify_$TaskId.txt"
    $fullPrompt | Set-Content -Path $promptFile -Encoding UTF8

    # Execute Claude as verifier
    Write-Log "Calling Claude Code (verifier)..." -Level "VERIFY"
    $startTime = Get-Date

    $claudeArgs = @("-p", $promptFile, "--no-session-persistence", "--dangerously-skip-permissions")
    $output = & claude.cmd @claudeArgs 2>&1
    $exitCode = $LASTEXITCODE

    $elapsed = (Get-Date) - $startTime
    $elapsedStr = [math]::Round($elapsed.TotalMinutes, 1).ToString() + " min"
    Write-Log "Verifier finished (time: $elapsedStr min)" -Level "SUCCESS"

    # Save output
    $outputFile = Join-Path $LOG_DIR "verify_output_$TaskId.txt"
    $output | Set-Content -Path $outputFile -Encoding UTF8

    return @{
        ExitCode = $exitCode
        Elapsed = $elapsed
    }
}

function Invoke-ClaudeFixer {
    param([string]$TaskId, [string]$Context = "")

    Write-Log "===== FIXER PHASE =====" -Level "FIX"

    # Load fixer prompt
    $fixerPrompt = Get-Content -Path $FIXER_FILE -Raw -Encoding UTF8

    # Load task requirements
    $taskData = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
    $taskInfo = $taskData.tasks | Where-Object { $_.id -eq $TaskId } | Select-Object -First 1

    # Load verification report
    $reportPath = Join-Path $ProjectRoot "verification\$TaskId\verification_report.txt"
    $reportContent = ""
    if (Test-Path $reportPath) {
        $reportContent = Get-Content -Path $reportPath -Raw -Encoding UTF8
    }

    # Build context
    $additionalContext = if ($Context) { "`n`n## ADDITIONAL CONTEXT (from previous verification):`n$Context" } else { "" }
    $context = @"

---

## FIXER CONTEXT

**TASK_ID:** $TaskId
**TASK_DESCRIPTION:** $($taskInfo.description)
**ACCEPTANCE:** $($taskInfo.details.acceptance)

## VERIFICATION REPORT (what failed):
$reportContent
$additionalContext

## YOUR JOB
1. Read the verification report
2. Understand what failed or what's not covered
3. Fix the issues in code or add missing test coverage
4. After fixing, take new screenshot to: verification/$TaskId/screenshot.png
5. Say "FIXER_COMPLETE" and exit

## IMPORTANT
- Fix BOTH code issues AND test coverage gaps
- Take new screenshot after fix
- Do NOT modify task_list.json
"@

    $fullPrompt = $fixerPrompt + "`n`n" + $context

    $promptFile = Join-Path $LOG_DIR "fix_$TaskId.txt"
    $fullPrompt | Set-Content -Path $promptFile -Encoding UTF8

    # Execute Claude as fixer
    Write-Log "Calling Claude Code (fixer)..." -Level "FIX"
    $startTime = Get-Date

    $claudeArgs = @("-p", $promptFile, "--no-session-persistence", "--dangerously-skip-permissions")
    $output = & claude.cmd @claudeArgs 2>&1
    $exitCode = $LASTEXITCODE

    $elapsed = (Get-Date) - $startTime
    $elapsedStr = [math]::Round($elapsed.TotalMinutes, 1).ToString() + " min"
    Write-Log "Fixer finished (time: $elapsedStr min)" -Level "SUCCESS"

    # Save output
    $outputFile = Join-Path $LOG_DIR "fix_output_$TaskId.txt"
    $output | Set-Content -Path $outputFile -Encoding UTF8

    return @{
        ExitCode = $exitCode
        Elapsed = $elapsed
    }
}

function Get-VerificationResult {
    param([string]$TaskId)

    $reportPath = Join-Path $ProjectRoot "verification\$TaskId\verification_report.txt"
    if (!(Test-Path $reportPath)) {
        Write-Log "No verification report found at: $reportPath" -Level "DEBUG"
        return "NO_REPORT"
    }

    # Use ReadAllText for reliable encoding handling
    $content = [System.IO.File]::ReadAllText($reportPath, [System.Text.Encoding]::UTF8)

    # Debug: Log line count and relevant portion
    $lines = $content -split "`n"
    Write-Log "Verification report lines: $($lines.Count)" -Level "DEBUG"

    # Search for PASSED or FAILED in entire content (case-insensitive and flexible)
    $hasPassed = $content -imatch "PASSED" -or $content -imatch "passed"
    $hasFailed = $content -imatch "FAILED" -or $content -imatch "failed"

    Write-Log "Has PASSED: $hasPassed, Has FAILED: $hasFailed" -Level "DEBUG"

    if ($hasPassed -and -not $hasFailed) {
        return "PASSED"
    }
    elseif ($hasFailed) {
        return "FAILED"
    }
    else {
        # Show last few lines for debugging
        $lastSection = if ($lines.Count -gt 5) { $lines[-5..-1] -join "`n" } else { $content.Substring([Math]::Max(0, $content.Length - 200)) }
        Write-Log "Last content: $lastSection" -Level "DEBUG"
        return "NEEDS_REVIEW"
    }
}

# ============================================================
# Main Execution
# ============================================================

Write-Banner "AUTONOMOUS AGENT RUNNER (v3)" -Level "LOOP"
Write-Log "Project: $ProjectRoot" -Level "LOOP"
Write-Log "Workflow: Developer → Verifier → Fixer (loop)" -Level "LOOP"

# Check prerequisites
try {
    $ver = & claude.cmd --version 2>&1 | Select-Object -First 1
    if ($LASTEXITCODE -eq 0) { Write-Log "Claude Code: $ver" -Level "SUCCESS" }
} catch {
    Write-Log "ERROR: Claude Code not found" -Level "ERROR"
    exit 1
}

try {
    # Check git with full path
    $gitPath = "C:\Program Files\Git\cmd\git.exe"
    if (Test-Path $gitPath) {
        $ver = & $gitPath --version 2>&1
    } else {
        $ver = & git --version 2>&1
    }
    if ($LASTEXITCODE -eq 0) { Write-Log "Git: $ver" -Level "SUCCESS" }
} catch {
    Write-Log "ERROR: Git not found" -Level "ERROR"
    exit 1
}

# Setup directories
@("$ProjectRoot\src", "$LOG_DIR", "$ProjectRoot\verification") | ForEach-Object {
    if (!(Test-Path $_)) {
        New-Item -ItemType Directory -Path $_ -Force | Out-Null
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
    Write-Banner "STATUS" -Level "TASK"
    Write-Log "Total: $($stats.Total)" -Level "TASK"
    Write-Log "Completed: $($stats.Completed)" -Level "SUCCESS"
    Write-Log "Pending: $($stats.Pending)" -Level "TASK"
    Write-Log "Blocked: $($stats.Blocked)" -Level "ERROR"
    $task = Get-NextTask
    if ($task) {
        Write-Log "NEXT: [$($task.id)] $($task.description)" -Level "TASK"
    }
    exit 0
}

# ============================================================
# MAIN LOOP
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

    Write-Host ""
    Write-Banner "ITERATION $iteration - Task: [$($task.id)]" -Level "LOOP"
    Write-Log "Description: $($task.description)" -Level "TASK"

    # Backup before execution
    Backup-TaskList -TaskId $task.id

    # ============================================================
    # PHASE 1: DEVELOPER
    # ============================================================
    $devResult = Invoke-ClaudeDeveloper -TaskId $task.id -Description $task.description -ProjectDir $ProjectRoot

    # Validate JSON after development
    if (!(Validate-TaskList)) {
        Write-Log "JSON corrupted, restoring..." -Level "ERROR"
        Restore-TaskList -TaskId $task.id
    }

    # Check if task completed
    $updatedData = Get-Content -Path $TASK_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
    $taskNow = $updatedData.tasks | Where-Object { $_.id -eq $task.id }

    if ($taskNow.status -ne "completed") {
        Write-Log "Task not marked completed, continuing..." -Level "WARNING"
    }

    # ============================================================
    # PHASE 2: VERIFIER (loop until passed)
    # ============================================================
    $verifyAttempts = 0
    $maxVerifyAttempts = 10
    $verified = $false
    $failedReason = ""

    while (!$verified -and $verifyAttempts -lt $maxVerifyAttempts) {
        $verifyAttempts++
        Write-Log "Verification attempt $verifyAttempts of $maxVerifyAttempts" -Level "VERIFY"

        # Call verifier
        $verifierResult = Invoke-ClaudeVerifier -TaskId $task.id

        # Check result
        $result = Get-VerificationResult -TaskId $task.id
        Write-Log "Verification result: $result" -Level $(if ($result -eq "PASSED") { "SUCCESS" } else { "WARNING" })

        if ($result -eq "PASSED") {
            $verified = $true
            Write-Log "VERIFIED!" -Level "SUCCESS"
        }
        elseif ($result -eq "FAILED") {
            # ============================================================
            # PHASE 3: FIXER (when verifier failed)
            # ============================================================
            Write-Log "Verification FAILED, calling Fixer..." -Level "ERROR"

            $fixResult = Invoke-ClaudeFixer -TaskId $task.id

            # After fix, loop back to verifier
            Write-Log "Fixer done, re-verifying..." -Level "VERIFY"
        }
        else {
            # NEEDS_REVIEW - Read report and call Fixer for additional coverage
            Write-Log "Verification NEEDS_REVIEW, analyzing report..." -Level "WARNING"

            # Read report content
            $reportPath = Join-Path $ProjectRoot "verification\$($task.id)\verification_report.txt"
            if (Test-Path $reportPath) {
                $reportContent = [System.IO.File]::ReadAllText($reportPath, [System.Text.Encoding]::UTF8)

                # Check if report mentions incomplete test coverage
                $hasCoverageIssues = $reportContent -imatch "未覆盖|未测试|需要|should|need to|coverage"

                if ($hasCoverageIssues -and $verifyAttempts -lt $maxVerifyAttempts) {
                    Write-Log "Report indicates incomplete coverage, calling Fixer..." -Level "WARNING"

                    # Pass last part of report as context for fixer
                    $failedReason = $reportContent.Substring([Math]::Max(0, $reportContent.Length - 2000))

                    $fixResult = Invoke-ClaudeFixer -TaskId $task.id -Context $failedReason
                    Write-Log "Fixer done for additional coverage, re-verifying..." -Level "VERIFY"
                }
                else {
                    # Not enough coverage keywords OR no attempts left
                    if ($verifyAttempts -ge $maxVerifyAttempts) {
                        Write-Log "Verification exhausted after $maxVerifyAttempts attempts - incomplete test coverage!" -Level "ERROR"
                        $result = "EXHAUSTED"
                        break
                    }
                    else {
                        Write-Log "Report does not indicate test coverage issues, continuing..." -Level "WARNING"
                    }
                }
            }
            else {
                Write-Log "No verification report found at: $reportPath" -Level "WARNING"
            }
        }
    }

    if ($result -eq "EXHAUSTED" -or !$verified) {
        Write-Log "Verification exhausted after $maxVerifyAttempts attempts with incomplete coverage!" -Level "ERROR"
        Write-Log "========================================" -Level "ERROR"
        Write-Log "TASK BLOCKED: $($task.id)" -Level "ERROR"
        Write-Log "Reason: Unable to achieve full test coverage after $maxVerifyAttempts verification attempts" -Level "ERROR"
        Write-Log "========================================" -Level "ERROR"
        Update-TaskStatus -TaskId $task.id -Status "blocked" -ErrorMsg "Verification incomplete: $maxVerifyAttempts attempts exhausted"
        Write-Log "Exiting script due to blocked task..." -Level "ERROR"
        exit 1
    }

    # ============================================================
    # Post-Task Cleanup
    # ============================================================
    if ($verified -or $taskNow.status -eq "completed") {
        # Progress log
        $logEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $($task.id): $($task.description) - COMPLETED - Verified: Developer+Verifier+Fixer loop"
        Add-Content -Path $PROGRESS_FILE -Value $logEntry -Encoding UTF8

        # Git commit
        Set-Location $ProjectRoot
        git add -A 2>$null
        git commit -m "Complete $($task.id): $($task.description)" 2>$null | Out-Null
        Write-Log "Committed to Git" -Level "SUCCESS"
    }

    # Show progress
    $stats = Get-TaskStats
    Write-Log "Progress: $($stats.Completed)/$($stats.Total) completed" -Level "LOOP"

    if ($Single) {
        Write-Log "Single mode - exiting" -Level "LOOP"
        break
    }

    Start-Sleep -Milliseconds 500
}

# ============================================================
# Final Summary
# Final Summary
Write-Host ""
Write-Banner "EXECUTION COMPLETE" -Level "LOOP"
$totalTime = (Get-Date) - $totalStartTime
$totalMins = [math]::Round($totalTime.TotalMinutes, 1).ToString()
Write-Log "Total time: $totalMins minutes" -Level "LOOP"

$stats = Get-TaskStats
Write-Log "Final: $($stats.Completed)/$($stats.Total) completed" -Level "SUCCESS"

exit 0