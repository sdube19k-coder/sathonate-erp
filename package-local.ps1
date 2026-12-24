param([Parameter(Mandatory=$true)][ValidatePattern('^[0-9]+$')][string]$Edition)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
. .\env.ps1
if ((Get-Location).Drive.Name -ne 'E') { throw 'Run on E drive' }
$report=".cache\release$Edition.log"
$hash=(Get-FileHash .cache\validated.exe).Hash
if (!(Select-String -LiteralPath $report -SimpleMatch $hash) -or (Select-String -LiteralPath $report -Pattern '--- (SKIP|FAIL):')) {throw 'Run the full validation suite and check the build hash first'}
$dir="releases\India-local-$Edition"
$source="releases\Source-India-local-$Edition.zip"
$app="releases\Sathonate-India-local-$Edition.zip"
New-Item -ItemType Directory -Path $dir | Out-Null
Copy-Item -Recurse docs,dist,RUN.md,Launch.cmd $dir
Copy-Item .cache\validated.exe "$dir\erp.exe"
Copy-Item $report "$dir\docs"
$src=Get-ChildItem *.go,*.tsx,*.json,*.cjs,*.css,*.ps1,*.md,*.cmd,*.html,go.mod,go.sum,.gitignore -File
foreach($file in $src){if ([io.file]::ReadAllText($file.FullName).Contains([char]0)){throw "NUL byte in $file"}}
Compress-Archive -LiteralPath ($src.FullName+@((Resolve-Path docs).Path,(Resolve-Path brand).Path)) -DestinationPath $source
Compress-Archive -Path "$dir\*" -DestinationPath $app
function Test-ArchiveContents([string]$Zip,[string]$Root,[array]$Files){
 $check=Join-Path $env:TEMP ([guid]::NewGuid().ToString())
 Expand-Archive -LiteralPath $Zip -DestinationPath $check
 foreach($f in $Files){
  $rel=[io.path]::GetRelativePath($Root,$f.FullName)
  if((Get-FileHash -LiteralPath $f.FullName).Hash -ne (Get-FileHash -LiteralPath (Join-Path $check $rel)).Hash){throw "Archive mismatch in $rel"}
 }
}
Test-ArchiveContents $source $PSScriptRoot ($src+@(Get-ChildItem brand,docs -Recurse -File))
Test-ArchiveContents $app (Resolve-Path $dir).Path @(Get-ChildItem $dir -Recurse -File)
Get-FileHash $source,$app,"$dir\erp.exe"|ForEach-Object{"$($_.Hash)  $(Split-Path $_.Path -Leaf)"}|Tee-Object "releases\SHA256-local-$Edition.txt"
