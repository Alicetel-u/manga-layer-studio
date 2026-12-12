@echo off
setlocal
cd /d "%~dp0"
set "PY=py -3"
where py >nul 2>&1
if errorlevel 1 set "PY=python"
%PY% -c "import PIL" 2>nul
if errorlevel 1 (
  echo Install Python 3.10+ and run: %PY% -m pip install -r requirements.txt
  pause
  exit /b 1
)
set "PROJECT=%~1"
if not defined PROJECT set "PROJECT=%~dp0projects\my-manga"
if not exist "%PROJECT%\project.json" (
  %PY% manga.py init "%PROJECT%"
  if errorlevel 1 goto :fail
)
%PY% manga.py serve "%PROJECT%" --open
if errorlevel 1 goto :fail
exit /b 0
:fail
pause
exit /b 1
