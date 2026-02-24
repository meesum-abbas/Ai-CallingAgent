import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { convertSpeechToText, validateAudioFile } from '../services/sttService.js';
import { convertTextToSpeech } from '../services/ttsService.js';
import { processTextMessage } from '../services/chatService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Configure multer for audio uploads
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// Voice endpoint
router.post('/', upload.single('audio'), async (req, res) => {
  let uploadedFilePath = null;

  try {
    const { sessionId } = req.body;
    const audioFile = req.file;

    if (!sessionId) {
      return res.status(400).json({
        error: 'sessionId is required'
      });
    }

    if (!audioFile) {
      return res.status(400).json({
        error: 'audio file is required'
      });
    }

    uploadedFilePath = audioFile.path;

    // Validate audio file
    const validation = validateAudioFile(audioFile);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error
      });
    }

    // Convert speech to text
    let transcript;
    try {
      transcript = await convertSpeechToText(audioFile.path, sessionId);
    } catch (sttError) {
      console.error('STT failed:', sttError);
      return res.json({
        transcript: null,
        reply: 'Sorry, I couldn\'t understand. Please repeat.',
        audioUrl: null
      });
    }

    // Process message through AI
    const chatResult = await processTextMessage(sessionId, transcript);

    // Convert AI reply to speech
    let ttsResult;
    try {
      ttsResult = await convertTextToSpeech(chatResult.reply);
    } catch (ttsError) {
      console.error('TTS failed:', ttsError);
      // Return text only if TTS fails
      return res.json({
        transcript,
        reply: chatResult.reply,
        audioUrl: null,
        orderConfirmed: chatResult.orderConfirmed,
        orderData: chatResult.orderData,
        ttsError: 'Text-to-speech unavailable'
      });
    }

    // Return complete response
    res.json({
      transcript,
      reply: chatResult.reply,
      audioUrl: ttsResult.audioUrl,
      orderConfirmed: chatResult.orderConfirmed,
      orderData: chatResult.orderData
    });

  } catch (error) {
    console.error('Voice processing error:', error);
    res.status(500).json({
      error: 'Failed to process voice request',
      message: error.message
    });
  } finally {
    // Cleanup uploaded file
    if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
      try {
        fs.unlinkSync(uploadedFilePath);
      } catch (cleanupError) {
        console.error('Cleanup error:', cleanupError);
      }
    }
  }
});

export default router;
