@echo off
rem Sigma Labs Pro Tools installer: downloads the toolkit with your license key and keeps it up to date.
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://aaronstools.dev/install.ps1 | iex"
pause
