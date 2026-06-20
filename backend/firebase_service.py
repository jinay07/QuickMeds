import os
import firebase_admin
from firebase_admin import credentials, firestore, storage
from config import FIREBASE_KEY_PATH
from datetime import datetime, date, timedelta

_db = None
_firebase_available = False

def _init_firebase():
    global _db, _firebase_available
    if _firebase_available:
        return
    
    if os.path.exists(FIREBASE_KEY_PATH):
        try:
            if not firebase_admin._apps:
                cred = credentials.Certificate(FIREBASE_KEY_PATH)
                firebase_admin.initialize_app(cred, {
                    'storageBucket': 'quickmeds57.firebasestorage.app'
                })
            _db = firestore.client()
            _firebase_available = True
            print("Firebase connected successfully.")
        except Exception as e:
            print(f"Firebase init failed: {e}. Falling back to CSV-only mode.")
    else:
        print("No firebase_key.json found. Running in CSV-only mode.")

_init_firebase()  # Called at module load — kept intentional for fast first-request response


def upload_prescription_to_storage(image_bytes: bytes, file_path: str, content_type: str = 'image/jpeg') -> str | None:
    """
    Uploads prescription image bytes to Firebase Storage.
    Uses a service account OAuth2 token + Firebase Storage REST API directly,
    which works with the new .firebasestorage.app bucket format.
    """
    try:
        import requests as http_requests
        from urllib.parse import quote
        from google.oauth2 import service_account as sa
        from google.auth.transport.requests import Request as GoogleAuthRequest

        SCOPES = [
            'https://www.googleapis.com/auth/firebase.storage',
            'https://www.googleapis.com/auth/cloud-platform',
        ]
        creds = sa.Credentials.from_service_account_file(FIREBASE_KEY_PATH, scopes=SCOPES)
        creds.refresh(GoogleAuthRequest())

        bucket = 'quickmeds57.firebasestorage.app'
        encoded_name = quote(file_path, safe='')
        upload_url = f'https://firebasestorage.googleapis.com/v0/b/{bucket}/o?uploadType=media&name={encoded_name}'

        resp = http_requests.post(
            upload_url,
            headers={
                'Authorization': f'Bearer {creds.token}',
                'Content-Type': content_type,
            },
            data=image_bytes,
            timeout=30,
        )

        if resp.ok:
            data = resp.json()
            download_token = data.get('downloadTokens', '')
            url = f'https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{encoded_name}?alt=media&token={download_token}'
            return url
        else:
            print(f'[upload_prescription_to_storage] HTTP {resp.status_code}: {resp.text}')
            return None

    except Exception as e:
        print(f'[upload_prescription_to_storage] Error: {e}')
        return None



def search_medicine_firebase(corrected_name):
    """
    Searches for a medicine document in Firestore by name.
    Returns a dict or None.
    """
    if not _firebase_available or _db is None:
        return None

    try:
        # Try exact match first
        docs = _db.collection('medicines') \
                  .where('name', '==', corrected_name) \
                  .limit(1) \
                  .stream()

        for doc in docs:
            return doc.to_dict()

    except Exception as e:
        print(f"Firebase search error: {e}")
    
    return None


def format_timestamp(ts):
    """
    Formats a Firestore Timestamp or other date objects to a human-readable string like 'Today, 3:45 PM'.
    """
    if not ts:
        return ""
    
    dt = None
    if hasattr(ts, 'to_datetime'):
        try:
            dt = ts.to_datetime()
        except Exception:
            pass
            
    if not dt and isinstance(ts, datetime):
        dt = ts
        
    if not dt and isinstance(ts, (int, float)):
        try:
            if ts > 200000000000:
                ts = ts / 1000.0
            dt = datetime.fromtimestamp(ts)
        except Exception:
            pass
            
    if not dt and isinstance(ts, str):
        try:
            dt = datetime.fromisoformat(ts.replace('Z', '+00:00'))
        except Exception:
            return ts
            
    if not dt:
        return str(ts)
        
    # Strip timezone for timezone-naive date comparison
    if dt.tzinfo is not None:
        dt = dt.replace(tzinfo=None)
        
    today = date.today()
    if dt.date() == today:
        day_str = "Today"
    elif dt.date() == today - timedelta(days=1):
        day_str = "Yesterday"
    else:
        day_str = dt.strftime("%B %d, %Y")
        
    time_str = dt.strftime("%I:%M %p")
    if time_str.startswith('0'):
        time_str = time_str[1:]
    return f"{day_str}, {time_str}"


def get_user_chat_context(user_id: str):
    """
    Fetches the 3 most recent orders of a user from Firestore and returns a formatted dict.
    """
    if not _firebase_available or _db is None:
        # Mocking data for development since no Firebase Admin Key is provided
        from datetime import datetime, timedelta
        return {
            "recent_orders": [
                {
                    "orderId": "ORD-1092-441",
                    "status": "Dispatched",
                    "estimatedDelivery": format_timestamp(datetime.now() + timedelta(minutes=10)),
                    "items": [],
                    "totalAmount": 120.00,
                    "sellerId": "QuickMeds Main Store"
                }
            ]
        }

    try:
        orders_ref = _db.collection('orders')
        # Query 3 most recent orders
        docs = orders_ref.where('userId', '==', user_id).order_by('createdAt', direction=firestore.Query.DESCENDING).limit(3).stream()
        
        recent_orders = []
        for doc in docs:
            data = doc.to_dict()
            order_id = doc.id
            
            # Extract status
            status = data.get("status", "")
            
            # Extract estimatedDelivery formatted string
            est_delivery_raw = data.get("estimatedDelivery")
            estimated_delivery_str = format_timestamp(est_delivery_raw)
            
            # Extract items as a list of medicine names and quantities
            raw_items = data.get("items", [])
            items = []
            for item in raw_items:
                if isinstance(item, dict):
                    items.append({
                        "name": item.get("name", ""),
                        "quantity": item.get("quantity", 1)
                    })
            
            # Extract total amount and pharmacy ID
            total_amount = data.get("totalAmount", 0)
            seller_id = data.get("pharmacyId", "")
            
            recent_orders.append({
                "orderId": order_id,
                "status": status,
                "estimatedDelivery": estimated_delivery_str,
                "items": items,
                "totalAmount": total_amount,
                "sellerId": seller_id
            })
            
        return {"recent_orders": recent_orders}

    except Exception as e:
        print(f"Firestore get_user_chat_context error: {e}")
        return {"recent_orders": [], "error": "Could not fetch orders"}
