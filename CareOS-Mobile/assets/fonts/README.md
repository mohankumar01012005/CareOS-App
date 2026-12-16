# Fonts

`NotoSans-*.ttf` are Noto Sans (SIL Open Font License) trimmed to Latin + Devanagari (Hindi, Marathi)
+ common symbols (≈210 KB each instead of ≈615 KB). When adding Tamil, Telugu, Bengali etc., those
scripts are drawn by the phone's own Noto fonts (or add the matching Noto Sans <Script> font).

To rebuild (e.g. after updating `@expo-google-fonts/noto-sans` or needing more characters):

```sh
mkdir /tmp/fonttool && cd /tmp/fonttool && npm init -y && npm i subset-font@2
cp <repo>/CareOS-Mobile/assets/fonts/subset-fonts.js .
node subset-fonts.js <repo>/CareOS-Mobile/node_modules/@expo-google-fonts/noto-sans <repo>/CareOS-Mobile/assets/fonts
```

Characters kept are listed in `ranges` inside `subset-fonts.js`.
