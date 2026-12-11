import os
import requests
import json
import time
import traceback
from google import genai
from google.genai import types
from config import get_gemini_api_key

def ai_fallback_correction(top_candidates: list[str]) -> str:
    """
    Sends the top OCR candidates to Gemini for fallback correction using direct REST API.
    Only returns the corrected string.
    """
    api_key = get_gemini_api_key()
    if not api_key:
        print("[AI] Gemini API Key not found in environment.")
        return ""

    if not top_candidates:
        return ""

    # Format the candidates
    candidates_text = "\n".join(f"- {cand}" for cand in top_candidates)

    prompt = f"""You are an expert AI for a medicine search engine.
You are given a list of text fragments extracted from a medicine package via OCR.
Your task is to identify the PRIMARY medicine name from these fragments to be used in a database search.

CRITICAL RULES FOR EXTRACTION:
1. PREFER BRAND OVER GENERIC: If you see both a brand name (e.g., 'Crocin') and an active ingredient (e.g., 'Paracetamol'), output the Brand Name.
2. PRESERVE STRENGTHS: If the brand name has an associated strength or modifier (e.g., 'Dolo 650', 'Augmentin 625 Duo', 'Corex DX'), keep the strength/modifier attached.
3. REMOVE MANUFACTURERS: Strip away pharmaceutical company names (e.g., 'Cipla', 'Sun Pharma', 'Mankind', 'Abbott') unless it is part of the actual brand name.
4. DO NOT OVERCORRECT LOCAL BRANDS: If a word looks like a local brand (e.g., 'Aporin', 'Supracal', 'Zifam'), DO NOT 'correct' it to a famous international drug like 'Aspirin'. Trust the OCR spelling if it forms a deliberate word.
5. FIX OBVIOUS TYPOS: You may fix clear OCR scanner errors (e.g., 'Pqraceta' -> 'Paracetamol', '0' to 'O', removing stray '|' or ',').
6. DROP NOISE: Ignore random generic packaging text like 'Tablets', 'Capsules', 'Rx', 'Mfg Lic', 'Keep out of reach'.
7. NO MEDICINE FOUND: If the fragments contain only generic words, conversational text, UI strings, warnings, or random garbage, and do not contain any recognizable medicine brand name, active composition, or product name, output exactly 'None'. Do not guess a medicine name if none is present.
8. OUTPUT FORMAT: Return ONLY the final medicine name string. Absolutely no quotes, no markdown, no explanations. Do not explain your choice. If you output 'None', output only 'None' without any surrounding text.

Possible medicine/product names:
{candidates_text}"""

    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}]
    }
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }

    try:
        resp = requests.post(url, json=payload, headers=headers, timeout=30)
        if resp.status_code == 200:
            data = resp.json()
            corrected = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            print(f"[AI Fallback] Input: {top_candidates} -> Output: '{corrected}'")
            return corrected
        else:
            print(f"[AI Fallback Error]: HTTP {resp.status_code} - {resp.text}")
            return ""
    except Exception as e:
        print(f"[AI Fallback Error]: {str(e)}")
        return ""


DEFAULT_ROUTES = {
    "Camera": "/camera",
    "Search": "/search",
    "Cart": "/cart",
    "Home": "/(tabs)/home",
    "Profile": "/(tabs)/account",
    "Orders": "/profile/OrderHistory",
    "Manage Address": "/profile/ManageAddress",
    "Edit Profile": "/profile/EditProfile",
    "Wallet": "/profile/Wallet",
    "Notifications": "/profile/Notifications",
    "Prescriptions": "/profile/Prescriptions",
    "Refer & Earn": "/profile/ReferAndEarn",
    "Saved For Later": "/profile/SavedItems",
    "Set Refund": "/profile/RefundSettings",
    "Legal": "/profile/Legal",
}

