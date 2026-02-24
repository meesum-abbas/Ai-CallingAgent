const sessionId = 'voice-call-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);

const startBtn = document.getElementById('startBtn');
const endBtn = document.getElementById('endBtn');
const callStatus = document.getElementById('callStatus');
const avatar = document.getElementById('avatar');
const transcriptBox = document.getElementById('transcriptBox');
const orderConfirmed = document.getElementById('orderConfirmed');
const orderIdSpan = document.getElementById('orderId');
const languageSelect = document.getElementById('languageSelect');
const callTimer = document.getElementById('callTimer');
const connectionQuality = document.getElementById('connectionQuality');
const waveform = document.getElementById('waveform');
const realtimeTranscript = document.getElementById('realtimeTranscript');
const vadStatus = document.getElementById('vadStatus');
const noiseIndicator = document.getElementById('noiseIndicator');
const quickReplies = document.getElementById('quickReplies');

let recognition;
let isCallActive = false;
let isAISpeaking = false;
let callStartTime;
let timerInterval;
let audioContext;
let analyser;
let dataArray;
let silenceTimeout;
let isSpeaking = false;
let detectedLanguage = 'en-US';
let lastAIResponse = '';
let conversationHistory = [];
let responseCache = new Map();
let currentUtterance = null;
let isProcessing = false;

// Load voices
if ('speechSynthesis' in window) {
  speechSynthesis.onvoiceschanged = () => {
    speechSynthesis.getVoices();
  };
  speechSynthesis.getVoices();
}

// Check browser support
if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
  alert('Your browser does not support speech recognition. Please use Chrome or Edge.');
}

startBtn.addEventListener('click', startCall);
endBtn.addEventListener('click', endCall);

// Allow manual language selection
languageSelect.addEventListener('change', (e) => {
  detectedLanguage = e.target.value;
  console.log('Language manually set to:', detectedLanguage);
});

async function startCall() {
  isCallActive = true;
  startBtn.classList.add('hidden');
  endBtn.classList.remove('hidden');
  callStatus.textContent = 'Call connected';
  callStatus.classList.add('active');

  // Set initial language from selector
  detectedLanguage = languageSelect.value;
  console.log('Starting call with language:', detectedLanguage);

  // Start call timer
  callStartTime = Date.now();
  timerInterval = setInterval(updateCallTimer, 1000);

  // Initialize audio monitoring
  await initializeAudioMonitoring();

  // Show connection quality
  updateConnectionQuality(4);

  vadStatus.textContent = 'Active';

  // Greeting based on selected language
  const greeting = detectedLanguage === 'ur-PK'
    ? 'Assalam o Alaikum! Hamari restaurant mein aapka swagat hai. Main aapki kya madad kar sakta hoon?'
    : 'Hello! Welcome to our restaurant. How can I help you today?';

  addTranscript('ai', greeting);
  await speakText(greeting);
}

async function initializeAudioMonitoring() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });

    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    source.connect(analyser);
    dataArray = new Uint8Array(analyser.frequencyBinCount);

    // Start monitoring audio levels
    monitorAudioLevels();
  } catch (error) {
    console.error('Audio monitoring error:', error);
    vadStatus.textContent = 'Microphone access denied';
  }
}

function monitorAudioLevels() {
  if (!isCallActive) return;

  analyser.getByteFrequencyData(dataArray);

  // Calculate average volume
  let sum = 0;
  for (let i = 0; i < dataArray.length; i++) {
    sum += dataArray[i];
  }
  const average = sum / dataArray.length;

  // Detect speech (threshold: 30)
  const isSpeechDetected = average > 30;

  if (isSpeechDetected && !isSpeaking && !isProcessing) {
    // Speech started
    isSpeaking = true;
    onSpeechStart();
  } else if (!isSpeechDetected && isSpeaking) {
    // Possible end of speech - wait for silence
    if (!silenceTimeout) {
      silenceTimeout = setTimeout(() => {
        isSpeaking = false;
        onSpeechEnd();
        silenceTimeout = null;
      }, 1200); // Reduced from 1500ms to 1200ms for faster response
    }
  } else if (isSpeechDetected && isSpeaking) {
    // Still speaking - clear silence timeout
    if (silenceTimeout) {
      clearTimeout(silenceTimeout);
      silenceTimeout = null;
    }
  }

  // Update waveform
  if (isSpeaking) {
    updateWaveform();
  }

  requestAnimationFrame(monitorAudioLevels);
}

