import express from 'express';
import { chat, isOrderConfirmation } from '../services/mistralService.js';
import { validateOrder, parseOrderJSON } from '../services/orderValidator.js';
import { addMessage, getMessages } from '../memory/sessionStore.js';
import { createOrder } from '../services/orderService.js';
import { getCachedResponse, setCachedResponse } from '../services/responseCache.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { sessionId, message, language } = req.body;

    if (!sessionId || !message) {
      return res.status(400).json({
        error: 'sessionId and message are required'
      });
    }

    // Add user message to session with language context
    addMessage(sessionId, 'user', message);

    // Check cache first for common queries
    const cachedResponse = getCachedResponse(message);
    if (cachedResponse) {
      addMessage(sessionId, 'assistant', cachedResponse);
      return res.json({
        reply: cachedResponse,
        orderConfirmed: false,
        cached: true
      });
    }

    // Get conversation history
    const messages = getMessages(sessionId);

    // Call Mistral API with language hint
    const aiResponse = await chat(messages, language);

    // Cache the response if appropriate
    setCachedResponse(message, aiResponse);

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

          return res.json({
            reply: errorMessage,
            orderConfirmed: false
          });
        }

        // Extract any text before the JSON (conversational confirmation)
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

        return res.json({
          reply: confirmationMessage,
          orderConfirmed: true,
          orderData: {
            orderId,
            ...validation.order
          }
        });

      } catch (parseError) {
        const errorMessage = 'Sorry, I had trouble processing your order. Could you please confirm again?';
        addMessage(sessionId, 'assistant', errorMessage);

        return res.json({
          reply: errorMessage,
          orderConfirmed: false
        });
      }
    }

    // Normal conversation response
    return res.json({
      reply: aiResponse,
      orderConfirmed: false
    });

  } catch (error) {
    console.error('Chat error:', error);

    return res.status(500).json({
      reply: 'Sorry, I encountered an error. Please try again.',
      orderConfirmed: false,
      error: error.message
    });
  }
});

export default router;
