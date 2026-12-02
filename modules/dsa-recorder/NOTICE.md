# Third-party notices — dsa-recorder

This module is derived from **JemRec** (Apache License 2.0; https://github.com/jemcik/JemRec), taken at upstream commit `46acb3051bbe06c0ab59679995bef0c0378ada58`. The Apache-2.0 licence is retained; every deviation is listed in [PROVENANCE.md](PROVENANCE.md). Text derived from JemRec's own `NOTICE.md` follows, limited to what this module uses.

## libadb-android

Copyright 2021 Muntashir Al-Islam. Dual licensed GPL-3.0-or-later **OR** Apache-2.0; taken here under **Apache-2.0**, which the author offers. https://github.com/MuntashirAkon/libadb-android. The library has never had a security audit (stated by JemRec and repeated here). Pulls in `spake2-android` (BoringSSL's SPAKE2, Apache-2.0 / OpenSSL licence) for pairing.

## Bouncy Castle

Copyright 2000-2025 The Legion of the Bouncy Castle Inc., MIT-style licence. Used only to assemble the self-signed X.509 certificate that carries the app's ADB public key. https://www.bouncycastle.org/licence.html

## Conscrypt

Copyright The Android Open Source Project, Apache-2.0. Bundled because pairing needs RFC 5705 exported keying material, which the platform's own Conscrypt hides behind the hidden-API blocklist. https://github.com/google/conscrypt

## scrcpy (arrives with the recorder source, step S2)

Copyright 2018 Genymobile, Apache-2.0. An audio-only fork of `scrcpy-server` v4.1 will be vendored as source under `shellserver/`, with the licence text in `shellserver/LICENSE-scrcpy` and every modification marked `PATCHED:` and listed in `shellserver/PATCHES.md`. **Not yet present in this module.**
