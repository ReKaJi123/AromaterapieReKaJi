@echo off
rem Ulozeni zmen do ciloveho repozitare bez vynuceneho prepisu.
setlocal
cd /d "%~dp0"
set "REPO=https://github.com/ReKaJi123/AromaterapieReKaJi.git"
where git >nul 2>nul || goto failed
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "ORIGIN=%%R"
if /I not "%ORIGIN%"=="%REPO%" goto failed
for /f "delims=" %%B in ('git branch --show-current') do set "BRANCH=%%B"
if /I not "%BRANCH%"=="main" goto failed
git status --short
set "MSG="
set /p "MSG=Popis zmen (Enter = Aktualizace): "
if not defined MSG set "MSG=Aktualizace"
git add . || goto failed
git diff --cached --quiet
if errorlevel 1 git commit -m "%MSG%" || goto failed
git push origin main || goto failed
echo Hotovo.
pause
exit /b 0
:failed
echo Nahrani se nezdarilo. Zkontroluj origin, vetev a prihlaseni.
echo Pri konfliktu nejdrive zkontroluj vzdalenou historii; nikdy nepouzivej force push.
pause
exit /b 1
