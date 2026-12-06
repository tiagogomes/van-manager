// Intentionally empty by default.
// Add Drizzle tables here when the site actually needs a database.
// See examples/d1/db/schema.ts for an opt-in example.
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const state = sqliteTable('club_state', { id: integer('id').primaryKey(), version: integer('version').notNull(), data: text('data').notNull() });
export const sessions = sqliteTable('club_sessions', { token: text('token').primaryKey(), expires: integer('expires').notNull() });
export const attempts = sqliteTable('login_attempts', { key: text('key').primaryKey(), count: integer('count').notNull(), until: integer('until').notNull() });
