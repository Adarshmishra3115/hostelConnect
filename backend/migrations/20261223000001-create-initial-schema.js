'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const opts = { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' };

    await queryInterface.createTable('users', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      full_name: { type: Sequelize.STRING(120), allowNull: false },
      username: { type: Sequelize.STRING(60), allowNull: false, unique: true },
      password_hash: { type: Sequelize.STRING(255), allowNull: false },
      hostel_block: { type: Sequelize.STRING(40), allowNull: false },
      room_number: { type: Sequelize.STRING(20), allowNull: false },
      profile_picture: { type: Sequelize.STRING(255), allowNull: true },
      role: { type: Sequelize.ENUM('student', 'admin'), allowNull: false, defaultValue: 'student' },
      account_status: {
        type: Sequelize.ENUM('pending', 'active', 'deactivated'),
        allowNull: false,
        defaultValue: 'pending',
      },
      last_seen_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    }, opts);
    await queryInterface.addIndex('users', ['account_status', 'role'], { name: 'idx_users_status_role' });
    await queryInterface.addIndex('users', ['hostel_block', 'room_number'], { name: 'idx_users_block_room' });

    await queryInterface.createTable('conversations', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      conversation_type: { type: Sequelize.ENUM('private', 'group'), allowNull: false },
      conversation_name: { type: Sequelize.STRING(120), allowNull: true },
      is_official: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      direct_key: { type: Sequelize.STRING(64), allowNull: true, unique: true },
      created_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    }, opts);
    await queryInterface.addIndex('conversations', ['conversation_type', 'updated_at'], {
      name: 'idx_conversations_type_updated',
    });

    await queryInterface.createTable('messages', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      conversation_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'conversations', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      sender_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      message_type: {
        type: Sequelize.ENUM('text', 'file', 'image', 'video', 'system'),
        allowNull: false,
        defaultValue: 'text',
      },
      message_content: { type: Sequelize.TEXT, allowNull: true },
      reply_to_message_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'messages', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      is_deleted: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    }, opts);
    await queryInterface.addIndex('messages', ['conversation_id', 'id'], { name: 'idx_messages_conv_id' });
    await queryInterface.addIndex('messages', ['sender_id'], { name: 'idx_messages_sender' });

    await queryInterface.createTable('conversation_members', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      conversation_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'conversations', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      user_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      role: { type: Sequelize.ENUM('member', 'admin'), allowNull: false, defaultValue: 'member' },
      last_read_message_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'messages', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      joined_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, opts);
    await queryInterface.addConstraint('conversation_members', {
      fields: ['conversation_id', 'user_id'],
      type: 'unique',
      name: 'uq_conv_member',
    });
    await queryInterface.addIndex('conversation_members', ['user_id'], { name: 'idx_conv_members_user' });

    await queryInterface.createTable('attachments', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      message_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'messages', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      uploaded_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      original_filename: { type: Sequelize.STRING(255), allowNull: false },
      stored_filename: { type: Sequelize.STRING(255), allowNull: false, unique: true },
      file_path: { type: Sequelize.STRING(512), allowNull: false },
      mime_type: { type: Sequelize.STRING(120), allowNull: false },
      file_size: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, opts);
    await queryInterface.addIndex('attachments', ['message_id'], { name: 'idx_attachments_message' });
    await queryInterface.addIndex('attachments', ['uploaded_by'], { name: 'idx_attachments_uploader' });

    await queryInterface.createTable('notifications', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      user_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      notification_type: {
        type: Sequelize.ENUM('private_message', 'group_message', 'file_shared', 'group_invite', 'announcement'),
        allowNull: false,
      },
      reference_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
      message: { type: Sequelize.STRING(500), allowNull: false },
      is_read: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, opts);
    await queryInterface.addIndex('notifications', ['user_id', 'is_read', 'created_at'], {
      name: 'idx_notifications_user_read',
    });

    await queryInterface.createTable('announcements', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      admin_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      title: { type: Sequelize.STRING(180), allowNull: false },
      content: { type: Sequelize.TEXT, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, opts);
    await queryInterface.addIndex('announcements', ['created_at'], { name: 'idx_announcements_created' });

    await queryInterface.createTable('user_sessions', {
      sid: { type: Sequelize.STRING(128), primaryKey: true, allowNull: false },
      user_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      expires: { type: Sequelize.DATE, allowNull: false },
      data: { type: Sequelize.TEXT, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    }, opts);
    await queryInterface.addIndex('user_sessions', ['user_id'], { name: 'idx_sessions_user' });
    await queryInterface.addIndex('user_sessions', ['expires'], { name: 'idx_sessions_expires' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('user_sessions');
    await queryInterface.dropTable('announcements');
    await queryInterface.dropTable('notifications');
    await queryInterface.dropTable('attachments');
    await queryInterface.dropTable('conversation_members');
    await queryInterface.dropTable('messages');
    await queryInterface.dropTable('conversations');
    await queryInterface.dropTable('users');
  },
};
