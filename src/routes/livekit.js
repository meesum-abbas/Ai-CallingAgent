import express from 'express';
import { generateToken, createRoomName } from '../services/livekitService.js';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

/**
 * Create a LiveKit room and return connection token
 * POST /api/livekit/token
 * Body: { sessionId?: string }
 */
router.post('/token', async (req, res) => {
  try {
    const sessionId = req.body.sessionId || uuidv4();
    const roomName = createRoomName(sessionId);
    const participantName = `user-${sessionId}`;

    console.log('Generating token for:', { roomName, participantName });
    const token = await generateToken(roomName, participantName);
    console.log('Token generated:', typeof token, token);

    res.json({
      token: token,
      roomName,
      sessionId,
      url: process.env.LIVEKIT_URL || 'ws://localhost:7880'
    });
  } catch (error) {
    console.error('Token generation error:', error);
    res.status(500).json({
      error: 'Failed to generate token',
      message: error.message
    });
  }
});

/**
 * Get LiveKit connection info
 * GET /api/livekit/info
 */
router.get('/info', (req, res) => {
  res.json({
    url: process.env.LIVEKIT_URL || 'ws://localhost:7880',
    configured: !!(process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET)
  });
});

export default router;
