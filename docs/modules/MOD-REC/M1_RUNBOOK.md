# MOD-REC M1 — Setup and readiness on a real phone

Milestone M1 of R1 ([R1_WORK_PLAN.md](R1_WORK_PLAN.md) §3). **What it proves:** a phone can be set up from inside DSA alone (no JemRec, no computer), and the recorder starts and answers. **What it does not prove:** that both sides of a call are recorded. That is M2, with real calls. "Ready" on the card means the recorder is up, hears the phone's call events and is switched on.

Company-owned or spare phone only: setup leaves USB debugging on. Use your own numbers for any test call; never a real borrower call.

## Prerequisite
A DSA **development build** that contains the recorder module (`modules/dsa-recorder`). It must be built from a tree that **includes the uncommitted module files** (commit them, or build locally with `npx expo run:android`). Install it on an Android 12+ phone with a SIM.

## Steps (one phone at a time; note anything that confuses you)
1. Open the hidden setup screen by deep link (no tab, button or menu leads to it): `adb shell am start -a android.intent.action.VIEW -d "dsa://recorder-setup"`, or type `dsa://recorder-setup` in the phone browser. A **Call recording** card appears. (Text "Call recording is not available on this device." = the build lacks the module, or Android is below 12.)
2. Follow the card, in order. It reads the phone after each step and when you return from Settings:
   - **Allow notifications** (the pairing code is typed into a DSA notification).
   - **What setup leaves switched on**: read it; **I understand, continue**.
   - **Keep this phone paired?** Choose; note which.
   - **Developer options** (Settings → About phone → tap Build number seven times) if shown.
   - **Pair this phone**: Developer options → turn on **USB debugging** and **Wireless debugging** (stay on Wi-Fi, tick "Always allow on this network") → **Pair device with pairing code** → pull the notification shade down and **type the six-digit code into DSA's notification**.
   - **Finishing setup** runs by itself (a few seconds). OPPO / OnePlus / realme: if it says to switch on *Disable system optimization*, do that and tap **Try again**. Xiaomi: *USB debugging (Security settings)*.
3. The card should reach **Call recording — Ready: calls will be recorded.** Tap **Check again** once. Note the wording.
4. Tap **Stop recording** → it should say switched off; **Switch recording on** → ready again.
5. Reboot the phone, open DSA, tap **Check again**. Expected today: **not running** (automatic restart is R3); tap **Start recorder** (needs Wi-Fi) → ready. Note how long it took.
6. Optional: put the app in the background for a few minutes, return, **Check again**.

## Report back (per phone)
Make and model; Android version and skin; how many minutes setup took; every step that was confusing, failed or needed a vendor switch; the exact text of any red message; the card's final wording; result of steps 4 and 5.

## Clean-up
Settings → Developer options: turn **USB debugging** and **Wireless debugging** off; Wireless debugging → Paired devices: remove DSA. Uninstalling DSA also makes the recorder clean up and switch debugging off within a few minutes.

## Known limits of M1 (by design)
No recording is collected, listed or played yet (M2/M3). Nothing restarts the recorder by itself after a reboot, Wi-Fi loss or a USB cable (R3). The card is a test surface, not the final screen (R2).
