import { AccessToken } from 'livekit-server-sdk';
import dotenv from 'dotenv';

dotenv.config();

const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY;
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET;

/**
 * Generate a LiveKit access token for a participant
 * @param {string} roomName - The room name
 * @param {string} participantName - The participant identifier
 * @returns {Promise<string>} JWT token
 */
export async function generateToken(roomName, participantName) {
  if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    throw new Error('LiveKit credentials not configured');
  }

  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: participantName,
  });

  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  const token = await at.toJwt();
  return token;
}

/**
 * Create a room name for a session
 * @param {string} sessionId - The session identifier
 * @returns {string} Room name
 */
export function createRoomName(sessionId) {
  return `restaurant-${sessionId}`;
}