function onSpeechStart() {
  if (!isCallActive) return;

  console.log('Speech started');
  noiseIndicator.classList.add('active');
  callStatus.textContent = 'Listening...';
  waveform.classList.add('active');
  realtimeTranscript.classList.add('active');
  avatar.classList.add('speaking');

  // Interrupt AI if speaking (user can interrupt anytime)
  if (isAISpeaking && currentUtterance) {
    console.log('User interrupted AI');
    speechSynthesis.cancel();
    isAISpeaking = false;
    currentUtterance = null;
  }

  startListening();
}

function onSpeechEnd() {
  console.log('Speech ended');
  noiseIndicator.classList.remove('active');
  waveform.classList.remove('active');
  avatar.classList.remove('speaking');

  if (recognition) {
    setTimeout(() => {
      try {
        recognition.stop();
      } catch (e) {
        // Ignore
      }
    }, 500);
  }
}

function updateWaveform() {
  analyser.getByteFrequencyData(dataArray);

  const bars = waveform.querySelectorAll('.waveform-bar');
  bars.forEach((bar, index) => {
    const value = dataArray[index * 10] || 0;
    const height = (value / 255) * 50 + 5;
    bar.style.height = height + 'px';
  });
}

function startListening() {
  if (!isCallActive) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();

  // Try multiple languages for better Urdu recognition
  // Web Speech API recognizes Roman Urdu better with Hindi or English-India
  if (detectedLanguage === 'ur-PK') {
    recognition.lang = 'hi-IN'; // Hindi works better for Roman Urdu
  } else {
    recognition.lang = 'en-US';
  }

  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3; // Get multiple alternatives for better accuracy

  recognition.onresult = async (event) => {
    const result = event.results[event.results.length - 1];

    // Try to get the best transcript from alternatives
    let transcript = result[0].transcript;

    // If we have multiple alternatives, check which one makes more sense
    if (result.length > 1 && detectedLanguage === 'ur-PK') {
      for (let i = 0; i < result.length; i++) {
        const alt = result[i].transcript;
        // Prefer alternatives with Urdu/Hindi words
        if (/mujhe|chahiye|kya|hai|aap|ka|naam|theek|han|nahi|biryani|karahi/i.test(alt)) {
          transcript = alt;
          break;
        }
      }
    }

    // Show real-time transcription
    if (!result.isFinal) {
      realtimeTranscript.textContent = transcript + '...';
    } else {
      realtimeTranscript.classList.remove('active');

      if (transcript.trim()) {
        // Auto-detect language from transcript
        detectLanguage(transcript);

        // Handle voice commands
        if (handleVoiceCommand(transcript)) {
          return;
        }

        addTranscript('user', transcript);
        await processMessage(transcript);
      }
    }
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    if (event.error === 'no-speech') {
      console.log('No speech detected, trying again...');
    }
  };

  recognition.onend = () => {
    realtimeTranscript.classList.remove('active');
  };

  try {
    recognition.start();
  } catch (error) {
    console.error('Failed to start recognition:', error);
  }
}

// Auto-detect language from speech
function detectLanguage(text) {
  // Expanded Urdu/Hindi words list for better detection
  const urduWords = [
    'mujhe', 'chahiye', 'kya', 'hai', 'aap', 'ka', 'naam', 'phone', 'address',
    'theek', 'han', 'nahi', 'shukriya', 'assalam', 'walaikum', 'biryani',
    'karahi', 'naan', 'raita', 'kitne', 'kitna', 'kahan', 'kab', 'kyun',
    'mera', 'tera', 'uska', 'hum', 'tum', 'wo', 'yeh', 'woh', 'ye',
    'acha', 'thik', 'bilkul', 'zaroor', 'shayad', 'abhi', 'baad', 'pehle',
    'delivery', 'pickup', 'order', 'confirm', 'cancel', 'change',
    'ek', 'do', 'teen', 'char', 'paanch', 'chhe', 'saat', 'aath', 'nau', 'das',
    'bolo', 'batao', 'dikhao', 'sunao', 'karo', 'lao', 'jao', 'aao',
    'ghar', 'address', 'number', 'naam', 'phone'
  ];

  const lowerText = text.toLowerCase();

  // Count Urdu words
  let urduWordCount = 0;
  urduWords.forEach(word => {
    if (lowerText.includes(word)) {
      urduWordCount++;
    }
  });

  // If we find 2 or more Urdu words, switch to Urdu
  if (urduWordCount >= 2 && detectedLanguage !== 'ur-PK') {
    detectedLanguage = 'ur-PK';
    languageSelect.value = 'ur-PK';
    console.log('Language switched to Urdu (found', urduWordCount, 'Urdu words)');
  } else if (urduWordCount >= 1 && detectedLanguage !== 'ur-PK') {
    // Even 1 Urdu word is a strong signal
    detectedLanguage = 'ur-PK';
    languageSelect.value = 'ur-PK';
    console.log('Language switched to Urdu');
  } else if (urduWordCount === 0 && detectedLanguage !== 'en-US') {
    // Check if it's clearly English
    const englishWords = ['hello', 'hi', 'want', 'order', 'menu', 'please', 'thank', 'yes', 'no', 'show', 'give', 'get'];
    const hasEnglishWords = englishWords.some(word => lowerText.includes(word));

    if (hasEnglishWords) {
      detectedLanguage = 'en-US';
      languageSelect.value = 'en-US';
      console.log('Language switched to English');
    }
  }
}

