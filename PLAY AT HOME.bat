@echo off
title Don't Eat Me - home server
cd /d "%~dp0"
set PORT=3300

rem Is it already on? Then just open the game.
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if %errorlevel%==0 goto open

echo Starting Don't Eat Me at home (no internet needed)...
start "Don't Eat Me server (keep open, close = stop)" /min cmd /k node server.js
set /a n=0
:wait
timeout /t 1 >nul
set /a n+=1
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if %errorlevel%==0 goto open
if %n% lss 15 goto wait
echo The server did not start. Is Node installed?  Press a key to close.
pause >nul
exit /b

:open
start "" chrome http://localhost:%PORT%/ 2>nul || start "" http://localhost:%PORT%/
exit /b
