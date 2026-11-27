$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
try { docker info | Out-Null } catch { Write-Host 'Start Docker Desktop, then retry.'; exit 1 }
if ($LASTEXITCODE -ne 0) { Write-Host 'Start Docker Desktop first.'; exit 1 }

if (!(Test-Path '.env')) {
    function New-Secret {
        $bytes = New-Object byte[] 24
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($bytes)
        $rng.Dispose()
        return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
    }
    $mysql = New-Secret; $redis = New-Secret
    "MYSQL_ROOT_PASSWORD=$mysql`nREDIS_PASSWORD=$redis" | Set-Content -Path '.env' -Encoding ascii
    Write-Host 'Created local Docker credentials (.env).'
}
if (!(Test-Path 'backend/.env')) { Copy-Item 'backend/.env.example' 'backend/.env' }
Write-Host 'Building and starting the original SoftArt Docker stack...'
docker compose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose failed. Run docker compose logs.' }
Write-Host 'Installing Laravel dependencies...'
docker compose exec -T php_fpm composer install --no-interaction --prefer-dist
if ($LASTEXITCODE -ne 0) { throw 'Composer install failed.' }
if (-not (Select-String -Path 'backend/.env' -Pattern '^APP_KEY=base64:' -Quiet)) {
    docker compose exec -T php_fpm php artisan key:generate --force
    if ($LASTEXITCODE -ne 0) { throw 'Laravel key generation failed.' }
}
$ready = $false
for ($i=0; $i -lt 25; $i++) {
    # Windows PowerShell 5.1 can treat native stderr warnings as terminating errors.
    $before = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        docker compose exec -T php_fpm php artisan migrate --force
        $migrationExitCode = $LASTEXITCODE
    } finally { $ErrorActionPreference = $before }
    if ($migrationExitCode -eq 0) { $ready=$true;break }
    Start-Sleep -Seconds 3
}
if (-not $ready) { docker compose exec -T php_fpm php artisan migrate --force; throw 'Migrations failed.' }
docker compose exec -T php_fpm php artisan db:seed --force
if ($LASTEXITCODE -ne 0) { throw 'Demo seeding failed.' }
Write-Host 'Ready! Open http://localhost:8200'
Write-Host 'Local demo user: ivan@admin.local | DemoOnly123!'