// Handle voice commands
function handleVoiceCommand(text) {
  const lowerText = text.toLowerCase();

  // "Repeat that" / "dobara bolo"
  if (lowerText.includes('repeat') || lowerText.includes('dobara') || lowerText.includes('phir se')) {
    if (lastAIResponse) {
      speakText(lastAIResponse);
      return true;
    }
  }

  // "Go back" / "wapas jao"
  if (lowerText.includes('go back') || lowerText.includes('wapas') || lowerText.includes('cancel')) {
    addTranscript('ai', detectedLanguage === 'ur-PK' ? 'Theek hai, kya chahiye?' : 'Okay, what would you like?');
    speakText(detectedLanguage === 'ur-PK' ? 'Theek hai, kya chahiye?' : 'Okay, what would you like?');
    return true;
  }

  // "Confirm" / "han theek hai"
  if (lowerText.includes('confirm') || lowerText.includes('theek hai') || lowerText.includes('han')) {
    // Let it process normally
    return false;
  }

  return false;
}

async function processMessage(text) {
  if (isProcessing) {
    console.log('Already processing, skipping...');
    return;
  }

  isProcessing = true;
  callStatus.textContent = 'Processing...';

  try {
    // Check cache first for common responses
    const cacheKey = text.toLowerCase().trim();
    if (responseCache.has(cacheKey)) {
      const cachedResponse = responseCache.get(cacheKey);
      console.log('Using cached response');
      addTranscript('ai', cachedResponse);
      await speakText(cachedResponse);
      isProcessing = false;
      return;
    }

    // Start AI processing and prepare for parallel TTS
    const startTime = Date.now();

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        sessionId,
        message: text,
        language: detectedLanguage
      })
    });

    const data = await response.json();
    const latency = Date.now() - startTime;
    console.log(`API latency: ${latency}ms`);

    if (data.reply) {
      lastAIResponse = data.reply;
      conversationHistory.push({ user: text, ai: data.reply });

      // Cache common greetings and menu requests
      if (text.length < 50 && !data.orderConfirmed) {
        responseCache.set(cacheKey, data.reply);
      }

      addTranscript('ai', data.reply);
      await speakText(data.reply);
    }

    if (data.orderConfirmed) {
      orderIdSpan.textContent = data.orderData.orderId;
      orderConfirmed.classList.add('show');

      setTimeout(() => {
        endCall();
      }, 3000);
    }

  } catch (error) {
    console.error('Error processing message:', error);
    const errorMsg = detectedLanguage === 'ur-PK'
      ? 'Maaf kijiye, masla ho gaya. Dobara koshish karein.'
      : 'Sorry, I had trouble processing that. Please try again.';
    addTranscript('ai', errorMsg);
    await speakText(errorMsg);
  } finally {
    isProcessing = false;
  }
}

function addTranscript(role, text) {
  const p = document.createElement('p');
  p.className = role;
  p.textContent = (role === 'user' ? 'You: ' : 'AI: ') + text;
  transcriptBox.appendChild(p);
  transcriptBox.scrollTop = transcriptBox.scrollHeight;

  // Show quick replies after AI response
  if (role === 'ai') {
    showQuickReplies(text);
  }
}

