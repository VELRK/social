const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export interface WidgetApiResult<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

export async function widgetFetch<T>(
  widgetKey: string,
  path: string,
  options: RequestInit = {}
): Promise<WidgetApiResult<T>> {
  const res = await fetch(`${API_URL}/api/v1/channels/widget/${widgetKey}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    },
  });
  return res.json() as Promise<WidgetApiResult<T>>;
}

export function getVisitorId(): string {
  if (typeof window === "undefined") return "";
  const key = "widget_visitor_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = `visitor-${crypto.randomUUID()}`;
    localStorage.setItem(key, id);
  }
  return id;
}
