param([Parameter(Mandatory=$true)][ValidateSet('before','after','frontend')][string]$Suite)
$ErrorActionPreference = 'Continue'
$Host.UI.RawUI.WindowTitle = "TEST EVIDENCE 30 OCT - $($Suite.ToUpper()) - REAL EXECUTION"
Clear-Host
& 'D:/MyCode/MyProject/COMP3888_TU10_03_PNR316_P27/backend/.venv/Scripts/python.exe' (Join-Path $PSScriptRoot 'run_terminal_evidence.py') $Suite
