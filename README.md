# AI Restaurant Ordering System

Production-ready restaurant ordering system with AI chat, admin dashboard, and **real-time voice ordering via LiveKit**.

## Features

### Web Interface
- 💬 Public chat interface for placing orders
- 🤖 AI-powered order taking (Mistral API)
- 📊 Admin dashboard with real-time updates
- 💾 SQLite database for persistent storage
- 🔐 Secure admin authentication
- 📱 Mobile-friendly responsive design

### LiveKit Voice Agent (Advanced)
- 🎤 **Real-time voice conversations** with LiveKit
- 🌍 **Multi-language support** (English & Roman Urdu)
- 📋 **Menu integration** with prices and availability
- 💰 **Automatic order calculations** with breakdown
- 👤 **Customer memory** - remembers preferences
- 📞 **Phone validation** (Pakistani format)
- 🏪 **Business hours checking**
- 🎯 **Smart recommendations** based on popularity
- 📦 **Order tracking** with unique IDs
- 🗣️ **Natural TTS** with ElevenLabs (Urdu support)
- 👂 **Multi-language STT** with Deepgram

## Installation

### Web Interface Setup

```bash
npm install
```

### LiveKit Voice Agent Setup

1. Install Python dependencies:
```bash
pip install -r agent-requirements.txt
```

2. Start LiveKit server:
```bash
docker-compose up -d
```

## Setup

1. Configure environment variables:

```bash
cp .env.example .env
```

Edit `.env` and add your API keys:
```
# Mistral AI
MISTRAL_API_KEY=your_mistral_key_here

# LiveKit
LIVEKIT_API_KEY=your_livekit_key
LIVEKIT_API_SECRET=your_livekit_secret
LIVEKIT_URL=ws://localhost:7880

# Deepgram (STT)
DEEPGRAM_API_KEY=your_deepgram_key

# ElevenLabs (TTS)
ELEVENLABS_API_KEY=your_elevenlabs_key

# Web Server
PORT=3000
SESSION_SECRET=change-this-in-production
```

2. Initialize database:

```bash
npm run setup
```

3. Install FFmpeg (required for audio processing):

**Windows:**
```bash
# Download from https://ffmpeg.org/download.html
# Add to PATH
```

**Linux:**
```bash
sudo apt-get install ffmpeg
```

**macOS:**
```bash
brew install ffmpeg
```

## Run

### Web Interface

```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

### LiveKit Voice Agent

```bash
python voice_agent.py dev
```

## Access

- **Chat Interface**: http://localhost:3000
- **Admin Dashboard**: http://localhost:3000/admin
  - Username: `admin`
  - Password: `admin123`
- **LiveKit Voice Agent**: Connect via LiveKit client or web interface

## LiveKit Voice Agent

The advanced voice agent provides real-time conversational ordering with:

### Features
- **Menu Integration**: Loads menu from `menu.json` with prices and availability
- **Order Management**: Calculates totals, validates orders, generates order IDs
- **Customer Database**: Remembers customer info and preferences in SQLite
- **Smart Recommendations**: Suggests popular items (Chicken Biryani, Beef Karahi)
- **Business Hours**: Checks if restaurant is open before taking orders
- **Phone Validation**: Validates Pakistani phone format (03XXXXXXXXX)
- **Multi-language**: Supports English and Roman Urdu with automatic detection

### Order Flow
1. Check business hours
2. Greet customer in their language
3. Show popular items and menu
4. Take order with availability checks
5. Calculate total with breakdown
6. Collect customer details (name, phone, address)
7. Validate phone number format
8. Confirm all details
9. Save to database and generate order ID
10. Provide estimated delivery time (30-45 minutes)

### Customization
Edit `menu.json` to update:
- Menu items and prices
- Business hours
- Item availability
- Popular items

See `README_AGENT.md` for detailed documentation.

## Voice Ordering Flow (Legacy)

### Using Voice Test Interface

1. Open http://localhost:3000/voice-test
2. Click "Start Recording" or upload an audio file
3. Speak your order (e.g., "I want 2 Chicken Biryani")
4. Click "Stop Recording" then "Send Audio"
5. System will:
   - Convert speech to text (STT)
   - Send to AI for processing
   - Convert AI reply to speech (TTS)
   - Play audio response

### API Usage

**Endpoint:** `POST /api/voice`

**Request:**
```
Content-Type: multipart/form-data

