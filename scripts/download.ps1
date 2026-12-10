#Requires -Version 7.0
<#
.SYNOPSIS
Downloads the 79 r/place 2022 canvas history files (~12 GB) into $env:PIXELWAR_DATA_DIR\raw
(default: data\raw). Windows counterpart of download.sh.

.DESCRIPTION
Files that are already complete are skipped; partial ones are resumed. A file counts as complete
when its size matches the server's Content-Length and it decompresses without error (CRC check).
The size check is needed because .NET's GZipStream accepts a truncated archive silently.
#>
$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot -Parent
$data = if ($env:PIXELWAR_DATA_DIR) { $env:PIXELWAR_DATA_DIR } else { Join-Path $root 'data' }
$dest = Join-Path $data 'raw'
$baseUrl = 'https://placedata.reddit.com/data/canvas-history'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$results = 0..78 | ForEach-Object -ThrottleLimit 4 -Parallel {
    $ErrorActionPreference = 'Stop'
    $file = '2022_place_canvas_history-{0:d12}.csv.gzip' -f $_
    $path = Join-Path $using:dest $file
    $url = "$using:baseUrl/$file"

    function Test-Gzip([string] $Path) {
        $stream = [IO.File]::OpenRead($Path)
        try {
            $gzip = [IO.Compression.GZipStream]::new($stream, [IO.Compression.CompressionMode]::Decompress)
            $gzip.CopyTo([IO.Stream]::Null, 1MB)
            return $true
        } catch {
            return $false
        } finally {
            $stream.Dispose()
        }
    }

    try {
        $head = Invoke-WebRequest -Method Head -Uri $url -MaximumRetryCount 5 -RetryIntervalSec 5
        $size = [long]($head.Headers['Content-Length'] | Select-Object -First 1)

        if (Test-Path -LiteralPath $path) {
            $length = (Get-Item -LiteralPath $path).Length
            if ($length -eq $size -and (Test-Gzip $path)) {
                Write-Host "ok       $file"
                return [pscustomobject]@{ File = $file; Ok = $true }
            }
            # Full size but corrupt (or larger than expected): resuming cannot fix it, start over.
            if ($length -ge $size) { Remove-Item -LiteralPath $path }
        }

        curl.exe -sS --fail --retry 5 --retry-delay 5 -C - -o $path $url
        if ($LASTEXITCODE -ne 0) { throw "curl exited with code $LASTEXITCODE" }

        $length = (Get-Item -LiteralPath $path).Length
        if ($length -ne $size) { throw "incomplete download ($length of $size bytes)" }
        if (-not (Test-Gzip $path)) { throw 'corrupt gzip archive' }

        Write-Host "fetched  $file"
        [pscustomobject]@{ File = $file; Ok = $true }
    } catch {
        Write-Host "FAILED   $file - $($_.Exception.Message)" -ForegroundColor Red
        [pscustomobject]@{ File = $file; Ok = $false }
    }
}

$ok = @($results | Where-Object Ok).Count
Write-Host "$ok / 79 files downloaded and verified in $dest"
if ($ok -ne 79) {
    Write-Host 'Some files failed: run the script again to resume them.' -ForegroundColor Red
    exit 1
}
exit 0
