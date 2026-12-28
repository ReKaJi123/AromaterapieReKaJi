@echo off
setlocal EnableExtensions DisableDelayedExpansion
rem ReKaJi: prvni bezpecne pripojeni rozbaleneho ZIPu i dalsi push z klonu.
for %%D in ("%~dp0.") do set "SOURCE=%%~fD"
set "WORK=%SOURCE%"
set "REPO=https://github.com/ReKaJi123/AromaterapieReKaJi.git"
cd /d "%SOURCE%" || goto folder_error
where git.exe >nul 2>nul || goto nogit
echo Git je dostupny:
git --version || goto nogit
if not exist ".git" goto bootstrap
git rev-parse --verify HEAD >nul 2>nul || goto bootstrap
goto verify

:bootstrap
echo Tato slozka je rozbaleny ZIP, nikoli pracovni kopie z GitHubu.
echo Vytvorim bezpecny klon a prenesu do nej soubory ze ZIPu.
set "FILES=.env.example .gitattributes .github\workflows\test.yml .gitignore README.md app.js data\guides.json data\oils.json data\safety.json git-pull.bat git-push.bat git-setup.bat package-lock.json package.json public\favicon-64.png public\favicon.png public\logo-motyl.png public\style.css server.ts src\content-routes.js src\content.js src\ecomail.js src\store.js src\views.js src\vocative.js test\smoke.test.js data\map.json src\map.js test\map.test.js test\map-client.test.js src\catalog.js AUDIT.md"
set "MISSING="
for %%F in (%FILES%) do if not exist "%SOURCE%\%%F" (echo CHYBI: %%F& set "MISSING=1")
if defined MISSING goto missing
for %%D in ("%SOURCE%\..\AromaterapieReKaJi-pracovni") do set "WORK=%%~fD"
if not exist "%WORK%" goto clone
:alternate
for %%D in ("%SOURCE%\..\AromaterapieReKaJi-pracovni-%RANDOM%") do set "WORK=%%~fD"
if exist "%WORK%" goto alternate
:clone
echo Pracovni kopie: "%WORK%"
git -c credential.https://github.com.username=ReKaJi123 clone --branch main --single-branch "%REPO%" "%WORK%" || goto clone_error
rem Nejdriv se zkopiruje vse ze ZIPu. Git pak ukaze, ktere soubory z GitHubu by se zmenily.
set "COPYFAIL="
for %%F in (%FILES%) do call :copy_file "%%F"
if defined COPYFAIL goto copy_error
git -C "%WORK%" diff --quiet
if errorlevel 2 goto git_error
if not errorlevel 1 goto verify
echo.
echo Tyto soubory se v ZIPu lisi od verze na GitHubu:
git -C "%WORK%" diff --name-only
echo.
echo A = nahrat verzi ze ZIPu (puvodni zustane v historii)
echo N = zrusit aktualizaci (soubory nove mapy patri k sobe)
choice /c AN /n /m "Pouzit verzi ze ZIPu? A=ano, N=ne: "
if errorlevel 2 goto cancelled
if errorlevel 1 goto verify
goto cancelled

