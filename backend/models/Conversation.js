const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'Conversation',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      conversation_type: { type: DataTypes.ENUM('private', 'group'), allowNull: false },
      conversation_name: { type: DataTypes.STRING(120), allowNull: true },
      is_official: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      direct_key: { type: DataTypes.STRING(64), allowNull: true, unique: true },
      created_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    },
    {
      tableName: 'conversations',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );
