$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = 'http://127.0.0.1:4173/'

function Test-Game {
  try {
    $response = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 $url
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

try {
  if (-not (Test-Game)) {
    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort' -WorkingDirectory $root -WindowStyle Minimized
    $ready = $false
    for ($attempt = 0; $attempt -lt 24; $attempt++) {
      Start-Sleep -Milliseconds 500
      if (Test-Game) {
        $ready = $true
        break
      }
    }
    if (-not $ready) { throw 'Preview server did not start. Run npm run preview in the threejs directory to inspect the error.' }
  }
  Start-Process $url
} catch {
  Write-Host $_.Exception.Message
  Read-Host 'Press Enter to close'
  exit 1
}
