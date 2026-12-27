@echo off
title ClipSyncAI
chcp 65001 >nul
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [LOI] Khong tim thay ".venv\Scripts\python.exe".
    echo Xem muc "Thiet lap tren may moi" trong README.md.
    pause
    exit /b 1
)

".venv\Scripts\python.exe" chay_app.py %*
if errorlevel 1 pause
