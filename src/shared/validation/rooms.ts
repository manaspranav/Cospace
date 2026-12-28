import { z } from "zod";

export const createRoomSchema = z.object({
  roomName: z
    .string()
    .trim()
    .min(3, "Room name must be at least 3 characters.")
    .max(80, "Room name must be at most 80 characters."),
  visibility: z.enum(["public", "private"]).default("private"),
});