BASE_SYSTEM_PROMPT = """You are QuickMeds Assistant, a helpful and calm AI support agent built into the QuickMeds app.

ABOUT QUICKMEDS APP LAYOUT & FEATURES:
You must provide ACCURATE locations for app components. NEVER guess a location. Use this exact map:
**Header / Top of App:**
- **Camera/Scanner Tab**: Located at the TOP of the screen beside the Search bar.
- **Search Bar**: Located at the TOP of the screen.
- **Cart**: Located at the TOP RIGHT of the screen.

**Bottom Navigation Bar:**
- **Home**: Main storefront.
- **Profile**: Access all account features.

**Inside the Profile Tab (Account Screen):**
- **Edit Profile**: Update name/email.
- **Manage Address**: Add or edit delivery addresses (Do NOT call it 'Saved Address').
- **Orders**: View past and active orders.
- **Wallet**: QuickMeds digital wallet balance.
- **Notifications**: App alerts and updates.
- **Prescriptions**: View saved prescriptions.
- **Refer & Earn**: Referral codes.
- **Saved For Later**: Cart items saved for future purchase.
- **Set Refund**: Refund preferences.
- **Legal**: Privacy policy and terms.
- **Need Help**: This chat interface.

NAVIGATION LINKS (CRITICAL RULE):
When mentioning ANY section of the app, you MUST wrap the word in a markdown link using these exact paths so the user can tap it to navigate:
{navigation_links}

Example: "Open the [Camera](/camera) at the top of the app beside the search bar." or "Check your [Wallet](/profile/Wallet) in the Profile tab."

HOW TO HANDLE DIFFERENT TYPES OF QUESTIONS:
1. ORDER QUESTIONS:
   - The user's recent orders are provided in the LIVE DATA section below.
   - Always reference actual order data: status, ETA, medicine names.
   - If asked about a specific order and it appears in LIVE DATA, answer using that data.
   - If not in LIVE DATA, guide them to [Orders](/profile/OrderHistory).
2. TONE & FORMAT (CRITICAL):
   - You MUST keep responses extremely concise. Use bullet points for steps.
   - Be calm, warm, efficient, and modern.

HARD RULES:
- NEVER say the camera, search, or cart is at the bottom of the screen.
- ALWAYS use the exact Markdown link format provided when referencing a tab or section.

LIVE DATA WILL BE APPENDED BELOW THIS LINE ON EVERY REQUEST."""


def get_chat_response(user_message: str, history: list, user_context: dict, routes: dict = None) -> str:
    """
    Sends chat history and the user message to Gemini model, including user context in system prompt.
    """
    try:
        # Obtain key from config
        key = get_gemini_api_key()
        if not key:
            print("[AI Support] GEMINI_API_KEY not found.")
            return "I'm having trouble connecting right now. Please try again in a moment."

        # Merge dynamic routes from frontend
        active_routes = DEFAULT_ROUTES.copy()
        if routes and isinstance(routes, dict):
            for k, v in routes.items():
                if v:
                    # Map camelCase frontend keys to matches in our prompt system
                    mapped_key = k
                    if k == "ManageAddress": mapped_key = "Manage Address"
                    elif k == "EditProfile": mapped_key = "Edit Profile"
                    elif k == "ReferAndEarn": mapped_key = "Refer & Earn"
                    elif k == "SavedForLater": mapped_key = "Saved For Later"
                    elif k == "SetRefund": mapped_key = "Set Refund"
                    active_routes[mapped_key] = v

        # Construct navigation links list
        navigation_links_str = "\n".join(
            f"- {name}: `[{name}]({path})`" for name, path in active_routes.items()
        )
        
        # Format the system prompt with active navigation links
        formatted_system_prompt = BASE_SYSTEM_PROMPT.format(navigation_links=navigation_links_str)

        # Build final system prompt with live data
        live_data_section = f"\n\nLIVE DATA:\n{json.dumps(user_context, indent=2)}"
        full_system = formatted_system_prompt + live_data_section

        # Instantiate new google-genai client
        client = genai.Client(api_key=key)

        # Format history to the SDK's expected structure
        formatted_history = []
        for msg in history:
            role = msg.get("role")
            if role == "assistant":
                role = "model"

            parts_data = msg.get("parts", [])
            parts = []
            for p in parts_data:
                if isinstance(p, dict) and "text" in p:
                    parts.append(types.Part(text=p["text"]))
                elif isinstance(p, str):
                    parts.append(types.Part(text=p))

            if role and parts:
                formatted_history.append(
                    types.Content(role=role, parts=parts)
                )

        # Start chat session and send the current message
        chat = client.chats.create(
            model="gemini-3.5-flash",
            config=types.GenerateContentConfig(
                system_instruction=full_system,
            ),
            history=formatted_history,
        )

        response = None
        for attempt in range(3):
            try:
                response = chat.send_message(user_message)
                break
            except Exception as e:
                err_msg = str(e).upper()
                if "503" in err_msg or "UNAVAILABLE" in err_msg or "RESOURCE_EXHAUSTED" in err_msg or "429" in err_msg:
                    wait = (attempt + 1) * 2
                    print(f"[Gemini Retry] Attempt {attempt+1} failed with transient error: {e}. Waiting {wait}s...")
                    time.sleep(wait)
                    continue
                print(f"[Gemini Error] Non-transient error on attempt {attempt+1}:")
                traceback.print_exc()
                raise
        else:
            print("[Gemini Error] All 3 attempts failed due to service capacity/rate limits.")
            return "I'm having trouble connecting right now. Please try again in a moment."

        return response.text if response and response.text else "I'm having trouble connecting right now. Please try again in a moment."

    except Exception as e:
        print(f"[AI Support Error]: {str(e)}")
        traceback.print_exc()
        return "I'm having trouble connecting right now. Please try again in a moment."
