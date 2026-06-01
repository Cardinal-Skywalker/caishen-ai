@echo off
REM ============================================================
REM WeChat Mini-program Autonomous Agent Launcher
REM ============================================================

setlocal EnableDelayedExpansion

echo.
echo =======================================
echo   Autonomous Agent Runner
echo =======================================
echo.

REM Settings
set PROJECT_ROOT=C:\AI_Project\caigod

REM Parse arguments
set MODE=
set SINGLE=

:parse_args
if "%~1"=="" goto run
if /"%~1"/=="/-Status" set MODE=status& shift& goto parse_args
if /"%~1"/=="/-s" set SINGLE=-Single& shift& goto parse_args
if /"%~1"/=="/-single" set SINGLE=-Single& shift& goto parse_args
shift
goto parse_args

:run
echo Running with: !MODE!!SINGLE!
echo.

REM Run PowerShell script
powershell.exe -ExecutionPolicy Bypass -File "%~dp0run-agent.ps1" -ProjectRoot "%PROJECT_ROOT%" !MODE! !SINGLE!

set EXITCODE=%ERRORLEVEL%

echo.
echo =======================================
echo Finished (exit code: !EXITCODE!)
echo =======================================
echo.

exit /b !EXITCODE!