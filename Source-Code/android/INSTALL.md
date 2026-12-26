# Jobora Android APK — Build & Installation Guide

## Build Output

- Package ID: `com.jobora.app`
- Version: `1.0.0` (`versionCode: 1`)
- Min SDK: `24` (Android 7.0)
- Target SDK: `36` (Android 16)
- Output APK: `apk/jobora-1.0.0.apk`

## Rebuild the APK

From `Source-Code/`:

```powershell
powershell -ExecutionPolicy Bypass -File android\build-apk.ps1
```

### Production Release Signing (Required for Play Store / Public Distribution)

Generate a private release keystore (store it safely **outside** Git):

```powershell
keytool -genkeypair -v -keystore C:\keys\jobora-release.jks -alias jobora -keyalg RSA -keysize 2048 -validity 10000
```

Then build with environment variables:

```powershell
$env:KEYSTORE_PATH = "C:\keys\jobora-release.jks"
$env:KEYSTORE_PASS = "<your-keystore-password>"
$env:KEY_ALIAS     = "jobora"
$env:KEY_PASS      = "<your-key-password>"
powershell -ExecutionPolicy Bypass -File android\build-apk.ps1
```

## Installation Instructions

### Option 1: Install via ADB (USB Debugging or Emulator)

1. Enable **Developer options** and **USB debugging** on your Android phone (or start an Android Emulator).
2. Connect via USB and confirm the device appears:
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
   ```
3. Install the APK:
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r apk\jobora-1.0.0.apk
   ```

### Option 2: Direct Sideload on an Android Phone

1. Copy `apk/jobora-1.0.0.apk` to your phone (USB, Google Drive, or email).
2. Tap the APK file on your phone.
3. If prompted, allow **Install unknown apps** for your file manager/browser.
4. Tap **Install**, then open **Jobora**.

## Connecting to the Jobora Backend

1. **Production (Recommended)**:
   - Deploy `Source-Code/` behind HTTPS with a valid TLS certificate and `NODE_ENV=production`, a strong 32+ char `JWT_SECRET`, persistent `DB_PATH`, and `DEV_EXPOSE_RESET_TOKEN=false`.
   - Open the **Jobora** app on Android, enter your `https://...` URL, and tap **Connect to Jobora**.
2. **Android Emulator (Local Testing)**:
   - Start the backend on your PC: `cd Source-Code; node src/server.js`
   - In the app setup screen, tap **Use Android Emulator (`http://10.0.2.2:3000`)** and tap **Connect to Jobora**.
   - Note: `network_security_config.xml` enforces HTTPS globally and permits cleartext HTTP **only** for `10.0.2.2`, `127.0.0.1`, and `localhost`.
