import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
const cap = (action) =>
  execFileSync(
    process.execPath,
    ["node_modules/@capacitor/cli/bin/capacitor", action, "android"],
    { stdio: "inherit" },
  );
if (!existsSync("android/app")) cap("add");
const base = "android/app/src/main/";
const versions = "android/variables.gradle";
writeFileSync(versions, readFileSync(versions, "utf8").replace(/minSdkVersion = 23\b/, "minSdkVersion = 24"));
const manifest = base + "AndroidManifest.xml";
writeFileSync(
  manifest,
  readFileSync(manifest, "utf8").replaceAll(
    /@mipmap\/ic_launcher(_round)?/g,
    "@drawable/pokehelper",
  ),
);
writeFileSync(
  base + "res/drawable/pokehelper.xml",
  `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="48dp" android:viewportWidth="32" android:viewportHeight="32">
<path android:fillColor="#080F20" android:pathData="M0,0H32V32H0Z"/>
<path android:fillColor="#FFFFFF" android:fillType="evenOdd" android:pathData="M5,9H13V11H15V17H13V19H8V23H5Z M8,12H12V16H8Z"/>
<path android:fillColor="#53E5FF" android:pathData="M17,9H20V14H24V9H27V23H24V17H20V23H17Z"/>
</vector>`,
);
const styles = base + "res/values/styles.xml";
writeFileSync(
  styles,
  readFileSync(styles, "utf8").replace("@drawable/splash", "#080F20"),
);
const gradle = base + "../../build.gradle";
writeFileSync(
  gradle,
  readFileSync(gradle, "utf8")
    .replace(/versionCode \d+/, "versionCode 29")
    .replace(/versionName "[^"]+"/, 'versionName "0.29.0"'),
);

const pkg = base + "java/io/github/lealk0/pokehelper/demo/";
for (const name of [
  "MainActivity",
  "BattleCapture",
  "CaptureService",
  "ScanClock",
  "BattleGate",
  "ArcanineForm",
  "SpriteLocator",
  "SpriteCrop",
  "SpritePatterns",
  "RoaringMoon",
  "PokeVision",
  "TeamReader",
])
  writeFileSync(pkg + name + ".java", readFileSync("native/" + name + ".java"));
let xml = readFileSync(manifest, "utf8");
if (!xml.includes(".CaptureService")) {
  xml = xml
    .replace(
      "<application",
      `<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />
    <application`,
    )
    .replace(
      "</application>",
      `<service android:name=".CaptureService" android:exported="false" android:foregroundServiceType="mediaProjection" android:stopWithTask="true" />
    </application>`,
    );
  writeFileSync(manifest, xml);
}
const build = readFileSync(gradle, "utf8");
if (!build.includes("com.google.mlkit:text-recognition:"))
  writeFileSync(
    gradle,
    build +
      '\ndependencies { implementation "com.google.mlkit:text-recognition:16.0.1" }\n',
  );
if (!readFileSync(gradle, "utf8").includes("onnxruntime-android:")) {
  writeFileSync(
    gradle,
    readFileSync(gradle, "utf8") +
      `
dependencies {
    implementation "com.microsoft.onnxruntime:onnxruntime-android:1.22.0"
    implementation "org.opencv:opencv:4.12.0"
}
android {

    splits {
        abi {
            enable true
            reset()
            include "arm64-v8a", "armeabi-v7a", "x86_64", "x86"
            universalApk true
        }
    }
}
`,
  );
}
cap("sync");

const assets = base+"assets/";
mkdirSync(assets, { recursive: true });
for(const file of ["PokeVision1025.onnx","referencias.gz","partes.gz","patterns.gz","forms.txt","arcanine.txt"]){
  // AAPT transparently strips .gz. Keep the compressed bytes for GZIPInputStream.
  copyFileSync("native/models/"+file,assets+file.replace(/\.gz$/, ".dat"));
}
