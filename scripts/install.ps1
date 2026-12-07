$ErrorActionPreference = "Stop"
$releaseUrl = "https://github.com/wryenn/terminal-aera/releases/latest/download"
$nodeMajor = 0
if (Get-Command node -ErrorAction SilentlyContinue) {
  $nodeMajor = [int]((node -p "process.versions.node").Split('.')[0])
}

if ($nodeMajor -ge 20) {
  npm i -g "$releaseUrl/aera-cli.tgz"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  exit 0
}

$installDir = Join-Path $env:LOCALAPPDATA "aera"
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$target = Join-Path $installDir "aera.exe"
Invoke-WebRequest "$releaseUrl/aera-win-x64.exe" -OutFile $target
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (($userPath -split ';') -notcontains $installDir) {
  [Environment]::SetEnvironmentVariable("Path", (($userPath.TrimEnd(';') + ';' + $installDir).Trim(';')), "User")
  Write-Output "PATH güncellendi. Yeni bir PowerShell penceresi açın."
}
Write-Output "Kurulum tamamlandı: $target"
