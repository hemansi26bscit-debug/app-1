<#
.SYNOPSIS
    Builds and signs the Jobora Android APK using installed Android SDK build-tools and JDK.
    No Gradle or internet downloads required.

.DESCRIPTION
    Outputs:
      - Signed APK: ..\..\apk\jobora-1.0.0.apk
    For production signing, set environment variables:
      KEYSTORE_PATH, KEYSTORE_PASS, KEY_ALIAS, KEY_PASS
    If unset, a local gitignored debug keystore (android/jobora-debug.keystore) is created.
#>

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceRoot = Resolve-Path (Join-Path $scriptDir '..')
$repoRoot = Resolve-Path (Join-Path $sourceRoot '..')
$mainDir = Join-Path $scriptDir 'app\src\main'
$buildDir = Join-Path $scriptDir 'build'
$apkOutDir = Join-Path $repoRoot 'apk'
$finalApk = Join-Path $apkOutDir 'jobora-1.0.0.apk'

function Find-Tool([string]$name, [string[]]$candidates) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($c in $candidates) {
        if ($c -and (Test-Path $c)) { return $c }
    }
    return $null
}

$sdkRoot = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { "$env:LOCALAPPDATA\Android\Sdk" }
$jbrBin = 'C:\Program Files\Android\Android Studio\jbr\bin'

$javac = Find-Tool 'javac.exe' @((Join-Path $jbrBin 'javac.exe'))
$keytool = Find-Tool 'keytool.exe' @((Join-Path $jbrBin 'keytool.exe'))
$buildToolsDir = Get-ChildItem (Join-Path $sdkRoot 'build-tools') -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending | Select-Object -First 1
$platformDir = Get-ChildItem (Join-Path $sdkRoot 'platforms') -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending | Select-Object -First 1

if (-not $javac -or -not $keytool) {
    throw "JDK (javac/keytool) not found. Install Android Studio or a JDK and set JAVA_HOME."
}
if (-not $buildToolsDir -or -not $platformDir) {
    throw "Android SDK build-tools/platforms not found under $sdkRoot."
}

$bt = $buildToolsDir.FullName
$aapt2 = Join-Path $bt 'aapt2.exe'
$d8 = Join-Path $bt 'd8.bat'
$zipalign = Join-Path $bt 'zipalign.exe'
$apksigner = Join-Path $bt 'apksigner.bat'
$androidJar = Join-Path $platformDir.FullName 'android.jar'

$env:JAVA_HOME = Split-Path -Parent (Split-Path -Parent $javac)
$env:PATH = "$(Split-Path -Parent $javac);$env:PATH"

Write-Host "Using JDK: $env:JAVA_HOME"
Write-Host "Using SDK: $sdkRoot (build-tools $($buildToolsDir.Name), platform $($platformDir.Name))"

if (Test-Path $buildDir) {
    Remove-Item $buildDir -Recurse -Force
}
$genDir = Join-Path $buildDir 'gen'
$objDir = Join-Path $buildDir 'obj'
$dexDir = Join-Path $buildDir 'dex'
$resZip = Join-Path $buildDir 'compiled-res.zip'
$unsignedApk = Join-Path $buildDir 'jobora-unsigned.apk'
$alignedApk = Join-Path $buildDir 'jobora-aligned.apk'
New-Item -ItemType Directory -Force -Path $genDir, $objDir, $dexDir, $apkOutDir | Out-Null

