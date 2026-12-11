import json
import os
import firebase_admin
from firebase_admin import credentials, firestore, storage
from config import (
    FIREBASE_CREDENTIALS_PATH,
    FIREBASE_SERVICE_ACCOUNT_JSON,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_UPLOAD_BUCKET,
)
from datetime import datetime, date, timedelta

_db = None
_firebase_available = False


def _load_firebase_credential():
    """Loads Firebase Admin credentials from env JSON, file path, or ADC."""
    raw_json = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON") or FIREBASE_SERVICE_ACCOUNT_JSON
    if raw_json and raw_json.strip():
        service_account_info = json.loads(raw_json)
        return credentials.Certificate(service_account_info), "environment JSON"

    cred_path = (
        os.environ.get("FIREBASE_CREDENTIALS_PATH")
        or os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
        or FIREBASE_CREDENTIALS_PATH
    )
    if cred_path:
        if not os.path.exists(cred_path):
            raise FileNotFoundError(f"Configured Firebase credentials file not found: {cred_path}")
        return credentials.Certificate(cred_path), "credentials file"

    return credentials.ApplicationDefault(), "Application Default Credentials"


def _init_firebase():
    global _db, _firebase_available
    if _firebase_available:
        return

    try:
        if not firebase_admin._apps:
            cred, source = _load_firebase_credential()
            # Validate ADC eagerly if using ApplicationDefault so missing local creds fall back cleanly
            if source == "Application Default Credentials":
                cred.get_credential()
            firebase_admin.initialize_app(cred, {
                'storageBucket': FIREBASE_STORAGE_BUCKET
            })
            print(f"Firebase connected successfully via {source}.")
        _db = firestore.client()
        _firebase_available = True
    except Exception as e:
        print(f"Firebase unavailable ({type(e).__name__}). Running in CSV-only mode.")

_init_firebase()  # Called at module load — kept intentional for fast first-request response


def upload_prescription_to_storage(image_bytes: bytes, file_path: str, content_type: str = 'image/jpeg') -> str | None:
    """
    Uploads prescription image bytes to Firebase Storage.
    Uses a service account OAuth2 token + Firebase Storage REST API directly,
    which works with the new .firebasestorage.app bucket format.
    """
    try:
        from urllib.parse import quote
        # Use firebase_admin storage client (handles authentication internally)
        from firebase_admin import storage as fb_storage
        import uuid
        # No external scopes or service account handling needed here
        
        # Get default bucket configured in firebase_admin initialization
        # Explicitly specify bucket name (matches Firebase project)
        bucket = fb_storage.bucket(FIREBASE_UPLOAD_BUCKET)
        blob = bucket.blob(file_path)
        token = uuid.uuid4().hex
        blob.metadata = {'firebaseStorageDownloadTokens': token}
        blob.upload_from_string(image_bytes, content_type=content_type)
        # Build download URL
        encoded_name = quote(file_path, safe='')
        url = f'https://firebasestorage.googleapis.com/v0/b/{bucket.name}/o/{encoded_name}?alt=media&token={token}'
        return url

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
