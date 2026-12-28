-- Preserves per-member view-only restrictions across voluntary leave, removal,
-- or block/unblock cycles so rejoining via a valid invitation never silently
-- restores edit rights.
CREATE TABLE public.workspace_view_only (
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    user_id      text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
);

-- Backfill existing non-owner members who are currently view-only.
INSERT INTO public.workspace_view_only (workspace_id, user_id)
SELECT workspace_id, user_id
FROM public.workspace_member
WHERE role <> 'owner' AND NOT can_edit
ON CONFLICT DO NOTHING;
