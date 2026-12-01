
$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot

$Node = (Get-Command node.exe -ErrorAction Stop).Source

$Launcher = Join-Path $Root "scripts\studio-launcher.js"

$EnvFile = Join-Path $Root ".env"

if (-not (Test-Path $Launcher)) {
    throw "studio-launcher.js not found"
}

if (-not (Test-Path $EnvFile)) {
    throw ".env not found"
}

$Protocol = "HKCU:\Software\Classes\withwave-content"

New-Item -Path $Protocol -Force | Out-Null

Set-Item -Path $Protocol `
    -Value "URL:WITHWAVE AI Content Studio"

New-ItemProperty `
    -Path $Protocol `
    -Name "URL Protocol" `
    -Value "" `
    -PropertyType String `
    -Force | Out-Null

$CommandPath = "$Protocol\shell\open\command"

New-Item `
    -Path $CommandPath `
    -Force | Out-Null

$Command = '"{0}" "--env-file={1}" "{2}" "%1"' `
    -f $Node, $EnvFile, $Launcher

Set-Item `
    -Path $CommandPath `
    -Value $Command

Write-Host ""
Write-Host "WITHWAVE AI Content Studio"
Write-Host "Protocol registration completed."
Write-Host "Chrome publication launcher is ready."
Write-Host ""
