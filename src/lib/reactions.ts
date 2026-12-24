import data from "./emoji-list.json";

// Every emoji a member can send. Each one has a picture in public/reactions.
export const GROUPS: string[] = data.groups;
export const EMOJIS = (data.emojis as [string, string, string, number][]).map(
  ([emoji, label, file, group]) => ({ emoji, label, file, group })
);

const byEmoji = new Map(EMOJIS.map((e) => [e.emoji, e]));
export const findEmoji = (emoji: string) => byEmoji.get(emoji);

// The five shown without opening the picker.
export const QUICK = ["😂", "❤️", "👏", "👌", "👍"].map((e) => byEmoji.get(e)!);
