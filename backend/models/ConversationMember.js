const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'ConversationMember',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      conversation_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      role: { type: DataTypes.ENUM('member', 'admin'), allowNull: false, defaultValue: 'member' },
      last_read_message_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      joined_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      tableName: 'conversation_members',
      timestamps: false,
    }
  );
