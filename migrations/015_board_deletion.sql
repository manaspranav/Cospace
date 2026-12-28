CREATE TABLE public.board_deletion (
    id bigserial PRIMARY KEY,
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    element jsonb NOT NULL,
    deleted_by text NOT NULL,
    deleted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX board_deletion_workspace_idx ON public.board_deletion (workspace_id, deleted_at DESC);
