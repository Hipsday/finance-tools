@echo off
cd /d "%~dp0"
echo Starting Finance Tools at http://127.0.0.1:8000/
echo Press Ctrl+C to stop the local preview.
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8000/"
python -m http.server 8000 --bind 127.0.0.1
