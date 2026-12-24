ALTER TABLE public.workspace_member
    ADD COLUMN reaction text,
    ADD COLUMN reacted_at timestamptz;
    n