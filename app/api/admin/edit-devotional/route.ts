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
    const { id, title, scripture, verses, content, prayer, reflectionQuestions, createdTime } = await request.json();

    if (!id) {
      return NextResponse.json({ success: false, error: "Missing devotional ID" }, { status: 400 });
    }

    const updatedDevotional = await prisma.devotional.update({
      where: { id },
      data: {
        title,
        scripture,
        verses: Array.isArray(verses) ? verses : verses.split("\n").map((v: string) => v.trim()).filter(Boolean),
        content,
        prayer,
        reflectionQuestions: Array.isArray(reflectionQuestions) 
          ? reflectionQuestions 
          : reflectionQuestions.split("\n").map((q: string) => q.trim()).filter(Boolean),
        createdTime: new Date(createdTime),
      },
    });

    return NextResponse.json({ success: true, devotional: updatedDevotional });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
