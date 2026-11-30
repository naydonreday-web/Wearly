# Wearly Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Private Styling History)**: Every user profile, preference memory, conversation, message, and bookmark lives under `/users/{userId}` and is readable/writable ONLY by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Parent-Child Relational Integrity**: Every `/users/{userId}/conversations/{conversationId}/messages/{messageId}` write verifies that the parent conversation exists (`exists(/databases/$(database)/documents/users/$(userId)/conversations/$(conversationId))`), its `userId` matches `request.auth.uid`, and `message.conversationId == conversationId`.
3. **Immutable Ownership & Timestamps**: `uid`, `userId`, `id`, `conversationId`, and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
4. **Bounded Payloads & Anti-Shadow-Field Guards**: Every collection enforces `keys().hasAll(...)` + `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, strict `.size()` limits on every string and array, and ID regex `^[a-zA-Z0-9_\-]+$`.
5. **No Blanket Listing**: `allow list` is permitted only inside owner-scoped subcollections and explicitly evaluates `resource.data.userId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-User Profile Read**: User B attempts `get(/users/userA)`.
2. **Unverified Email Write**: User A with `email_verified: false` attempts `create(/users/userA)`.
3. **Identity Spoofing on Create**: User A attempts `create(/users/userA/conversations/c1)` with `userId: "userB"`.
4. **Shadow Field Injection on Profile**: User A attempts `create(/users/userA)` with extra field `isAdmin: true`.
5. **Privilege / Ownership Mutation on Update**: User A attempts `update(/users/userA/conversations/c1)` changing `userId` or `createdAt`.
6. **Client-Spoofed Timestamp**: User A attempts `create(/users/userA/bookmarks/b1)` with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
7. **Orphaned Message Write**: User A attempts `create(/users/userA/conversations/nonexistent/messages/m1)`.
8. **ID Poisoning**: User A attempts `create(/users/userA/bookmarks/../../../evil)` or a 200-char ID.
9. **Oversized String Exhaustion**: User A attempts `create(/users/userA/conversations/c1/messages/m1)` with `content` length > 8000.
10. **Unbounded Array Exhaustion**: User A attempts `update(/users/userA/preferences/profile)` with `preferredStyles` having 20 items (> 15).
11. **Invalid Enum Value**: User A attempts `update(/users/userA/preferences/profile)` with `budgetTier: "unlimited_hack"`.
12. **Blanket User Listing**: User A attempts `list(/users)` to enumerate all user accounts and emails.
