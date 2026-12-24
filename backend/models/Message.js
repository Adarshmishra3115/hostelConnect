const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'Message',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      conversation_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      sender_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      message_type: {
        type: DataTypes.ENUM('text', 'file', 'image', 'video', 'system'),
        allowNull: false,
        defaultValue: 'text',
      },
      message_content: { type: DataTypes.TEXT, allowNull: true },
      reply_to_message_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    {
      tableName: 'messages',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );
