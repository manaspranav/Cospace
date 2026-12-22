CREATE TABLE public.invitation (
    id           text PRIMARY KEY,
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    token_hash   text NOT NULL UNIQUE,
    created_by   text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    role         text NOT NULL DEFAULT 'member' CHECK (role = 'member'),
    expires_at   timestamptz NOT NULL,
    max_uses     integer NOT NULL DEFAULT 10 CHECK (max_uses > 0),
    use_count    integer NOT NULL DEFAULT 0 CHECK (use_count >= 0),
    revoked_at   timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX invitation_workspace_id_idx ON public.invitation (workspace_id);