// Show contextual quick reply suggestions
function showQuickReplies(aiText) {
  quickReplies.innerHTML = '';
  quickReplies.classList.add('hidden');

  const lowerText = aiText.toLowerCase();
  let suggestions = [];

  // Context-aware suggestions
  if (lowerText.includes('menu') || lowerText.includes('help')) {
    suggestions = detectedLanguage === 'ur-PK'
      ? ['2 Chicken Biryani', '1 Beef Biryani', 'Menu dikhao']
      : ['2 Chicken Biryani', '1 Beef Biryani', 'Show menu'];
  } else if (lowerText.includes('naam') || lowerText.includes('name')) {
    suggestions = ['Ahmed', 'Ali', 'Sara'];
  } else if (lowerText.includes('phone') || lowerText.includes('number')) {
    suggestions = ['03001234567', '03219876543'];
  } else if (lowerText.includes('address') || lowerText.includes('delivery')) {
    suggestions = detectedLanguage === 'ur-PK'
      ? ['DHA Phase 2, Lahore', 'Gulberg, Lahore', 'Pickup']
      : ['DHA Phase 2, Lahore', 'Gulberg, Lahore', 'Pickup'];
  } else if (lowerText.includes('confirm') || lowerText.includes('theek')) {
    suggestions = detectedLanguage === 'ur-PK'
      ? ['Han, confirm karo', 'Nahi, change karo', 'Dobara bolo']
      : ['Yes, confirm', 'No, change it', 'Repeat that'];
  }

  if (suggestions.length > 0) {
    suggestions.forEach(text => {
      const btn = document.createElement('button');
      btn.className = 'quick-reply-btn';
      btn.textContent = text;
      btn.onclick = () => {
        addTranscript('user', text);
        processMessage(text);
        quickReplies.classList.add('hidden');
      };
      quickReplies.appendChild(btn);
    });
    quickReplies.classList.remove('hidden');
  }
}

async function speakText(text) {
  return new Promise((resolve) => {
    if ('speechSynthesis' in window) {
      isAISpeaking = true;

      callStatus.textContent = 'AI speaking...';
      avatar.classList.add('speaking');

      speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = detectedLanguage;

      const voices = speechSynthesis.getVoices();

      // Better Urdu voice selection
      if (detectedLanguage === 'ur-PK') {
        const urduVoice = voices.find(voice =>
          voice.lang.startsWith('ur') ||
          voice.lang.startsWith('hi-IN') ||
          (voice.lang.startsWith('en-IN') && voice.name.includes('India'))
        );
        if (urduVoice) {
          utterance.voice = urduVoice;
          console.log('Using Urdu voice:', urduVoice.name);
        }
      } else {
        // Prefer female English voices for better quality
        const englishVoice = voices.find(voice =>
          voice.lang.startsWith('en') &&
          (voice.name.includes('Female') || voice.name.includes('Zira') || voice.name.includes('Google'))
        ) || voices.find(voice => voice.lang.startsWith('en'));

        if (englishVoice) {
          utterance.voice = englishVoice;
          console.log('Using English voice:', englishVoice.name);
        }
      }

      utterance.rate = 1.0; // Slightly faster for reduced latency
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      currentUtterance = utterance;

      utterance.onend = () => {
        isAISpeaking = false;
        currentUtterance = null;
        avatar.classList.remove('speaking');
        callStatus.textContent = 'Listening...';
        resolve();
      };

      utterance.onerror = (event) => {
        console.error('Speech synthesis error:', event);
        isAISpeaking = false;
        currentUtterance = null;
        avatar.classList.remove('speaking');
        callStatus.textContent = 'Listening...';
        resolve();
      };

      // Reduced delay for faster response
      setTimeout(() => {
        speechSynthesis.speak(utterance);
      }, 100);
    } else {
      isAISpeaking = false;
      resolve();
    }
  });
}

function updateCallTimer() {
  const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  callTimer.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function updateConnectionQuality(level) {
  const bars = connectionQuality.querySelectorAll('.quality-bar');
  bars.forEach((bar, index) => {
    if (index < level) {
      bar.classList.add('active');
    } else {
      bar.classList.remove('active');
    }
  });
}

function endCall() {
  isCallActive = false;
  isSpeaking = false;

  if (silenceTimeout) {
    clearTimeout(silenceTimeout);
  }

  if (recognition) {
    recognition.stop();
  }

  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
  }

  if (timerInterval) {
    clearInterval(timerInterval);
  }

  if (audioContext) {
    audioContext.close();
  }

  startBtn.classList.remove('hidden');
  endBtn.classList.add('hidden');
  callStatus.textContent = 'Call ended';
  callStatus.classList.remove('active');
  avatar.classList.remove('speaking');
  waveform.classList.remove('active');
  realtimeTranscript.classList.remove('active');
  noiseIndicator.classList.remove('active');

  addTranscript('ai', 'Thank you for calling. Have a great day!');
}
