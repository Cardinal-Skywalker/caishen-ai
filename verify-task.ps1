#!/usr/bin/env pwsh
# verify-task.ps1 - 任务验证脚本
# 用法: .\verify-task.ps1 -TaskId TASK-027
#
# 流程:
# 1. 截图当前应用界面 -> verification/{taskId}/
# 2. MiniMax 图像理解 -> {taskId}-understanding.txt
# 3. 对比需求 -> verification_report.txt
# 4. 返回验证结果 (EXIT CODE)

param(
    [Parameter(Mandatory=$true)]
    [string]$TaskId,

    [Parameter(Mandatory=$false)]
    [string]$VerificationUrl = "http://localhost:8888",

    [Parameter(Mandatory=$false)]
    [int]$ScreenshotDelay = 2000
)

$ErrorActionPreference = "Stop"

# 路径配置
$PROJECT_ROOT = $PSScriptRoot
$TASK_FILE = Join-Path $PROJECT_ROOT "task_list.json"
$VERIFY_DIR = Join-Path $PROJECT_ROOT "verification\$TaskId"
$CAIGOD_DOC = Join-Path $PROJECT_ROOT "caigod.md"

# 颜色输出
function Write-Status { param([string]$Msg, [string]$Type = "INFO")
    $colors = @{ INFO = " Cyan"; SUCCESS = " Green"; WARN = " Yellow"; ERROR = " Red" }
    Write-Host "[$Type] $Msg" -ForegroundColor $colors[$Type]
}

function Write-Step { param([string]$Msg)
    Write-Host "==> $Msg" -ForegroundColor Magenta
}

# ========== 1. 初始化 ==========
Write-Host ""
Write-Step "验证任务: $TaskId"

# 创建验证目录
if (!(Test-Path $VERIFY_DIR)) {
    New-Item -ItemType Directory -Path $VERIFY_DIR -Force | Out-Null
}

# 读取 task_list.json 获取任务描述
Write-Step "读取任务需求..."
$TASK_DATA = Get-Content $TASK_FILE -Raw | ConvertFrom-Json
$CURRENT_TASK = $TASK_DATA.tasks | Where-Object { $_.id -eq $TaskId }

if (!$CURRENT_TASK) {
    Write-Status "任务 $TaskId 不存在" "ERROR"
    exit 1
}

$TaskDesc = $CURRENT_TASK.description
$TaskDetails = $CURRENT_TASK.details
Write-Host "  Task: $TaskDesc"
Write-Host "  Priority: $($CURRENT_TASK.priority)"
$ACCEPTANCE = $TaskDetails.acceptance

# ========== 2. 截图 ==========
Write-Step "截图应用界面..."

# 访问主页获取基础截图
$SCREENSHOT_PATH = Join-Path $VERIFY_DIR "screenshot.png"

try {
    # 使用 PowerShell 直接调用 Playwright
    # 先确保服务器运行中
    $response = Invoke-WebRequest -Uri $VerificationUrl -TimeoutSec 5 -ErrorAction SilentlyContinue
    if ($response.StatusCode -ne 200) {
        Write-Status "前端未运行，尝试启动..." "WARN"
        # 不自动启动，讓用戶手動啟動
        Write-Status "請先啟動前端: cd src\frontend && npm run dev" "ERROR"
        exit 1
    }

    # 打开浏览器截图
    $navResult = playwright playwright-navigate --url $VerificationUrl 2>$null
    Start-Sleep -Milliseconds $ScreenshotDelay

    # 截图
    $screenshotResult = playwright playwright-screenshot --name "$TaskId-screenshot" --savePng true --downloadsDir "$VERIFY_DIR"

    if ($LASTEXITCODE -eq 0) {
        # 移动到目标位置
        $downloadedFile = Get-ChildItem "$ENV:USERPROFILE\Downloads\$TaskId-screenshot*.png" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($downloadedFile) {
            Move-Item -Path $downloadedFile.FullName -Destination $SCREENSHOT_PATH -Force
            Write-Status "截图保存: $(Split-Path $SCREENSHOT_PATH -Leaf)" "SUCCESS"
        }
    }
} catch {
    Write-Status "截图失败: $_" "ERROR"
    # 备用方案：下载chromium手动截图
}

# 如果没截图成功，提示用户手动截图
if (!(Test-Path $SCREENSHOT_PATH)) {
    Write-Host ""
    Write-Host "⚠️  自动截图失败，��手动操作:" -ForegroundColor Yellow
    Write-Host "  1. 打开浏览器访问 http://localhost:8888"
    Write-Host "  2. 截图保存到 $VERIFY_DIR\screenshot.png"
    Write-Host "  3. 按任意键继续..."
    $null = $Host.UI.ReadLine()
}

