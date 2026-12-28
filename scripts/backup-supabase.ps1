[CmdletBinding()]
param(
    [string]$OutputRoot = (Join-Path $env:LOCALAPPDATA "ModernChemistry\SupabaseBackups")
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($env:SUPABASE_DB_URL)) {
    throw "Set SUPABASE_DB_URL for the intended Supabase database connection. Do not paste credentials into this script."
}

$cli = Get-Command supabase -ErrorAction SilentlyContinue
if (-not $cli) { throw "Supabase CLI was not found. Install it and verify with: supabase --version" }

$versionText = (& supabase --version 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0) { throw "Could not read Supabase CLI version: $versionText" }
if ($versionText -notmatch '3\.') {
    throw "This script expects Supabase CLI v3 syntax (--remote). Detected: $versionText"
}

$docker = Get-Command docker -ErrorAction SilentlyContinue
if (-not $docker) { throw "Docker is required by supabase db dump. Start Docker Desktop and retry." }

$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$targetDir = Join-Path $OutputRoot $timestamp
New-Item -ItemType Directory -Path $targetDir -Force | Out-Null

$artifacts = @(
    @{ Name = "roles.sql"; Args = @("--role-only") },
    @{ Name = "schema.sql"; Args = @() },
    @{ Name = "data.sql"; Args = @("--data-only", "--use-copy", "-x", "storage.buckets_vectors", "-x", "storage.vector_indexes", "-x", "storage.buckets_analytics") }
)

try {
    foreach ($artifact in $artifacts) {
        $file = Join-Path $targetDir $artifact.Name
        Write-Host "Creating $($artifact.Name)..."
        $dumpArgs = @("--remote=$env:SUPABASE_DB_URL") + $artifact.Args + @("--file=$file")
        & supabase db dump @dumpArgs
        if ($LASTEXITCODE -ne 0) { throw "Supabase dump failed for $($artifact.Name) (exit $LASTEXITCODE)." }
        if (-not (Test-Path -LiteralPath $file) -or (Get-Item -LiteralPath $file).Length -le 0) {
            throw "Backup artifact is missing or empty: $($artifact.Name)"
        }
    }

    $manifest = [ordered]@{
        created_at_utc = (Get-Date).ToUniversalTime().ToString("o")
        cli_version = $versionText
        database_target = "Supabase remote supplied through SUPABASE_DB_URL"
        artifacts = @(
            Get-ChildItem -LiteralPath $targetDir -Filter "*.sql" | Sort-Object Name | ForEach-Object {
                [ordered]@{
                    file = $_.Name
                    bytes = $_.Length
                    sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash
                }
            }
        )
        note = "Logical dump only. Supabase-managed auth/storage schemas, Storage objects, project settings, Edge Functions, and encryption root keys require separate handling."
    }
    $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $targetDir "manifest.json") -Encoding UTF8
    Write-Host "Backup completed. Keep this directory encrypted and outside Git: $targetDir"
}
catch {
    Write-Error $_
    throw
}
