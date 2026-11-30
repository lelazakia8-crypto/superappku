import { createBrowserClient } from "@supabase/ssr";

export async function api<T = boolean>(
  action: string,
  payload: Record<string, unknown> = {},
) {
  const res = await fetch("/api/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, action }),
    cache: "no-store",
  });
  const result = await res.json();
  if (!res.ok)
    throw Object.assign(
      new Error(result.error || "Permintaan belum berhasil."),
      { status: res.status },
    );
  return result as T;
}
let client: ReturnType<typeof createBrowserClient> | undefined;
export function browserClient() {
  return (client ??= createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  ));
}
export function photoUrl(path: string | null) {
  if (!path || !process.env.NEXT_PUBLIC_SUPABASE_URL) return "";
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL +
    "/storage/v1/object/public/catalog-photos/" +
    path.split("/").map(encodeURIComponent).join("/")
  );
}
