# Installing Aperture Index on Your iPhone (Native iOS)

Your native iOS Xcode project is ready in `ios/App/App.xcodeproj` using **Swift Package Manager** (no CocoaPods needed) with **true iOS Local Notifications** scheduled at 9:00 AM, 3 days before each marked competition's closing date.

## One-time Mac Setup (Xcode)
1. Install **Xcode** (free) from the Mac App Store if not installed yet.
2. Open Xcode once to complete its initial setup, then run in Terminal:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```

## Build & Install on Your iPhone
1. Open the native iOS project in Xcode:
   ```bash
   cd /Users/ginawi/.gemini/antigravity/scratch/photo-competitions-dashboard
   npm run ios:open
   ```
2. In Xcode, click **App** in the left sidebar -> select the **App** target -> open **Signing & Capabilities**.
3. Check **Automatically manage signing** and select your **Apple ID** under **Team** (if needed, add your Apple ID in *Xcode -> Settings -> Accounts*).
4. If Xcode reports a bundle ID collision, change **Bundle Identifier** from `com.apertureindex.photocompetitions` to something unique (e.g., `com.yourname.apertureindex`).
5. Connect your iPhone via USB (and enable **Developer Mode** on iPhone under *Settings -> Privacy & Security -> Developer Mode* if prompted).
6. Select your iPhone in Xcode's top device bar and click **Run (▶)**.
7. On your iPhone (first launch only), trust your developer certificate under **Settings -> General -> VPN & Device Management**.

## Testing 3-Day iOS Notifications
- Open the **Reminders** tab inside the iPhone app and tap **Enable iOS alerts**.
- Tap **iOS alerts on (Test 5s)** and lock or background your iPhone to confirm a native lock-screen notification arrives in 5 seconds.
- Any competition you mark with **Remind 3d before** automatically schedules an iOS alert at **9:00 AM local time, 3 days before its closing date**—even when the app is closed.

## Updating the iPhone App After Code Changes
Whenever you edit the React app, sync changes to Xcode with one command:
```bash
cd /Users/ginawi/.gemini/antigravity/scratch/photo-competitions-dashboard
npm run ios:sync
```
Then press **Run (▶)** in Xcode.

> **Apple Signing Note:** Apps installed with a free Apple ID remain active for 7 days before needing a quick re-run from Xcode. A paid Apple Developer membership ($99/year) removes the 7-day limit and allows TestFlight or App Store distribution.
