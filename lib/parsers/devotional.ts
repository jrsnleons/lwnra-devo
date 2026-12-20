import { FacebookPost, ParsedDevotional } from '../types';

// A Bible reference such as "Isaiah 9:1-7", "1 John 4:9-16", "Acts 7:54 to 8:3" or
// "Micah 5:1-5a" (a verse number may end in "a" or "b" for half a verse).
const PART = String.raw`(?:[ab](?![A-Za-z]))?`;
const REFERENCE = String.raw`[1-3]?\s*[A-Za-z][A-Za-z\s]*?\s*\d+:\d+${PART}(?:\s*(?:[-–—]|to|through|thru)\s*\d+(?::\d+)?${PART})?`;

// "Read Acts 7:54 to 8:3" / "Read: Isaiah 9:1-7" in the post header (the format used until mid-December 2026).
const READ_LINE = new RegExp(String.raw`\bRead\s*:?\s+(${REFERENCE})`, 'i');

// A header line that is only the reference, optionally followed by a translation tag:
// "Isaiah 9:1-7" or "Isaiah 9:1-7 ESV" (the format used since December 15, 2026, with no "Read").
const BARE_LINE = new RegExp(String.raw`^(${REFERENCE})(?:\s+(?:ESV|NIV|NLT|KJV|NKJV|NASB|CSB|NRSV|MBBTAG))?$`, 'i');

/**
 * Finds the day's scripture reference in a devotional post. Tries the old
 * "Read <reference>" line first, then a header line that holds only the
 * reference. Only the header (before REFLECT & APPLY) is searched, so a
 * reference quoted inside the reflection can't be picked up by mistake.
 */
export function extractScriptureReference(lines: string[]): string | null {
  const reflectAt = lines.findIndex(line => /^REFLECT\s*&\s*APPLY/i.test(line));
  const header = reflectAt === -1 ? lines : lines.slice(0, reflectAt);

  const readMatch = header.join('\n').match(READ_LINE);
  if (readMatch) return readMatch[1].trim();

  for (const line of header) {
    const bare = line.match(BARE_LINE);
    if (bare) return bare[1].trim().replace(/\s+/g, ' ');
  }
  return null;
}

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
      const scripture = extractScriptureReference(lines) ?? "Scripture Reading";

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
