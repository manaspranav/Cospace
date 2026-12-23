import { z } from "zod";

const coordinate = z.number().min(-100000).max(100000);

const base = {
  id: z.string().regex(/^[A-Za-z0-9-]{1,64}$/),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
};

// Anything not listed here is rejected, including extra fields.
const elementSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("path"),
    width: z.number().min(1).max(50),
    points: z.array(z.tuple([coordinate, coordinate])).min(1).max(5000),
  }),
  z.strictObject({
    ...base,
    type: z.literal("rect"),
    width: z.number().min(1).max(50),
    x: coordinate,
    y: coordinate,
    w: coordinate,
    h: coordinate,
  }),
  z.strictObject({
    ...base,
    type: z.literal("text"),
    x: coordinate,
    y: coordinate,
    size: z.number().min(8).max(200),
    // The database cannot store the null character.
    text: z.string().min(1).max(500).refine((value) => !value.includes("\u0000")),
  }),
]);

export const saveBoardSchema = z.strictObject({
  elements: z.array(elementSchema).max(2000),
  version: z.number().int().min(0).max(1_000_000_000),
});

export type BoardElement = z.infer<typeof elementSchema>;