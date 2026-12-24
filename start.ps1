$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
.\build.ps1
.\erp.exe
