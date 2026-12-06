# Window Hoops: The Vance Rebellion

An arcade basketball game for Android: flick the ball through open apartment windows and win back the neighborhood's hoops from billionaire Mr. Vance. 12 story levels, a boss, Night Shift endless mode, unlockable ball skins.

- The game is one HTML5 file (Three.js r128, cel-shaded low-poly art, Web Audio sound). Sources are in `src/`. `python tools/build.py` assembles them into `dist/WindowHoops.html` and `app/src/main/assets/index.html`.
- The Android app (`app/`) hosts the game in a WebView and adds AdMob: banners on menus, interstitials between levels, rewarded ads for extra balls and skins, and UMP consent.
- Build: `./gradlew bundleRelease`. You need `keystore.properties` and `upload.jks`, which are not in the repo.

Privacy policy: https://erhancppur-oss.github.io/WindowHoops/privacy.html
