"""Synthetic metadata fixtures only: not evidence of an actual compiled APK."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
import zipfile

spec=importlib.util.spec_from_file_location("apk_verify",Path(__file__).with_name("verify-android-apk.py"))
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

CERT="a"*64
SIGNATURE="Signer #1 certificate SHA-256 digest: "+CERT
BADGING="package: name='com.dineflow.waiter' versionCode='2' versionName='0.1.0'\nsdkVersion:'24'\ntargetSdkVersion:'36'\napplication-label:'Dine'"
MANIFEST='expo.modules.updates.EXPO_UPDATE_URL https://u.expo.dev/4175e521-e007-4ee0-814a-5715d8ed5b32\nUPDATES_CONFIGURATION_REQUEST_HEADERS_KEY {"expo-channel-name":"preview"}\nEXPO_RUNTIME_VERSION @0x7f120001'
RESOURCES='spec resource 0x7f120001 com.dineflow.waiter:string/expo_runtime_version: flags=0x00\nresource 0x7f120001 com.dineflow.waiter:string/expo_runtime_version: t=0x03\n  (string8) "0.1.0"\n'

class ApkMetadata(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.apk=Path(self.temp.name)/"fixture.apk"
        with zipfile.ZipFile(self.apk,"w") as z:
            for name in ["AndroidManifest.xml","lib/arm64-v8a/libtest.so","lib/armeabi-v7a/libtest.so"]:
                z.writestr(name,b"fixture")
    def inspect(self,signature=SIGNATURE,badging=BADGING,manifest=MANIFEST,resources=RESOURCES):
        return module.inspect(self.apk,signature,badging,manifest,resources,CERT,"b"*40)
    def test_exact_metadata(self):
        r=self.inspect()
        self.assertEqual(r["package"],"com.dineflow.waiter")
        self.assertEqual(r["minSdk"],24)
        self.assertEqual(r["channel"],"preview")
        self.assertEqual(r["bytes"],self.apk.stat().st_size)
        self.assertFalse(r["physicalInstallVerified"])
    def test_wrong_cert(self):
        with self.assertRaises(SystemExit):self.inspect(signature=SIGNATURE.replace(CERT,"c"*64))
    def test_wrong_channel(self):
        with self.assertRaises(SystemExit):self.inspect(manifest=MANIFEST.replace("preview","production"))
    def test_wrong_runtime(self):
        with self.assertRaises(SystemExit):self.inspect(resources=RESOURCES.replace("0.1.0","0.2.0"))
    def test_unsupported_android(self):
        with self.assertRaises(SystemExit):self.inspect(badging=BADGING.replace("sdkVersion:'24'","sdkVersion:'34'"))
    def test_missing_arm(self):
        with zipfile.ZipFile(self.apk,"w") as z:z.writestr("AndroidManifest.xml",b"fixture")
        with self.assertRaises(SystemExit):self.inspect()
if __name__=="__main__":unittest.main()
