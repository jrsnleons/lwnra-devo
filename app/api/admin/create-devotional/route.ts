import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { fetchAndCacheScripture } from "@/lib/services/bibleService";
import { revalidatePath, revalidateTag } from "next/cache";
import { DEVOTIONALS_TAG } from "@/lib/queries";

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const { title, scripture, content, prayer, reflectionQuestions, createdTime, publishAt } = body;

    if (!title || !content || !prayer) {
      return NextResponse.json({ success: false, error: "Title, content, and prayer are required." }, { status: 400 });
    }

    // Generate a unique ID for manually created devotionals
    const id = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const parsedDate = createdTime ? new Date(createdTime) : new Date();
    const parsedQuestions = Array.isArray(reflectionQuestions)
      ? reflectionQuestions
      : (reflectionQuestions || "").split("\n").map((q: string) => q.trim()).filter(Boolean);

    const devotional = await prisma.devotional.create({
      data: {
        id,
        createdTime: parsedDate,
        permalinkUrl: "",
        scripture: scripture || "Scripture Reading",
        verses: [],
        reflectionQuestions: parsedQuestions,
        title,
        content,
        prayer,
        publishAt: publishAt ? new Date(publishAt) : undefined,
      },
    });

    // Cache scripture translations in the background so the admin response
    // returns immediately instead of blocking on external Bible API calls.
    if (scripture) {
      after(async () => {
        try {
          await fetchAndCacheScripture(id, scripture);
        } catch (err) {
          console.warn("Background scripture caching failed for manual devotional:", err);
        }
      });
    }

    revalidatePath("/");
    revalidateTag(DEVOTIONALS_TAG, {});
    return NextResponse.json({ success: true, devotional });
  } catch (error: any) {
    console.error("create-devotional error:", error);
    return NextResponse.json({ success: false, error: "Failed to create devotional" }, { status: 500 });
  }
}
