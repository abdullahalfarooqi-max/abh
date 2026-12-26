@echo off
title Abdullah Business Hub - Organic Store Server
cd /d "%~dp0"
echo ======================================================
echo   Abdullah Business Hub - Pure Organic Storefront
echo   Starting website at http://localhost:8080
echo   Seller Studio: http://localhost:8080/admin
echo   Default Seller Passcode: abh2026
echo ======================================================
python server.py
pause
