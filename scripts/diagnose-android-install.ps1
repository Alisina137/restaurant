[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$Apk,
 [switch]$Install
)
$ErrorActionPreference = 'Stop'
$path = (Resolve-Path -LiteralPath $Apk).Path
if ([IO.Path]::GetExtension($path) -ne '.apk') { throw 'Select an APK file, not an archive.' }
$adbCommand = Get-Command adb.exe -ErrorAction SilentlyContinue
if ($adbCommand) { $adb = $adbCommand.Source } else {
 $candidates = @()
 if ($env:ANDROID_HOME) { $candidates += (Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe') }
 if ($env:ANDROID_SDK_ROOT) { $candidates += (Join-Path $env:ANDROID_SDK_ROOT 'platform-tools\adb.exe') }
 $candidates += (Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe')
 $adb = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if (!$adb) { throw 'ADB not found. Install official Android Platform Tools and add their folder to PATH.' }
Write-Host ('APK bytes: ' + (Get-Item -LiteralPath $path).Length)
Write-Host ('APK SHA256: ' + (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($path)
try {
 if (!$zip.GetEntry('AndroidManifest.xml')) { throw 'Invalid APK: AndroidManifest.xml is missing.' }
 $abis = @($zip.Entries | ForEach-Object { if ($_.FullName -match '^lib/([^/]+)/[^/]+\.so$') { $Matches[1] } } | Sort-Object -Unique)
 Write-Host ('APK native ABIs: ' + ($abis -join ', '))
} finally { $zip.Dispose() }
$deviceRows = @(& $adb devices | Where-Object { $_ -match '^\S+\s+device$' })
if ($deviceRows.Count -ne 1) { throw 'Connect exactly one authorized Android device; accept USB debugging on the phone.' }
$serial = ($deviceRows[0] -split '\s+')[0]
Write-Host ('Android version: ' + (& $adb -s $serial shell getprop ro.build.version.release))
Write-Host ('Android SDK: ' + (& $adb -s $serial shell getprop ro.build.version.sdk))
Write-Host ('Device ABIs: ' + (& $adb -s $serial shell getprop ro.product.cpu.abilist))
$installed = & $adb -s $serial shell pm list packages com.dineflow.waiter
Write-Host ('Existing DineFlow package: ' + [bool]($installed -match 'package:com\.dineflow\.waiter$'))
if (!$Install) { Write-Host 'Read-only diagnosis complete. Use -Install to attempt a data-preserving installation.'; exit 0 }
# Never uninstall, downgrade, clear data, disable protection, or force a bypass.
& $adb -s $serial install -r $path
$code = $LASTEXITCODE
if ($code -ne 0) { Write-Host 'Installation failed. Preserve the exact INSTALL_FAILED_* error above.' }
exit $code
