import express from 'express';

const router = express.Router();

// Voice test page
router.get('/voice-test', (req, res) => {
  res.sendFile('voice-test.html', { root: './src/public' });
});

// LiveKit voice page
router.get('/livekit-voice', (req, res) => {
  res.render('livekit-voice');
});

// Chat UI
router.get('/', (req, res) => {
  res.render('chat');
});

export default router;
