@echo off
chcp 65001 >nul
title FUNLEARN - Đẩy mã nguồn lên GitHub
echo ============================================================
echo   FUNLEARN - ĐANG ĐỒNG BỘ MÃ NGUỒN LÊN GITHUB
echo ============================================================
echo.
echo Đang đẩy nhánh main và master lên https://github.com/namnguyen2107N/FUNLEARN...
echo (Nếu trình duyệt bật lên cửa sổ GitHub, vui lòng nhấn "Authorize" để xác nhận)
echo.

cd /d "%~dp0" || exit /b 1
git symbolic-ref --quiet --short HEAD | findstr /x "main" >nul
if errorlevel 1 (
    echo Vui lòng chuyển sang nhánh main trước khi xuất bản.
    pause
    exit /b 1
)
for /f "delims=" %%F in ('git status --porcelain') do (
    echo Vẫn còn thay đổi chưa commit. Hãy kiểm tra và commit trước khi xuất bản.
    pause
    exit /b 1
)
git push --atomic origin main:main main:master

if not errorlevel 1 (
    echo ============================================================
    echo [THÀNH CÔNG] Đã cập nhật main và master. Chờ GitHub Pages triển khai.
    echo https://namnguyen2107n.github.io/FUNLEARN/
    echo ============================================================
) else (
    echo ============================================================
    echo [LƯU Ý] Quá trình đẩy mã nguồn chưa hoàn tất.
    echo Vui lòng đảm bảo bạn đã đăng nhập tài khoản GitHub có quyền truy cập repo này.
    echo ============================================================
    pause
    exit /b 1
)
echo.
pause
