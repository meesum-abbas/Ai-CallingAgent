# Restaurant Voice Ordering System

Advanced LiveKit voice agent for restaurant ordering with menu integration, order management, and customer preferences.

## Features

✅ **Menu Integration**
- Load menu items from JSON with prices
- Category-based menu (appetizers, main course, breads, drinks)
- Popular items and combos
- Real-time availability checking

✅ **Order Management**
- Calculate order totals with item breakdown
- Generate unique order IDs
- Track order status (pending, confirmed, preparing, out_for_delivery, delivered)
- SQLite database for persistent storage

✅ **Customer Management**
- Save customer information (name, phone, address)
- Remember customer preferences and favorite items
- Returning customer recognition
- Phone number validation (Pakistani format)

✅ **Smart Features**
- Business hours checking
- Popular item recommendations
- Item availability verification
- Order history tracking
- Personalized suggestions based on past orders

✅ **Multi-language Support**
- English and Roman Urdu
- Automatic language detection
- Natural conversation flow

✅ **Voice Customization**
- ElevenLabs TTS for natural Urdu pronunciation
- Deepgram STT with multi-language support
- Mistral AI for intelligent conversation

## Setup

1. Install dependencies:
```bash
pip install -r agent-requirements.txt
```

2. Configure environment variables in `.env`:
```
MISTRAL_API_KEY=your_key
DEEPGRAM_API_KEY=your_key
ELEVENLABS_API_KEY=your_key
LIVEKIT_API_KEY=your_key
LIVEKIT_API_SECRET=your_secret
LIVEKIT_URL=ws://localhost:7880
```

3. Start LiveKit server:
```bash
docker-compose up -d
```

4. Run the voice agent:
```bash
python voice_agent.py dev
```

## Files

- `voice_agent.py` - Main voice agent with function calling
- `order_manager.py` - Order and customer management system
- `menu.json` - Restaurant menu with prices and availability
- `orders.db` - SQLite database (auto-created)

## Function Tools

The agent has access to these functions:

1. `check_business_hours()` - Check if restaurant is open
2. `get_menu(category)` - Get menu items by category
3. `get_popular_items()` - Get popular recommendations
4. `check_item_availability(item_name)` - Check if item is available
5. `calculate_order_total(items)` - Calculate total with breakdown
6. `validate_phone_number(phone)` - Validate phone format
7. `get_customer_info(phone)` - Get returning customer data
8. `save_order(name, phone, address, items, total)` - Save order to database
9. `get_order_status(order_id)` - Check order status

## Order Flow

1. Check business hours
2. Greet customer (English or Roman Urdu)
3. Check if returning customer
4. Show menu and popular items
5. Take order with availability checks
6. Calculate total price
7. Collect customer details (name, phone, address)
8. Validate phone number
9. Confirm all details
10. Save order and provide order ID
11. Give estimated delivery time

## Database Schema

**customers**
- id, phone, name, address, created_at, last_order_at

**orders**
- id, order_id, customer_id, items, total_price, status, created_at

**customer_preferences**
- customer_id, favorite_items

## Customization

Edit `menu.json` to update:
- Menu items and prices
- Business hours
- Item availability
- Popular items
- Combo deals
