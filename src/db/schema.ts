import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// Linked Firebase Auth user directory (complement to Firestore user profiles)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull().default('Candidat'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relational exam & quiz attempt archive (offloads analytics & history reads from Firestore)
export const examAttempts = pgTable(
  'exam_attempts',
  {
    id: serial('id').primaryKey(),
    attemptKey: text('attempt_key').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    module: text('module').notNull().default('general'), // 'general' | 'cadre_a' | 'culture_generale'
    mode: text('mode').notNull().default('sprint'),
    title: text('title').notNull(),
    totalQuestions: integer('total_questions').notNull(),
    correctCount: integer('correct_count').notNull(),
    scoreOutOf20: real('score_out_of_20').notNull(),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    dateIso: text('date_iso').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('exam_attempts_user_date_idx').on(t.userId, t.dateIso)]
);

// Relational scheduled study reminders (efficient SQL polling for due notifications)
export const studyReminders = pgTable(
  'study_reminders',
  {
    id: serial('id').primaryKey(),
    reminderKey: text('reminder_key').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    body: text('body').notNull().default(''),
    dueAtIso: text('due_at_iso').notNull(),
    recurrence: text('recurrence').notNull().default('none'), // 'none' | 'daily' | 'weekly'
    notified: boolean('notified').notNull().default(false),
    completed: boolean('completed').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('study_reminders_due_idx').on(t.notified, t.completed, t.dueAtIso),
  ]
);

// Relational push subscription mirror (unique endpoint per device)
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: serial('id').primaryKey(),
    endpoint: text('endpoint').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    reminderHourGmt: integer('reminder_hour_gmt').notNull().default(7),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('push_subscriptions_endpoint_uidx').on(t.endpoint)]
);

export const usersRelations = relations(users, ({ many }) => ({
  attempts: many(examAttempts),
  reminders: many(studyReminders),
  pushSubscriptions: many(pushSubscriptions),
}));

export const examAttemptsRelations = relations(examAttempts, ({ one }) => ({
  user: one(users, {
    fields: [examAttempts.userId],
    references: [users.id],
  }),
}));

export const studyRemindersRelations = relations(studyReminders, ({ one }) => ({
  user: one(users, {
    fields: [studyReminders.userId],
    references: [users.id],
  }),
}));

export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(users, {
    fields: [pushSubscriptions.userId],
    references: [users.id],
  }),
}));
