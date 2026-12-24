$env:GOCACHE="$PSScriptRoot\.cache\go"
$env:GOPATH="$PSScriptRoot\.cache\gopath"
$env:npm_config_cache="$PSScriptRoot\.cache\npm"
if (!(Test-Path "$PSScriptRoot\.cache")) {
  New-Item -ItemType Directory "$PSScriptRoot\.cache" | Out-Null
}
$env:TMP="$PSScriptRoot\.cache"
$env:TEMP=$env:TMP
