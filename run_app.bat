@echo off
echo Sunucu baslatiliyor...
echo Tarayici aciliyor...
start http://localhost:3000
echo Lutfen bu pencereyi KAPATMAYIN.
python -m http.server 3000
pause
