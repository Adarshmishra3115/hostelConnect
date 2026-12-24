const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define(
    'User',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      full_name: { type: DataTypes.STRING(120), allowNull: false },
      username: { type: DataTypes.STRING(60), allowNull: false, unique: true },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      hostel_block: { type: DataTypes.STRING(40), allowNull: false },
      room_number: { type: DataTypes.STRING(20), allowNull: false },
      profile_picture: { type: DataTypes.STRING(255), allowNull: true },
      role: { type: DataTypes.ENUM('student', 'admin'), allowNull: false, defaultValue: 'student' },
      account_status: {
        type: DataTypes.ENUM('pending', 'active', 'deactivated'),
        allowNull: false,
        defaultValue: 'pending',
      },
      last_seen_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: 'users',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      defaultScope: { attributes: { exclude: ['password_hash'] } },
      scopes: { withPassword: { attributes: { include: ['password_hash'] } } },
    }
  );
