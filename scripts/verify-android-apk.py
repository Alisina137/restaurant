"""Validate measured APK output, not a planned build. No signing secrets are emitted."""
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import zipfile

def require(condition, message):
    if not condition:
        raise SystemExit("HOLD: " + message)

def inspect(apk, signature, badging, manifest, resources, expected_cert, commit):
    certs = re.findall(r"Signer #\d+ certificate SHA-256 digest:\s*([0-9a-fA-F]{64})", signature)
    require(len(certs) == 1 and certs[0].lower() == expected_cert.lower(), "APK signing identity mismatch")
    package = re.search(r"package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging)
    label = re.search(r"(?m)^application-label:'([^']+)'", badging)
    require(label and label.group(1) == "Dine", "Android launcher label must be Dine")
    minimum = re.search(r"sdkVersion:'(\d+)'", badging)
    target = re.search(r"targetSdkVersion:'(\d+)'", badging)
    require(package and package.group(1) == "com.dineflow.waiter" and package.group(3) == "0.1.0" and int(package.group(2)) >= 2, "Unexpected package or app version")
    require(minimum and target and int(minimum.group(1)) <= 33 <= int(target.group(1)), "Android 13 support must be preserved")
    require("expo.modules.updates.EXPO_UPDATE_URL" in manifest and "https://u.expo.dev/4175e521-e007-4ee0-814a-5715d8ed5b32" in manifest, "Missing original Expo update URL")
    require("UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY" in manifest and re.search(r'expo-channel-name.{0,16}preview', manifest), "Missing preview channel")
    require("EXPO_RUNTIME_VERSION" in manifest, "Missing runtime metadata")
    runtime = re.search(r"(?m)^\s*spec resource (0x[0-9a-f]+) [^\n]*:string/expo_runtime_version:", resources)
    require(runtime, "Missing compiled Expo runtime resource")
    resource_value = re.search(r"(?m)^\s*resource "+re.escape(runtime.group(1))+r" [^\n]*:string/expo_runtime_version:[^\n]*\n([^\n]*\n){0,3}?\s*\(string(?:8|16)?\) \"0\.1\.0\"", resources)
    require(resource_value and runtime.group(1) in manifest, "Compiled Expo runtime must equal 0.1.0")
    with zipfile.ZipFile(apk) as z:
        require("AndroidManifest.xml" in z.namelist() and z.testzip() is None, "APK archive integrity")
        abis = sorted({x.split("/")[1] for x in z.namelist() if re.match(r"lib/[^/]+/[^/]+\.so$", x)})
        require("arm64-v8a" in abis and "armeabi-v7a" in abis, "Both ARM device ABIs required")
    with apk.open("rb") as stream:
        sha = hashlib.file_digest(stream, "sha256").hexdigest()
    return {"commit":commit,"package":package.group(1),"versionCode":int(package.group(2)),"versionName":package.group(3),"label":label.group(1),
            "runtime":"0.1.0","channel":"preview","minSdk":int(minimum.group(1)),"targetSdk":int(target.group(1)),
            "abis":abis,"bytes":apk.stat().st_size,"sha256":sha,"certificateSha256":certs[0].lower(),
            "signatureVerified":True,"physicalInstallVerified":False}

if __name__ == "__main__":
    apk,sig,badging,manifest,resources,out=map(Path,sys.argv[1:])
    result=inspect(apk,sig.read_text(),badging.read_text(),manifest.read_text(),resources.read_text(),os.environ["EXPECTED_CERT"],os.environ["GITHUB_SHA"])
    out.write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,indent=2))
