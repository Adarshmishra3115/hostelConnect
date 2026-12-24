const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'Attachment',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      message_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      uploaded_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      original_filename: { type: DataTypes.STRING(255), allowNull: false },
      stored_filename: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      file_path: { type: DataTypes.STRING(512), allowNull: false },
      mime_type: { type: DataTypes.STRING(120), allowNull: false },
      file_size: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    },
    {
      tableName: 'attachments',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
    }
  );
