# Build resources

Place branding and signing assets here before shipping production builds.

## Required for packaging

| File | Purpose |
|------|---------|
| `icon.png` | Source icon (at least 512×512). electron-builder can derive platform icons. |
| `icon.icns` | Optional macOS icon (generated from `icon.png` if omitted). |
| `icon.ico` | Optional Windows icon (generated from `icon.png` if omitted). |
| `entitlements.mac.plist` | macOS hardened-runtime entitlements (already provided). |

## Generating icons

```bash
# From a 1024×1024 PNG source:
# macOS
npx electron-icon-builder --input=./design/icon-source.png --output=./build

# Or drop icon.png here and let electron-builder convert it.
```

## Code signing (production)

Set these secrets in CI / your environment (see `.env.example`):

- **macOS**: `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`, and a Developer ID certificate in the keychain (or `CSC_LINK` / `CSC_KEY_PASSWORD`).
- **Windows**: `CSC_LINK` (base64 PFX) and `CSC_KEY_PASSWORD`.
- **GitHub Releases**: `GH_TOKEN` with `repo` scope for `electron-builder --publish`.

Until real certs are configured, `npm run dist` builds unsigned packages (fine for local testing).
