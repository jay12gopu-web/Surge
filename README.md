# Surge

Your group chat, turned up.

Surge keeps the React, TypeScript, Router, Zustand, Vite, Tailwind and Framer Motion frontend. The Node server adds Express, Socket.IO, SQLite and WebRTC signalling. It serves the built app from the same origin as the API. This version is for small groups on a single server.

## Open the personalised preview

On Windows, install Node.js 24 or newer, extract the ZIP and double-click **Start Surge.cmd**. On first launch it downloads the locked dependencies. Keep the terminal open while using Surge.

On any system you can also run the following commands from the directory containing `package.json`.

```sh
npm ci
npm run showcase
```

Open [Direct Messages](http://127.0.0.1:5176/#/messages). The first browser opens as **MrJaguar** (`@mrjaguar0330`). The nine local conversations include **SideEye.exe**, **LabRat_404**, **LagSpike**, **DarkPassenger**, **Yojit595**, **SMAER2585**, **Built Different**, **Stain** and **`<D77>`**. Select **Expand chats** in the desktop sidebar to give the list more room.

The contacts are offline and have no login. Each additional browser gets a separate guest and conversations. The preview uses in-memory storage on loopback and a separate cookie. Stopping the preview clears its data.

## GitHub and hosting

Extract the archive and upload the files and folders together, with `package.json` at the repository root. The preview avatars and names in `server/showcase/` are part of the source. Anyone with repository access can see them. Keep the repository private if you want to limit access.

The full app needs a Node.js process, WebSockets and persistent storage. GitHub Pages alone cannot run the backend. For a Node host, build with `npm ci && npm run build`, start with `npm start`, set `HOST=0.0.0.0` and `SURGE_ORIGIN` to your HTTPS origin, and point `SURGE_DB` at a persistent volume. Normal production sessions never receive the preview profiles.

## Run the normal app with persistent storage

Use Node.js 24 or newer. From the project directory run the following commands.

```sh
npm ci
npm run dev
```

Open [Surge](http://127.0.0.1:5175/#/live). For a production build use `npm run build` followed by `npm start`. Stop the development process before starting another server on the same port. The server binds to loopback on port 5175 by default. A running backend is necessary for shared data and calls.

A new browser receives a guest session. Choose **Save guest account** in the profile menu to set a username and password and retain your data when changing devices. Save before signing out. There is no email or recovery provider. Two separate browser profiles make two users. A second tab in the same profile shares your session.

For other phones, build first and run `npm start -- --host 0.0.0.0` only on a trusted network. On the host and phones open the same reachable LAN address instead of loopback so the QR code points to that host. For secure accounts or media on other devices, use HTTPS with a trusted certificate and set SURGE_ORIGIN to the public origin. Forward HTTP and WebSocket traffic to the same process. [Display capture](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) depends on browser support and permission. Phones may lack screen sharing. The app starts with the microphone off.

## Profile and account

- Your account supplies the display name, username and circular photo throughout Surge. On phones, tap the avatar in the header for your name and handle. In conversations, the first message in a run shows the sender. Tap the name or picture to open the profile.
- Go to **Account menu → Edit profile → Upload photo** or tap the camera on your profile. Pick a JPG, PNG or WebP file up to 10 MB and 50 megapixels. Drag or use the arrow keys to position the image, adjust zoom, then select **Use photo → Save changes**. You can also drop a picture on the editor. Selecting **Remove photo** and saving restores your initials.
- Profile photos are free, including on guest accounts. The default visibility for uploads is **Friends only**. Select **Everyone on Surge** to include signed-in guests or **Only me** to make them private. You can change this in the editor or under **Settings → Privacy and safety**. Blocking also prevents access. Changing visibility cannot revoke copies someone has already downloaded.
- Shock members can upload a banner or select a scene. When Shock ends, uploaded banners are hidden and can still be deleted in the editor. Custom colours and the built-in profile themes remain available to everyone.
- Your browser sends the cropped image on save. Sharp re-encodes photos as 384 × 384 WebP and banners as 1200 × 400 WebP. The database holds the processed versions. The original files stay on your device. Profile images are excluded from JSON exports and optional cloud backups.
- Click a username on a profile to copy it, or use **Copy profile link** on your own profile. Links use the current site address. A localhost link only works on the same computer.
- **Settings → Connected devices** shows signed-in browsers and session expiry times. You can sign out another browser. Older sessions may appear as **Earlier sign-in**. **Settings → My account → Change password** requires your current password and signs out other sessions. Changing a guest into a saved account keeps your photo, custom display name and conversations.

## Explore

- **Arcade Club**, **Pit Lane** and **Study Café** are private sample lounges. Each account receives its own set once, including existing accounts on their next connection. Personal lounges and servers appear first.
- Click a lounge icon to open **#general**. **Text channels** use a hash, **Forums** use speech bubbles and **Voice chats** use a speaker. On phones, open the navigation drawer for the channel list. The lounge owner can use the plus beside each section to create channels. Announcements are read-only for members. Open a forum post to see its own replies.
- **Invite friends** shares a link to the lounge. Anyone who joins can read its existing channel history. Lounges attached to a server also require server membership. Use **Join voice** or a speaker icon when you want to call. The call's private chat lasts for that call. Text channels and forum posts stay available after everyone hangs up. The owner can rename the lounge or change its visibility in **Lounge settings**.

- The far-left rail starts with the Surge bolt for **Friends**. Every joined lounge and server has its own icon directly below the bolt. Scroll for longer lists. The green dot marks a live call. Hang up to stay a member, or use **Leave lounge** under **Live Lounges** to remove it. Click the **Surge** name above Friends to open **Live Lounges**. The gamepad opens **Games** and the compass opens **Discover**. On mobile, **Live** and **Games** are also available in the bottom bar.
- Search Discover by public lounge name, backdrop or host. Private and server lounges are excluded. Create a live lounge from Friends, group chat, a server, Live Lounges or Discover. Private invite links work for anyone who has the link. Server calls require membership.
- In Friends, choose **Add friend** to find another user. Accept the request from their browser. Use DMs for messages and groups. The plus on the far-left rail creates or joins a server. The owner can create and assign roles and mute or remove members. Reports are saved to SQLite for the site operator. No reports are sent to a third party.
- Start a call, select **Activities**, and switch to Watch Together, a game, screen sharing or the whiteboard. The microphone and camera stay connected while minimised. Screen share sends video only. The whiteboard shares strokes with connected participants who have it open. It has no saved history. Voice uses peer-to-peer WebRTC, with a ten-person room cap.
- In **Watch Together**, enter a supported video link. YouTube uses the [official IFrame API](https://developers.google.com/youtube/iframe_api_reference). Everyone loads their own player. The host sends playback position and play or pause events. Ads, autoplay restrictions, content availability and latency can affect alignment. Netflix and FanCode are external links for separate signed-in viewing. Never share a protected video via screen share.
- **Online Games** compares user libraries by title and platform or declared cross-play. Lobby readiness and invitations are shared. Launch third-party titles on the owning device. PlayStation, Xbox and Nintendo linking is planned. Enter those games manually. Steam import requires configuration and an accessible library.
- **Local Games** has code and QR rooms for Imposter (3+), Mafia (4+) and Chroma (2+). The server chooses roles and cards and enforces actions and timers. Mafia uses discussion and elimination by vote. Chroma is an original colour and number matching game. The eight pre-existing one-device games are still available below these rooms.
- **Surge Shock** costs ₹299 monthly. Development includes an optional, clearly labelled 30-day preview when billing is absent. Production checkout is unavailable without credentials. Screen capture makes local silent clips of your own gameplay up to a minute. Match analysis summarises recent phone game results. Cloud backup, when configured, saves profile details, preferences, library and match results on demand. Download the last backup as JSON. Messages, attachments and credentials are excluded.
- Study Hub has four sample chapters. Study features, bots, XP, fun-role presets and the Surge Connect USB concept are previews. Hardware plans are unverified.

## Server configuration

Set environment variables in the server process. Never put secrets into frontend code or VITE-prefixed variables. No optional keys are needed for local chat, friend requests, games or the local feature preview.

| Variable | Purpose |
| --- | --- |
| HOST, PORT | Default 127.0.0.1 and 5175 |
| SURGE_DB | Absolute path to the SQLite file outside the web root. Defaults to ~/.surge/surge.sqlite |
| SURGE_ORIGIN | Exact HTTPS origin without trailing slash for the deployment and Steam return URL |
| STUN_URL, TURN_URL, TURN_SECRET | ICE discovery and optional relaying with a TURN REST shared secret. The server issues one-hour credentials. No public relay is bundled |
| STEAM_API_KEY | Server-side Steam Web API key. Configure SURGE_ORIGIN as well. Uses [Steam OpenID](https://partner.steamgames.com/doc/features/auth) and [GetOwnedGames](https://partner.steamgames.com/doc/webapi/IPlayerService) |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_PLAN_ID | For [Razorpay Subscriptions](https://razorpay.com/docs/api/payments/subscriptions/create-subscription/). Use test credentials first. The plan must be monthly, interval 1, INR 29900 paise. The backend checks the plan, subscription owner and status. Checkout is hosted by the provider. Status refreshes on the Shock page. Add webhook reconciliation before public billing |
| SURGE_PREVIEW | Set to 0 to disable the development preview or 1 to enable on a private test instance. Never combine test and paid data |
| SURGE_BACKUP_URL, SURGE_BACKUP_TOKEN | Private HTTPS storage prefix accepting bearer-authenticated PUT and GET requests for account-ID.json documents. Use an isolated namespace per deployment |

## Storage and validation

SQLite applies numbered migrations from the server directory at launch. Migration 001 creates the base schema, 002 adds profile images and 003 adds labels and separate identifiers for signed-in devices. Migration 004 archives the two retired private sample lounges while keeping renamed rooms, shared rooms and channel history. Migration tracking uses PRAGMA user_version. Existing browser-only records and IndexedDB files stay on their original browser and origin. Go to Settings → Data and storage → Earlier local data to browse messages or export them. They are kept separately to avoid uploading private history to guest accounts. Reports can be reviewed by the operator in the reports table. Private data is access controlled, without end-to-end encryption. Keep the database, WAL and backups private. Use SQLite backups before deploying upgrades.

Run `npm test` for type checking, production build, isolated service tests and the full browser suite. The tests create temporary databases on loopback. They use Playwright with Microsoft Edge by default. Set BROWSER_CHANNEL to chrome to use installed Chrome. Browser media tests use virtual devices. Run `npm run test:service` or `npm run test:smoke` separately after a build.

External provider credentials, real checkout, remote NAT traversal and physical console hardware were not validated locally. The backend sends user-scoped snapshots and is intended for a small group. Before wider deployment add pagination, a deployment-specific moderation process, upload scanning, rate and storage quotas, monitoring, tested recovery and provider webhook handling. Clients connected to the same account share presence. Live calls end on server restart.

The supplied bolt is the Surge mark. Original generated environments and an illustrative concept render are in public/scenes. See THIRD_PARTY_NOTICES.txt for dependencies.
