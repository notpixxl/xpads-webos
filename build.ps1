# Fabrique l'ipk webOS a partir du dossier app/ (PowerShell 7, sans outil LG).
# Usage : pwsh ./build.ps1        -> dist/org.homebrew.xpad_<version>_all.ipk
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$app = Join-Path $root 'app'
$info = Get-Content (Join-Path $app 'appinfo.json') -Raw | ConvertFrom-Json
$id = $info.id
$version = $info.version

$build = Join-Path $root 'build'
$dist = Join-Path $root 'dist'
if (Test-Path $build) { Remove-Item $build -Recurse -Force }
New-Item -ItemType Directory -Force $dist | Out-Null
$appDst = Join-Path $build "data/usr/palm/applications/$id"
$pkgDst = Join-Path $build "data/usr/palm/packages/$id"
New-Item -ItemType Directory -Force $appDst, $pkgDst, (Join-Path $build 'control') | Out-Null

Copy-Item (Join-Path $app '*') $appDst -Recurse

# Les scripts s'executent sur la tele : fins de ligne Unix obligatoires.
$utf8 = [System.Text.UTF8Encoding]::new($false)
Get-ChildItem $appDst -Recurse -File -Include *.sh, *.py, *.js, *.css, *.html, *.json | ForEach-Object {
    $text = [System.IO.File]::ReadAllText($_.FullName) -replace "`r`n", "`n"
    [System.IO.File]::WriteAllText($_.FullName, $text, $utf8)
}

$package = [ordered]@{
    app = $id; id = $id; loc_name = $info.title; package_format_version = 2
    vendor = $info.vendor; version = $version; title = $info.title
} | ConvertTo-Json
[System.IO.File]::WriteAllText((Join-Path $pkgDst 'packageinfo.json'), ($package -replace "`r`n", "`n") + "`n", $utf8)

$size = [math]::Ceiling(((Get-ChildItem (Join-Path $build 'data') -Recurse -File | Measure-Object Length -Sum).Sum) / 1024)
$control = @(
    "Package: $id"
    "Version: $version"
    'Section: misc'
    'Priority: optional'
    'Architecture: all'
    "Installed-Size: $size"
    'Maintainer: N/A <nobody@example.com>'
    "Description: $($info.title)"
    'webOS-Package-Format-Version: 2'
    'webOS-Packager-Version: 1.0.0'
    ''
) -join "`n"
[System.IO.File]::WriteAllText((Join-Path $build 'control/control'), $control, $utf8)
[System.IO.File]::WriteAllText((Join-Path $build 'debian-binary'), "2.0`n", $utf8)

$tar = Join-Path $env:SystemRoot 'System32/tar.exe'
& $tar -czf (Join-Path $build 'control.tar.gz') --uid 0 --gid 0 --uname root --gname root -C (Join-Path $build 'control') ./control
if ($LASTEXITCODE) { throw 'tar control a echoue' }
& $tar -czf (Join-Path $build 'data.tar.gz') --uid 0 --gid 0 --uname root --gname root -C (Join-Path $build 'data') ./usr
if ($LASTEXITCODE) { throw 'tar data a echoue' }

# Un ipk est une archive "ar" : en-tete global puis, par membre, un en-tete de
# 60 octets (nom, date, uid, gid, mode, taille) et les donnees alignees sur 2 octets.
$ipk = Join-Path $dist "${id}_${version}_all.ipk"
$out = [System.IO.File]::Create($ipk)
try {
    $ascii = [System.Text.Encoding]::ASCII
    $magic = $ascii.GetBytes("!<arch>`n")
    $out.Write($magic, 0, $magic.Length)
    $mtime = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    foreach ($name in 'debian-binary', 'control.tar.gz', 'data.tar.gz') {
        $bytes = [System.IO.File]::ReadAllBytes((Join-Path $build $name))
        $header = '{0,-16}{1,-12}{2,-6}{3,-6}{4,-8}{5,-10}' -f $name, $mtime, 0, 0, '100644', $bytes.Length
        $h = $ascii.GetBytes($header + [char]0x60 + "`n")
        if ($h.Length -ne 60) { throw "en-tete ar invalide pour $name" }
        $out.Write($h, 0, 60)
        $out.Write($bytes, 0, $bytes.Length)
        if ($bytes.Length % 2) { $out.WriteByte(10) }
    }
} finally { $out.Dispose() }

"{0}  ({1:N0} octets)" -f $ipk, (Get-Item $ipk).Length
