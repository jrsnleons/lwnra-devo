import { prisma } from '../db';
import { ParsedDevotional } from '../types';

export class DevotionalService {
  static async upsertDevotionals(devotionals: ParsedDevotional[]) {
    return Promise.all(
      devotionals.map(d =>
        prisma.devotional.upsert({
          where: { id: d.id },
          update: {
            title: d.title,
            content: d.content,
            prayer: d.prayer,
            scripture: d.scripture,
            verses: d.verses,
            reflectionQuestions: d.reflectionQuestions,
            createdTime: d.createdTime,
          },
          create: {
            id: d.id,
            createdTime: d.createdTime,
            permalinkUrl: d.permalinkUrl,
            scripture: d.scripture,
            verses: d.verses,
            reflectionQuestions: d.reflectionQuestions,
            title: d.title,
            content: d.content,
            prayer: d.prayer,
          },
        })
      )
    );
  }

  static async pruneOldDevotionals(days: number = 7) {
    const threshold = new Date();
    threshold.setDate(threshold.getDate() - days);

    return prisma.devotional.deleteMany({
      where: {
        createdTime: {
          lt: threshold,
        },
      },
    });
  }

  static async updateTokenStatus(status: 'ACTIVE' | 'EXPIRED') {
    return prisma.systemMeta.upsert({
      where: { key: 'FB_TOKEN_STATUS' },
      update: { value: status },
      create: { key: 'FB_TOKEN_STATUS', value: status },
    });
  }

  static async logCronExecution(status: 'SUCCESS' | 'FAILED', postsSynced: number, errorMessage?: string) {
    return prisma.cronLog.create({
      data: {
        status,
        postsSynced,
        // Truncate stack traces to avoid bloating the DB
        errorMessage: errorMessage ? errorMessage.slice(0, 2000) : undefined,
      },
    });
  }

  static async pruneOldCronLogs(days: number = 90) {
    const threshold = new Date();
    threshold.setDate(threshold.getDate() - days);
    return prisma.cronLog.deleteMany({
      where: { triggeredAt: { lt: threshold } },
    });
  }
}
