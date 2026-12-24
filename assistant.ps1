$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
. .\env.ps1
$env:OLLAMA_HOST='127.0.0.1:11453'
$env:OLLAMA_MODELS="$PSScriptRoot\.cache\models"
$env:OLLAMA_NO_CLOUD='1'
$env:OLLAMA_KEEP_ALIVE='2m'
ollama serve
