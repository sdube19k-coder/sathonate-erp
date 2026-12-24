$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
. .\env.ps1
if ((Get-Location).Drive.Name -ne 'E') { throw 'Run this validation from E drive' }
function Invoke-ValidationStep([string]$Program, [string[]]$Arguments) {
  & $Program @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Program failed with exit code $LASTEXITCODE" }
}
Invoke-ValidationStep go @('version')
Invoke-ValidationStep go @('mod','verify')
Invoke-ValidationStep go @('vet','./...')
Invoke-ValidationStep npm.cmd @('run','build')
Copy-Item brand\*.png dist
Copy-Item index.html,style.css,design.css dist
Copy-Item node_modules\@fontsource-variable\manrope\files\manrope-latin-wght-normal.woff2 dist\manrope.woff2
Copy-Item node_modules\@fontsource-variable\manrope\LICENSE dist\Manrope-LICENSE.txt
$env:ERP_E2E='1'
$env:ERP_LAYOUT_TEST='1'
$env:ERP_UI_TEST='1'
$env:ERP_MODEL_TEST='1'
Invoke-ValidationStep go @('test','-count=1','-v','./...')
Invoke-ValidationStep npm.cmd @('audit')
Invoke-ValidationStep .\.cache\bin\govulncheck.exe @('./...')
Invoke-ValidationStep go @('build','-buildvcs=false','-o','.cache\validated.exe','.')
Get-FileHash .cache\validated.exe
