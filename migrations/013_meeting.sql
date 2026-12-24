ALTER TABLE public.workspace
    ADD COLUMN meeting_start text NOT NULL DEFAULT 'owner' CHECK (meeting_start IN ('owner', 'selected', 'everyone')),
    ADD COLUMN meeting_started_at timestamptz,
    ADD COLUMN meeting_started_by text,
    ADD COLUMN meeting_seen_at timestamptz;
ALTER TABLE public.workspace_member
    ADD COLUMN can_start_meeting boolean NOT NULL DEFAULT false;
