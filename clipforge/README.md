# ClipForge — Local Video Studio

ClipForge is a browser-based video clipping and editing app. It is designed to process media locally in the browser using FFmpeg WebAssembly and Web Audio APIs. There is no account, subscription, or API key.

## Features in this starter

- Import a video from your device and preview it.
- Suggest short clip ranges from video duration.
- Adjust clip in/out points and choose 9:16, 1:1, or 16:9 output.
- Apply basic visual filters and optional caption overlay.
- Export MP4 clips in the browser with FFmpeg WebAssembly.
- Studio mode for arranging multiple clips and detecting audio peaks.
- Save project/export data in browser IndexedDB under My Work.

## Run on a computer

Requirements: Node.js 20 recommended.

```bash
npm install
npm run dev
```

For a production web build:

```bash
npm run build
```

The output is in `dist/`.

## Build an Android APK with GitHub Actions

This repository includes `.github/workflows/build-apk.yml` and `capacitor.config.json`.

1. Upload **the contents of this folder** to the root of your empty GitHub repository. Do not upload only the outer `clipforge` folder or only the ZIP file.
2. Make sure `.github/workflows/build-apk.yml` is included. If your file picker hides dot-folders, create the workflow file in GitHub manually using the path `.github/workflows/build-apk.yml` and copy its contents from this project.
3. Commit the files to the `main` or `master` branch.
4. In GitHub, open the repository's **Actions** tab and select **Build ClipForge Android APK**. It should start automatically after the push; you can also select **Run workflow**.
5. Wait for the workflow to finish. A successful run shows a green check mark.
6. Open that successful run, scroll to **Artifacts**, and download `ClipForge-debug-apk`.
7. Extract the downloaded artifact ZIP. It contains `app-debug.apk`. Transfer it to your Android phone and install it. Android may ask you to allow installation from that browser/file manager.

This is a **debug APK** for personal testing, not a Play Store release. A signed release APK/AAB requires a release keystore and secure GitHub Actions secrets.

## Important limitations

- The APK workflow has been provided but must run successfully in your GitHub repository before an installable APK exists. This project has not been verified on your specific Android phone.
- FFmpeg WebAssembly loads its core from jsDelivr on first use, so internet access is required for that initial download. Very large/4K videos can exceed mobile WebView memory; start with a short 720p video.
- Direct video URL import depends on CORS and host permissions. Uploading a local file is more reliable.
- Browser speech recognition is optional and is not supported in every browser/WebView.
- Audio/video codec support varies by device. Keep the app open while exporting.
- My Work uses browser-local IndexedDB. Clearing app/browser storage can delete saved projects and exports.
- Studio concatenation and export behavior can vary with source codecs; test with short clips first.

## Project structure

```text
clipforge/
├── .github/workflows/build-apk.yml
├── capacitor.config.json
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    └── lib/
        ├── db.js
        ├── ffmpeg.js
        └── media.js
```
