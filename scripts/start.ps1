#Requires -Version 7.0
<#
.SYNOPSIS
Serves the API and the built frontend on http://localhost:$env:PORT (default 8765).
Windows counterpart of start.sh.
#>
$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot -Parent
$port = if ($env:PORT) { $env:PORT } else { 8765 }

Push-Location (Join-Path $root 'backend')
try {
    uv run uvicorn pixelwar.api:app --host 127.0.0.1 --port $port
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
