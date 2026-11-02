import { FacebookPost, ParsedDevotional } from '../types';

export function parseDevotionalFeed(posts: FacebookPost[]): ParsedDevotional[] {
  return posts
    .filter(post => post.message?.toLowerCase().includes('daily devotional'))
    .map(post => {
      const text = post.message.replace(/\r\n/g, '\n').trim();
      const lines = text.split('\n').map(line => line.trim());

      // 0. Date Extraction
      let extractedDate = new Date(post.created_time);
      const datePatterns = [
        /(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?(?:,)?\s+\d{4}/i,
        /\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}/i,
        /\d{1,2}\/\d{1,2}\/\d{4}/ // e.g. 05/29/2026
      ];

      for (const pattern of datePatterns) {
        const match = text.match(pattern);
        if (match) {
          const cleanDateString = match[0].replace(/(\d+)(st|nd|rd|th)/, '$1');
          const parsedDate = new Date(cleanDateString);
          if (!isNaN(parsedDate.getTime())) {
            parsedDate.setHours(12, 0, 0, 0);
            extractedDate = parsedDate;
            break;
          }
        }
      }

      // 1. Scripture
      const scriptureMatch = text.match(/Read\s+([1-3]?\s*[A-Za-z\s]+?\s*\d+:\d+(?:\s*(?:[-–—]|to|through|thru)\s*\d+(?::\d+)?)?)/);
      const scripture = scriptureMatch ? scriptureMatch[1].trim() : "Scripture Reading";

      // 2. Verses (Disabled, fully relying on Bolls.life API instead)
      const verses: string[] = [];

      // 3. Reflection Questions
      let reflectionQuestions: string[] = [];
      const reflectSectionMatch = text.match(/REFLECT & APPLY([\s\S]*?)(?=\n[A-Z’'’\s]{5,}\n|\nPrayer)/i);
      if (reflectSectionMatch) {
        reflectionQuestions = reflectSectionMatch[1]
          .split('\n')
          .map(q => q.trim())
          .filter(q => {
            if (q.length === 0) return false;
            const isQuestion = q.endsWith('?');
            const isApplyLine = /^(?:\d+\.\s*)?apply\b/i.test(q);
            return isQuestion || isApplyLine;
          });
      }

      // 4. Title & Content
      let title = "";
      let content = "";

      const middleBlockMatch = text.match(/REFLECT & APPLY[\s\S]*?\n\n([\s\S]*?)\n+Prayer/i);
      if (middleBlockMatch) {
        const middleBlock = middleBlockMatch[1].trim();
        const middleLines = middleBlock.split('\n').map(l => l.trim()).filter(l => l.length > 0);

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

      // RAW MODE FALLBACK: If title or content extraction failed, use the full message
      if (!title || !content) {
        title = title || "Daily Reflection";
        content = content || text; // Use the entire post message as content if parsing failed
      }

      // 5. Prayer
      const prayerMatch = text.match(/\nPrayer\.?\s*\n([\s\S]*)$/i);
      const prayer = prayerMatch ? prayerMatch[1].trim() : "Amen.";

      return {
        id: post.id,
        createdTime: extractedDate,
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
