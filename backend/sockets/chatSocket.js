const chatService = require('../services/chatService');
const notificationService = require('../services/notificationService');

const RATE_WINDOW_MS = 10 * 1000;
const RATE_MAX_MESSAGES = 20;

function checkMessageRateLimit(socket) {
  const now = Date.now();
  const timestamps = (socket.data.msgTimestamps || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_MESSAGES) {
    socket.data.msgTimestamps = timestamps;
    return false;
  }
  timestamps.push(now);
  socket.data.msgTimestamps = timestamps;
  return true;
}

function replyErr(ack, socket, message) {
  if (typeof ack === 'function') ack({ ok: false, error: message });
  else socket.emit('error_event', { error: message });
}

function registerChatHandlers(io, socket) {
  const user = socket.user;

  socket.on('join_conversation', async (conversationId, ack) => {
    try {
      const convId = Number(conversationId);
      if (!Number.isInteger(convId) || convId <= 0) {
        return replyErr(ack, socket, 'Invalid conversation ID.');
      }
      await chatService.assertConversationMember(convId, user.id, { isAdmin: user.role === 'admin' });
      await socket.join(`conv:${convId}`);
      if (typeof ack === 'function') ack({ ok: true, conversation_id: convId });
    } catch (err) {
      replyErr(ack, socket, err.message || 'Unable to join conversation.');
    }
  });

  socket.on('leave_conversation', (conversationId) => {
    const convId = Number(conversationId);
    if (Number.isInteger(convId) && convId > 0) {
      socket.leave(`conv:${convId}`);
    }
  });

  socket.on('send_message', async (payload, ack) => {
    try {
      if (!checkMessageRateLimit(socket)) {
        return replyErr(ack, socket, 'Sending too fast. Please wait a moment.');
      }
      const convId = Number(payload && payload.conversation_id);
      if (!Number.isInteger(convId) || convId <= 0) {
        return replyErr(ack, socket, 'Invalid conversation ID.');
      }
      const { message, conversation } = await chatService.createMessage({
        conversationId: convId,
        senderId: user.id,
        messageType: 'text',
        messageContent: payload.message_content,
        replyToMessageId: payload.reply_to_message_id ? Number(payload.reply_to_message_id) : null,
      });

      io.to(`conv:${convId}`).emit('receive_message', message);

      const memberIds = await chatService.getMemberIds(convId);
      for (const memberId of memberIds) {
        io.to(`user:${memberId}`).emit('conversation_updated', {
          conversation_id: convId,
          last_message: message,
        });
      }

      const preview =
        message.message_content.length > 80
          ? `${message.message_content.slice(0, 77)}...`
          : message.message_content;
      const notifMsg =
        conversation.conversation_type === 'group'
          ? `${user.full_name} in ${conversation.conversation_name}: ${preview}`
          : `${user.full_name}: ${preview}`;

      await notificationService.notifyConversationMembers({
        memberIds,
        senderId: user.id,
        conversationType: conversation.conversation_type,
        referenceId: convId,
        message: notifMsg,
        io,
      });

      if (typeof ack === 'function') ack({ ok: true, message });
    } catch (err) {
      replyErr(ack, socket, err.message || 'Failed to send message.');
    }
  });

  socket.on('delete_message', async (payload, ack) => {
    try {
      const convId = Number(payload && payload.conversation_id);
      const msgId = Number(payload && payload.message_id);
      if (!convId || !msgId) return replyErr(ack, socket, 'Invalid message reference.');
      const deleted = await chatService.softDeleteMessage(convId, msgId, user);
      io.to(`conv:${convId}`).emit('message_deleted', deleted);
      if (typeof ack === 'function') ack({ ok: true, ...deleted });
    } catch (err) {
      replyErr(ack, socket, err.message || 'Failed to delete message.');
    }
  });

  socket.on('message_delivered', async (payload) => {
    try {
      const convId = Number(payload && payload.conversation_id);
      const msgId = Number(payload && payload.message_id);
      if (!convId || !msgId) return;
      await chatService.assertConversationMember(convId, user.id);
      socket.to(`conv:${convId}`).emit('message_delivered', {
        conversation_id: convId,
        message_id: msgId,
        user_id: user.id,
      });
    } catch {}
  });

  socket.on('message_read', async (payload) => {
    try {
      const convId = Number(payload && payload.conversation_id);
      if (!convId) return;
      const data = await chatService.markConversationRead(
        convId,
        user.id,
        payload && payload.message_id
      );
      socket.to(`conv:${convId}`).emit('message_read', data);
    } catch {}
  });

  socket.on('typing_start', async (payload) => {
    try {
      const convId = Number(payload && payload.conversation_id);
      if (!convId) return;
      await chatService.assertConversationMember(convId, user.id);
      socket.to(`conv:${convId}`).emit('typing_start', {
        conversation_id: convId,
        user_id: user.id,
        full_name: user.full_name,
      });
    } catch {}
  });

  socket.on('typing_stop', async (payload) => {
    try {
      const convId = Number(payload && payload.conversation_id);
      if (!convId) return;
      await chatService.assertConversationMember(convId, user.id);
      socket.to(`conv:${convId}`).emit('typing_stop', {
        conversation_id: convId,
        user_id: user.id,
      });
    } catch {}
  });
}

module.exports = { registerChatHandlers };
