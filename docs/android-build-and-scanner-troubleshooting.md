# Android build and scanner troubleshooting on Windows

The ARM64 debug APK built successfully in the original checkout, installed on a Samsung SM-A166P, and completed a photo scan on the phone. These notes cover the tested Expo SDK 58, React Native 0.88.1, Gradle 9.4.1 and onnxruntime-react-native 1.24.3 combination. Paths below are relative to `apps/mobile`.

## Build and test

Open PowerShell in the **active checkout’s** `apps/mobile`. Connect the unlocked phone by USB with USB debugging enabled. After a fresh checkout or an incomplete dependency copy, run `npm.cmd ci` here using the mobile lockfile. This restores npm packages and runs the postinstall patch. It cannot recover missing application source or untracked assets.

```powershell
$env:GRADLE_OPTS = "-Dorg.gradle.workers.max=1 -Dorg.gradle.parallel=false"
npx.cmd expo run:android
```

Wait for **Installing** and **Opening**. Leave Metro running, open **AgroTech** on the phone, choose **Scan**, take a photo and confirm it. Expo Go does not include this app’s native ONNX bridge. After changing Gradle dependencies or native registration, rebuild and reinstall with the command above. For a later session with the corrected app already installed, use `npx.cmd expo start --dev-client`.

## Failures encountered, in order

1. **Copied build files retained the old absolute path.** Gradle ran from one checkout while Skia, Screens and Ninja referenced another in their build directories. Reinstall dependencies with `npm.cmd ci` from the intended checkout. If autolinking still resolves the old checkout, close the build and clear its generated Android caches (`android/.gradle`, `android/build`, `android/app/build`, and affected module `.cxx` directories) before rebuilding. Clearing only two module caches did not reset the copied project’s autolinking state. Do not copy node_modules between checkouts.
2. **The patch script could not be found.** Two project copies had different scripts. Check `Get-Location` and `npm.cmd pkg get scripts.postinstall`. The active checkout uses [scripts/patch-native-builds.cjs](../apps/mobile/scripts/patch-native-builds.cjs). Run it manually with `node ./scripts/patch-native-builds.cjs` if needed. The earlier filename `patch-onnxruntime-gradle.cjs` belonged to the other checkout.
3. **PowerShell or Gradle could not start during verification.** When execution policy blocked `npx.ps1`, `npx.cmd` worked. A separate restricted-shell run could not create the Gradle wrapper lock under `C:\.gradle`. Use a Gradle user home writable by the build account and grant the build access to that cache. Neither message identifies missing C++ source.
4. **ONNX Gradle configuration failed on unknown property VersionNumber.** The released bridge calls an API removed in Gradle 9 to check whether React Native predates 0.71. The mobile postinstall script replaces that call with a numeric major/minor comparison, or preserves the existing 0.88-specific workaround. An early patch script failed when run twice because it compared multiline text with different whitespace. The active script recognizes the patched source. [Upstream issue](https://github.com/microsoft/onnxruntime/issues/27281)
5. **Clang reported out of memory or Windows paging error 0x5AF.** Skia and Worklets were compiling concurrently. The one-worker PowerShell command above let this build proceed. Close memory-heavy processes if it recurs and check Windows virtual memory and available space for a system-managed page file. A page-file resize was suggested but was not needed to establish the successful result.
6. **Ninja failed to create object directories, even after relocation.** Failures occurred in Screens, Worklets, Reanimated, Skia and ONNX builds. The app’s generated Gesture Handler target eventually reported a filename longer than 260 characters. A virtual drive made Expo display the short path while Ninja still used the underlying physical path. A Reanimated-only 128-character override and moving the app staging folder to TEMP also failed to solve the full build. The working settings are listed below.
7. **APK packaging failed once at app:packageDebug.** The first error named IncrementalSplitterRunnable without a detailed cause. Repeating the ARM64 debug assembly with `--stacktrace` succeeded. No packaging-specific change was verified.
8. **ADB discovery timed out on localhost port 5037.** In PowerShell run the commands below. Unlock the phone and accept its USB debugging prompt if it shows as unauthorized. Wait for a row marked `device`, then retry `npx.cmd expo run:android --device SERIAL`, replacing SERIAL with the first column. A discovery timeout occurred intermittently even though the phone was later reachable.
9. **Taking a photo triggered “Cannot read property 'install' of null”.** The generated React Native package list omitted OnnxruntimePackage. The app now adds it in MainApplication.kt if absent. Removing or renaming the bridge’s unimodule.json caused “Project with path ':onnxruntime-react-native' could not be found” because Gradle still needs that project. Keep the original filename and the app’s implementation project dependency. If the file is still named unimodule.json.disabled from the earlier attempt, restore its original name before rebuilding.
10. **The native bridge loaded but dlopen could not find libonnxruntime.so.** The bridge extracted the native runtime for linking, but the APK lacked the shared library required at scan time. The app now declares `implementation "com.microsoft.onnxruntime:onnxruntime-android:1.32.0@aar"`, matching the AAR used to link this build. After a bridge upgrade, check the resolved AAR again. We rebuilt, verified both libraries in the APK, installed it, and confirmed a scan on the phone.

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb kill-server
& $adb start-server
& $adb devices -l
```

## Working native path settings

| Location under apps/mobile | Setting verified in the successful checkout |
| --- | --- |
| android/gradle.properties | Put `expo.android.cmakeObjectPathMax=240` on its own line so CMake can shorten long object names. Appending it to `expo.inlineModules.watchedDirectories=[]` caused generateInlineModules to fail parsing JSON. |
| android/build.gradle | The Windows block gives Reanimated, Skia and ONNX separate staging directories under android/.cxx: reanimated, skia and ort. Worklets built with the project-wide 240 setting. |
| android/app/build.gradle | Inside the app’s Android configuration, select CMake 3.31.6 on Windows. Its bundled Ninja handled the generated Gesture Handler filename. Setting app staging from the root plugin callback was too late for Gradle. |
| Android SDK | Install SDK CMake 3.31.6 alongside 3.22.1. Selecting a version before installing it caused CXX1300. Windows long-path support was enabled on the test machine. |

Check these settings and MainApplication.kt after regenerating the native Android project. The npm postinstall script handles the ONNX Gradle version check only.

## Verify the packaged libraries

From apps/mobile, inspect the built APK with the JDK archive tool:

```powershell
jar tf android/app/build/outputs/apk/debug/app-debug.apk | Select-String '^lib/arm64-v8a/libonnxruntime(jsi)?\.so$'
```

Expect **both** libonnxruntimejsi.so and libonnxruntime.so. An APK can build and launch with a missing scanner dependency because the app loads the bridge only when scanning. The final acceptance check is a scan in the installed AgroTech app.

During these builds, Gradle/Kotlin deprecation warnings, manifest merge warnings, and cross-drive hard-link warnings followed by “Doing a slower copy instead” were nonfatal. Use the failed task and its first concrete error to choose the relevant step above.