# 1. Generate crisp Jobora launcher icons (PNG) across densities
Add-Type -AssemblyName System.Drawing
$densities = @{
    'mipmap-mdpi'    = 48
    'mipmap-hdpi'    = 72
    'mipmap-xhdpi'   = 96
    'mipmap-xxhdpi'  = 144
    'mipmap-xxxhdpi' = 192
}
foreach ($entry in $densities.GetEnumerator()) {
    $dir = Join-Path $mainDir "res\$($entry.Key)"
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $size = $entry.Value
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear([System.Drawing.Color]::FromArgb(37, 99, 235)) # #2563eb
    $font = New-Object System.Drawing.Font('Segoe UI', [float]($size * 0.56), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
    $g.DrawString('J', $font, [System.Drawing.Brushes]::White, $rect, $sf)
    $bmp.Save((Join-Path $dir 'ic_launcher.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    $font.Dispose()
    $sf.Dispose()
    $g.Dispose()
    $bmp.Dispose()
}

# 2. Sync latest web assets into assets/www for offline reference
$wwwDir = Join-Path $mainDir 'assets\www'
New-Item -ItemType Directory -Force -Path $wwwDir | Out-Null
Copy-Item (Join-Path $sourceRoot 'public\*') $wwwDir -Recurse -Force

# 3. Compile Android resources with aapt2
Write-Host "Compiling resources..."
& $aapt2 compile --dir (Join-Path $mainDir 'res') -o $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed." }

# 4. Link resources, manifest, and assets
Write-Host "Linking APK..."
& $aapt2 link `
    -o $unsignedApk `
    -I $androidJar `
    --manifest (Join-Path $mainDir 'AndroidManifest.xml') `
    -A (Join-Path $mainDir 'assets') `
    --java $genDir `
    --auto-add-overlay `
    $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed." }

# 5. Compile Java sources
Write-Host "Compiling Java sources..."
$javaFiles = @(
    Get-ChildItem (Join-Path $mainDir 'java') -Filter *.java -Recurse | Select-Object -ExpandProperty FullName
    Get-ChildItem $genDir -Filter *.java -Recurse | Select-Object -ExpandProperty FullName
)
& $javac --release 17 -Xlint:-deprecation -classpath $androidJar -d $objDir $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac compilation failed." }

# 6. Convert bytecode to DEX
Write-Host "Running d8..."
$classFiles = Get-ChildItem $objDir -Filter *.class -Recurse | Select-Object -ExpandProperty FullName
& $d8 --lib $androidJar --min-api 24 --release --output $dexDir $classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed." }

# 7. Package classes.dex into unsigned APK
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($unsignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
$dexEntry = $zip.CreateEntry('classes.dex', [System.IO.Compression.CompressionLevel]::Optimal)
$inStream = [System.IO.File]::OpenRead((Join-Path $dexDir 'classes.dex'))
$outStream = $dexEntry.Open()
$inStream.CopyTo($outStream)
$outStream.Dispose()
$inStream.Dispose()
$zip.Dispose()

# 8. Zipalign APK
Write-Host "Aligning APK..."
& $zipalign -f -p 4 $unsignedApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed." }

# 9. Resolve signing keystore (production env vars or local debug keystore)
$isReleaseSigning = $false
if ($env:KEYSTORE_PATH -and $env:KEYSTORE_PASS -and $env:KEY_ALIAS) {
    $keystore = $env:KEYSTORE_PATH
    $ksPass = $env:KEYSTORE_PASS
    $keyAlias = $env:KEY_ALIAS
    $keyPass = if ($env:KEY_PASS) { $env:KEY_PASS } else { $env:KEYSTORE_PASS }
    $isReleaseSigning = $true
} else {
    $keystore = Join-Path $scriptDir 'jobora-debug.keystore'
    $ksPass = 'android'
    $keyAlias = 'androiddebugkey'
    $keyPass = 'android'
    if (-not (Test-Path $keystore)) {
        Write-Host "Generating local debug keystore (gitignored)..."
        & $keytool -genkeypair -v `
            -keystore $keystore `
            -storepass $ksPass `
            -alias $keyAlias `
            -keypass $keyPass `
            -keyalg RSA `
            -keysize 2048 `
            -validity 10000 `
            -dname "CN=Jobora Debug,O=Jobora,C=IN" | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "keytool failed." }
    }
}

# 10. Sign APK
Write-Host "Signing APK ($(if ($isReleaseSigning) { 'release keystore' } else { 'local debug keystore' }))..."
& $apksigner sign `
    --ks $keystore `
    --ks-pass "pass:$ksPass" `
    --ks-key-alias $keyAlias `
    --key-pass "pass:$keyPass" `
    --v1-signing-enabled true `
    --v2-signing-enabled true `
    --out $finalApk `
    $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed." }

# 11. Verify APK signature
Write-Host "Verifying APK signature..."
& $apksigner verify --verbose $finalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed." }

$sizeBytes = (Get-Item $finalApk).Length
$sizeKb = [math]::Round($sizeBytes / 1KB, 2)
$hash = (Get-FileHash $finalApk -Algorithm SHA256).Hash
Write-Host ""
Write-Host "BUILD SUCCEEDED: $finalApk" -ForegroundColor Green
Write-Host "Size:   $sizeKb KB ($sizeBytes bytes)"
Write-Host "SHA256: $hash"
