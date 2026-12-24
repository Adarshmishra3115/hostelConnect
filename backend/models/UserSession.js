const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'UserSession',
    {
      sid: { type: DataTypes.STRING(128), primaryKey: true },
      user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      expires: { type: DataTypes.DATE, allowNull: false },
      data: { type: DataTypes.TEXT, allowNull: false },
    },
    {
      tableName: 'user_sessions',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );
