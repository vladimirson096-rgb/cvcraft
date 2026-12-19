"use client";

import { useSettings } from "@/lib/store/settings";

// Browser → AI Route Handlers. Sends the chosen provider; turns errors into readable messages.

export class AIRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function postAI<T>(path: `/api/ai/${string}`, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", "x-ai-provider": useSettings.getState().aiProvider },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    throw new AIRequestError("Нет связи с сервером. Проверьте интернет и повторите.", "network", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AIRequestError(data.message ?? "Запрос не выполнен.", data.error ?? "unknown", res.status);
  return data as T;
}
