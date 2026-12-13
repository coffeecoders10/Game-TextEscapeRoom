import { handle } from "@/lib/server/handle";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }
  const result = handle(body);
  return result.ok
    ? Response.json(result.body)
    : Response.json({ error: result.error }, { status: result.status });
}
