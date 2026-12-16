import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const cap = (action) =>
  execFileSync(
    process.execPath,
    ["node_modules/@capacitor/cli/bin/capacitor", action, "android"],
    { stdio: "inherit" },
  );
if (!existsSync("android/app")) cap("add");
const base = "android/app/src/main/";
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
    .replace(/versionCode \d+/, "versionCode 3")
    .replace(/versionName "[^"]+"/, 'versionName "0.3.0"'),
);
cap("sync");
