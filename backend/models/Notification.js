const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'Notification',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      notification_type: {
        type: DataTypes.ENUM('private_message', 'group_message', 'file_shared', 'group_invite', 'announcement'),
        allowNull: false,
      },
      reference_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      message: { type: DataTypes.STRING(500), allowNull: false },
      is_read: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    {
      tableName: 'notifications',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
    }
  );
