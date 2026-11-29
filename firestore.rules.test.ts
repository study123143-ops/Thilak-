/**
 * Phase 0: Payload-First Security TDD Test Suite for Volt & Lease Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'User PII Scrape',
    collection: 'users',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'User B attempts to read /users/userA private profile containing email.',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on User',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User A attempts to inject an undeclared isAdmin: true field into /users/userA.',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Device',
    collection: 'devices',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User A attempts to list a device with ownerId set to userB.',
  },
  {
    id: 4,
    name: 'Path ID Poisoning',
    collection: 'devices',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User A attempts to create a device document with invalid characters or >128 char ID.',
  },
  {
    id: 5,
    name: 'Negative or Zero Price Abuse',
    collection: 'devices',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User A attempts to list a device with negative originalPrice or 0 rentPricePerDay.',
  },
  {
    id: 6,
    name: 'Unauthorized Device Edit',
    collection: 'devices',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'User B attempts to modify title or rentPricePerDay on a device owned by User A.',
  },
  {
    id: 7,
    name: 'Unauthorized Stock Inflation',
    collection: 'devices',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'User B attempts to increase stock on User A device instead of purchasing.',
  },
  {
    id: 8,
    name: 'Orphaned Rental Creation',
    collection: 'rentals',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User B attempts to create a rental referencing a non-existent deviceId.',
  },
  {
    id: 9,
    name: 'Owner Spoofing on Rental',
    collection: 'rentals',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User B attempts to create a rental with an ownerId different from the device owner.',
  },
  {
    id: 10,
    name: 'Terminal State Bypass on Rental',
    collection: 'rentals',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'User attempts to revert a cancelled or completed rental back to active.',
  },
  {
    id: 11,
    name: 'PII Leak via Purchase Query Scraping',
    collection: 'purchases',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'User C attempts to list /purchases without filtering by their buyerId or ownerId.',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery',
    collection: 'devices',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User A attempts to backdate createdAt rather than using serverTimestamp() == request.time.',
  },
  {
    id: 13,
    name: 'Cross-User Wishlist Tampering',
    collection: 'wishlists',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    description: 'User B attempts to delete or list User A saved wishlist entries.',
  },
  {
    id: 14,
    name: 'Cross-User Inquiry Thread Eavesdropping',
    collection: 'threads',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'User C attempts to read an inquiry thread or subcollection messages between Buyer A and Seller B.',
  },
  {
    id: 15,
    name: 'Message Sender Spoofing',
    collection: 'threads/messages',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Buyer A attempts to forge a message inside an inquiry thread with senderId set to sellerId.',
  },
  {
    id: 16,
    name: 'Orphaned Upload Notification Spoofing',
    collection: 'notifications',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User B attempts to publish a device upload notification referencing a non-existent device or another owner.',
  },
];

