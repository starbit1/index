# STARBIT Wallet 1.0.0 beta

The standalone wallet is published at https://starbit-wallet.appwrite.network/ on its own origin. The Exchange at https://starbit.family/wallet.html links to it. Only a public address and network can be handed back by URL fragment for explicit addition to a watch list. The native apps bundle local assets. They do not load the hosted wallet as their application shell.

## Testing only

This is unaudited software with real mainnet access. Use a new, unfunded account. Never import an existing funded wallet. No one on the STARBIT team should ask you for a seed, backup password or PIN. Losing device storage without an offline copy can permanently lose access. Signing an order can authorize another party to fill it until cancellation or expiry. Always check network, address, amounts and fees. Public RPC availability and displayed quotes are not guaranteed.

## Build from the repository root

Use Node 24 and run npm ci at the root and npm ci --prefix mobile. Run npm run build, npm run test:release, node mobile/build.mjs and node mobile/test.mjs. Publish only mobile/www on a dedicated HTTPS host without remote scripts. Do not merge this directory with Exchange. Preserve the hostname through upgrades. A different origin has a different vault.

Run node mobile/build.mjs --native on a clean checkout with ImageMagick convert to generate and sync Android and iOS. This also sets platform privacy and branding options. For Android use JDK 21, SDK 36, then cd mobile/android and run ./gradlew assembleRelease bundleRelease. Sign using your private release infrastructure only. For iOS open mobile/ios/App/App.xcodeproj on a Mac, select your development team and run on a physical device. Review camera, file sharing, Keychain, Face ID, privacy manifests and store requirements before distribution.

## Scope

One default BIP39 English Ethereum account per installation, m/44'/60'/0'/0/0, no additional passphrase. Browser restoration accepts only a STARBIT encrypted backup. Native restoration also supports 12 words. Device storage uses a non-exportable Web Crypto key around a separate PIN-derived AES-GCM envelope. This is not equivalent to a hardware wallet. Native biometric unlock is optional and protects a PIN via the device credential plugin. PIN remains a fallback. Encrypted exported files use a separate password. Online page compromise, malicious extensions, compromised devices and phishing remain risks.

Base and OP Mainnet support ETH and native USDC. Swaps and bilateral 1inch offers are Base-only. P2P codes are exchanged manually. The marketplace is a separate STARBIT sign-in. No custody, fiat escrow, automated trading or automatic settlement of marketplace listings. QR image import checks network and recipient. Enter the amount yourself. Nova flags suspicious wording locally and cannot prove legitimacy. Payment counters use recent device history. Public RPCs receive queried addresses and signed transactions. There is no hosted seed recovery service.

Before a wider launch perform independent security review, device tests and recovery drills, configure dedicated RPC hosting, verify platform signing identities and finish applicable regulatory and store reviews. The beta APK uses a temporary testing identity. Back up before uninstalling or changing builds. Do not rely on an in-place upgrade.
