import { FacebookPost, ParsedDevotional } from '../types';

export function parseDevotionalFeed(posts: FacebookPost[]): ParsedDevotional[] {
  return posts
    .filter(post => post.message?.toLowerCase().includes('daily devotional'))
    .map(post => {
      const text = post.message.replace(/\r\n/g, '\n').trim();
      const lines = text.split('\n').map(line => line.trim());

      // 1. Scripture
      const scriptureMatch = text.match(/Read\s+([1-3]?\s*[A-Za-z\s]+?\s*\d+:\d+(?:-\d+)?)/);
      const scripture = scriptureMatch ? scriptureMatch[1].trim() : "Unknown Scripture";

      // 2. Verses
      const verses = lines.filter(line => /^\d+\s+/.test(line));

      // 3. Reflection Questions
      let reflectionQuestions: string[] = [];
      const reflectSectionMatch = text.match(/REFLECT & APPLY([\s\S]*?)(?=\n[A-Z’'’\s]{5,}\n|\nPrayer)/i);
      if (reflectSectionMatch) {
        reflectionQuestions = reflectSectionMatch[1]
          .split('\n')
          .map(q => q.trim())
          .filter(q => q.length > 0 && q.endsWith('?') && !q.toLowerCase().startsWith('apply:'));
      }

      // 4. Title & Content
      let title = "Untitled Devotional";
      let content = "";

      const middleBlockMatch = text.match(/REFLECT & APPLY[\s\S]*?\n\n([\s\S]*?)\n+Prayer/i);
      if (middleBlockMatch) {
        const middleBlock = middleBlockMatch[1].trim();
        let middleLines = middleBlock.split('\n').map(l => l.trim()).filter(l => l.length > 0);

        if (middleLines.length > 0) {
          title = middleLines[0];
          middleLines.shift();

          const omittedSubtitles = ["reflections in grace", "my daily bread", "daily bread"];
          if (middleLines.length > 0 && omittedSubtitles.includes(middleLines[0].toLowerCase())) {
            middleLines.shift(); 
          }

          content = middleLines.join('\n\n');
        }
      }

      // 5. Prayer
      const prayerMatch = text.match(/\nPrayer\.?\s*\n([\s\S]*)$/i);
      const prayer = prayerMatch ? prayerMatch[1].trim() : "Prayer block not found";

      return {
        id: post.id,
        createdTime: new Date(post.created_time),
        permalinkUrl: post.permalink_url,
        scripture,
        verses,
        reflectionQuestions,
        title,
        content,
        prayer
      };
    });
}
