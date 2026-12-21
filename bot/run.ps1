# Lance le bot et le relance s'il s'arrête (commandes « Redémarrer » et « Mettre à jour » du site).
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
$env:OLLAMA_MAX_LOADED_MODELS = "1"
$env:OLLAMA_NUM_PARALLEL = "1"
New-Item -ItemType Directory -Force -Path "$PSScriptRoot\logs" | Out-Null
while ($true) {
  $log = "$PSScriptRoot\logs\bot-$(Get-Date -Format yyyy-MM-dd).log"
  npx tsx src/index.ts *>> $log
  Add-Content $log "[$(Get-Date -Format HH:mm:ss)] Le bot s'est arrete, relance dans 10 s"
  Start-Sleep -Seconds 10
  # garder 14 jours de journaux
  Get-ChildItem "$PSScriptRoot\logs\*.log" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-14) } | Remove-Item
}
