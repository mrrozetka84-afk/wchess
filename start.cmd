@echo off
cd /d "%~dp0"
where bun >nul 2>nul || (echo Install Bun first & pause & exit /b 1)
if not exist node_modules call bun install || exit /b 1
call bun run build || exit /b 1
call bun run start
