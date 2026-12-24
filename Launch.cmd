@echo off
cd /d "%~dp0"
echo Sathonate ERP - open http://127.0.0.1:8787 in your browser.
echo Keep this window open. Press Ctrl+C to stop.
"%~dp0erp.exe"
if errorlevel 1 pause
