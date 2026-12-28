@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -m mlip_web.launch %*
) else (
    python -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>&1
    if errorlevel 1 (
        py -3 -m mlip_web.launch %*
    ) else (
        python -m mlip_web.launch %*
    )
)
set "status=%errorlevel%"
if not "%status%"=="0" (
    echo MLIP-web failed to start. Check the message above.
    pause
)
exit /b %status%
