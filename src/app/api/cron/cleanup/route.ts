import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { extractBearerToken } from "@/lib/security/api-keys";

function isAuthorizedCron(authHeader: string | null, secret: string): boolean {
  const token = extractBearerToken(authHeader);
  if (!token || !secret) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 }
    );
  }

  if (!isAuthorizedCron(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const repo = getRepository();
  const result = await repo.cleanupExpiredRecords();

  return NextResponse.json({
    ok: true,
    ...result,
    cleanedAt: new Date().toISOString(),
  });
}
