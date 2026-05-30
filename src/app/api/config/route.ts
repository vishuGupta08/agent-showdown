export const runtime = "nodejs";

/**
 * Reports only whether the server has a fallback key (so the owner can run
 * locally without BYOK). Never returns the key itself.
 */
export async function GET() {
  return Response.json({
    serverKeyAvailable: !!process.env.ANTHROPIC_API_KEY?.trim(),
  });
}
