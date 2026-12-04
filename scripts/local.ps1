param([ValidateSet('emulators', 'seed', 'dev', 'check')][string]$Task = 'dev')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$portableRoot = Join-Path (Split-Path $projectRoot -Parent) '.tools'
$portableNode = Join-Path $portableRoot 'node24/node.exe'
$portableNpm = Join-Path $portableRoot 'package/bin/npm-cli.js'
if ((Test-Path -LiteralPath $portableNode) -and (Test-Path -LiteralPath $portableNpm)) {
  $env:PATH = (Split-Path $portableNode -Parent) + ';' + (Join-Path $portableRoot 'package/bin') + ';' + $env:PATH
  $nodeBinary = $portableNode
  $npmCli = $portableNpm
} else {
  $nodeBinary = (Get-Command node -ErrorAction Stop).Source
  $npmCommand = (Get-Command npm.cmd -ErrorAction Stop).Source
  $npmCli = Join-Path (Split-Path $npmCommand -Parent) 'node_modules/npm/bin/npm-cli.js'
}
$portableJava = Join-Path $portableRoot 'java'
if (Test-Path -LiteralPath $portableJava) {
  $javaRuntime = Get-ChildItem -LiteralPath $portableJava -Directory | Select-Object -First 1
  $env:JAVA_HOME = $javaRuntime.FullName
  $env:PATH = (Join-Path $javaRuntime.FullName 'bin') + ';' + $env:PATH
}
Remove-Item Env:DEBUG -ErrorAction SilentlyContinue
switch ($Task) {
  'emulators' {
    if (Test-Path -LiteralPath '.emulator-data/firebase-export-metadata.json') { & $nodeBinary $npmCli run emulators }
    else { & $nodeBinary $npmCli run emulators:fresh }
  }
  'seed' { & $nodeBinary $npmCli run seed:local }
  'dev' { & $nodeBinary $npmCli run dev }
  'check' { & $nodeBinary $npmCli run check:gemini }
}
exit $LASTEXITCODE
