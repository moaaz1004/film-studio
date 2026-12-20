param([int]$Workers = 2)
$ErrorActionPreference = 'Stop'
$local = Join-Path $env:USERPROFILE 'Documents\ChatGPT\m10'
$depCandidates = @((Join-Path $PSScriptRoot '..\maven-deps'), (Join-Path $local 'maven-deps'))
foreach ($d in $depCandidates) { if (Test-Path -LiteralPath $d) { $env:PYTHONPATH = (Resolve-Path -LiteralPath $d).Path; break } }
$python = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
if (-not (Test-Path -LiteralPath $python)) { $python = 'python' }
$runner = Join-Path $PSScriptRoot 'run_project.py'
Write-Host 'This action starts actual video rendering. No rendering occurs until you explicitly confirm.'
if ((Read-Host 'Type RENDER to start') -cne 'RENDER') { Write-Host 'Cancelled - no render started.'; exit 0 }
& $python $runner doctor
if ($LASTEXITCODE -ne 0) { throw 'Maven Toon doctor failed.' }
do {
  $results = & $python $runner render --workers $Workers --budget 600 2>&1 | Tee-Object -Variable resultsCopy
  $results | ForEach-Object { Write-Host $_ }
  if ($LASTEXITCODE -ne 0) { throw 'Rendering stopped. Resolve the displayed error before resuming.' }
  $complete = ($results -join "`n") -match '\bDONE\b'
} until ($complete)
& $python $runner join
if ($LASTEXITCODE -ne 0) { throw 'Join failed.' }
& $python $runner check