# ========== 3. MiniMax 图像理解 ==========
Write-Step "调用 MiniMax 图像理解..."

$UNDERSTANDING_FILE = Join-Path $VERIFY_DIR "minimax-understanding.txt"

$prompt = @"
分析这个财神AI玩偶微信小程序的截图。
请详细描述:
1. 界面整体布局和风格
2. 所有可见的UI元素（按钮、卡片、图片等）
3. 文字内容和状态信息
4. 是否有任何错误提示或警告
5. 颜色和视觉设计特点

只描述你看到的，不要推测。
"@

# 调用 MiniMax MCP
$minimaxResult = mcp__MiniMax__understand_image --image_source $SCREENSHOT_PATH --prompt $prompt

if ($minimaxResult) {
    $minimaxResult | Out-File -FilePath $UNDERSTANDING_FILE -Encoding UTF8
    Write-Status "图像理解保存: minimax-understanding.txt" "SUCCESS"
    Write-Host ""
    Write-Host "--- MiniMax 理解结果 ---"
    Write-Host $minimaxResult
    Write-Host "--- 结束 ---"
    Write-Host ""
} else {
    Write-Status "图像理解失败，请检查MiniMax配置" "ERROR"
    exit 1
}

# ========== 4. 对比需求 ==========
Write-Step "对比任务需求..."

$REPORT_FILE = Join-Path $VERIFY_DIR "verification_report.txt"

# 读取项目需求
$PROJECT_REQ = ""
if (Test-Path $CAIGOD_DOC) {
    $PROJECT_REQ = Get-Content $CAIGOD_DOC -Raw
}

# 生成验证报告
$REPORT = @"
===========================================
验证报告 - $TaskId
===========================================

任务: $TaskDesc
优先级: $($CURRENT_TASK.priority)

验收标准: $ACCEPTANCE

------------- 1. 截图分析 -------------
$minimaxResult

------------- 2. 需求对比 -------------
原始验收标准: $ACCEPTANCE

检查要点:
"@

# 简单关键词匹配检查
$ACCEPTANCE_KEYWORDS = $ACCEPTANCE -split '[/\s,.，、]' | Where-Object { $_.Length -gt 2 }
$FOUND_KEYWORDS = @()
$MISSING_KEYWORDS = @()

foreach ($keyword in $ACCEPTANCE_KEYWORDS) {
    if ($minimaxResult -match $keyword) {
        $FOUND_KEYWORDS += $keyword
    } elseif ($ACCEPTANCE -notmatch "排除|$keyword") {
        # 只记录可能有问题的
        $MISSING_KEYWORDS += $keyword
    }
}

$REPORT += "`n满足的需求: $($FOUND_KEYWORDS -join ', ')"
if ($MISSING_KEYWORDS.Count -gt 0) {
    $REPORT += "`n未明确满足: $($MISSING_KEYWORDS -join ', ')"
}

# 检查错误
$ERROR_CHECK = ""
if ($minimaxResult -match "错误|Error|failed|Failed|异常") {
    $ERROR_CHECK = "⚠️  发现错误信息，需要进一步检查"
} else {
    $ERROR_CHECK = "✅ 未发现明显错误"
}

$REPORT += @"

------------- 3. 错误检查 -------------
$ERROR_CHECK

------------- 4. 验证结论 -------------
"@

# 判断结果
if ($FOUND_KEYWORDS.Count -ge ($ACCEPTANCE_KEYWORDS.Count * 0.7) -and $ERROR_CHECK.StartsWith("✅")) {
    $VERDICT = "PASSED"
    $VERDICT_MSG = "核心需求已满足，可以继续下一任务"
} elseif ($ERROR_CHECK.StartsWith("⚠️")) {
    $VERDICT = "FAILED"
    $VERDICT_MSG = "发现错误，需要修复"
} else {
    $VERDICT = "NEEDS_REVIEW"
    $VERDICT_MSG = "部分需求不明确，建议人工复核"
}

$REPORT += @"
验证结果: $VERDICT
说明: $VERDICT_MSG

===========================================
生成时间: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
===========================================
"@

$REPORT | Out-File -FilePath $REPORT_FILE -Encoding UTF8
Write-Status "验证报告保存: verification_report.txt" "SUCCESS"

Write-Host ""
Write-Host "=== 验证报告 ===" -ForegroundColor Cyan
Get-Content $REPORT_FILE | Select-Object -First 20
Write-Host "..."

# ========== 5. 返回结果 ==========
Write-Host ""
if ($VERDICT -eq "PASSED") {
    Write-Status "✓ 验证通过" "SUCCESS"
    exit 0
} elseif ($VERDICT -eq "FAILED") {
    Write-Status "✗ 验证失败 - 需要修复" "ERROR"
    exit 1
} else {
    Write-Status "? 需要人工复核" "WARN"
    exit 2
}