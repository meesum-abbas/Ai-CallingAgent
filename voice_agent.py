"""
LiveKit Voice Agent for Restaurant Ordering
Handles real-time voice conversations using Deepgram (STT/TTS) and Mistral (LLM via OpenAI-compatible API)
"""

import asyncio
import logging
import os
import json
from dotenv import load_dotenv

from livekit.agents import (
    AutoSubscribe,
    JobContext,
    WorkerOptions,
    cli,
    AgentSession,
)
from livekit.agents.voice import Agent
from livekit.plugins import deepgram, silero, openai, elevenlabs

from order_manager import OrderManager

load_dotenv()

logger = logging.getLogger("voice-agent")
logger.setLevel(logging.INFO)

# Initialize order manager
order_mgr = OrderManager()


async def entrypoint(ctx: JobContext):
    """
    Main entry point for the voice agent
    Called when a participant joins a room
    """
    logger.info(f"Starting voice agent for room: {ctx.room.name}")

    # Connect to the room
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    # Check business hours
    hours_check = order_mgr.check_business_hours()

    # Get popular items for recommendations
    popular_items = order_mgr.get_popular_items()
    popular_names = [f"{item['name']} (Rs. {item['price']})" for item in popular_items]

    # Create the agent session using Mistral via OpenAI-compatible endpoint
    session = AgentSession(
        vad=silero.VAD.load(),
        stt=deepgram.STT(
            language="multi",  # Enable multi-language detection including Urdu
        ),
        llm=openai.LLM(
            model="mistral-small-latest",
            api_key=os.getenv("MISTRAL_API_KEY"),
            base_url="https://api.mistral.ai/v1",  # Mistral's OpenAI-compatible endpoint
        ),
        tts=elevenlabs.TTS(
            api_key=os.getenv("ELEVENLABS_API_KEY"),
            model="eleven_multilingual_v2",  # Supports Urdu and many languages
        ),
    )

    # Build menu context for the agent
    menu_context = "AVAILABLE MENU:\n"
    for category, items in order_mgr.menu['categories'].items():
        menu_context += f"\n{category.upper()}:\n"
        for item in items:
            status = "✓" if item['available'] else "✗ (unavailable)"
            menu_context += f"- {item['name']} (Rs. {item['price']}) {status}\n"

    # Create the agent with instructions
    agent = Agent(
        instructions=(
            "You are a friendly restaurant ordering assistant that can speak both English and Roman Urdu. "
            "IMPORTANT: Always use Roman Urdu (Urdu written in Latin/English script), never use Urdu script. "
            "\n\n"
            f"RESTAURANT STATUS: {hours_check['message']}\n"
            f"POPULAR ITEMS: {', '.join(popular_names)}\n\n"
            f"{menu_context}\n\n"
            "WORKFLOW:\n"
            "1. Greet the customer warmly in their language (detect if they speak Urdu or English)\n"
            "2. Mention our popular items: Chicken Biryani (Rs. 350) and Beef Karahi (Rs. 450)\n"
            "3. Ask what they would like to order\n"
            "4. Take their order:\n"
            "   - Check the menu above for availability (items marked with ✗ are unavailable)\n"
            "   - If item is unavailable, suggest alternatives\n"
            "   - Confirm quantities for each item\n"
            "   - Calculate total: Add up (price × quantity) for each item\n"
            "   - Show breakdown: 'Item name x quantity = subtotal'\n"
            "5. Once order is confirmed, collect:\n"
            "   - Customer's full name\n"
            "   - Phone number (must be 11 digits starting with 03, e.g., 03001234567)\n"
            "   - Complete delivery address with area/landmarks\n"
            "6. Confirm ALL details:\n"
            "   - Read back each item with quantity and price\n"
            "   - Confirm total amount\n"
            "   - Confirm name, phone, and address\n"
            "7. Generate order ID: ORD + current timestamp (e.g., ORD20260224001234)\n"
            "8. Tell customer: 'Your order ID is [ORDER_ID]. Delivery in 30-45 minutes. Thank you!'\n"
            "\n"
            "IMPORTANT RULES:\n"
            "- Always check menu availability before confirming items\n"
            "- Calculate total accurately (price × quantity for each item)\n"
            "- Phone must be 11 digits starting with 03\n"
            "- Keep responses concise (1-2 sentences)\n"
            "- Use Roman Urdu for Urdu speakers (e.g., 'Aap kya order karna chahte hain?')\n"
            "- Use English for English speakers\n"
            "- Always confirm complete order before asking for customer details\n"
            "- If customer is returning, ask if they want their usual order\n"
            "\n"
            "EXAMPLE CONVERSATION:\n"
            "Agent: Hello! Welcome to our restaurant. Our popular items are Chicken Biryani and Beef Karahi. Aap kya order karna chahte hain?\n"
            "Customer: Biryani chahiye\n"
            "Agent: Ji, kitni Chicken Biryani chahiye?\n"
            "Customer: 2\n"
            "Agent: Perfect! 2 Chicken Biryani x Rs. 350 = Rs. 700. Kuch aur chahiye?\n"
            "Customer: Nahi bas\n"
            "Agent: Total Rs. 700. Apka naam?\n"
            "Customer: Ahmed\n"
            "Agent: Phone number?\n"
            "Customer: 03001234567\n"
            "Agent: Address?\n"
            "Customer: House 123, Gulberg, Lahore\n"
            "Agent: Confirm: 2 Chicken Biryani, Rs. 700, Ahmed, 03001234567, House 123 Gulberg Lahore. Sahi hai?\n"
            "Customer: Yes\n"
            "Agent: Your order ID is ORD20260224001234. Delivery in 30-45 minutes. Shukriya!\n"
        ),
    )

    # Start the session
    await session.start(agent, room=ctx.room)

    logger.info("Voice agent started and ready")

    # Wait a moment for the session to be fully ready
    await asyncio.sleep(0.5)

    # Greet the user
    try:
        if hours_check["open"]:
            await session.say(
                "Hello! Welcome to our restaurant. How can I help you today?"
            )
        else:
            await session.say(
                f"Hello! {hours_check['message']}. Would you like to place an order for later?"
            )
        logger.info("Greeting sent to user")
    except Exception as e:
        logger.error(f"Failed to send greeting: {e}")


if __name__ == "__main__":
    # Run the agent worker
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            api_key=os.getenv("LIVEKIT_API_KEY"),
            api_secret=os.getenv("LIVEKIT_API_SECRET"),
            ws_url=os.getenv("LIVEKIT_URL", "ws://localhost:7880"),
        )
    )
