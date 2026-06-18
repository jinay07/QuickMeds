# QuickMeds Firestore Architecture

> [!WARNING]
> **Architecture Freeze**: The Firestore architecture is now considered frozen. Do not introduce new collections, rename collections, change relationships, or redesign the schema unless a critical blocker is discovered. Future work should adapt to the existing architecture.

This document provides a comprehensive audit of the actual Firestore schema currently implemented in the QuickMeds codebase. It serves as the source of truth for future projects including the Admin Portal, Delivery Partner App, and Pharmacy Portal.


## 1. Document Structure & Schema

### `users` (Collection)
Stores customer account information.
- `userId` (String): Unique identifier (matches Firebase Auth UID)
- `name` (String): Full name
- `email` (String): Email address
- `mobile` (String): Phone number
- `role` (String): Usually "customer"
- `isDeleted` (Boolean): Soft delete flag
- `location` (GeoPoint): Last known or default coordinates
- `createdAt` / `updatedAt` (Timestamp/String ISO)

**Subcollections under `users/{userId}`:**
- **`addresses`**:
  - `name`, `houseNo`, `street`, `city`, `pincode`, `mobile` (Strings)
  - `type` (String: e.g., "Home", "Work")
  - `createdAt` (Timestamp)
- **`cart`**:
  - `id` / `medicineId` (String): Reference to medicine
  - `category` (String): Medicine category
  - `quantity` (Number)
  - `sellerid` (String): Reference to the specific pharmacy
- **`savedItems`**:
  - `id` (String): Medicine ID
  - `name`, `category`, `company`, `des` (Strings)
  - `imageUrl` (String)
  - `mrp`, `price` (Numbers)
  - `quantity` (Number)
  - `status` (String: e.g., "Saved")
  - `inStock` (Boolean)
  - `date` (Timestamp)

### `orders` (Collection)
Stores all customer orders, split by pharmacy.
- `orderId` (String): Document ID
- `userId` (String): Reference to User
- `pharmacyId` (String): Reference to Pharmacy
- `pharmacyName`, `pharmacyAddress` (Strings)
- `deliveryPartnerId` (String | Null): Reference to Delivery Partner
- `status` (String: e.g., 'pending', 'Dispatched')
- `statusHistory` (Array of Objects): `[{ status, timestamp, message }]`
- `items` (Array of Objects): `[{ medicineId, name, quantity, price, imageUrl }]`
- `totalAmount`, `deliveryFee` (Numbers)
- `paymentMethod` (String: e.g., 'cash')
- `paymentStatus` (String: e.g., 'pending')
- `deliveryAddress` (Object): Snapshot of the user address
- `estimatedDelivery` (String/Timestamp): Formatted ETA
- `deliveryWindow` (Object)
- `breakdown` (Object): `{ itemTotal, gst, deliveryFee, platformFee }`
- `isDeleted` (Boolean)
- `createdAt`, `updatedAt` (Timestamp)

### `medicines` (Collection)
Stores global product catalog information.
*Note: The application uses a hybrid schema for medicines.*
- **Flat Schema**: `medicines/{medicineId}`
- **Categorized Schema**: `medicines/categories/{categoryName}/{medicineId}` (implemented as collection `medicines` -> doc `categories` -> collection `{categoryName}` -> doc `{medicineId}`).
  *Note: The current architecture using Nested Categories is frozen and should be kept as-is unless search performance becomes a critical blocker.*
- **Fields**:
  - `name`, `company`, `category`, `description` (Strings)
  - `imageUrl` (String)
  - `mrp` (Number/String)

### `pharmacies` (Collection)
Stores information about registered sellers/pharmacies.
- `name` (String)
- `contactPhone` (String)
- `address` (Strings)
- `location` (String/Geopoint wrapper)
- `coordinates` (GeoPoint)
- `ownerUid` (String): Reference to pharmacy owner user account
- `approvalStatus` (String)
- `isActive` (Boolean)

**Subcollections under `pharmacies/{pharmacyId}`:**
- **`inventory`**:
  - `medicineId` (String): Reference to `medicines`
  - `stockQuantity` / `stock` (Number)
  - `price` (Number)
  - `category` (String)

### `requestedMedicines` (Collection)
Stores user requests for medicines not found in the catalog.
- `name` (String): Requested medicine name
- `dosage` (String): Requested dosage
- `status` (String: e.g., 'pending')
- `requestedAt` (Timestamp)


## 2. Queries Used in the App

