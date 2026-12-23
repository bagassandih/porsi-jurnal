import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
export const cloud = createClient(url, key, {
  auth: {
    flowType: "pkce",
    storage:
      typeof window === "undefined"
        ? undefined
        : {
            getItem(key) {
              return sessionStorage.getItem(key) ?? localStorage.getItem(key);
            },
            setItem(key, value) {
              const tab = sessionStorage.getItem("porsi-session") === "tab";
              (tab ? localStorage : sessionStorage).removeItem(key);
              (tab ? sessionStorage : localStorage).setItem(key, value);
            },
            removeItem(key) {
              sessionStorage.removeItem(key);
              localStorage.removeItem(key);
            },
          },
  },
});

export async function googleEnabled() {
  const res = await fetch(url + "/auth/v1/settings", {
    headers: { apikey: key },
  });
  return (await res.json()).external?.google === true;
}
