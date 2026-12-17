@echo off
REM Start Chore Ranked. Zet een snelkoppeling naar dit bestand in shell:startup om de app automatisch te starten.
cd /d "%~dp0"
if not exist node_modules (
  echo Eerste keer: packages installeren...
  call npm install
)
if not exist dist (
  echo App bouwen...
  call npm run build
)
call npm start
