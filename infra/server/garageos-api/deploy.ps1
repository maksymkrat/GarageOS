# Builds the GarageOS.Api image on this PC and ships it to the server over SSH.
# Usage (from the repo root): powershell -ExecutionPolicy Bypass -File infra\server\garageos-api\deploy.ps1
# Needs: Docker Desktop running, the "garage" host in ~/.ssh/config (docs/atlas/08-server.md).
# Migrations are NOT applied here: run them through the SSH tunnel first.

param(
    [string]$Server = 'garage'
)

$ErrorActionPreference = 'Stop'

$web = Resolve-Path (Join-Path $PSScriptRoot '..\..\..\GarageOSWeb')
$tag = 'garageos-api:latest'
$tar = Join-Path $env:TEMP 'garageos-api.tar'

function Invoke-Step([string]$Title, [scriptblock]$Command) {
    Write-Host "==> $Title" -ForegroundColor Cyan
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "Step failed: $Title" }
}

Invoke-Step 'Build image' {
    docker build --platform linux/amd64 -f "$web\GarageOS.Api\Dockerfile" -t $tag $web
}

# A file, not a pipe: Windows PowerShell 5.1 corrupts binary data piped between programs.
Invoke-Step 'Save image to a file' { docker save -o $tar $tag }

Invoke-Step 'Copy to the server' { scp $tar "${Server}:/tmp/garageos-api.tar" }

# The running image is kept as :previous, so a bad release rolls back with one retag.
# One line on purpose: a multi-line script would carry CR characters once git
# checks this file out with CRLF endings, and bash would choke on them.
$remote = 'set -e; ' +
    '(docker image inspect garageos-api:latest >/dev/null 2>&1 && docker tag garageos-api:latest garageos-api:previous || true); ' +
    'docker load -i /tmp/garageos-api.tar; rm /tmp/garageos-api.tar; ' +
    'cd /srv/garageos-api; docker compose up -d; docker compose ps'

Invoke-Step 'Load and restart' { ssh $Server $remote }

Remove-Item $tar
Write-Host 'Done. Logs: ssh garage "cd /srv/garageos-api && docker compose logs -f"' -ForegroundColor Green
