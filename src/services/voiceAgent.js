import { Room, RoomEvent, Track } from 'livekit-client';
import { createClient, LiveTranscriptionEvents } from '@deepgram/sdk';
import { processTextMessage } from './chatService.js';
import { convertTextToSpeech } from './ttsService.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * LiveKit Voice Agent
 * Handles real-time audio streaming, STT, AI processing, and TTS
 */
export class VoiceAgent {
  constructor(sessionId) {
    this.sessionId = sessionId;
    this.room = null;
    this.deepgram = null;
    this.isProcessing = false;
    this.audioQueue = [];
  }

  /**
   * Initialize Deepgram client
   */
  initDeepgram() {
    if (!process.env.DEEPGRAM_API_KEY) {
      throw new Error('Deepgram API key not configured');
    }
    this.deepgram = createClient(process.env.DEEPGRAM_API_KEY);
  }

  /**
   * Connect to LiveKit room
   */
  async connect(token, url) {
    this.room = new Room();

    // Set up event listeners
    this.room.on(RoomEvent.TrackSubscribed, this.handleTrackSubscribed.bind(this));
    this.room.on(RoomEvent.Disconnected, this.handleDisconnected.bind(this));

    await this.room.connect(url, token);
    console.log(`Agent connected to room: ${this.room.name}`);
  }

  /**
   * Handle incoming audio track from user
   */
  async handleTrackSubscribed(track, publication, participant) {
    if (track.kind === Track.Kind.Audio) {
      console.log(`Audio track subscribed from ${participant.identity}`);

      // Initialize Deepgram for real-time transcription
      this.initDeepgram();

      const connection = this.deepgram.listen.live({
        model: 'nova-2',
        language: 'en',
        smart_format: true,
        interim_results: false,
        utterance_end_ms: 1000,
      });

      connection.on(LiveTranscriptionEvents.Open, () => {
        console.log('Deepgram connection opened');
      });

      connection.on(LiveTranscriptionEvents.Transcript, async (data) => {
        const transcript = data.channel.alternatives[0].transcript;

        if (transcript && transcript.trim().length > 0) {
          console.log(`Transcript: ${transcript}`);
          await this.processUserMessage(transcript);
        }
      });

      connection.on(LiveTranscriptionEvents.Error, (error) => {
        console.error('Deepgram error:', error);
      });

      // Stream audio to Deepgram
      const mediaStream = await track.attach();
      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(mediaStream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);

      source.connect(processor);
      processor.connect(audioContext.destination);

      processor.onaudioprocess = (e) => {
        const audioData = e.inputBuffer.getChannelData(0);
        const buffer = this.convertFloat32ToInt16(audioData);

        if (connection.getReadyState() === 1) {
          connection.send(buffer);
        }
      };
    }
  }

  /**
   * Process user message through AI and respond
   */
  async processUserMessage(transcript) {
    if (this.isProcessing) {
      this.audioQueue.push(transcript);
      return;
    }

    this.isProcessing = true;

    try {
      // Process through AI
      const chatResult = await processTextMessage(this.sessionId, transcript);
      console.log(`AI Response: ${chatResult.reply}`);

      // Convert to speech
      const ttsResult = await convertTextToSpeech(chatResult.reply);

      // Publish audio to room
      await this.publishAudio(ttsResult.filePath);

      // Send metadata
      await this.room.localParticipant.publishData(
        JSON.stringify({
          type: 'ai_response',
          transcript,
          reply: chatResult.reply,
          orderConfirmed: chatResult.orderConfirmed,
          orderData: chatResult.orderData,
        }),
        { reliable: true }
      );

    } catch (error) {
      console.error('Error processing message:', error);
    } finally {
      this.isProcessing = false;

      // Process queued messages
      if (this.audioQueue.length > 0) {
        const nextMessage = this.audioQueue.shift();
        await this.processUserMessage(nextMessage);
      }
    }
  }

  /**
   * Publish audio file to LiveKit room
   */
  async publishAudio(audioFilePath) {
    // Read audio file and publish as audio track
    // This is a simplified version - in production you'd stream the audio
    const audioBuffer = fs.readFileSync(audioFilePath);

    // Create audio track from buffer and publish
    // Note: This requires additional implementation for audio encoding
    console.log('Publishing audio response to room');

    // Cleanup temp file
    if (fs.existsSync(audioFilePath)) {
      fs.unlinkSync(audioFilePath);
    }
  }

  /**
   * Convert Float32Array to Int16Array for Deepgram
   */
  convertFloat32ToInt16(float32Array) {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return Buffer.from(int16Array.buffer);
  }

  /**
   * Handle disconnection
   */
  handleDisconnected() {
    console.log('Agent disconnected from room');
    this.cleanup();
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    if (this.room) {
      this.room.disconnect();
      this.room = null;
    }
    this.deepgram = null;
    this.audioQueue = [];
  }

  /**
   * Disconnect agent
   */
  async disconnect() {
    this.cleanup();
  }
}

/**
 * Create and start a voice agent for a session
 */
export async function createVoiceAgent(sessionId, token, url) {
  const agent = new VoiceAgent(sessionId);
  await agent.connect(token, url);
  return agent;
}
