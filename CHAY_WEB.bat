@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   EDUSHARE - KHOI CHAY FULL-STACK (NESTJS API + REACT WEB)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [LOI] May tinh chua cai Node.js. Tai ban LTS tai https://nodejs.org
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/3] Dang cai thu vien Frontend...
    call npm install
)

if not exist "server\node_modules" (
    echo [2/3] Dang cai thu vien Backend NestJS...
    call npm --prefix server install
)

if not exist "server\prisma\dev.db" (
    echo [3/3] Dang khoi tao Database & du lieu mau...
    call npm --prefix server run db:setup
)

echo.
echo Dang khoi dong Backend NestJS tai http://localhost:4000 ...
start "EduShare NestJS API (4000)" cmd /k "cd /d "%~dp0server" && npm run dev"

timeout /t 3 /nobreak >nul
echo Dang khoi dong Frontend React tai http://localhost:5173 ...
start "" http://localhost:5173
call npm run dev -- --port 5173
pause
