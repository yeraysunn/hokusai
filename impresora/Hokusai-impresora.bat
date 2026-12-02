@echo off
title Hokusai impresora
rem Abre el programa que imprime los pedidos de la web en la impresora de tickets.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0hokusai-impresora.ps1" %*
if errorlevel 1 pause
