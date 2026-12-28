import { z } from "zod";

export async function mutate(
  path: string,
  body: unknown,
  method = "POST",
  extraHeaders: Record<string, string> = {},
) {
  if (!navigator.onLine)
    throw new Error("오프라인 상태입니다. 연결 후 다시 시도해 주세요.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const csrfResponse = await fetch("/api/v1/auth/csrf", {
      cache: "no-store",
      signal: controller.signal,
    });
    const csrf = z
      .object({ data: z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }) })
      .safeParse(await csrfResponse.json());
    if (!csrfResponse.ok || !csrf.success)
      throw new Error(
        "요청을 준비하지 못했습니다. 새로고침 후 다시 시도해 주세요.",
      );
    const response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrf.data.data.token,
        ...extraHeaders,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status === 204) return null;
    const result: unknown = await response.json();
    if (!response.ok) {
      const parsed = z
        .object({ error: z.object({ message: z.string() }) })
        .safeParse(result);
      throw new Error(
        parsed.success
          ? parsed.data.error.message
          : "요청을 처리하지 못했습니다.",
      );
    }
    return z.object({ data: z.unknown() }).parse(result).data;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError")
      throw new Error("응답이 늦어지고 있습니다. 잠시 후 다시 시도해 주세요.", {
        cause: error,
      });
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
