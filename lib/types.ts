export interface FacebookPost {
  id: string;
  message: string;
  created_time: string;
  permalink_url: string;
}

export interface ParsedDevotional {
  id: string;
  createdTime: Date;
  permalinkUrl: string;
  scripture: string;
  verses: string[];
  reflectionQuestions: string[];
  title: string;
  content: string;
  prayer: string;
}

export interface CronLogEntry {
  id: string;
  triggeredAt: Date;
  status: 'SUCCESS' | 'FAILED';
  postsSynced: number;
  errorMessage?: string | null;
}
