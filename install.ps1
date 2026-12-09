# Sigma Labs Pro Tools installer. Run the installer from your receipt email, or paste this in PowerShell:
#     irm https://aaronstools.dev/install.ps1 | iex
# It downloads the toolkit with your license key, installs Python if this PC has none, activates the key on this PC and
# keeps the toolkit up to date by itself (a daily check, no window). Everything goes in %LOCALAPPDATA%\SigmaLabsProTools.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$Api = "https://aaronfrost-signup.aaronmichaelfrost.workers.dev"
$Home2 = if ($env:SLPT_HOME) { $env:SLPT_HOME } else { Join-Path $env:LOCALAPPDATA "SigmaLabsProTools" }
function Say([string]$t, [string]$c = "Gray") { Write-Host "  $t" -ForegroundColor $c }
function Find-Python {
  $probe = "import sys; print(sys.executable if sys.version_info >= (3, 10) else '')"
  foreach ($cmd in @("py", "python")) {
    try {
      $out = if ($cmd -eq "py") { & py -3 -c $probe 2>$null } else { & python -c $probe 2>$null }
      if ($LASTEXITCODE -eq 0 -and "$out".Trim()) { return "$out".Trim() }
    } catch {}
  }
  return $null
}

Write-Host ""
Say "Sigma Labs Pro Tools" "Red"
Write-Host ""
$key = $env:SLPT_KEY
if (-not $key) { $key = Read-Host "  Your license key (from your receipt email)" }
$key = "$key".Trim()

$py = Find-Python
if (-not $py) {
  Say "Installing Python (one time)..."
  winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements | Out-Null
  $env:Path = [Environment]::GetEnvironmentVariable("Path", "User") + ";" + [Environment]::GetEnvironmentVariable("Path", "Machine")
  $py = Find-Python
  if (-not $py) { Say "Python didn't install. Get it from python.org, then run this again." "Red"; return }
}

Say "Downloading the toolkit..."
New-Item -ItemType Directory -Force -Path $Home2 | Out-Null
$zip = Join-Path $env:TEMP "slpt-kit.zip"
try {
  Invoke-WebRequest -Uri "$Api/pkg" -Method Post -ContentType "application/json" -Body (@{ key = $key } | ConvertTo-Json -Compress) -OutFile $zip -UseBasicParsing
} catch {
  Say "That key didn't work. Copy it again from your receipt email." "Red"; return
}
$kit = Join-Path $Home2 "kit"
$new = Join-Path $Home2 "kit.new"
if (Test-Path $new) { Remove-Item -Recurse -Force $new }
Expand-Archive -Path $zip -DestinationPath $new -Force
if (Test-Path $kit) { Remove-Item -Recurse -Force $kit }
Rename-Item $new "kit"
Remove-Item $zip -Force
Set-Content -Path "$Home2\key.txt" -Value $key -Encoding ASCII
Set-Content -Path "$Home2\python.txt" -Value $py -Encoding ASCII

Say "Activating this PC..."
$status = & $py "$kit\gdt_license.py" status 2>&1
if ("$status" -notmatch "Owner pass") {
  & $py "$kit\gdt_license.py" activate $key
  if ($LASTEXITCODE -ne 0) { return }
}

# updates: a daily check with no window (wscript runs PowerShell hidden)
Copy-Item "$kit\install\update.ps1" "$Home2\update.ps1" -Force
$vbs = 'CreateObject("WScript.Shell").Run "powershell -NoProfile -ExecutionPolicy Bypass -File ""' + "$Home2\update.ps1" + '""", 0, False'
Set-Content -Path "$Home2\update.vbs" -Value $vbs -Encoding ASCII
if (-not $env:SLPT_NO_TASK) {
  schtasks /create /tn "Sigma Labs Pro Tools update" /tr "wscript.exe `"$Home2\update.vbs`"" /sc daily /st 12:00 /f | Out-Null
}

Write-Host ""
Say "Done. The toolkit is in $kit" "Green"
Say "Start with README.md there. It updates itself every day."
Write-Host ""
