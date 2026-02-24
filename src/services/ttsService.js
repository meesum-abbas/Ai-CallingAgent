import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { exec } from 'child_process';
import { promisify } from 'util';

const execPromise = promisify(exec);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const audioDir = path.join(__dirname, '../../public/audio');

// Ensure audio directory exists
if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}

export async function convertTextToSpeech(text, language = 'en') {
  try {
    const audioId = uuidv4();
    const outputPath = path.join(audioDir, `${audioId}.mp3`);

    // For offline TTS, we'll use a simple approach
    // In production, integrate Coqui TTS models here
    await generateSpeech(text, outputPath, language);

    return {
      audioPath: outputPath,
      audioUrl: `/audio/${audioId}.mp3`,
      audioId
    };
  } catch (error) {
    console.error('TTS Error:', error);
    throw new Error('Failed to convert text to speech');
  }
}

async function generateSpeech(text, outputPath, language) {
  // Placeholder for actual TTS processing
  // In production, integrate Coqui TTS here

  // For demo, create a silent audio file or use system TTS
  // You would replace this with actual Coqui TTS model inference

  try {
    // Create a simple tone as placeholder
    // In real implementation, load Coqui TTS model and synthesize speech
    await createPlaceholderAudio(outputPath);
  } catch (error) {
    console.error('TTS generation error:', error);
    throw error;
  }
}

async function createPlaceholderAudio(outputPath) {
  // Create a 1-second silent audio file as placeholder
  // In production, this would be replaced with actual TTS synthesis
  const command = `ffmpeg -f lavfi -i anullsrc=r=44100:cl=mono -t 1 -q:a 9 -acodec libmp3lame "${outputPath}" -y`;

  try {
    await execPromise(command);
  } catch (error) {
    // If ffmpeg not available, create empty file
    fs.writeFileSync(outputPath, Buffer.alloc(0));
  }
}

export function cleanupOldAudioFiles() {
  const files = fs.readdirSync(audioDir);
  const now = Date.now();
  const maxAge = 3600000; // 1 hour

  files.forEach(file => {
    const filePath = path.join(audioDir, file);
    const stats = fs.statSync(filePath);

    if (now - stats.mtimeMs > maxAge) {
      fs.unlinkSync(filePath);
    }
  });
}

// Cleanup old files every 10 minutes
setInterval(cleanupOldAudioFiles, 600000);
