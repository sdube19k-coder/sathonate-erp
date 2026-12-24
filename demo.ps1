$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
. .\env.ps1
if (!(Test-Path node_modules\@fontsource-variable\manrope)) {
  npm.cmd ci
  if ($LASTEXITCODE) { throw "Dependency install failed" }
}
npm.cmd run build
if ($LASTEXITCODE) { throw "UI build failed" }
Copy-Item brand\*.png dist
Copy-Item index.html,style.css,design.css dist
Copy-Item node_modules\@fontsource-variable\manrope\files\manrope-latin-wght-normal.woff2 dist\manrope.woff2
Copy-Item node_modules\@fontsource-variable\manrope\LICENSE dist\Manrope-LICENSE.txt

$env:SATHONATE_PREVIEW="1"
go test -run '^TestDemoWorkspace$' -timeout 0 -count=1 -v .
if ($LASTEXITCODE) {throw 'Demo failed'}
