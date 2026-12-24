const { sequelize, Sequelize } = require('../config/database');

const User = require('./User')(sequelize);
const Conversation = require('./Conversation')(sequelize);
const ConversationMember = require('./ConversationMember')(sequelize);
const Message = require('./Message')(sequelize);
const Attachment = require('./Attachment')(sequelize);
const Notification = require('./Notification')(sequelize);
const Announcement = require('./Announcement')(sequelize);
const UserSession = require('./UserSession')(sequelize);

// Associations
User.hasMany(Conversation, { foreignKey: 'created_by', as: 'createdConversations' });
Conversation.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

Conversation.hasMany(ConversationMember, { foreignKey: 'conversation_id', as: 'members' });
ConversationMember.belongsTo(Conversation, { foreignKey: 'conversation_id', as: 'conversation' });

User.hasMany(ConversationMember, { foreignKey: 'user_id', as: 'memberships' });
ConversationMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Conversation.hasMany(Message, { foreignKey: 'conversation_id', as: 'messages' });
Message.belongsTo(Conversation, { foreignKey: 'conversation_id', as: 'conversation' });

User.hasMany(Message, { foreignKey: 'sender_id', as: 'sentMessages' });
Message.belongsTo(User, { foreignKey: 'sender_id', as: 'sender' });

Message.belongsTo(Message, { foreignKey: 'reply_to_message_id', as: 'replyTo' });
ConversationMember.belongsTo(Message, { foreignKey: 'last_read_message_id', as: 'lastReadMessage' });

Message.hasMany(Attachment, { foreignKey: 'message_id', as: 'attachments' });
Attachment.belongsTo(Message, { foreignKey: 'message_id', as: 'message' });
Attachment.belongsTo(User, { foreignKey: 'uploaded_by', as: 'uploader' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(Announcement, { foreignKey: 'admin_id', as: 'announcements' });
Announcement.belongsTo(User, { foreignKey: 'admin_id', as: 'admin' });

User.hasMany(UserSession, { foreignKey: 'user_id', as: 'sessions' });
UserSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  Sequelize,
  User,
  Conversation,
  ConversationMember,
  Message,
  Attachment,
  Notification,
  Announcement,
  UserSession,
};
