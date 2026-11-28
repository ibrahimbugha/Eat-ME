# Phones as controllers: research notes (2026-11-28)

## Goal
Friends without a console controller join the game on the big screen with their phone. The phone acts like a **local** controller: it only sends buttons and receives a buzz. The game itself runs on the big screen.

## Options compared
| Way | Lag | Works where | Cost to build | Notes |
|---|---|---|---|---|
| **A. WebSocket relay through our Render server** (built now) | phone → Frankfurt → big screen. From Syria roughly 2 × 60-120 ms, so about 120-250 ms | everywhere with internet, any Wi-Fi, mobile data | small: reuses our existing `/ws` server, no new packages | Same approach as Jackbox / AirConsole style party games. Fine for moving and shooting, a bit soft for dodging. |
| B. WebRTC data channel, server only for the handshake | same Wi-Fi: 5-30 ms | same Wi-Fi works in most cases (browsers hide local IPs with mDNS, which still works on one network) | medium: offer/answer messages through `/ws`, fallback to A when it fails | No STUN server needed on one Wi-Fi, so no outside service. Some school or hotel Wi-Fi blocks phone-to-phone traffic. |
| C. Bluetooth gamepad emulation | very low | needs a native app on the phone | big | Not possible from a web page. |
| D. Local server on the PC (LAN only) | very low | same Wi-Fi | big: the player must run Node on the PC | Not friendly for a browser game. |

## Decision
- v1 = **A** (done): QR code + 4-letter code, phone page `/pad.html`, up to 4 phones per room, vibration on bites.
- v2 = add **B** as an upgrade on top of A if Ibrahim feels lag in a real test: try WebRTC first, keep the WebSocket as fallback. The server messages needed (`sig`) are a small addition.

## Things to test with real phones
1. Lag feel on home Wi-Fi in Syria (move left/right fast, roll to dodge).
2. Does the QR open the page directly (camera app)?
3. Phone screen stays on while playing (fullscreen request on join; some phones still dim).
4. Vibration works (Android yes; iPhone Safari does not support `navigator.vibrate`).
