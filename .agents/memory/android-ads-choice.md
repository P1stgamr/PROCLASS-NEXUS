---
name: Android ads choice
description: Which ads unlock content in the mobile app, and where Google ads stand
---

The mobile app uses its own sponsor ads, managed by the Super Admin, to unlock exams and sections. The user chose this on 2026-12-24 over adding Google test ads now.

**Why:** Google's ad SDK is native code: it does not run in Expo Go, so it needs an Android build the user makes outside Replit. Earlier the user had wanted Google test ads first, then their own AdMob IDs.

**How to apply:** do not add the Google ad SDK unless the user asks. Ad-locked content opens freely when no sponsor ad is active; that is deliberate in the server.
