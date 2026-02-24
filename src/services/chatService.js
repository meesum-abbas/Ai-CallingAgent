import { chat as mistralChat, isOrderConfirmation } from './mistralService.js';
import { validateOrder, parseOrderJSON } from './orderValidator.js';
import { createOrder } from './orderService.js';
import { addMessage, getMessages } from '../memory/sessionStore.js';

export async function processTextMessage(sessionId, text) {
  try {
    // Add user message to session
    addMessage(sessionId, 'user', text);

    // Get conversation history
    const messages = getMessages(sessionId);

    // Call Mistral API
    const aiResponse = await mistralChat(messages);

    // Add assistant response to session
    addMessage(sessionId, 'assistant', aiResponse);

    // Check if this is an order confirmation
    if (isOrderConfirmation(aiResponse)) {
      try {
        // Parse JSON from response
        const orderData = parseOrderJSON(aiResponse);

        // Validate order
        const validation = validateOrder(orderData);

        if (!validation.valid) {
          const errorMessage = `Sorry, there was an issue with the order: ${validation.error}. Please confirm your order again.`;
          addMessage(sessionId, 'assistant', errorMessage);

          return {
            reply: errorMessage,
            orderConfirmed: false
          };
        }

        // Extract conversational part before JSON
        let conversationalPart = aiResponse.split('{')[0].trim();
        if (!conversationalPart) {
          conversationalPart = 'Thank you for confirming!';
        }

        // Save order to database
        const orderId = createOrder({
          sessionId,
          customerName: validation.order.customerName,
          phone: validation.order.phone,
          orderType: validation.order.orderType,
          address: validation.order.address,
          items: validation.order.items,
          total: validation.order.total
        });

        const confirmationMessage = `${conversationalPart}\n\nOrder confirmed successfully! Your order number is #${orderId}. We'll prepare it shortly.`;

        return {
          reply: confirmationMessage,
          orderConfirmed: true,
          orderData: {
            orderId,
            ...validation.order
          }
        };

      } catch (parseError) {
        const errorMessage = 'Sorry, I had trouble processing your order. Could you please confirm again?';
        addMessage(sessionId, 'assistant', errorMessage);

        return {
          reply: errorMessage,
          orderConfirmed: false
        };
      }
    }

    // Normal conversation response
    return {
      reply: aiResponse,
      orderConfirmed: false
    };

  } catch (error) {
    console.error('Chat processing error:', error);
    throw error;
  }
}
