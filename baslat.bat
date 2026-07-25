@echo off
cd /d "%~dp0"
echo Dershane uygulamasi baslatiliyor...
start "Dershane Sunucu" cmd /k npm run dev
timeout /t 5 /nobreak >nul
start "" http://localhost:3000
