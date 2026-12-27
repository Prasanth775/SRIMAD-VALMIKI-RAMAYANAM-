import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, createTraceId, getClientKey } from "@/lib/security/api-guard";
import {
  createLocalReviewerSession,
  revokeLocalReviewerSession,
  verifyLocalReviewerSession,
  verifyOrRegisterLocalReviewer,
} from "@/lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const STAGE7_SESSION_COOKIE = "stage7_session";

function extractSessionToken(req: NextRequest): string | null {
  const cookieToken = req.cookies.get(STAGE7_SESSION_COOKIE)?.value;
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function GET(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`stage7-review-auth-get:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: "Rate limit exceeded.", traceId }, { status: 429 });
  }
  const session = verifyLocalReviewerSession(extractSessionToken(req));
  if (!session) {
    return NextResponse.json({ success: true, authenticated: false, session: null, traceId });
  }
  return NextResponse.json({
    success: true,
    authenticated: true,
    session: {
      reviewerId: session.reviewerId,
      displayName: session.displayName,
      role: session.role,
      issuedAt: session.issuedAt,
      expiresAt: session.expiresAt,
    },
    traceId,
  });
}

export async function POST(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`stage7-review-auth:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: "Rate limit exceeded.", traceId }, { status: 429 });
  }

  try {
    const body = await req.json();
    const reviewerId = String(body?.reviewerId || "").trim();
    const displayName = String(body?.displayName || "").trim();
    const passcode = String(body?.passcode || "");
    if (!reviewerId || !passcode) {
      return NextResponse.json(
        { success: false, error: "reviewerId and passcode are required.", traceId },
        { status: 400 }
      );
    }

    // Role cannot be escalated via request payload; registry controls role
    const authResult = verifyOrRegisterLocalReviewer({ reviewerId, displayName, passcode });
    const { token, session } = createLocalReviewerSession({
      reviewerId: authResult.reviewerId,
      displayName: authResult.displayName,
      role: authResult.role,
    });

    const res = NextResponse.json({
      success: true,
      authenticated: true,
      isNewRegistration: authResult.isNewRegistration,
      reviewerId: session.reviewerId,
      displayName: session.displayName,
      role: session.role,
      expiresAt: session.expiresAt,
      traceId,
    });
    res.cookies.set(STAGE7_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: 8 * 60 * 60,
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Authentication failed.";
    const status = msg.includes("Invalid local passcode") ? 401 : 400;
    return NextResponse.json({ success: false, error: msg, traceId }, { status });
  }
}

export async function DELETE(req: NextRequest) {
  const traceId = createTraceId();
  revokeLocalReviewerSession(extractSessionToken(req));
  const res = NextResponse.json({ success: true, authenticated: false, traceId });
  res.cookies.set(STAGE7_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return res;
}
