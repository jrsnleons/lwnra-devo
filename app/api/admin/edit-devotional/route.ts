import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(process.env.ADMIN_PASSWORD || "default_fallback_secret_change_me");

export async function POST(request: NextRequest) {
  // 1. Verify admin session cookie
  const sessionToken = request.cookies.get("admin_session")?.value;
  if (!sessionToken) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    await jwtVerify(sessionToken, SECRET);
  } catch (err) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  // 2. Parse body and update devotional in DB
  try {
    const { id, title, scripture, verses, content, prayer, reflectionQuestions, createdTime, scriptureVersesRecord, publishAt } = await request.json();

    if (!id) {
      return NextResponse.json({ success: false, error: "Missing devotional ID" }, { status: 400 });
    }

    const updatedDevotional = await prisma.devotional.update({
      where: { id },
      data: {
        title,
        scripture,
        verses: verses ? (Array.isArray(verses) ? verses : verses.split("\n").map((v: string) => v.trim()).filter(Boolean)) : [],
        content,
        prayer,
        reflectionQuestions: reflectionQuestions 
          ? (Array.isArray(reflectionQuestions) ? reflectionQuestions : reflectionQuestions.split("\n").map((q: string) => q.trim()).filter(Boolean))
          : [],
        createdTime: new Date(createdTime),
        ...(publishAt !== undefined ? { publishAt: publishAt ? new Date(publishAt) : null } : {}),
      },
    });

    if (scriptureVersesRecord) {
      const promises = Object.entries(scriptureVersesRecord).map(async ([translation, verseText]) => {
        if (typeof verseText === 'string') {
          return prisma.scriptureVerse.upsert({
            where: {
              devotionalId_translation: {
                devotionalId: id,
                translation: translation
              }
            },
            update: {
              verseText: verseText,
              reference: scripture // Sync reference just in case
            },
            create: {
              devotionalId: id,
              translation: translation,
              reference: scripture,
              verseText: verseText
            }
          });
        }
      });
      await Promise.all(promises);
    }

    // Refetch to include relationships
    const devWithRelations = await prisma.devotional.findUnique({
      where: { id },
      include: { scriptureVerses: true }
    });

    return NextResponse.json({ success: true, devotional: devWithRelations });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
