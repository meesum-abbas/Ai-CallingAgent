import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@deepgram/sdk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Deepgram client
const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

export async function convertSpeechToText(audioFilePath, sessionId = 'default') {
  try {
    // Check if file exists and has content
    const stats = fs.statSync(audioFilePath);

    if (stats.size < 100) {
      throw new Error('Audio file too small');
    }

    // Read audio file
    const audioBuffer = fs.readFileSync(audioFilePath);

    // Try Urdu first, then fallback to English
    let transcript = null;
    let detectedLanguage = 'ur';

    try {
      // First attempt: Urdu
      const urduResult = await deepgram.listen.prerecorded.transcribeFile(
        audioBuffer,
        {
          model: 'nova-2',
          language: 'ur',
          smart_format: true,
          punctuate: true,
          detect_language: false
        }
      );

      if (urduResult.result && !urduResult.error) {
        const urduTranscript = urduResult.result.results.channels[0].alternatives[0].transcript;
        if (urduTranscript && urduTranscript.trim().length > 0) {
          transcript = urduTranscript.trim();
          detectedLanguage = 'ur';
        }
      }
    } catch (urduError) {
      console.log('Urdu transcription failed, trying English...');
    }

    // If Urdu failed or empty, try English
    if (!transcript) {
      const englishResult = await deepgram.listen.prerecorded.transcribeFile(
        audioBuffer,
        {
          model: 'nova-2',
          language: 'en',
          smart_format: true,
          punctuate: true,
          detect_language: false
        }
      );

      if (englishResult.error) {
        console.error('Deepgram error:', englishResult.error);
        throw new Error('Deepgram transcription failed');
      }

      transcript = englishResult.result.results.channels[0].alternatives[0].transcript;
      detectedLanguage = 'en';
    }

    if (!transcript || transcript.trim().length === 0) {
      throw new Error('No speech detected');
    }

    console.log(`STT: Deepgram transcript (${detectedLanguage}) for session ${sessionId}: "${transcript}"`);

    return transcript.trim();

  } catch (error) {
    console.error('STT Error:', error);
    throw new Error('Failed to convert speech to text');
  }
}

export function validateAudioFile(file) {
  const maxSize = 10 * 1024 * 1024; // 10MB

  if (!file.mimetype || !file.mimetype.startsWith('audio/')) {
    return { valid: false, error: 'Invalid audio format' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'Audio file too large. Max 10MB' };
  }

  return { valid: true };
}


