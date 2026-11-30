# Levanta el entorno demo de TalentOS en Docker, migra y carga datos sintéticos.
# Uso: npm run demo  |  npm run demo -- -SkipSeed  |  npm run demo -- -Down
#   -SkipSeed  no ejecuta el seed (evita resetear la organización demo).
#   -Down      detiene el entorno conservando volúmenes.

[CmdletBinding()]
param(
    [switch]$SkipSeed,
    [switch]$Down
)

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

if ($Down) {
    docker compose down
    exit $LASTEXITCODE
}

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Creado .env desde .env.example (sin secretos reales)." -ForegroundColor Yellow
}

Write-Host "==> Levantando servicios" -ForegroundColor Cyan
docker compose up -d --build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

function Wait-Http {
    param(
        [string]$Name,
        [string]$Url,
        [int]$TimeoutSeconds = 300
    )

    Write-Host "==> Esperando $Name ($Url)" -ForegroundColor Cyan
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) {
                Write-Host "OK $Name" -ForegroundColor Green
                return $true
            }
        }
        catch {
            # Servicio todavía no responde; se reintenta.
        }
        Start-Sleep -Seconds 2
    }

    Write-Host "Timeout esperando $Name" -ForegroundColor Red
    return $false
}

if (-not (Wait-Http "API" "http://localhost:8000/health")) {
    docker compose logs --tail 80 api
    exit 1
}

Write-Host "==> Aplicando migraciones" -ForegroundColor Cyan
docker compose exec -T api alembic upgrade head
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not $SkipSeed) {
    Write-Host "==> Cargando demo sintética (resetea solo la organización demo)" -ForegroundColor Cyan
    docker compose exec -T api python -m scripts.seed_demo seed
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

if (-not (Wait-Http "Web" "http://localhost:3000")) {
    docker compose logs --tail 80 web
    exit 1
}

Write-Host "==> Comprobando dependencias (/ready)" -ForegroundColor Cyan
try {
    $ready = Invoke-WebRequest -Uri "http://localhost:8000/ready" -UseBasicParsing -TimeoutSec 5
    if ($ready.StatusCode -eq 200) {
        Write-Host "OK PostgreSQL y Redis" -ForegroundColor Green
    }
    else {
        Write-Host "WARN /ready respondió $($ready.StatusCode)" -ForegroundColor Yellow
    }
}
catch {
    Write-Host "WARN /ready no respondió 200; revisá docker compose logs" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Web:   http://localhost:3000" -ForegroundColor Green
Write-Host "API:   http://localhost:8000/docs" -ForegroundColor Green
if (-not $SkipSeed) {
    Write-Host "Owner: demo.owner@example.test / DemoSynthetic123" -ForegroundColor Green
}
Write-Host "Logs:  docker compose logs -f api worker web" -ForegroundColor Green
