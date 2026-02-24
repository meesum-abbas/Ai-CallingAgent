import { menu, findMenuItem } from '../data/menu.js';

export function validateOrder(orderData) {
  try {
    // Check required customer information
    if (!orderData.customerName || !orderData.customerName.trim()) {
      return { valid: false, error: 'Customer name is required' };
    }

    if (!orderData.phone || !orderData.phone.trim()) {
      return { valid: false, error: 'Phone number is required' };
    }

    if (!orderData.address || !orderData.address.trim()) {
      return { valid: false, error: 'Delivery address is required' };
    }

    // Check required fields
    if (!orderData.items || !Array.isArray(orderData.items)) {
      return { valid: false, error: 'Invalid order format: items must be an array' };
    }

    if (orderData.items.length === 0) {
      return { valid: false, error: 'Order must contain at least one item' };
    }

    const validatedItems = [];
    let calculatedSubtotal = 0;

    // Validate each item
    for (const item of orderData.items) {
      if (!item.name || typeof item.quantity !== 'number') {
        return { valid: false, error: 'Each item must have name and quantity' };
      }

      // Find menu item
      const menuItem = findMenuItem(item.name);
      if (!menuItem) {
        return { valid: false, error: `Item not found in menu: ${item.name}` };
      }

      // Validate quantity
      if (item.quantity <= 0 || !Number.isInteger(item.quantity)) {
        return { valid: false, error: `Invalid quantity for ${item.name}` };
      }

      // Validate unit price
      if (item.unitPrice !== menuItem.price) {
        return { valid: false, error: `Price mismatch for ${item.name}` };
      }

      // Recalculate total
      const itemTotal = menuItem.price * item.quantity;
      calculatedSubtotal += itemTotal;

      validatedItems.push({
        name: menuItem.name,
        quantity: item.quantity,
        unitPrice: menuItem.price,
        total: itemTotal
      });
    }

    // Recalculate totals server-side
    const validatedOrder = {
      customerName: orderData.customerName.trim(),
      phone: orderData.phone.trim(),
      address: orderData.address.trim(),
      orderType: orderData.orderType || 'delivery',
      items: validatedItems,
      subtotal: calculatedSubtotal,
      tax: Math.round(calculatedSubtotal * 0.05), // 5% tax
      total: calculatedSubtotal + Math.round(calculatedSubtotal * 0.05)
    };

    return { valid: true, order: validatedOrder };
  } catch (error) {
    return { valid: false, error: `Validation error: ${error.message}` };
  }
}

export function parseOrderJSON(text) {
  try {
    // Extract JSON from markdown code blocks if present
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/```\s*([\s\S]*?)\s*```/);
    const jsonText = jsonMatch ? jsonMatch[1] : text;

    return JSON.parse(jsonText.trim());
  } catch (error) {
    throw new Error('Failed to parse order JSON');
  }
}
