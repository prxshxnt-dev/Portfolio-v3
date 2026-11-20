# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Strict Asset Slot Allowlist**: Only two documents may ever exist or be read under `/siteAssets/{assetId}`: `profilePicture` and `favicon`. All other document IDs are rejected.
2. **No Collection Enumeration (`list`)**: `allow list: if false;` on `/siteAssets`. Clients always fetch `siteAssets/profilePicture` and `siteAssets/favicon` directly via `getDoc`.
3. **Exclusive Owner Admin Writes Only**: Creating, updating, or deleting `/siteAssets/{assetId}` requires a Google-authenticated user with `request.auth.token.email_verified == true` AND `request.auth.token.email.lower() in ['meinkxun@gmail.com', 'prashant260208@gmail.com']`. No other account can write or delete.
4. **Immutable `assetType` & Identity Integrity**: `incoming().assetType` must equal the path `assetId` and cannot change on update; `incoming().updatedBy` must strictly equal `request.auth.uid`.
5. **Temporal Integrity**: `incoming().updatedAt` must strictly equal `request.time` (server timestamp).
6. **Strict Schema & Payload Bounds**: No shadow fields (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update). `dataUrl` must match the raster image data-URL regex and be bounded to `<= 520000` characters (`<= 150000` for `favicon`).
7. **Default-Deny All Other Paths**: Any other collection (including `/admins` or arbitrary paths) is unconditionally denied by the root `match /{document=**}` rule.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Anonymous client attempts to write `/siteAssets/profilePicture`. -> **PERMISSION_DENIED**.
2. **Non-Admin Authenticated Write**: Verified user `attacker@example.com` attempts to update `/siteAssets/profilePicture`. -> **PERMISSION_DENIED**.
3. **Email Spoofing (Unverified Admin Email)**: User claims `email: 'meinkxun@gmail.com'` with `email_verified: false`. -> **PERMISSION_DENIED**.
4. **Shadow Field Injection on Create**: Verified admin includes extra ghost key `isSuperAdmin: true` in `/siteAssets/profilePicture`. -> **PERMISSION_DENIED**.
5. **Shadow Field Injection on Update**: Verified admin adds `injectedField: "x"` while updating `/siteAssets/favicon`. -> **PERMISSION_DENIED**.
6. **ID Poisoning / Arbitrary Slot Creation**: Verified admin attempts to create `/siteAssets/arbitrary_1500_char_id`. -> **PERMISSION_DENIED**.
7. **Identity Spoofing (`updatedBy`)**: Verified admin sets `updatedBy: "some-other-uid"` instead of `request.auth.uid`. -> **PERMISSION_DENIED**.
8. **Client-Forged Timestamp (`updatedAt`)**: Verified admin supplies a client Date/String instead of `request.time`. -> **PERMISSION_DENIED**.
9. **XSS / Non-Image Data URL Injection**: Verified admin sets `dataUrl: "javascript:alert(1)"` or `"data:text/html;base64,..."`. -> **PERMISSION_DENIED**.
10. **Denial-of-Wallet Oversized Payload**: Verified admin sends a 600KB string in `dataUrl` or 200KB string in `favicon`. -> **PERMISSION_DENIED**.
11. **Collection Enumeration (`list`)**: Unauthenticated or authenticated user attempts `list` query on `/siteAssets` or `/admins`. -> **PERMISSION_DENIED**.
12. **Privilege Escalation (`/admins` self-write)**: Non-admin user attempts to create `/admins/{theirUid}` with `{ role: 'admin' }`. -> **PERMISSION_DENIED**.
