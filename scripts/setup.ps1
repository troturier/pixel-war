#Requires -Version 7.0
<#
.SYNOPSIS
One-shot setup on Windows: checks prerequisites, downloads the dataset, preprocesses it and builds
the frontend. Windows counterpart of setup.sh.

.DESCRIPTION
Safe to run again: completed steps are skipped (use -Force to redo the preprocessing).
Then start the app with .\scripts\start.ps1.

.PARAMETER Force
Redo the preprocessing even if data\processed is already complete.
#>
param([switch] $Force)

$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot -Parent
$data = if ($env:PIXELWAR_DATA_DIR) { $env:PIXELWAR_DATA_DIR } else { Join-Path $root 'data' }
$port = if ($env:PORT) { $env:PORT } else { 8765 }

function Step([string] $Message) { Write-Host "`n`e[1m==> $Message`e[0m" }
function Fail([string] $Message) { Write-Host "Error: $Message" -ForegroundColor Red; exit 1 }

# Runs a command in a directory and stops the setup if it fails.
function Invoke-In([string] $Directory, [scriptblock] $Command) {
    Push-Location $Directory
    try {
        & $Command
        if ($LASTEXITCODE -ne 0) { Fail "'$Command' failed (exit code $LASTEXITCODE)." }
    } finally {
        Pop-Location
    }
}

Step 'Checking prerequisites'
foreach ($cmd in 'curl.exe', 'uv', 'node', 'npm') {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { Fail "'$cmd' is required (see README.md)." }
}
$node = [version]((node --version).TrimStart('v'))
if (-not ($node.Major -gt 22 -or ($node.Major -eq 22 -and $node.Minor -ge 12) -or ($node.Major -eq 20 -and $node.Minor -ge 19))) {
    Fail "Node.js 20.19+ or 22.12+ is required (found v$node)."
}

New-Item -ItemType Directory -Force -Path $data | Out-Null
$stats = Join-Path $data 'processed\stats.json'
if (-not (Test-Path $stats) -or $Force) {
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot((Resolve-Path $data).Path))
    $freeGb = [math]::Floor($drive.AvailableFreeSpace / 1GB)
    $rawCount = @(Get-ChildItem (Join-Path $data 'raw') -Filter '*.csv.gzip' -ErrorAction SilentlyContinue).Count
    $needed = if ($rawCount -eq 79) { 8 } else { 20 }
    if ($freeGb -lt $needed) { Fail "$needed GB of free disk space needed in $data, $freeGb GB available." }
}
Write-Host 'OK'

Step 'Downloading the dataset (~12 GB, resumable)'
& (Join-Path $PSScriptRoot 'download.ps1')
if ($LASTEXITCODE -ne 0) { Fail 'The download is incomplete: run the setup again to resume it.' }

Step 'Installing Python dependencies'
Invoke-In (Join-Path $root 'backend') { uv sync }

Step 'Preprocessing (about 2 minutes on 16 cores)'
if ((Test-Path $stats) -and -not $Force) {
    Write-Host 'Already done (run with -Force to redo it).'
} else {
    Invoke-In (Join-Path $root 'backend') { uv run python -m pixelwar.preprocess }
}

Step 'Building the frontend'
Invoke-In (Join-Path $root 'frontend') { npm ci }
Invoke-In (Join-Path $root 'frontend') { npm run build }

Step 'Done'
Write-Host "Start the app with .\scripts\start.ps1, then open http://localhost:$port"
