import { headers } from "next/headers";
import { auth } from "@/lib/auth";

// Server-side helper for Server Components and Route Handlers.
export async function getServerSession() {
  return auth.api.getSession({ headers: headers() });
}
