# STARBIT
The home screen is a trading simulator with streaming quotes. Live operations use a separate /live.html page, an injected EIP-1193 wallet and Base mainnet (8453). Users hold their own keys. Open the page directly in the wallet-enabled browser. Allowances are separate transactions. Wait for confirmation before reviewing the next step. Revoke unneeded approvals in Swap or P2P. A local transaction list is not a complete account history. Verify receipts independently on BaseScan.

The live pairs are ETH and native Base USDC. Direct sends are for standard addresses. Swaps use the Uniswap v3 0.05% pool and SwapRouter02 with a two-minute deadline and 0.5% slippage. This is a single route with no best-price guarantee. The wallet provides network fees.

P2P uses a 15-minute, single-fill 1inch v4 order. The USDC seller enters a Base buyer and requested ETH. After any approval confirms, sign the order and give the buyer the code privately. The buyer pastes the code under P2P. Both parties must have site access. The contract checks the low 80 bits of the buyer address. The app also checks the complete address. STARBIT compares the offer with a Uniswap quote at review. No fiat rails, public listings, custodial accounts or dispute handling. Unfilled signed offers remain valid until expiration or confirmed cancellation, even after disconnecting or clearing storage. Approval revocation alone is not permanent cancellation. The signed offer is stored in browser storage. Protect access to the device.

## Verification
Run npm ci --ignore-scripts and npm run build. Run npm run test:wallet for a mock wallet test. Run npm test for public Base RPC simulations using ephemeral addresses and simulated balances only. This sends no signed transactions. A public endpoint may throttle simulations. Never use a funded seed or private key in this repository.

Obtain independent security and regulatory review before commercial rollout. No mainnet funds have been moved during development.

## Accounts
Use Sign in on either screen. Google authentication uses Appwrite and a one-time OAuth callback at auth.html. The name and account type appear beside a circular photo or silhouette. Email appears only in the profile. Wallet login uses a one-hour, tab-local signed message for a standard Base account. It does not create a server account, authenticate a backend request, move funds or recover a wallet. Restore a seed phrase only inside a trusted wallet. Never enter one on this site. Connecting for transactions is a separate action. Sign out before sharing a device. Watchlists and demo activity stay in local browser storage, separated by profile.

Run npm run test:auth for a generated test signer and a mock Google account. GitHub Pages serves the root copies of the built files. When rebuilding, sync the contents of dist to the repository root for Pages. Keep OAuth secrets in Appwrite and register only trusted domains. This repository contains public identifiers only. Mainnet operations are unaudited.

## 0.7.0 member release
From the signed-in profile choose Security & devices to review other sessions, register hardware or device passkeys, or enable authenticator codes. Save recovery codes privately first. The session indicator checks for unfamiliar devices on sign-in. It is not an email alert. Passkeys depend on the browser, domain and Appwrite provider settings. A local wallet profile does not grant access to marketplace data.

Use P2P to claim a permanent username. Verified Appwrite members can link a public receiving address by signing a five-minute single-use challenge. A link confirms address control at signing time, not a legal identity. Confirm the resolved address independently. The Base wallet supports local saved contacts, QR image import, payment QR requests, account selection and transaction records. These use the existing wallet confirmation flow.

Listings expire from view after 24 hours and are member-only indications of interest, with no automatic connection to on-chain offers or fiat transactions. The latest 100 listings and messages are retrieved. Chat polls every 15 seconds when visible and is not end-to-end encrypted. No banking data, identity documents, secrets or payment instructions should be shared. No escrow, merchant certification or payment dispute handling is enabled.

The member service is in community/. It uses an Appwrite Node 22 function, verified-user execution only and row read/write scopes, with all client permissions disabled on starbit_auth/community. No backend user administration. The table has required string columns kind (32), owner (80), peer (80) and body (4096). Rows are retained until removed. Configure operational retention and moderation before expansion. The service validates the Appwrite session and enforces ownership and message participation.

Charts include TradingView in an isolated cross-origin frame, Kraken order book data, SMA and RSI. Paper orders and alerts use USD triggers in the visible browser session only. Paper orders assume USDC at par, do not reserve funds, and check the available demo balance at execution. These are not live exchange orders. Keep one tab active.

Run npm run test:release for local checks. Use two independent verified accounts to test authentication, two-step sign-in, passkeys, member messaging, permissions and wallet links before production use. No independent security audit or regulated financial approval is claimed.
