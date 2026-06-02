#!/usr/bin/env pwsh
# run-verification.ps1 - 调用独立验证智能体
# 用法: .\run-verification.ps1 -TaskId TASK-027 [-ScreenshotPath "path/to/screenshot.png"]
#
# 流程:
# 1. 开发者截图保存到 verification/{taskId}/screenshot.png
# 2. 启动新的Agent作为验证智能体
# 3. 验证智能体读取截图+MiniMax分析+生成报告
# 4. 返回验证结果

param(
    [Parameter(Mandatory=$true)]
    [string]$TaskId,

    [Parameter(Mandatory=$false)]
    [string]$ScreenshotPath = ""
)

$ErrorActionPreference = "Stop"

# 路径配置
$PROJECT_ROOT = Split-Path $PSScriptRoot -Parent
if (!$PROJECT_ROOT) { $PROJECT_ROOT = $PSScriptRoot }
$VERIFY_DIR = Join-Path $PROJECT_ROOT "verification\$TaskId"

# 默认截图路径
if (!$ScreenshotPath) {
    $ScreenshotPath = Join-Path $VERIFY_DIR "screenshot.png"
}

Write-Host ""
Write-Host "==> 启动验证: $TaskId" -ForegroundColor Magenta
Write-Host ""

# ========== 1. 检查截图是否存在 ==========
if (!(Test-Path $ScreenshotPath)) {
    Write-Host "[ERROR] 截图不存在: $ScreenshotPath" -ForegroundColor Red
    Write-Host "请先让开发智能体截图保存到这里" -ForegroundColor Yellow
    exit 1
}

Write-Host "[INFO] 截图存在: $ScreenshotPath" -ForegroundColor Cyan

# ========== 2. 读取任务需求 ==========
Write-Host "[INFO] 读取任务需求..." -ForegroundColor Cyan

$TASK_FILE = Join-Path $PROJECT_ROOT "task_list.json"
$TASK_DATA = Get-Content $TASK_FILE -Raw | ConvertFrom-Json
$CURRENT_TASK = $TASK_DATA.tasks | Where-Object { $_.id -eq $TaskId }

if (!$CURRENT_TASK) {
    Write-Host "[ERROR] 任务 $TaskId 不存在" -ForegroundColor Red
    exit 1
}

$TaskDesc = $CURRENT_TASK.description
$Acceptance = $CURRENT_TASK.details.acceptance

Write-Host "  Task: $TaskDesc" -ForegroundColor White
Write-Host "  Acceptance: $Acceptance" -ForegroundColor Gray

# ========== 3. 调用 MiniMax 图像理解 ==========
Write-Host "[INFO] 调用 MiniMax 图像理解..." -ForegroundColor Cyan

$prompt = @"
分析这个财神AI玩偶微信小程序的截图。
请详细描述:
1. 界面整体布局和风格
2. 所有可见的UI元素（按钮、卡片、图片、状态栏等）
3. 文字内容和数值状态
4. 是否有任何错误提示或警告
5. 颜色和视觉设计特点

只描述你看到的，不要推测。
"@

# 调用 MiniMax MCP
$minimaxResult = mcp__MiniMax__understand_image --image_source $ScreenshotPath --prompt $prompt

$minimaxFile = Join-Path $VERIFY_DIR "minimax-understanding.txt"
if ($minimaxResult) {
    $minimaxResult | Out-File -FilePath $minimaxFile -Encoding UTF8
    Write-Host "[SUCCESS] MiniMax理解保存到: minimax-understanding.txt" -ForegroundColor Green
}

# ========== 4. 对比需求生成报告 ==========
Write-Host "[INFO] 生成验证报告..." -ForegroundColor Cyan

$CAIGOD_DOC = Join-Path $PROJECT_ROOT "caigod.md"
$PROJECT_REQ = ""
if (Test-Path $CAIGOD_DOC) {
    $PROJECT_REQ = Get-Content $CAIGOD_DOC -Raw
}

# 简单关键词匹配
$ACCEPTANCE_KEYWORDS = $Acceptance -split '[/\s,.，、。]' | Where-Object { $_.Length -gt 1 }
$FOUND_KEYWORDS = @()
$MISSING_KEYWORDS = @()

foreach ($keyword in $ACCEPTANCE_KEYWORDS) {
    if ($minimaxResult -imatch $keyword) {
        $FOUND_KEYWORDS += $keyword
    } else {
        $MISSING_KEYWORDS += $keyword
    }
}

# 检查错误
$ERROR_FOUND = $false
$ERROR_DETAIL = ""
if ($minimaxResult -imatch "错误|Error|failed|Failed|异常|无法") {
    $ERROR_FOUND = $true
    $ERROR_DETAIL = $matches[0]
}

# 生成报告
$VERDICT = "NEEDS_REVIEW"
$VERDICT_MSG = ""

if ($ERROR_FOUND) {
    $VERDICT = "FAILED"
    $VERDICT_MSG = "发现错误: $ERROR_DETAIL"
} elseif ($FOUND_KEYWORDS.Count -ge ($ACCEPTANCE_KEYWORDS.Count * 0.7)) {
    $VERDICT = "PASSED"
    $VERDICT_MSG = "核心需求已满足"
} else {
    $VERDICT = "NEEDS_REVIEW"
    $VERDICT_MSG = "部分需求不明确 $($FOUND_KEYWORDS.Count)/$($ACCEPTANCE_KEYWORDS.Count)"
}

$REPORT = @"
===========================================
验证报告 - $TaskId
===========================================

任务描述: $TaskDesc

验收标准: $Acceptance

------------- 1. MiniMax图像理解 -------------
$minimaxResult

------------- 2. 需求对比 -------------
满足的关键字: $($FOUND_KEYWORDS -join ', ')
未满足的关键字: $($MISSING_KEYWORDS -join ', ')

------------- 3. 错误检查 -------------
错误发现: $(if ($ERROR_FOUND) { "是 - $ERROR_DETAIL" } else { "否" })

------------- 4. 结论 -------------
验证结果: $VERDICT
说明: $VERDICT_MSG

===========================================
生成时间: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
===========================================
"@

$REPORT_FILE = Join-Path $VERIFY_DIR "verification_report.txt"
$REPORT | Out-File -FilePath $REPORT_FILE -Encoding UTF8

Write-Host ""
Write-Host "=== 验证报告 ===" -ForegroundColor Cyan
Get-Content $REPORT_FILE | Select-Object -First 25
Write-Host "..."

# ========== 5. 返回结果 ==========
Write-Host ""
if ($VERDICT -eq "PASSED") {
    Write-Host "[PASSED] 验证通过" -ForegroundColor Green
    exit 0
} elseif ($VERDICT -eq "FAILED") {
    Write-Host "[FAILED] 验证失败 - 需要修复" -ForegroundColor Red
    exit 1
} else {
    Write-Host "[NEEDS_REVIEW] 需要人工复核" -ForegroundColor Yellow
    exit 2
}