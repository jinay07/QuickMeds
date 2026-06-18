import os
import sys

# Ensure we can import from backend
sys.path.append(os.path.dirname(__file__))

import firebase_service
from firebase_admin import firestore

def migrate_database():
    firebase_service._init_firebase()
    db = firebase_service._db
    print("Starting database migration...")

    # 1. Migrate Medicines
    print("Migrating medicines...")
    categories_ref = db.collection('medicines').document('categories').collections()
    for category_col in categories_ref:
        print(f"  Checking category: {category_col.id}")
        docs = category_col.stream()
        for doc in docs:
            data = doc.to_dict()
            updates = {}
            
            # Map fields
            if 'des' in data:
                if 'description' not in data:
                    updates['description'] = data['des']
                updates['des'] = firestore.DELETE_FIELD
                
            if 'image' in data:
                if 'imageUrl' not in data:
                    updates['imageUrl'] = data['image']
                updates['image'] = firestore.DELETE_FIELD
                
            if updates:
                doc.reference.update(updates)
                print(f"    Updated medicine {doc.id} with {list(updates.keys())}")

    # 2. Migrate Pharmacies
    print("\nMigrating pharmacies...")
    pharmacies = db.collection('pharmacies').stream()
    for doc in pharmacies:
        data = doc.to_dict()
        updates = {}
        
        # Consolidate Name
        old_names = [data.get('businessName'), data.get('pharmacyName')]
        valid_old_names = [n for n in old_names if n]
        if valid_old_names and 'name' not in data:
            updates['name'] = valid_old_names[0]
            
        # Consolidate Phone
        if 'mobile' in data:
            if 'contactPhone' not in data:
                updates['contactPhone'] = data['mobile']
            updates['mobile'] = firestore.DELETE_FIELD
            
        # Consolidate Address
        if 'fullAddress' in data:
            if 'address' not in data:
                updates['address'] = data['fullAddress']
            updates['fullAddress'] = firestore.DELETE_FIELD
            
        # Clean up old name fields
        if 'businessName' in data:
            updates['businessName'] = firestore.DELETE_FIELD
        if 'pharmacyName' in data:
            updates['pharmacyName'] = firestore.DELETE_FIELD

        if updates:
            doc.reference.update(updates)
            print(f"  Updated pharmacy {doc.id} with {list(updates.keys())}")

    # 3. Migrate Users' Saved Items
    print("\nMigrating savedItems...")
    users = db.collection('users').stream()
    for user in users:
        saved_items = db.collection('users').document(user.id).collection('savedItems').stream()
        for item in saved_items:
            data = item.to_dict()
            updates = {}
            
            if 'des' in data:
                if 'description' not in data:
                    updates['description'] = data['des']
                updates['des'] = firestore.DELETE_FIELD
                
            if 'image' in data:
                if 'imageUrl' not in data:
                    updates['imageUrl'] = data['image']
                updates['image'] = firestore.DELETE_FIELD
                
            if updates:
                item.reference.update(updates)
                print(f"  Updated user {user.id} savedItem {item.id} with {list(updates.keys())}")

    print("\nMigration complete!")

if __name__ == '__main__':
    migrate_database()
