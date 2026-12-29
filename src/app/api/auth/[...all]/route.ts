import { auth } from "@/backend/auth/auth";
import { requireClientIp } from "@/backend/security/client-ip";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(requireClientIp(auth.handler));
