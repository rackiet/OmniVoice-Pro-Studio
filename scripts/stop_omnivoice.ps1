$ErrorActionPreference = 'Stop'
$omniProject = Split-Path -Parent $PSScriptRoot
$omniPython = Join-Path $omniProject '.venv\Scripts\python.exe'
$omniSession = (Get-Process -Id $PID).SessionId
$omniDirectPattern = '^"?' + [regex]::Escape($omniPython) + '"?\s+-m\s+omnivoice\.cli\.(demo|infer)(\s|$)'
$omniModulePattern = '^(?:"[^"]+"|\S+)\s+-m\s+omnivoice\.cli\.(demo|infer)(\s|$)'

function Get-OmniVoiceProcesses {
    $omniProcesses = @(Get-CimInstance Win32_Process -Filter "Name = 'python.exe'" | Where-Object {
        $_.SessionId -eq $omniSession
    })
    $omniFound = @{}
    foreach ($omniProcess in $omniProcesses) {
        if ($omniProcess.CommandLine -match $omniDirectPattern -or
            ($omniProcess.ExecutablePath -eq $omniPython -and $omniProcess.CommandLine -match $omniModulePattern)) {
            $omniFound[[string]$omniProcess.ProcessId] = [pscustomobject]@{ Process = $omniProcess; Depth = 0 }
        }
    }
    do {
        $omniAdded = $false
        foreach ($omniProcess in $omniProcesses) {
            $omniParent = $omniFound[[string]$omniProcess.ParentProcessId]
            if (-not $omniFound.ContainsKey([string]$omniProcess.ProcessId) -and $null -ne $omniParent -and
                $omniProcess.CommandLine -match $omniModulePattern -and
                $omniProcess.CreationDate -ge $omniParent.Process.CreationDate) {
                $omniFound[[string]$omniProcess.ProcessId] = [pscustomobject]@{
                    Process = $omniProcess; Depth = $omniParent.Depth + 1
                }
                $omniAdded = $true
            }
        }
    } while ($omniAdded)
    $omniFound.Values | Sort-Object @{ Expression = 'Depth'; Descending = $true }, @{ Expression = { $_.Process.CreationDate }; Descending = $true }
}

try {
    $omniTargets = @(Get-OmniVoiceProcesses)
    if ($omniTargets.Count -eq 0) {
        Write-Host 'OmniVoice dari proyek ini sudah berhenti.'
        exit 0
    }

    foreach ($omniTarget in $omniTargets) {
        $omniOriginal = $omniTarget.Process
        $omniCurrent = Get-CimInstance Win32_Process -Filter "ProcessId = $($omniOriginal.ProcessId)"
        if ($null -eq $omniCurrent) { continue }
        if ($omniCurrent.CreationDate -ne $omniOriginal.CreationDate -or
            $omniCurrent.SessionId -ne $omniSession -or
            $omniCurrent.ExecutablePath -ne $omniOriginal.ExecutablePath -or
            $omniCurrent.CommandLine -ne $omniOriginal.CommandLine -or
            $omniCurrent.ParentProcessId -ne $omniOriginal.ParentProcessId) {
            throw "Identitas proses $($omniOriginal.ProcessId) berubah; proses tersebut tidak dihentikan."
        }
        try {
            Stop-Process -Id $omniCurrent.ProcessId -ErrorAction Stop
        } catch {
            if (Get-CimInstance Win32_Process -Filter "ProcessId = $($omniOriginal.ProcessId)") { throw }
        }
        Wait-Process -Id $omniOriginal.ProcessId -Timeout 5 -ErrorAction SilentlyContinue
    }

    if (@(Get-OmniVoiceProcesses).Count -gt 0) {
        throw 'Masih ada proses OmniVoice yang berjalan. Coba Ctrl+C di terminal START.'
    }
    Write-Host 'OmniVoice sudah dihentikan. File model dan hasil audio tetap tersimpan.'
    exit 0
} catch {
    Write-Host "Gagal menghentikan OmniVoice: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
