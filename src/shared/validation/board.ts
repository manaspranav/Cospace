import { z } from "zod";
import { IMAGE_ID } from "../domain/image-type";

const coordinate = z.number().min(-100000).max(100000);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const objectId = z.string().regex(/^[A-Za-z0-9-]{1,64}$/);

// The database cannot store the null character.
const words = z.string().max(2000).refine((value) => !value.includes("\u0000"));
const shortText = z.string().max(120).refine((value) => !value.includes("\u0000"));

export const chartTypeSchema = z.enum([
  "pie",
  "doughnut",
  "bar",
  "horizontalBar",
  "line",
  "area",
]);

export const chartDatumSchema = z.strictObject({
  label: z.string().trim().min(1).max(40).refine((value) => !value.includes("\u0000")),
  value: z.number().finite().min(-1_000_000_000).max(1_000_000_000),
  color: hexColor,
});

// Every new setting is optional, so boards saved earlier stay valid.
const base = {
  id: objectId,
  color: hexColor, // line, border or text colour
  z: z.number().int().min(-1_000_000).max(1_000_000).optional(), // layer
  rotation: z.number().min(-360).max(360).optional(), // degrees
  opacity: z.number().min(0.05).max(1).optional(),
  groupId: objectId.optional(),
};

const textStyle = {
  font: z.enum(["sans", "serif", "mono", "hand"]).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  strike: z.boolean().optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  lineHeight: z.number().min(0.8).max(3).optional(),
  bullets: z.boolean().optional(),
};

// Anything not listed here is rejected, including extra fields.
const elementSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("path"),
    width: z.number().min(1).max(50),
    points: z.array(z.tuple([coordinate, coordinate])).min(1).max(5000),
    startArrow: z.boolean().optional(),
    endArrow: z.boolean().optional(),
    dashed: z.boolean().optional(),
  }),
  // "rect" means any shape that fits in a box. Without `shape`, a rectangle.
  z.strictObject({
    ...base,
    ...textStyle,
    type: z.literal("rect"),
    width: z.number().min(0).max(50), // border thickness, 0 for none
    x: coordinate,
    y: coordinate,
    w: coordinate,
    h: coordinate,
    shape: z
      .enum(["rectangle", "rounded", "ellipse", "triangle", "diamond", "star", "speech", "sticky", "pill", "parallelogram"])
      .optional(),
    fill: hexColor.optional(),
    text: words.optional(), // label inside the shape or sticky note
    textColor: hexColor.optional(),
    size: z.number().min(8).max(200).optional(),
  }),
  z.strictObject({
    ...base,
    ...textStyle,
    type: z.literal("text"),
    x: coordinate,
    y: coordinate,
    w: z.number().min(20).max(4000).optional(), // text box width
    size: z.number().min(8).max(200),
    text: words.min(1),
    background: hexColor.optional(),
  }),
  // Only the ID of an uploaded file is stored, never the file or a web address.
  z.strictObject({
    ...base,
    type: z.literal("image"),
    imageId: z.string().regex(IMAGE_ID),
    x: coordinate,
    y: coordinate,
    w: coordinate,
    h: coordinate,
  }),
  // First-class editable chart object stored directly inside board.elements JSONB.
  z.strictObject({
    ...base,
    type: z.literal("chart"),
    chartType: chartTypeSchema,
    title: shortText.optional(),
    data: z.array(chartDatumSchema).min(1).max(24),
    x: coordinate,
    y: coordinate,
    w: coordinate,
    h: coordinate,
    background: hexColor.optional(),
    showLabels: z.boolean().optional(),
    showPercentages: z.boolean().optional(),
    showLegend: z.boolean().optional(),
    showValues: z.boolean().optional(),
    showGrid: z.boolean().optional(),
    innerRadius: z.number().min(0.25).max(0.75).optional(),
    xAxisLabel: shortText.optional(),
    yAxisLabel: shortText.optional(),
  }),
]);

export const saveBoardSchema = z.strictObject({
  elements: z.array(elementSchema).max(2000),
  version: z.number().int().min(0).max(1_000_000_000),
});

export type ChartType = z.infer<typeof chartTypeSchema>;
export type ChartDatum = z.infer<typeof chartDatumSchema>;
export type BoardElement = z.infer<typeof elementSchema>;
export type ChartElement = Extract<BoardElement, { type: "chart" }>;