1. **Inventory Lookup (Collection Group Query)**:
   - `collectionGroup('inventory')` `where('medicineId', '==', productId)`
   - Used to find all pharmacies stocking a specific medicine.
2. **Category Fetch**:
   - `collection('medicines', 'categories', categoryName)`
   - Used to list all medicines in a specific category.
3. **Cart & Address Fetch**:
   - `collection('users', userId, 'cart')`
   - `collection('users', userId, 'addresses')` `orderBy('createdAt', 'desc')`
4. **Order History**:
   - `collection('orders')` `where('userId', '==', userId)` `orderBy('createdAt', 'desc')` (with a limit of 3 in the backend AI service).


## 3. Required Indexes

Based on `firestore.indexes.json` and active code:

**Collection Indexes:**
- `orders`: `userId` (ASC), `createdAt` (DESC)
- `orders`: `pharmacyId` (ASC), `createdAt` (DESC)
- `orders`: `deliveryPartnerId` (ASC), `status` (ASC)
- `orders`: `status` (ASC), `createdAt` (DESC)
- `pharmacies`: `approvalStatus` (ASC), `isActive` (ASC)

**Collection Group Indexes:**
- `inventory`: `medicineId` (ASC)


## 4. Security Rules Overview

- **Admins**: Bypass all rules (full read/write access everywhere).
- **Users**: Can read/write their own user document and subcollections (`cart`, `savedItems`, `addresses`).
- **Medicines**: Globally readable by all authenticated and unauthenticated users. Write restricted to Admin.
- **Pharmacies & Inventory**: 
  - Pharmacies are globally readable.
  - Inventory is globally readable via collection group query.
  - Pharmacy owners can create/update/delete their own `pharmacies` document and `inventory` subcollection.
- **Orders**: 
  - Users can read their own orders.
  - Pharmacies can read/update orders where `order.pharmacyId` belongs to them.
  - Delivery Partners can read/update orders assigned to their ID.
- **Delivery Partners**: Readable if `approvalStatus == 'approved'` and `isDeleted == false`. Updatable by the owner.


## 5. Relationships

- **User <-> Orders**: 1:N (Order contains `userId`)
- **Pharmacy <-> Orders**: 1:N (Order contains `pharmacyId`)
- **Pharmacy <-> Inventory**: 1:N (Subcollection)
- **Medicine <-> Inventory**: 1:N (Inventory document contains `medicineId`. Retrieved via `collectionGroup` query)
- **DeliveryPartner <-> Orders**: 1:N (Order contains `deliveryPartnerId`)
- **User <-> Cart/SavedItems/Addresses**: 1:N (Subcollections linked directly to the User's UID path)


## 6. Legacy vs. Planned vs. Actual Architecture

### Planned but Unused / Legacy Collections
The following collections either exist in security rules or were planned, but are **not actively queried or updated** in the current codebase:
1. **`sellers`**: Replaced entirely by `pharmacies`.
2. **`Sliders`**: Exists in rules but completely absent from frontend and backend queries.
3. **`prescriptions`**: Exists in rules. Frontend UI has a placeholder screen ("No Prescriptions") but no active Firestore integration.
4. **`settings`**: No references found in the codebase.
5. **`promotions`**: No references found in the codebase.
6. **`deliveryPartners`**: Security rules and index configurations exist, but the frontend/backend currently pass `null` for `deliveryPartnerId` when creating orders, and no active delivery partner queries are performed.

### Architecture Divergences
- **Medicines Storage**: The architecture planned for flat medicine documents but currently uses a nested path format (`medicines/categories/{categoryName}/{medicineId}`) for categorized items, forcing the app to query multiple paths or hardcode category arrays when searching.
- **Inventory & Pricing**: Pricing was moved out of the `medicines` collection and into the `pharmacies/{pharmacyId}/inventory/{itemId}` subcollection to support multi-vendor pricing.
- **Cart Structure**: Cart documents store a direct reference to a `sellerid`, enforcing that a user explicitly chooses a seller when adding an item to the cart, rather than assigning a seller dynamically at checkout.

## 7. Account Deletion Behavior

When a user permanently deletes their account:

1. Firebase Authentication account is deleted.
2. User document under `users/{userId}` is deleted.
3. All subcollections are deleted:
   - `cart`
   - `addresses`
   - `savedItems`
4. All orders belonging to the user are permanently deleted.
5. Any prescription documents belonging to the user are deleted.
6. Any uploaded prescription files are deleted from Firebase Storage.
