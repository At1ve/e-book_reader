@echo off
cd /d "D:\work\reasonix_workspace\e-book_reader-main\app"
npx electron-builder --win portable --x64 -c.win.icon=public/icon-removebg-preview.png
pause
