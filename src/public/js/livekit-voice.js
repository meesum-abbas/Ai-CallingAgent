// Wait for LiveKit to load
if (typeof LivekitClient === 'undefined') {
  console.error('LiveKit client not loaded. Please refresh the page.');
  alert('Error loading LiveKit. Please refresh the page.');
}

const { Room, RoomEvent, Track } = LivekitClient || {};

let room = null;
let sessionId = null;
let isConnected = false;

const statusEl = document.getElementById('status');
const callButton = document.getElementById('callButton');
const transcriptEl = document.getElementById('transcript');
const visualizerEl = document.getElementById('visualizer');
const orderInfoEl = document.getElementById('orderInfo');
const orderDetailsEl = document.getElementById('orderDetails');

// Initialize
callButton.addEventListener('click', toggleCall);

async function toggleCall() {
  if (isConnected) {
    await endCall();
  } else {
    await startCall();
  }
}

async function startCall() {
  try {
    callButton.disabled = true;
    updateStatus('connecting', 'Connecting...');

    // Generate session ID
    sessionId = generateSessionId();

    // Get LiveKit token
    const response = await fetch('/api/livekit/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId })
    });

    if (!response.ok) {
      throw new Error('Failed to get token');
    }

    const { token, url } = await response.json();

    // Connect to LiveKit room
    room = new Room();

    // Set up event listeners
    room.on(RoomEvent.Connected, handleConnected);
    room.on(RoomEvent.Disconnected, handleDisconnected);
    room.on(RoomEvent.DataReceived, handleDataReceived);
    room.on(RoomEvent.TrackSubscribed, handleTrackSubscribed);

    await room.connect(url, token);

    // Publish microphone
    await room.localParticipant.setMicrophoneEnabled(true);

    isConnected = true;
    callButton.textContent = '📵';
    callButton.className = 'call-button end';
    callButton.disabled = false;

    updateStatus('connected', '🎙️ Connected - Speak now!');
    visualizerEl.classList.remove('hidden');
    transcriptEl.innerHTML = '<p style="text-align: center; color: #999;">Listening...</p>';

  } catch (error) {
    console.error('Connection error:', error);
    updateStatus('disconnected', 'Connection failed: ' + error.message);
    callButton.disabled = false;
    callButton.textContent = '📞';
    callButton.className = 'call-button start';
  }
}

async function endCall() {
  if (room) {
    room.disconnect();
    room = null;
  }

  isConnected = false;
  callButton.textContent = '📞';
  callButton.className = 'call-button start';
  updateStatus('disconnected', 'Call ended');
  visualizerEl.classList.add('hidden');
}

function handleConnected() {
  console.log('Connected to room:', room.name);
}

function handleDisconnected() {
  console.log('Disconnected from room');
  isConnected = false;
  callButton.textContent = '📞';
  callButton.className = 'call-button start';
  updateStatus('disconnected', 'Disconnected');
  visualizerEl.classList.add('hidden');
}

function handleDataReceived(payload, participant) {
  try {
    const data = JSON.parse(new TextDecoder().decode(payload));

    if (data.type === 'ai_response') {
      // Add user message
      addMessage('user', data.transcript);

      // Add AI response
      addMessage('ai', data.reply);

      // Show order info if confirmed
      if (data.orderConfirmed && data.orderData) {
        showOrderInfo(data.orderData);
      }
    }
  } catch (error) {
    console.error('Error parsing data:', error);
  }
}

function handleTrackSubscribed(track, publication, participant) {
  if (track.kind === Track.Kind.Audio) {
    console.log('Audio track subscribed from:', participant.identity);

    // Attach and play the audio track
    const audioElement = track.attach();
    audioElement.play();
  }
}

function addMessage(type, text) {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${type}`;

  const label = document.createElement('div');
  label.className = 'message-label';
  label.textContent = type === 'user' ? 'You' : 'AI Assistant';

  const textDiv = document.createElement('div');
  textDiv.className = 'message-text';
  textDiv.textContent = text;

  messageDiv.appendChild(label);
  messageDiv.appendChild(textDiv);

  // Clear initial message
  if (transcriptEl.querySelector('p[style*="text-align: center"]')) {
    transcriptEl.innerHTML = '';
  }

  transcriptEl.appendChild(messageDiv);
  transcriptEl.scrollTop = transcriptEl.scrollHeight;
}

function showOrderInfo(orderData) {
  orderInfoEl.classList.remove('hidden');

  let html = '<ul style="margin: 0; padding-left: 20px;">';

  if (orderData.items && orderData.items.length > 0) {
    orderData.items.forEach(item => {
      html += `<li>${item.quantity}x ${item.name} - $${item.price.toFixed(2)}</li>`;
    });
  }

  if (orderData.total) {
    html += `</ul><p style="margin-top: 10px; font-weight: 600;">Total: $${orderData.total.toFixed(2)}</p>`;
  } else {
    html += '</ul>';
  }

  orderDetailsEl.innerHTML = html;
}

function updateStatus(state, message) {
  statusEl.className = `status ${state}`;
  statusEl.textContent = message;
}

function generateSessionId() {
  return 'session-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
}
