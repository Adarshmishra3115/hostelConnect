const chatService = require('../services/chatService');
const notificationService = require('../services/notificationService');

async function listConversations(req, res, next) {
  try {
    const conversations = await chatService.listUserConversations(req.user.id);
    return res.json({ conversations });
  } catch (err) {
    return next(err);
  }
}

async function openPrivateChat(req, res, next) {
  try {
    const targetUserId = Number(req.body.user_id);
    const conv = await chatService.getOrCreatePrivateConversation(req.user.id, targetUserId);
    const conversations = await chatService.listUserConversations(req.user.id);
    const summary = conversations.find((c) => Number(c.id) === Number(conv.id)) || conv;
    return res.status(200).json({ conversation: summary });
  } catch (err) {
    return next(err);
  }
}

async function getMessages(req, res, next) {
  try {
    const data = await chatService.getMessages(Number(req.params.id), req.user.id, {
      before: req.query.before,
      limit: req.query.limit,
      isAdmin: req.user.role === 'admin',
    });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
}

async function sendMessage(req, res, next) {
  try {
    const convId = Number(req.params.id);
    const { message, conversation } = await chatService.createMessage({
      conversationId: convId,
      senderId: req.user.id,
      messageType: 'text',
      messageContent: req.body.message_content,
      replyToMessageId: req.body.reply_to_message_id ? Number(req.body.reply_to_message_id) : null,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${convId}`).emit('receive_message', message);
    }

    const memberIds = await chatService.getMemberIds(convId);
    if (io) {
      for (const memberId of memberIds) {
        io.to(`user:${memberId}`).emit('conversation_updated', {
          conversation_id: convId,
          last_message: message,
        });
      }
    }

    const preview =
      message.message_content.length > 80
        ? `${message.message_content.slice(0, 77)}...`
        : message.message_content;
    await notificationService.notifyConversationMembers({
      memberIds,
      senderId: req.user.id,
      conversationType: conversation.conversation_type,
      referenceId: convId,
      message:
        conversation.conversation_type === 'group'
          ? `${req.user.full_name} in ${conversation.conversation_name}: ${preview}`
          : `${req.user.full_name}: ${preview}`,
      io,
    });

    return res.status(201).json({ message });
  } catch (err) {
    return next(err);
  }
}

async function deleteMessage(req, res, next) {
  try {
    const convId = Number(req.params.id);
    const msgId = Number(req.params.msgId);
    const deleted = await chatService.softDeleteMessage(convId, msgId, req.user);
    const io = req.app.get('io');
    if (io) io.to(`conv:${convId}`).emit('message_deleted', deleted);
    return res.json(deleted);
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const convId = Number(req.params.id);
    const data = await chatService.markConversationRead(
      convId,
      req.user.id,
      req.body && req.body.message_id
    );
    const io = req.app.get('io');
    if (io) io.to(`conv:${convId}`).emit('message_read', data);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listConversations,
  openPrivateChat,
  getMessages,
  sendMessage,
  deleteMessage,
  markRead,
};
