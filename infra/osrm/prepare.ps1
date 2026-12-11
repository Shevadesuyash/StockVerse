param(
    [string]$Image = "osrm/osrm-backend:v5.27.1"
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$dataDir = Join-Path $repoRoot "infra\osrm-data"
$pbfPath = Join-Path $dataDir "region.osm.pbf"

if (-not (Test-Path -LiteralPath $pbfPath -PathType Leaf)) {
    throw "Place a small city/district extract at $pbfPath, then rerun this script. Extracts are intentionally not downloaded or committed."
}

New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
docker run --rm -t -v "${dataDir}:/data" $Image osrm-extract -p /opt/car.lua /data/region.osm.pbf
if ($LASTEXITCODE -ne 0) { throw "osrm-extract failed with exit code $LASTEXITCODE" }

docker run --rm -t -v "${dataDir}:/data" $Image osrm-partition /data/region.osrm
if ($LASTEXITCODE -ne 0) { throw "osrm-partition failed with exit code $LASTEXITCODE" }

docker run --rm -t -v "${dataDir}:/data" $Image osrm-customize /data/region.osrm
if ($LASTEXITCODE -ne 0) { throw "osrm-customize failed with exit code $LASTEXITCODE" }

Write-Output "Prepared MLD dataset at infra/osrm-data/region.osrm"