:verify
set "ORIGIN="
for /f "delims=" %%R in ('git -C "%WORK%" remote get-url origin 2^>nul') do set "ORIGIN=%%R"
if /i "%ORIGIN%"=="%REPO%" goto branch
if /i "%ORIGIN%"=="https://github.com/ReKaJi123/AromaterapieReKaJi" goto branch
goto wrong_origin
:branch
set "BRANCH="
for /f "delims=" %%B in ('git -C "%WORK%" branch --show-current 2^>nul') do set "BRANCH=%%B"
if /i not "%BRANCH%"=="main" goto wrong_branch
rem Preferujeme spravny GitHub ucet pouze v teto pracovni kopii.
rem Skutecne opravneni musi potvrdit Git Credential Manager.
git -C "%WORK%" config --local credential.https://github.com.username ReKaJi123 || goto git_error
git -C "%WORK%" status --short --branch || goto git_error
git -C "%WORK%" add -A || goto git_error
git -C "%WORK%" diff --cached --stat || goto git_error
echo.
echo Cil: %REPO%
choice /c AN /n /m "Potvrdit nahrani vyse uvedenych zmen? A=ano, N=ne: "
if errorlevel 2 goto cancelled
if not errorlevel 1 goto cancelled
git -C "%WORK%" diff --cached --quiet
if errorlevel 2 goto git_error
if not errorlevel 1 goto push
git -C "%WORK%" config user.name >nul 2>nul || git -C "%WORK%" config --local user.name "ReKaJi123"
git -C "%WORK%" config user.email >nul 2>nul || goto email_prompt
goto commit
:email_prompt
set "GITMAIL="
set /p "GITMAIL=Zadej e-mail autora pro Git (nikoli heslo): "
if not defined GITMAIL goto identity_error
git -C "%WORK%" config --local user.email "%GITMAIL%" || goto identity_error
:commit
set "MSG="
set /p "MSG=Popis zmen (Enter = Aktualizace ReKaJi): "
if not defined MSG set "MSG=Aktualizace ReKaJi"
git -C "%WORK%" commit -m "%MSG%" || goto git_error
:push
set "AHEAD="
for /f %%N in ('git -C "%WORK%" rev-list --count origin/main..HEAD 2^>nul') do set "AHEAD=%%N"
if "%AHEAD%"=="0" goto nothing
echo Nahravam na GitHub...
git -C "%WORK%" push origin main || goto push_error
echo.
echo HOTOVO. Projekt byl nahran do ReKaJi123/AromaterapieReKaJi.
echo Priste pracuj v teto slozce: "%WORK%"
echo Zde muzes znovu spustit git-push.bat i git-pull.bat.
pause
exit /b 0

:nothing
echo.
echo Nic noveho k nahrani. Na GitHubu se nic nezmenilo.
echo Pracovni slozka: "%WORK%"
pause
exit /b 0

:copy_file
for %%P in ("%WORK%\%~1") do if not exist "%%~dpP" mkdir "%%~dpP"
copy /y /b "%SOURCE%\%~1" "%WORK%\%~1" >nul || set "COPYFAIL=1"
exit /b 0

:nogit
echo CHYBA: Git pro Windows neni dostupny. Nainstaluj Git for Windows a spust skript znovu.
goto fail
:folder_error
echo CHYBA: Nelze otevrit slozku tohoto skriptu.
goto fail
:missing
echo CHYBA: ZIP neni kompletne rozbaleny. Uloz skript vedle app.js a slozek src, data, public, test, .github.
goto fail
:clone_error
echo CHYBA: GitHub se nepodarilo naklonovat. Zkontroluj prihlaseni k uctu ReKaJi123 a chybove hlaseni vyse.
goto fail
:copy_error
echo CHYBA: Nektery soubor se nezkopiroval. Pracovni kopie nebyla nahrana.
goto fail
:wrong_origin
echo CHYBA: Mistni kopie nema spravny origin. Nic nebylo nahrano do jineho repozitare.
goto fail
:wrong_branch
echo CHYBA: Nejsi na vetvi main. Prepnuti vetve musi byt vedome.
goto fail
:identity_error
echo CHYBA: Chybi e-mail autora commitu. Soubory zustavaji pripraveny v pracovni kopii.
goto fail
:git_error
echo CHYBA: Git nedokazal pripravit commit. Podrobnost je vyse.
goto fail
:push_error
echo CHYBA: Push selhal. Zkontroluj prihlaseni nebo nove zmeny na GitHubu. Zadny force-push nebyl pouzit.
goto fail
:cancelled
echo Nahrani zruseno. Pripravene zmeny zustaly v "%WORK%".
pause
exit /b 1
:fail
echo Pracovni slozka: "%WORK%"
pause
exit /b 1
