$ErrorActionPreference = 'Stop'
$omniProject = Split-Path -Parent $PSScriptRoot
$omniPython = Join-Path $omniProject '.venv\Scripts\python.exe'
$omniCheckScript = Join-Path $PSScriptRoot 'check_hardware.py'
$omniSession = (Get-Process -Id $PID).SessionId
$omniPattern = '^"?' + [regex]::Escape($omniPython) + '"?\s+-m\s+omnivoice\.cli\.(demo|infer)(\s|$)'
$omniMutex = $null
$omniOwnsMutex = $false
$omniExit = 0
$omniTranscriptStarted = $false
$omniLog = Join-Path $omniProject 'logs\START.log'
$omniPort = if ($env:OMNIVOICE_PORT -and $env:OMNIVOICE_PORT.Trim()) { [int]$env:OMNIVOICE_PORT.Trim() } else { 7860 }
$omniLang = if ($env:OMNIVOICE_LANG -and $env:OMNIVOICE_LANG.Trim()) { $env:OMNIVOICE_LANG.Trim() } else { 'Auto' }

function Invoke-OmniProcess {
    param([string]$File, [string[]]$Arguments)
    if (-not (Test-Path -LiteralPath $File -PathType Leaf)) {
        throw "Executable not found: $File"
    }
    $omniPreviousPreference = $ErrorActionPreference
    try {
        # Native stderr can contain progress and warnings, not just failures.
        # Send both streams through the host so the transcript records them.
        $ErrorActionPreference = 'Continue'
        & $File @Arguments 2>&1 | ForEach-Object { Write-Host $_.ToString() }
        return $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $omniPreviousPreference
    }
}

function Invoke-OmniCommand {
    param([string]$File, [string[]]$Arguments, [string]$Failure)
    $omniCommandExit = Invoke-OmniProcess -File $File -Arguments $Arguments
    if ($omniCommandExit -ne 0) {
        throw "$Failure (exit code: $omniCommandExit)."
    }
}

