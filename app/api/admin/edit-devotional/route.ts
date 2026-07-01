import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { revalidatePath, revalidateTag } from "next/cache";
import { DEVOTIONALS_TAG } from "@/lib/queries";

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  // Parse body and update devotional in DB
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

    revalidatePath("/");
    revalidateTag(DEVOTIONALS_TAG, {});
    return NextResponse.json({ success: true, devotional: devWithRelations });
  } catch (error: any) {
    console.error("edit-devotional error:", error);
    return NextResponse.json({ success: false, error: "Failed to update devotional" }, { status: 500 });
  }
}
