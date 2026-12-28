@echo off
rem Bezpecne prvni nahrani do noveho repozitare ReKaJi.
setlocal
cd /d "%~dp0"
set "REPO=https://github.com/ReKaJi123/AromaterapieReKaJi.git"
set "BRANCH=main"

where git >nul 2>nul || goto nogit
if not exist ".git" (
  git init -b %BRANCH% || goto failed
)

rem Nezmenime origin jineho existujiciho repozitare bez vedomi uzivatele.
git remote get-url origin >nul 2>nul
if errorlevel 1 (
  git remote add origin "%REPO%" || goto failed
)
for /f "delims=" %%R in ('git remote get-url origin') do set "ORIGIN=%%R"
if /I not "%ORIGIN%"=="%REPO%" (
  echo POZOR: Origin miri do jineho repozitare. Nic nebylo nahrano.
  echo Zkontroluj git remote -v.
  goto failed
)
git config user.name >nul 2>nul
if errorlevel 1 call :askname
git config user.email >nul 2>nul
if errorlevel 1 call :askmail

rem Zkontrolujeme vzdaleny repozitar pred prvnim pushem.
rem Pri existujicim main nechame puvodni historii bez zmen.
git ls-remote --exit-code origin refs/heads/%BRANCH% >nul
set "REMOTE_STATUS=%ERRORLEVEL%"
if "%REMOTE_STATUS%"=="0" (
  echo Repozitar jiz obsahuje vetev main. Pouzij bezpecny postup v README.
  echo Nic nebylo nahrano ani prepsano.
  pause
  exit /b 1
)
if not "%REMOTE_STATUS%"=="2" goto failed

git branch -M %BRANCH% || goto failed
git add . || goto failed
git diff --cached --quiet
if errorlevel 1 git commit -m "Prvni verze Aromaterapie ReKaJi" || goto failed
git push -u origin %BRANCH% || goto failed
echo Hotovo. Projekt je na %REPO%
pause
exit /b 0

:askname
set /p "GUSER=Zadej sve jmeno pro git: "
git config user.name "%GUSER%"
goto :eof

:askmail
set /p "GMAIL=Zadej svuj e-mail pro git: "
git config user.email "%GMAIL%"
goto :eof

:nogit
echo Git neni nainstalovan. Stahni ho z https://git-scm.com/download/win
pause
exit /b 1

:failed
echo Operace selhala. Zkontroluj prihlaseni, opravneni nebo chybove hlaseni.
echo Nebyl proveden zadny vynuceny push.
pause
exit /b 1
