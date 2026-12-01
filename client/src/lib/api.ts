import "server-only";
import { API_URL } from "@/constants/app";

/** Error from the API (or from failing to reach it). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "API_ERROR",
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * GET from the Express API, for server components and cached data functions.
 * (Browser code calls the same-origin /api/v1/... path, which next.config.ts forwards.)
 */
export async function apiGet<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json" } });
  } catch {
    throw new ApiError(503, `Couldn't reach the API at ${API_URL}. Start it with "npm run dev:server" (or "npm start").`, "API_UNREACHABLE");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(response.status, body?.error?.message ?? `API request failed: ${response.status}`, body?.error?.code);
  }
  return (await response.json()) as T;
}
