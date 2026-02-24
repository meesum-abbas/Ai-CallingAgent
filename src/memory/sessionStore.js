// In-memory session storage
const sessions = new Map();

export function getSession(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      messages: [],
      createdAt: new Date()
    });
  }
  return sessions.get(sessionId);
}

export function addMessage(sessionId, role, content) {
  const session = getSession(sessionId);
  session.messages.push({ role, content });

  // Keep only last 20 messages to prevent memory bloat
  if (session.messages.length > 20) {
    session.messages = session.messages.slice(-20);
  }
}

export function getMessages(sessionId) {
  return getSession(sessionId).messages;
}

export function clearSession(sessionId) {
  sessions.delete(sessionId);
}

// Cleanup old sessions (older than 1 hour)
setInterval(() => {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (now - session.createdAt.getTime() > 3600000) {
      sessions.delete(sessionId);
    }
  }
}, 300000); // Run every 5 minutes
