# Installation du bot Flair sur Windows. À lancer dans PowerShell, depuis le dossier bot :
#   powershell -ExecutionPolicy Bypass -File .\install.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "1/5 Vérification de Node.js et Git..." -ForegroundColor Cyan
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
  Write-Host "Node.js installé. FERME PowerShell, rouvre-le et relance ce script." -ForegroundColor Yellow
  exit 0
}
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
}

Write-Host "2/5 Installation des dépendances (une minute)..." -ForegroundColor Cyan
Push-Location ..
npm install --no-audit --no-fund
Pop-Location

Write-Host "3/5 Connexion du bot à ton compte Flair..." -ForegroundColor Cyan
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
$envText = Get-Content .env -Raw
$hasLogin = $envText -match '(?m)^FLAIR_EMAIL=\S+' -and $envText -match '(?m)^FLAIR_PASSWORD=\S+'
$hasKey = $envText -match '(?m)^SUPABASE_SERVICE_ROLE_KEY=\S+'
if (-not $hasLogin -and -not $hasKey) {
  Write-Host "Le bot se connecte avec le même e-mail et mot de passe que sur le site Flair."
  $email = Read-Host "Ton e-mail Flair"
  $sec = Read-Host "Ton mot de passe Flair (il ne s'affiche pas, c'est normal)" -AsSecureString
  $pw = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
  $q = if ($pw.Contains("'")) { '"' } else { "'" }
  $lines = Get-Content .env | ForEach-Object {
    if ($_ -match '^FLAIR_EMAIL=') { "FLAIR_EMAIL=$email" }
    elseif ($_ -match '^FLAIR_PASSWORD=') { "FLAIR_PASSWORD=$q$pw$q" }
    else { $_ }
  }
  if (-not ($lines -match '^FLAIR_EMAIL=')) { $lines += "FLAIR_EMAIL=$email"; $lines += "FLAIR_PASSWORD=$q$pw$q" }
  [IO.File]::WriteAllLines("$PSScriptRoot\.env", $lines)
}

Write-Host "4/5 IA locale (facultatif)..." -ForegroundColor Cyan
if (Get-Command ollama -ErrorAction SilentlyContinue) {
  [Environment]::SetEnvironmentVariable("OLLAMA_MAX_LOADED_MODELS", "1", "User")
  [Environment]::SetEnvironmentVariable("OLLAMA_NUM_PARALLEL", "1", "User")
  ollama pull qwen2.5:3b
} else {
  Write-Host "Ollama n'est pas installé : l'IA restera hors ligne (la collecte marche quand même)." -ForegroundColor Yellow
  Write-Host "Pour l'ajouter plus tard : winget install Ollama.Ollama puis relance ce script."
}

Write-Host "5/5 Démarrage automatique à l'ouverture de session..." -ForegroundColor Cyan
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSScriptRoot\run.ps1`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName "FlairBot" -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null

Write-Host ""
Write-Host "Diagnostic :" -ForegroundColor Cyan
npx tsx src/doctor.ts
Write-Host ""
Write-Host "Pour démarrer maintenant : Start-ScheduledTask FlairBot" -ForegroundColor Green
Write-Host "Le site affichera « Bot en ligne » en moins d'une minute."
