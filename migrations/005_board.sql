CREATE TABLE public.board (
    workspace_id text PRIMARY KEY REFERENCES public.workspace(id) ON DELETE CASCADE,
    elements     jsonb NOT NULL CHECK (jsonb_typeof(elements) = 'array'),
    version      integer NOT NULL DEFAULT 1,
    updated_at   timestamptz NOT NULL DEFAULT now()
);