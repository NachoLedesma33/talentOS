# Ejecuta los checks locales de TalentOS y resume resultados.
# Uso: npm run check  |  npm run check:full
#   -Full  agrega build de frontend y E2E (Playwright).
#   -NoInstall  evita reinstalar dependencias backend/frontend.

[CmdletBinding()]
param(
    [switch]$Full,
    [switch]$NoInstall
)

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

$failures = @()

function Invoke-Step {
    param(
        [string]$Name,
        [string]$Workdir,
        [string]$Executable,
        [string[]]$Arguments,
        [switch]$Fatal
    )

    Write-Host ""
    Write-Host "==> $Name" -ForegroundColor Cyan
    $start = Get-Date
    $directory = Join-Path $repo $Workdir

    Push-Location $directory
    try {
        $global:LASTEXITCODE = 0
        & $Executable @Arguments
        if ($null -eq $LASTEXITCODE) {
            $code = 0
        }
        else {
            $code = $LASTEXITCODE
        }
    }
    catch {
        Write-Host $_.Exception.Message -ForegroundColor Red
        $code = 1
    }
    finally {
        Pop-Location
    }

    $seconds = [math]::Round(((Get-Date) - $start).TotalSeconds, 1)
    if ($code -eq 0) {
        Write-Host "PASS $Name (${seconds}s)" -ForegroundColor Green
    }
    else {
        Write-Host "FAIL $Name (${seconds}s)" -ForegroundColor Red
        $script:failures += $Name
    }

    if ($Fatal -and $code -ne 0) {
        return $false
    }
    return $true
}

# --- Dependencias -----------------------------------------------------------

$venvPython = Join-Path $repo ".venv\Scripts\python.exe"
if (-not (Test-Path $venvPython)) {
    Write-Host "==> Creating .venv" -ForegroundColor Cyan
    & python -m venv (Join-Path $repo ".venv")
    if ($LASTEXITCODE -ne 0) {
        Write-Host "No se pudo crear .venv. Verificá Python 3.12 en PATH." -ForegroundColor Red
        exit 1
    }
}

if (-not $NoInstall) {
    $ok = Invoke-Step "Install backend dev deps" "apps/api" $venvPython @(
        "-m", "pip", "install", "--quiet", "-e", ".[dev]"
    ) -Fatal
    if (-not $ok) { exit 1 }
}

$webNodeModules = Join-Path $repo "apps\web\node_modules"
if (-not (Test-Path $webNodeModules)) {
    $ok = Invoke-Step "Install frontend deps" "apps/web" "npm" @("ci") -Fatal
    if (-not $ok) { exit 1 }
}

# --- Backend ----------------------------------------------------------------

Invoke-Step "Backend lint (ruff)" "apps/api" $venvPython @("-m", "ruff", "check", ".") | Out-Null
Invoke-Step "Backend typecheck (mypy)" "apps/api" $venvPython @("-m", "mypy", "app") | Out-Null
Invoke-Step "Backend tests (pytest)" "apps/api" $venvPython @("-m", "pytest", "-q") | Out-Null

# --- Frontend ---------------------------------------------------------------

Invoke-Step "Frontend typecheck (tsc)" "apps/web" "npm" @("run", "typecheck") | Out-Null
Invoke-Step "Frontend lint (eslint)" "apps/web" "npm" @("run", "lint") | Out-Null
Invoke-Step "Frontend unit tests (vitest)" "apps/web" "npm" @("test") | Out-Null

if ($Full) {
    Invoke-Step "Frontend build (next)" "apps/web" "npm" @("run", "build") | Out-Null
    Invoke-Step "E2E tests (playwright)" "apps/web" "npm" @("run", "test:e2e") | Out-Null
}

# --- Resumen ----------------------------------------------------------------

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if ($failures.Count -eq 0) {
    Write-Host "TODO OK" -ForegroundColor Green
    exit 0
}

Write-Host "FALLARON $($failures.Count) CHECK(S):" -ForegroundColor Red
foreach ($failure in $failures) {
    Write-Host " - $failure" -ForegroundColor Red
}
exit 1
