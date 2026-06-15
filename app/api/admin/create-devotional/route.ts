import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jwtVerify } from "jose";
import { fetchAndCacheScripture } from "@/lib/services/bibleService";
import { revalidatePath } from "next/cache";

const SECRET = new TextEncoder().encode(process.env.ADMIN_PASSWORD || "default_fallback_secret_change_me");

export async function POST(request: NextRequest) {
  const sessionToken = request.cookies.get("admin_session")?.value;
  if (!sessionToken) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    await jwtVerify(sessionToken, SECRET);
  } catch (err) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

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

    // Attempt to cache scripture translations if a reference was provided
    if (scripture) {
      try {
        await fetchAndCacheScripture(id, scripture);
      } catch (err) {
        // Non-fatal — scripture caching failure shouldn't block creation
        console.warn("Scripture caching failed for manual devotional:", err);
      }
    }

    revalidatePath("/");
    return NextResponse.json({ success: true, devotional });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
