export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = typeof body.error === "string" ? body.error : JSON.stringify(body.error ?? `Request failed (${res.status})`);
    throw new ApiError(message, res.status);
  }

  return res.json();
}

export const fetcher = <T>(url: string) => apiFetch<T>(url);
