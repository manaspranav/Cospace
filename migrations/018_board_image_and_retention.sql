-- Tracks uploaded whiteboard image sizes per workspace for cumulative quota
-- enforcement and safe orphan cleanup. Never deletes images still referenced
-- by the active board or by board_deletion recovery records.
CREATE TABLE public.board_image (
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    image_id     text NOT NULL,
    byte_size    integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
    uploaded_by  text,
    created_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, image_id)
);

CREATE INDEX board_image_workspace_idx ON public.board_image (workspace_id);

-- Speeds up scheduled retention pruning of expired board deletion records.
CREATE INDEX board_deletion_deleted_at_idx ON public.board_deletion (deleted_at);

-- Speeds up cumulative chat attachment storage quota sums per workspace.
CREATE INDEX chat_message_files_workspace_idx
    ON public.chat_message (workspace_id)
    WHERE file_data IS NOT NULL;
