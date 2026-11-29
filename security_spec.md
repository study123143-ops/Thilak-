# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **User PII Isolation**: `/users/{userId}` documents contain email and identity info and may only be read or written by the authenticated owner (`request.auth.uid == userId`).
2. **Device Ownership Integrity**: A `/devices/{deviceId}` document can only be created with `ownerId == request.auth.uid` (or deterministic platform catalog seed `seed_*` with `ownerId == 'volt_vault'` when absent). Only the device owner may modify descriptive fields, pricing, or delete the listing.
3. **Purchase & Rental Atomicity / Referential Integrity**: `/rentals/{rentalId}` and `/purchases/{purchaseId}` must reference an existing `/devices/{deviceId}` document via `exists()`, must match `renterId == request.auth.uid` or `buyerId == request.auth.uid`, and must match `ownerId` from the referenced device document.
4. **Terminal State Locking**: Rentals in `completed` or `cancelled` status and purchases in `delivered` status cannot transition further.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on updates with `createdAt` immutable.
6. **Verified Identity**: All mutations require `request.auth != null && request.auth.token.email_verified == true`.
7. **Notification Atomicity**: `/notifications/{notificationId}` documents can only be created when the corresponding `/devices/{deviceId}` exists in the same atomic batch (`existsAfter`), with `ownerId == request.auth.uid` and zero PII fields.
8. **Safe Buyer-Seller Messaging Isolation**: `/threads/{threadId}` and `/threads/{threadId}/messages/{messageId}` contain only display names and inquiry text (zero email, phone, or shipping address) and can only be read or written by the authenticated `buyerId` or `sellerId` of that thread.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **User PII Scrape**: Authenticated User B attempts `get` on `/users/userA`. -> `PERMISSION_DENIED`
2. **Shadow Field Injection on User**: User A attempts `create` on `/users/userA` with extra `isAdmin: true`. -> `PERMISSION_DENIED`
3. **Identity Spoofing on Device**: User A attempts `create` on `/devices/dev1` with `ownerId: "userB"`. -> `PERMISSION_DENIED`
4. **Path ID Poisoning**: User A attempts `create` on `/devices/invalid$id!withSpaces` or 200-char ID. -> `PERMISSION_DENIED`
5. **Negative/Zero Price Abuse**: User A attempts `create` on `/devices/dev1` with `originalPrice: -100` or `rentPricePerDay: 0`. -> `PERMISSION_DENIED`
6. **Unauthorized Device Edit**: User B attempts `update` on User A's device changing `title` or `rentPricePerDay`. -> `PERMISSION_DENIED`
7. **Unauthorized Stock Manipulation**: User B attempts `update` on User A's device setting `stock: 99` instead of decrementing by `1`. -> `PERMISSION_DENIED`
8. **Orphaned Rental**: User B attempts `create` on `/rentals/rent1` referencing non-existent `deviceId: "nonexistent"`. -> `PERMISSION_DENIED`
9. **Owner Spoofing on Rental**: User B attempts `create` on `/rentals/rent1` with `ownerId: "fakeOwner"` that differs from `/devices/{deviceId}.ownerId`. -> `PERMISSION_DENIED`
10. **Terminal State Bypass on Rental**: User B attempts `update` on a `cancelled` rental to revert `status` back to `active`. -> `PERMISSION_DENIED`
11. **PII Leak via Query Scraping**: User C attempts `list` on `/purchases` without filtering by `buyerId == userC` or `ownerId == userC`. -> `PERMISSION_DENIED`
12. **Client Timestamp Forgery**: User A attempts `create` on `/devices/dev1` with backdated `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`
13. **Cross-User Wishlist Tampering**: User B attempts `list`, `create`, or `delete` on User A's `/wishlists` entries (`userId != request.auth.uid`). -> `PERMISSION_DENIED`
14. **Cross-User Inquiry Thread Eavesdropping**: User C attempts `get` or `list` on `/threads/{threadId}` or `/threads/{threadId}/messages` belonging to User A and User B. -> `PERMISSION_DENIED`
15. **Message Sender Spoofing**: Buyer A attempts `create` on `/threads/{threadId}/messages/{messageId}` with `senderId: sellerId`. -> `PERMISSION_DENIED`
16. **Orphaned Upload Notification Spoofing**: User B attempts `create` on `/notifications/{notificationId}` for a device owned by User A or referencing a non-existent `deviceId`. -> `PERMISSION_DENIED`

