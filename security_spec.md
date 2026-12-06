# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Strict Asset Slot Allowlist**: Only six documents may ever exist or be read under `/siteAssets/{assetId}`: `profilePicture`, `favicon`, `footerStanding`, `landingImage1`, `landingImage2`, and `landingImage3`. All other document IDs are rejected.
2. **Strict Config Slot Allowlist**: Only `projectsIndex` and `crowdPosition` may ever exist or be read under `/portfolioConfig/{configId}`.
3. **Path Variable Hardening for Projects**: `/projects/{projectId}` requires `projectId` to match `^[a-zA-Z0-9_\-]+$` with length `1..64`.
4. **No Collection Enumeration (`list`)**: `allow list: if false;` on `/siteAssets`, `/portfolioConfig`, and `/projects`. Clients always fetch `/portfolioConfig/projectsIndex`, `/portfolioConfig/crowdPosition`, and individual `/projects/{id}` documents via `getDoc`.
5. **Exclusive Owner Admin Writes Only**: Creating, updating, or deleting any document requires a Google-authenticated user with `request.auth.token.email_verified == true` AND `request.auth.token.email.lower() in ['meinkxun@gmail.com', 'prashant260208@gmail.com']`.
6. **Immutable Keys & Identity Integrity**: `assetType`, `configType`, and project `id` must match their path variables and cannot change on update; `updatedBy` must strictly equal `request.auth.uid`.
7. **Temporal Integrity**: `updatedAt` must strictly equal `request.time` (server timestamp).
8. **Strict Schema, URL Safety & Payload Bounds**: No shadow fields (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update). All URLs reject `javascript:` / `data:text/html` schemes. Thumbnails and attached project files are bounded to `<= 360000` bytes each, `stack` bounded to `<= 16` items, `projectIds` bounded to `<= 20` items, `deletedDefaultIds` bounded to `<= 10` items, and `crowdPosition` numeric offsets/scales strictly bounded to safe integer ranges (`-35..35`, `55..145`, `-25..25`).
9. **Default-Deny All Other Paths**: Any other collection is unconditionally denied by the root `match /{document=**}` rule.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Anonymous client attempts to write `/siteAssets/profilePicture` or `/projects/new-proj`. -> **PERMISSION_DENIED**.
2. **Non-Admin Authenticated Write**: Verified user `attacker@example.com` attempts to update `/projects/smartops`. -> **PERMISSION_DENIED**.
3. **Email Spoofing (Unverified Admin Email)**: User claims `email: 'meinkxun@gmail.com'` with `email_verified: false`. -> **PERMISSION_DENIED**.
4. **Shadow Field Injection on Create**: Verified admin includes extra ghost key `isSuperAdmin: true` in `/projects/custom-1`. -> **PERMISSION_DENIED**.
5. **Shadow Field Injection on Update**: Verified admin adds `ghostKey: "x"` while updating `/projects/smartops` or `/siteAssets/favicon`. -> **PERMISSION_DENIED**.
6. **ID Poisoning / Arbitrary Slot Creation**: Verified admin attempts to create `/projects/invalid id with spaces!` or `/portfolioConfig/other`. -> **PERMISSION_DENIED**.
7. **Identity Spoofing (`updatedBy`)**: Verified admin sets `updatedBy: "some-other-uid"` instead of `request.auth.uid`. -> **PERMISSION_DENIED**.
8. **Client-Forged Timestamp (`updatedAt`)**: Verified admin supplies a client string instead of `request.time`. -> **PERMISSION_DENIED**.
9. **XSS / Unsafe URL Injection**: Verified admin sets `liveUrl: "javascript:alert(1)"` or `thumbnailUrl: "data:text/html;base64,..."`. -> **PERMISSION_DENIED**.
10. **Denial-of-Wallet Oversized Payload**: Verified admin sends a 400KB `thumbnailUrl` or 25 entries in `projectIds`. -> **PERMISSION_DENIED**.
11. **Collection Enumeration (`list`)**: Any user attempts `list` query on `/projects`, `/siteAssets`, or `/portfolioConfig`. -> **PERMISSION_DENIED**.
12. **Privilege Escalation (`/admins` self-write)**: Non-admin user attempts to create `/admins/{theirUid}` with `{ role: 'admin' }`. -> **PERMISSION_DENIED**.
