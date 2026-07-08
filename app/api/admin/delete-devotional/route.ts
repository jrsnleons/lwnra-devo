import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { revalidatePath, revalidateTag } from "next/cache";
import { DEVOTIONALS_TAG } from "@/lib/queries";

export async function DELETE(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const { id } = await request.json();
    if (!id) {
      return NextResponse.json({ success: false, error: "Missing devotional ID" }, { status: 400 });
    }
    await prisma.devotional.delete({ where: { id } });
    revalidatePath("/");
    revalidateTag(DEVOTIONALS_TAG, {});
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("delete-devotional error:", error);
    return NextResponse.json({ success: false, error: "Failed to delete devotional" }, { status: 500 });
  }
}
