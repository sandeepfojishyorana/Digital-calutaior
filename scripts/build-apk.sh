#!/bin/bash
set -euo pipefail

echo "=== Building Digital Calculator Pro Android Package (com.digitalcalculatorpro.app) ==="

export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
export PATH="$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools"
if [ -d "/usr/lib/jvm/java-17-openjdk-amd64" ]; then
  export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}"
fi

# Verify Java & Gradle prerequisites before touching existing APK
if ! command -v java >/dev/null 2>&1; then
  echo "ERROR: Java JDK 17 is not installed in this environment." >&2
  exit 1
fi
if [ ! -d "$ANDROID_HOME" ]; then
  echo "ERROR: ANDROID_HOME ($ANDROID_HOME) not found. Set ANDROID_HOME to your Android SDK path." >&2
  exit 1
fi

# 1. Build Vite web app
echo "1. Building Vite production web app..."
npm run build

# 2. Sync Capacitor
echo "2. Syncing Capacitor Android assets..."
npx cap sync android
rm -rf android/app/src/main/assets/public/Digital-Calculator.apk android/app/src/main/assets/public/assets/aistudio

# 3. Assemble Android Debug APK (and Release APK/AAB only if keystore.properties or env vars are configured)
echo "3. Running Gradle assembleDebug..."
cd android
chmod +x gradlew
./gradlew assembleDebug --stacktrace

DEBUG_APK="app/build/outputs/apk/debug/app-debug.apk"
if [ ! -f "$DEBUG_APK" ]; then
  echo "ERROR: Debug APK not generated. Keeping existing public/Digital-Calculator.apk untouched." >&2
  exit 1
fi

RELEASE_BUILT=false
if [ "${BUILD_RELEASE:-false}" = "true" ]; then
  if [ -f "keystore.properties" ] || { [ -n "${KEYSTORE_PATH:-}" ] && [ -n "${KEYSTORE_PASSWORD:-}" ] && [ -n "${KEY_ALIAS:-}" ] && [ -n "${KEY_PASSWORD:-}" ]; }; then
    echo "4. Building signed Release APK and Play Store AAB..."
    ./gradlew assembleRelease bundleRelease --stacktrace
    RELEASE_BUILT=true
  else
    echo "ERROR: BUILD_RELEASE=true requires android/keystore.properties or KEYSTORE_* env vars. Never use debug key for release." >&2
    exit 1
  fi
fi
cd ..

# 4. Publish new APK only after successful build
echo "5. Publishing APK atomically to public/Digital-Calculator.apk..."
mkdir -p public
if [ "$RELEASE_BUILT" = "true" ] && [ -f "android/app/build/outputs/apk/release/app-release.apk" ]; then
  cp "android/app/build/outputs/apk/release/app-release.apk" "public/Digital-Calculator.apk.tmp"
else
  cp "android/$DEBUG_APK" "public/Digital-Calculator.apk.tmp"
fi
mv "public/Digital-Calculator.apk.tmp" "public/Digital-Calculator.apk"

echo "=== Android Build Success! ==="
ls -lh public/Digital-Calculator.apk
if [ "$RELEASE_BUILT" = "true" ]; then
  ls -lh android/app/build/outputs/bundle/release/app-release.aab android/app/build/outputs/apk/release/app-release.apk
fi
