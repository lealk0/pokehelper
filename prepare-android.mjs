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
const res = base + "res/";
mkdirSync(res + "drawable-nodpi", {recursive:true});
mkdirSync(res + "drawable-anydpi-v26", {recursive:true});
copyFileSync("public/icon.png",res + "drawable-nodpi/cover_icon.png");
copyFileSync("native/cover_foreground.png",res + "drawable-nodpi/cover_foreground.png");
writeFileSync(res + "drawable/pokehelper.xml",
  '<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@drawable/cover_icon" android:gravity="fill" />');
writeFileSync(res + "drawable-anydpi-v26/pokehelper.xml",
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/cover_bg"/><foreground android:drawable="@drawable/cover_foreground"/></adaptive-icon>');
writeFileSync(res + "values/cover.xml", '<resources><color name="cover_bg">#53E5FF</color></resources>');
const styles = res + "values/styles.xml";
writeFileSync(styles,readFileSync(styles,"utf8").replace(
  /(<style name="AppTheme.NoActionBarLaunch"[^>]*>)[\s\S]*?<\/style>/,
  '$1\n        <item name="windowSplashScreenBackground">#080F20</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/pokehelper</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n    </style>',
));
const gradle = base + "../../build.gradle";
writeFileSync(
  gradle,
  readFileSync(gradle, "utf8")
    .replace(/versionCode \d+/, "versionCode 35")
    .replace(/versionName "[^"]+"/, 'versionName "0.35.0"'),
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
  "Contrast",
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
for(const file of ["PokeVision1025.onnx","referencias.gz","partes.gz","patterns.gz","contrast.gz","forms.txt","arcanine.txt"]){
  // AAPT transparently strips .gz. Keep the compressed bytes for GZIPInputStream.
  copyFileSync("native/models/"+file,assets+file.replace(/\.gz$/, ".dat"));
}
