-- Whether a member may change the board. Owners always can.
ALTER TABLE public.workspace_member ADD COLUMN can_edit boolean NOT NULL DEFAULT true;

-- What people get when they join with an invite link.
ALTER TABLE public.workspace ADD COLUMN new_members_can_edit boolean NOT NULL DEFAULT true;

-- People the owner has blocked from a room.
CREATE TABLE public.workspace_block (
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    user_id      text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
);
