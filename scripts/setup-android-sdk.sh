#!/bin/bash
set -e

echo "=== Setting up Android SDK in /opt/android-sdk ==="
mkdir -p /opt/android-sdk/cmdline-tools
cd /tmp
echo "Downloading command-line tools..."
wget -q https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O cmdline-tools.zip
echo "Extracting tools..."
unzip -q cmdline-tools.zip -d /opt/android-sdk/cmdline-tools
rm -rf /opt/android-sdk/cmdline-tools/latest
mv /opt/android-sdk/cmdline-tools/cmdline-tools /opt/android-sdk/cmdline-tools/latest
rm -f cmdline-tools.zip

export ANDROID_HOME=/opt/android-sdk
export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

echo "Accepting licenses..."
yes | /opt/android-sdk/cmdline-tools/latest/bin/sdkmanager --licenses > /dev/null 2>&1 || true

echo "Installing platform-tools, platforms;android-34, build-tools;34.0.0..."
/opt/android-sdk/cmdline-tools/latest/bin/sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0"

echo "=== Android SDK Setup Complete! ==="
