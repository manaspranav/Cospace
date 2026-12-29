export type EditorEntry = {
  name: string;
  at: string;
  userId?: string;
  isOwner?: boolean;
};

export type Editors = Record<string, EditorEntry>;
