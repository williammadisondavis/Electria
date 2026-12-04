export function jsonError(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function readJsonObject(request: Request) {
  let value: unknown;
  try {
    value = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { error: jsonError("Request body must be valid JSON.", 400) };
    }
    throw error;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: jsonError("Request body must be a JSON object.", 400) };
  }
  return { body: value as Record<string, unknown> };
}
