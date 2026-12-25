@echo off
cd /d "%~dp0"
title 101 Okey
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup tekrar deneyin.
  pause
  exit /b 1
)
where cloudflared >nul 2>nul
if errorlevel 1 (
  echo Arkadaslarinizin baglanabilmesi icin Cloudflared gerekiyor.
  echo Kurmak icin bir tusa basin, vazgecmek icin pencereyi kapatin.
  pause >nul
  winget install --id Cloudflare.cloudflared
  echo.
  echo Kurulum bittiyse bu pencereyi kapatip BASLAT.bat dosyasini yeniden acin.
  pause
  exit /b 0
)
start "101 Okey sunucusu" cmd /k node server.js
echo.
echo Asagida cikacak https://....trycloudflare.com adresini tarayicida acin
echo ve masayi orada kurun. Bu iki pencereyi oyun boyunca kapatmayin.
echo.
cloudflared tunnel --url http://localhost:3000
pause
