import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { examAttempts, studyReminders, users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const safeName = (displayName || email.split('@')[0] || 'Candidat').slice(0, 80);
    const result = await db
      .insert(users)
      .values({
        uid,
        email: email.slice(0, 160),
        displayName: safeName,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email.slice(0, 160),
          displayName: safeName,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function recordExamAttemptSql(params: {
  uid: string;
  email: string;
  displayName?: string;
  attemptKey: string;
  module: string;
  mode: string;
  title: string;
  totalQuestions: number;
  correctCount: number;
  scoreOutOf20: number;
  durationSeconds: number;
  dateIso: string;
}) {
  try {
    const user = await getOrCreateUser(params.uid, params.email, params.displayName);
    const rows = await db
      .insert(examAttempts)
      .values({
        attemptKey: params.attemptKey.slice(0, 128),
        userId: user.id,
        module: params.module.slice(0, 40),
        mode: params.mode.slice(0, 40),
        title: params.title.slice(0, 140),
        totalQuestions: Math.max(1, Math.min(500, Math.floor(params.totalQuestions))),
        correctCount: Math.max(0, Math.floor(params.correctCount)),
        scoreOutOf20: Math.max(0, Math.min(20, Number(params.scoreOutOf20))),
        durationSeconds: Math.max(0, Math.floor(params.durationSeconds)),
        dateIso: params.dateIso.slice(0, 40),
      })
      .onConflictDoNothing({ target: examAttempts.attemptKey })
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database attempt insert failed:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getExamAttemptsForFirebaseUid(uid: string, maxRows = 50) {
  try {
    return await db
      .select({
        attemptKey: examAttempts.attemptKey,
        module: examAttempts.module,
        mode: examAttempts.mode,
        title: examAttempts.title,
        totalQuestions: examAttempts.totalQuestions,
        correctCount: examAttempts.correctCount,
        scoreOutOf20: examAttempts.scoreOutOf20,
        durationSeconds: examAttempts.durationSeconds,
        dateIso: examAttempts.dateIso,
      })
      .from(examAttempts)
      .innerJoin(users, eq(examAttempts.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(examAttempts.dateIso))
      .limit(Math.max(1, Math.min(100, maxRows)));
  } catch (error) {
    console.error('Database attempts query failed:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getRemindersForFirebaseUid(uid: string) {
  try {
    return await db
      .select({
        reminderKey: studyReminders.reminderKey,
        title: studyReminders.title,
        body: studyReminders.body,
        dueAtIso: studyReminders.dueAtIso,
        recurrence: studyReminders.recurrence,
        notified: studyReminders.notified,
        completed: studyReminders.completed,
      })
      .from(studyReminders)
      .innerJoin(users, eq(studyReminders.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(studyReminders.dueAtIso))
      .limit(100);
  } catch (error) {
    console.error('Database reminders query failed:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}
