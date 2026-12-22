# One-time administrator setup for Gulf countries. No Google or Overpass requests.
$ErrorActionPreference = "Stop"
$repo = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$dataset = Join-Path $repo "backend/datasets"
New-Item -ItemType Directory -Path $dataset -Force | Out-Null
$extract = Join-Path $dataset "gcc-states-latest.osm.pbf"
$contacts = Join-Path $dataset "gcc-contacts.ndjson"
if (!(Test-Path $extract)) {
    Write-Host "Downloading GCC OpenStreetMap extract (hundreds of MB)..."
    & curl.exe --fail --location --retry 2 --output "$extract.partial" "https://download.geofabrik.de/asia/gcc-states-latest.osm.pbf"
    if ($LASTEXITCODE -ne 0) { throw "OSM download failed." }
    Move-Item -Path "$extract.partial" -Destination $extract
}
Write-Host "Installing the local PBF reader..."
& py -m pip install osmium
if ($LASTEXITCODE -ne 0) { throw "Python osmium installation failed. Install a supported Python version first." }
Write-Host "Extracting explicitly tagged WhatsApp business contacts..."
& py (Join-Path $PSScriptRoot "extractOsmContacts.py") $extract $contacts
if ($LASTEXITCODE -ne 0) { throw "OSM extraction failed." }
$secureUri = Read-Host "Enter MongoDB Atlas Connection URI for the existing Lead Finder database" -AsSecureString
$env:SEED_MONGO_URI = [System.Net.NetworkCredential]::new("", $secureUri).Password
try {
    & node (Join-Path $PSScriptRoot "importOsmContacts.js") gcc $contacts
    if ($LASTEXITCODE -ne 0) { throw "Catalog import failed." }
} finally {
    Remove-Item Env:SEED_MONGO_URI -ErrorAction SilentlyContinue
    $secureUri.Dispose()
}
Write-Host "Free catalog setup completed. Open Search Leads and query the imported catalog."
