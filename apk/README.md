# apk/

Release and debug APKs built from `Source-Code/android/` are copied here. Generated artifacts are gitignored (never commit `.apk`, `.aab`, or `.keystore` files).

## Build Jobora APK

```powershell
cd ..\Source-Code
powershell -ExecutionPolicy Bypass -File android\build-apk.ps1
```

Output: `apk/jobora-1.0.0.apk`.

## Install on Device / Emulator

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r .\jobora-1.0.0.apk
```

See [Source-Code/android/INSTALL.md](../Source-Code/android/INSTALL.md) for production HTTPS deployment, release signing, and sideloading instructions.