Fields:
- audio: Audio file (WAV, MP3, WebM, OGG)
- sessionId: Unique session identifier
```

**Response:**
```json
{
  "transcript": "I want 2 Chicken Biryani",
  "reply": "Great! 2 Chicken Biryani will be Rs. 700. May I have your name please?",
  "audioUrl": "/audio/abc123.mp3",
  "orderConfirmed": false
}
```

## Project Structure

```
/project
  /src
    server.js              # Main server
    /routes
      chat.js              # Chat API endpoint
      voice.js             # Voice API endpoint
      admin.js             # Admin routes
      public.js            # Public routes
    /services
      mistralService.js    # Mistral API integration
      chatService.js       # Chat processing logic
      sttService.js        # Speech-to-text service
      ttsService.js        # Text-to-speech service
      orderValidator.js    # Order validation
      orderService.js      # Database operations
    /database
      db.js                # Database connection
      setup.js             # Database initialization
    /views
      chat.ejs             # Chat UI
      404.ejs              # 404 page
      /admin
        login.ejs          # Admin login
        dashboard.ejs      # Admin dashboard
    /public
      voice-test.html      # Voice test interface
      /css
        chat.css           # Chat styles
        admin.css          # Admin styles
      /js
        chat.js            # Chat client logic
        admin.js           # Admin client logic
      /audio               # Generated TTS audio files
    /middleware
      auth.js              # Authentication middleware
    /memory
      sessionStore.js      # Session management
  /data
    restaurant.db          # SQLite database
  /uploads                 # Temporary audio uploads
```

## API Endpoints

### Public

- `GET /` - Chat interface
- `GET /voice-test` - Voice test interface
- `POST /api/chat` - Send text message to AI
- `POST /api/voice` - Send voice message to AI

### Admin

- `GET /admin/login` - Login page
- `POST /admin/login` - Login handler
- `GET /admin` - Dashboard (protected)
- `POST /admin/orders/:id/status` - Update order status
- `GET /admin/api/orders` - Get orders (for polling)

## Voice Implementation Notes

### STT (Speech-to-Text)

Current implementation uses a placeholder for Coqui STT. To integrate actual Coqui STT:

1. Download Coqui STT model files
2. Install `stt` package: `npm install stt`
3. Update `src/services/sttService.js` with model loading and inference

### TTS (Text-to-Speech)

Current implementation creates placeholder audio. To integrate actual Coqui TTS:

1. Download Coqui TTS model files
2. Install TTS dependencies
3. Update `src/services/ttsService.js` with model loading and synthesis

### Production Recommendations

For production offline voice:
- Use Coqui STT models (download from Coqui Model Zoo)
- Use Coqui TTS models for natural speech synthesis
- Implement proper audio format conversion
- Add language detection for multilingual support
- Cache TTS outputs for common phrases
- Implement audio compression for faster delivery

## Test Flow

### Text Chat
1. Open http://localhost:3000
2. Chat with AI to place order
3. Provide name, phone, address
4. Confirm order

### Voice Order
1. Open http://localhost:3000/voice-test
2. Record or upload audio
3. Send to system
4. Listen to AI response
5. Continue conversation until order confirmed

### Admin Dashboard
1. Go to http://localhost:3000/admin
2. Login with admin/admin123
3. View all orders
4. Filter by status
5. Change order status
6. Dashboard auto-refreshes every 5 seconds

## Technologies

### Web Interface
- Node.js + Express
- EJS templating
- SQLite (sql.js)
- Mistral AI API
- Express Session
- Multer (file uploads)
- FFmpeg (audio processing)
- Vanilla JavaScript

### LiveKit Voice Agent
- Python 3.13
- LiveKit Agents SDK
- Deepgram (STT with multi-language)
- ElevenLabs (TTS with Urdu support)
- Mistral AI (LLM via OpenAI-compatible API)
- Silero VAD (Voice Activity Detection)
- SQLite (order and customer database)

## Security Notes

- Change default admin credentials in production
- Use strong SESSION_SECRET in production
- Enable HTTPS in production
- Add rate limiting for API endpoints
- Implement proper user management
- Validate and sanitize all uploads
- Keep API keys secure in .env (never commit to git)
- Use environment-specific configurations

## Project Structure

```
/project
  /src                      # Web server
    server.js
    /routes
    /services
    /database
    /views
    /middleware
    /memory
  /public                   # Static files
  /data                     # SQLite databases
  /uploads                  # Temporary uploads
  voice_agent.py            # LiveKit voice agent
  order_manager.py          # Order management system
  menu.json                 # Restaurant menu
  docker-compose.yml        # LiveKit server
  livekit-config.yaml       # LiveKit configuration
  agent-requirements.txt    # Python dependencies
```

## License

MIT
