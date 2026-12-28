ALTER TABLE public.workspace_member
    ADD COLUMN meeting_reply text CHECK (meeting_reply IN ('joined', 'declined')),
    ADD COLUMN meeting_reply_at timestamptz,
    ADD COLUMN in_call_at timestamptz;
