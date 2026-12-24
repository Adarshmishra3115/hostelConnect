const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'Announcement',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      admin_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      title: { type: DataTypes.STRING(180), allowNull: false },
      content: { type: DataTypes.TEXT, allowNull: false },
    },
    {
      tableName: 'announcements',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
    }
  );
