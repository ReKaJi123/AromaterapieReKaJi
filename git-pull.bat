@echo off
rem Bezpecne stazeni zmen z ciloveho repozitare.
setlocal
set "ORIGIN="
cd /d "%~dp0"
set "REPO=https://github.com/ReKaJi123/AromaterapieReKaJi.git"
where git >nul 2>nul || goto failed
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "ORIGIN=%%R"
if /I not "%ORIGIN%"=="%REPO%" if /I not "%ORIGIN%.git"=="%REPO%" goto failed
set "BRANCH="
for /f "delims=" %%B in ('git branch --show-current 2^>nul') do set "BRANCH=%%B"
if /I not "%BRANCH%"=="main" goto failed
git pull --ff-only origin main || goto failed
echo Hotovo.
pause
exit /b 0
:failed
echo Nelze bezpecne stahnout zmeny. Zkontroluj origin a stav repozitare.
pause
exit /b 1
