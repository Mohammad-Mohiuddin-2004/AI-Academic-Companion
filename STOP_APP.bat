@echo off
title AI Academic Companion - Stopping Servers
echo Stopping AI Academic Companion Backend and Frontend servers...

taskkill /FI "WINDOWTITLE eq AI Academic Companion - Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq AI Academic Companion - Frontend*" /T /F >nul 2>&1

echo Done! Both server windows have been closed.
timeout /t 2 /nobreak >nul
