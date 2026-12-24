-- People who used an invite link and are waiting for the owner to let them in.
CREATE TABLE public.join_request (
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    user_id      text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
);
