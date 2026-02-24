"""
Order Management System
Handles menu loading, order tracking, customer data, and business logic
"""

import json
import os
import re
from datetime import datetime
from typing import Dict, List, Optional
import sqlite3


class OrderManager:
    def __init__(self, menu_file="menu.json", db_file="orders.db"):
        self.menu_file = menu_file
        self.db_file = db_file
        self.menu = self._load_menu()
        self._init_database()

    def _load_menu(self) -> dict:
        """Load menu from JSON file"""
        with open(self.menu_file, 'r', encoding='utf-8') as f:
            return json.load(f)

    def _init_database(self):
        """Initialize SQLite database for orders and customers"""
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        # Create customers table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                phone TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                address TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_order_at TIMESTAMP
            )
        ''')

        # Create orders table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT UNIQUE NOT NULL,
                customer_id INTEGER,
                items TEXT NOT NULL,
                total_price REAL NOT NULL,
                status TEXT DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (customer_id) REFERENCES customers (id)
            )
        ''')

        # Create order preferences table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS customer_preferences (
                customer_id INTEGER PRIMARY KEY,
                favorite_items TEXT,
                FOREIGN KEY (customer_id) REFERENCES customers (id)
            )
        ''')

        conn.commit()
        conn.close()

    def check_business_hours(self) -> Dict[str, any]:
        """Check if restaurant is currently open"""
        now = datetime.now()
        day_name = now.strftime('%A').lower()
        current_time = now.strftime('%H:%M')

        hours = self.menu['business_hours'].get(day_name)
        if not hours:
            return {"open": False, "message": "Restaurant is closed today"}

        open_time = hours['open']
        close_time = hours['close']

        # Handle midnight closing (00:00)
        if close_time == "00:00":
            close_time = "23:59"

        is_open = open_time <= current_time <= close_time

        if is_open:
            return {
                "open": True,
                "message": f"Restaurant is open until {close_time}",
                "closes_at": close_time
            }
        else:
            return {
                "open": False,
                "message": f"Restaurant is closed. Opens at {open_time}",
                "opens_at": open_time
            }

    def get_menu_items(self, category: Optional[str] = None) -> List[Dict]:
        """Get menu items, optionally filtered by category"""
        if category:
            return self.menu['categories'].get(category, [])

        # Return all items
        all_items = []
        for cat_items in self.menu['categories'].values():
            all_items.extend(cat_items)
        return all_items

    def get_popular_items(self) -> List[Dict]:
        """Get popular menu items"""
        popular = []
        for cat_items in self.menu['categories'].values():
            popular.extend([item for item in cat_items if item.get('popular', False)])
        return popular

    def check_item_availability(self, item_id: str) -> Dict[str, any]:
        """Check if a menu item is available"""
        for cat_items in self.menu['categories'].values():
            for item in cat_items:
                if item['id'] == item_id:
                    return {
                        "available": item['available'],
                        "item": item
                    }
        return {"available": False, "item": None, "error": "Item not found"}

    def search_item_by_name(self, name: str) -> Optional[Dict]:
        """Search for menu item by name (fuzzy match)"""
        name_lower = name.lower()

        # First try exact match
        for cat_items in self.menu['categories'].values():
            for item in cat_items:
                if item['name'].lower() == name_lower or item['name_urdu'].lower() == name_lower:
                    return item

        # Then try partial match
        for cat_items in self.menu['categories'].values():
            for item in cat_items:
                if name_lower in item['name'].lower() or name_lower in item['name_urdu'].lower():
                    return item

        return None

    def calculate_order_total(self, items: List[Dict]) -> Dict[str, any]:
        """Calculate total price for order items"""
        total = 0
        item_details = []
        unavailable_items = []

        for order_item in items:
            item_id = order_item.get('id')
            quantity = order_item.get('quantity', 1)

            # Find item in menu
            menu_item = None
            for cat_items in self.menu['categories'].values():
                for item in cat_items:
                    if item['id'] == item_id:
                        menu_item = item
                        break

            if not menu_item:
                continue

            if not menu_item['available']:
                unavailable_items.append(menu_item['name'])
                continue

            item_total = menu_item['price'] * quantity
            total += item_total

            item_details.append({
                "name": menu_item['name'],
                "name_urdu": menu_item['name_urdu'],
                "quantity": quantity,
                "price": menu_item['price'],
                "total": item_total
            })

        return {
            "items": item_details,
            "total": total,
            "unavailable_items": unavailable_items
        }

    def validate_phone_number(self, phone: str) -> Dict[str, any]:
        """Validate Pakistani phone number"""
        # Remove spaces and dashes
        phone = re.sub(r'[\s\-]', '', phone)

        # Check Pakistani formats: 03XXXXXXXXX or +923XXXXXXXXX
        if re.match(r'^03\d{9}$', phone):
            return {"valid": True, "phone": phone}
        elif re.match(r'^\+923\d{9}$', phone):
            return {"valid": True, "phone": phone}
        elif re.match(r'^923\d{9}$', phone):
            return {"valid": True, "phone": f"+{phone}"}
        else:
            return {
                "valid": False,
                "error": "Invalid phone number. Please provide in format: 03XXXXXXXXX"
            }

    def save_customer(self, name: str, phone: str, address: str) -> int:
        """Save or update customer information"""
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        # Check if customer exists
        cursor.execute('SELECT id FROM customers WHERE phone = ?', (phone,))
        result = cursor.fetchone()

        if result:
            # Update existing customer
            customer_id = result[0]
            cursor.execute('''
                UPDATE customers
                SET name = ?, address = ?, last_order_at = CURRENT_TIMESTAMP
                WHERE id = ?
            ''', (name, address, customer_id))
        else:
            # Insert new customer
            cursor.execute('''
                INSERT INTO customers (name, phone, address, last_order_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            ''', (name, phone, address))
            customer_id = cursor.lastrowid

        conn.commit()
        conn.close()

        return customer_id

    def get_customer_by_phone(self, phone: str) -> Optional[Dict]:
        """Get customer information by phone number"""
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        cursor.execute('''
            SELECT id, name, phone, address, last_order_at
            FROM customers WHERE phone = ?
        ''', (phone,))

        result = cursor.fetchone()
        conn.close()

        if result:
            return {
                "id": result[0],
                "name": result[1],
                "phone": result[2],
                "address": result[3],
                "last_order_at": result[4]
            }
        return None

    def get_customer_preferences(self, customer_id: int) -> List[str]:
        """Get customer's favorite items"""
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        cursor.execute('''
            SELECT favorite_items FROM customer_preferences
            WHERE customer_id = ?
        ''', (customer_id,))

        result = cursor.fetchone()
        conn.close()

        if result and result[0]:
            return json.loads(result[0])
        return []

    def update_customer_preferences(self, customer_id: int, item_ids: List[str]):
        """Update customer's favorite items based on order history"""
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        cursor.execute('''
            INSERT OR REPLACE INTO customer_preferences (customer_id, favorite_items)
            VALUES (?, ?)
        ''', (customer_id, json.dumps(item_ids)))

        conn.commit()
        conn.close()

    def create_order(self, customer_id: int, items: List[Dict], total: float) -> str:
        """Create a new order and return order ID"""
        # Generate order ID
        order_id = f"ORD{datetime.now().strftime('%Y%m%d%H%M%S')}"

        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        cursor.execute('''
            INSERT INTO orders (order_id, customer_id, items, total_price, status)
            VALUES (?, ?, ?, ?, 'pending')
        ''', (order_id, customer_id, json.dumps(items), total))

        conn.commit()
        conn.close()

        # Update customer preferences
        item_ids = [item.get('id') for item in items if item.get('id')]
        self.update_customer_preferences(customer_id, item_ids)

        return order_id

    def get_order_status(self, order_id: str) -> Optional[Dict]:
        """Get order status by order ID"""
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        cursor.execute('''
            SELECT o.order_id, o.total_price, o.status, o.created_at,
                   c.name, c.phone, c.address
            FROM orders o
            JOIN customers c ON o.customer_id = c.id
            WHERE o.order_id = ?
        ''', (order_id,))

        result = cursor.fetchone()
        conn.close()

        if result:
            return {
                "order_id": result[0],
                "total": result[1],
                "status": result[2],
                "created_at": result[3],
                "customer_name": result[4],
                "customer_phone": result[5],
                "customer_address": result[6]
            }
        return None

    def update_order_status(self, order_id: str, status: str):
        """Update order status (pending, confirmed, preparing, out_for_delivery, delivered)"""
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()

        cursor.execute('''
            UPDATE orders SET status = ? WHERE order_id = ?
        ''', (status, order_id))

        conn.commit()
        conn.close()
