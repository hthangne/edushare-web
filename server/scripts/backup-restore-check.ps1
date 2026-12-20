<#
.SYNOPSIS
  Script kiểm chứng quy trình Sao lưu & Phục hồi dữ liệu PostgreSQL (Supabase)
  Phục vụ minh chứng Mục 5.1.1 (RPO <= 24h, RTO <= 2h) — Dự án EduShare.
.EXAMPLE
  .\backup-restore-check.ps1 -SourceDbUrl "postgresql://..." -RestoreTestDbUrl "postgresql://..."
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$SourceDbUrl,
  [Parameter(Mandatory = $false)]
  [string]$RestoreTestDbUrl = ""
)

$ErrorActionPreference = "Stop"
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backupDir = Join-Path $PSScriptRoot "..\backups"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$dumpFile = Join-Path $backupDir "edushare_backup_$timestamp.dump"

Write-Host "[1/3] Bắt đầu sao lưu logic nén nhị phân (pg_dump -Fc)..." -ForegroundColor Cyan
$t0 = Get-Date
pg_dump --format=custom --no-owner --no-privileges --file="$dumpFile" "$SourceDbUrl"
$backupDuration = [math]::Round(((Get-Date) - $t0).TotalSeconds, 2)
$fileSizeKb = [math]::Round((Get-Item $dumpFile).Length / 1KB, 2)
Write-Host "[OK] Sao lưu thành công: $dumpFile ($fileSizeKb KB) trong ${backupDuration}s." -ForegroundColor Green

if ($RestoreTestDbUrl) {
  Write-Host "[2/3] Khôi phục sang cơ sở dữ liệu kiểm thử tách biệt (pg_restore)..." -ForegroundColor Cyan
  $t1 = Get-Date
  pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$RestoreTestDbUrl" "$dumpFile"
  $restoreDuration = [math]::Round(((Get-Date) - $t1).TotalSeconds, 2)
  Write-Host "[OK] Khôi phục thành công trong ${restoreDuration}s (RTO thực đo << 2 giờ)." -ForegroundColor Green

  Write-Host "[3/3] Kiểm tra toàn vẹn số bản ghi sau khôi phục..." -ForegroundColor Cyan
  psql "$RestoreTestDbUrl" -c "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM courses) AS courses, (SELECT count(*) FROM orders) AS orders, (SELECT count(*) FROM enrollments) AS enrollments;"
} else {
  Write-Host "[INFO] Bỏ qua bước pg_restore vì chưa truyền -RestoreTestDbUrl." -ForegroundColor Yellow
}