try {
    Set-Location -LiteralPath $omniProject
    $env:PYTHONUTF8 = '1'
    $env:PYTHONUNBUFFERED = '1'
    if (-not (Test-Path -LiteralPath (Join-Path $omniProject 'pyproject.toml'))) {
        throw 'Incomplete project directory. Keep START.bat and the scripts folder inside the OmniVoice root directory.'
    }

    # One launcher per project and Windows session, including during installation.
    $omniHasher = [System.Security.Cryptography.SHA256]::Create()
    try {
        $omniHash = [BitConverter]::ToString($omniHasher.ComputeHash(
            [Text.Encoding]::UTF8.GetBytes($omniProject.ToLowerInvariant())
        )).Replace('-', '')
    } finally {
        $omniHasher.Dispose()
    }
    $omniMutex = New-Object System.Threading.Mutex($false, "Local\OmniVoice_$omniHash")
    try {
        $omniOwnsMutex = $omniMutex.WaitOne(0)
    } catch [System.Threading.AbandonedMutexException] {
        $omniOwnsMutex = $true
    }
    if (-not $omniOwnsMutex) {
        Write-Host 'OmniVoice Studio is already starting or running. Please use the existing START window.'
        return
    }

    New-Item -ItemType Directory -Path (Split-Path -Parent $omniLog) -Force | Out-Null
    Start-Transcript -LiteralPath $omniLog -Force | Out-Null
    $omniTranscriptStarted = $true

    $omniExisting = @(Get-CimInstance Win32_Process -Filter "Name = 'python.exe'" | Where-Object {
        $_.SessionId -eq $omniSession -and $_.CommandLine -match $omniPattern
    })
    if ($omniExisting.Count -gt 0) {
        Write-Host 'OmniVoice Studio from this folder is already running. Run STOP.bat before starting a new session.'
        return
    }
    $omniListeners = @(Get-NetTCPConnection -LocalPort $omniPort -State Listen -ErrorAction SilentlyContinue)
    if ($omniListeners.Count -gt 0) {
        throw "Port $omniPort is already in use. Close the application using port $omniPort or set OMNIVOICE_PORT."
    }

    Write-Host '=== OmniVoice Studio v1.0.0 (by rackiet) ===' -ForegroundColor Yellow
    Write-Host "Session log: $omniLog"
    Write-Host 'First launch requires internet access to download Python, dependencies, and model weights.'
    Write-Host 'Your browser will open automatically once ready. Keep this window open while using Studio.'
    Write-Host ''

    if ($env:OMNIVOICE_SKIP_SYNC -and $env:OMNIVOICE_SKIP_SYNC.Trim() -eq '1' -and (Test-Path -LiteralPath $omniPython -PathType Leaf)) {
        Write-Host '[1/3] Using existing .venv Python environment (OMNIVOICE_SKIP_SYNC=1)...'
    } else {
        $omniUv = Get-Command uv -CommandType Application -ErrorAction SilentlyContinue
        if ($omniUv) {
            $omniUvFile = $omniUv.Source
            $omniUvPrefix = @()
        } else {
            $omniBootstrap = Get-Command py -CommandType Application -ErrorAction SilentlyContinue
            $omniBootstrapPrefix = @('-3')
            if (-not $omniBootstrap) {
                $omniBootstrap = Get-Command python -CommandType Application -ErrorAction SilentlyContinue
                $omniBootstrapPrefix = @()
            }
            if (-not $omniBootstrap) {
                throw 'Python was not found. Install Python for Windows or uv, then run START.bat again.'
            }
            $omniUvFile = $omniBootstrap.Source
            Invoke-OmniCommand -File $omniUvFile -Arguments ($omniBootstrapPrefix + @('--version')) -Failure 'Python failed to run'

            $omniUvAvailable = $false
            try {
                & $omniUvFile @omniBootstrapPrefix -m uv --version *> $null
                $omniUvAvailable = $LASTEXITCODE -eq 0
            } catch {
                $omniUvAvailable = $false
            }
            if (-not $omniUvAvailable) {
                Write-Host '[1/3] Installing uv Python environment manager...'
                Invoke-OmniCommand -File $omniUvFile -Arguments ($omniBootstrapPrefix + @('-m', 'pip', 'install', '--user', 'uv')) -Failure 'Failed to install uv'
            }
            $omniUvPrefix = $omniBootstrapPrefix + @('-m', 'uv')
        }

        Write-Host '[1/3] Preparing Python 3.11 and project dependencies...'
        # uv downloads Python when needed and reuses installed packages on later starts.
        Invoke-OmniCommand -File $omniUvFile -Arguments ($omniUvPrefix + @('sync', '--python', '3.11')) -Failure 'Environment setup failed. Check your internet connection and run START.bat again'
    }

    Write-Host '[2/3] Detecting compute hardware (CUDA / ROCm / XPU / MPS / CPU)...'
    Invoke-OmniCommand -File $omniPython -Arguments @($omniCheckScript) -Failure 'Hardware or dependency check failed'

    if ($env:OMNIVOICE_DRY_RUN -and $env:OMNIVOICE_DRY_RUN.Trim() -eq '1') {
        Write-Host '[Dry Run] Environment and hardware checks passed (OMNIVOICE_DRY_RUN=1).'
    } else {
        Write-Host '[3/3] Loading model and launching OmniVoice Studio...'
        Write-Host "Studio URL: http://127.0.0.1:$omniPort"
        Write-Host "Initial language: $omniLang (600+ languages supported; set OMNIVOICE_LANG=id/en/ja/... to customize)"
        Write-Host 'Voice Clone supports saved Voice Library (.pt) profiles and Smart Auto-Transcribe.'
        Write-Host 'To stop: run STOP.bat or press Ctrl+C in this window.'
        Write-Host ''
        $omniModelExit = Invoke-OmniProcess -File $omniPython -Arguments @('-m', 'omnivoice.cli.demo', '--ip', '127.0.0.1', '--port', ([string]$omniPort), '--no-asr', '--language', $omniLang, '--inbrowser')
        if ($omniModelExit -notin @(0, -1, -1073741510, 130)) {
            throw "OmniVoice Studio exited with code $omniModelExit. Check the log messages above."
        }
        Write-Host 'OmniVoice Studio stopped.'
    }
} catch {
    Write-Host ''
    Write-Host ('Error: ' + $_.Exception.Message) -ForegroundColor Red
    if ($omniTranscriptStarted) {
        Write-Host "Details saved to: $omniLog"
    }
    $omniExit = 1
} finally {
    if ($omniTranscriptStarted) { Stop-Transcript | Out-Null }
    if ($omniOwnsMutex) { $omniMutex.ReleaseMutex() }
    if ($null -ne $omniMutex) { $omniMutex.Dispose() }
}
exit $omniExit
