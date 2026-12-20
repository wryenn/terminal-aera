$ErrorActionPreference = "Stop"
$releaseUrl = $env:AERA_RELEASE_URL
if ([string]::IsNullOrWhiteSpace($releaseUrl)) {
  $releaseUrl = "https://github.com/wryenn/terminal-aera/releases/latest/download"
}
$releaseUrl = $releaseUrl.TrimEnd('/')
$nodeMajor = 0
if (Get-Command node -ErrorAction SilentlyContinue) {
  $nodeMajor = [int]((node -p "process.versions.node").Split('.')[0])
}

if ($nodeMajor -ge 20) {
  $tgz = Join-Path $env:TEMP ("aera-cli-" + [guid]::NewGuid().ToString('N') + ".tgz")
  $installExitCode = 0
  try {
    Invoke-WebRequest "$releaseUrl/aera-cli.tgz" -OutFile $tgz
    & npm i -g $tgz
    $installExitCode = $LASTEXITCODE
  } finally {
    Remove-Item $tgz -Force -ErrorAction SilentlyContinue
  }
  if ($installExitCode -ne 0) { exit $installExitCode }
  Write-Output "Kurulum tamamlandı. Başlatmak için: aera"
  exit 0
}

$installDir = Join-Path $env:LOCALAPPDATA "aera"
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$target = Join-Path $installDir "aera.exe"
Invoke-WebRequest "$releaseUrl/aera-win-x64.exe" -OutFile "$target.new"
Remove-Item "$target.old" -ErrorAction SilentlyContinue
if (Test-Path $target) {
  Move-Item $target "$target.old" -Force
}
Move-Item "$target.new" $target -Force
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (($userPath -split ';') -notcontains $installDir) {
  [Environment]::SetEnvironmentVariable("Path", (($userPath.TrimEnd(';') + ';' + $installDir).Trim(';')), "User")
  Write-Output "PATH güncellendi. Yeni bir PowerShell penceresi açın."
}
Write-Output "Kurulum tamamlandı. Başlatmak için: aera"
