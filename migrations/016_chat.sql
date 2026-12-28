CREATE TABLE public.chat_message (
    id bigserial PRIMARY KEY,
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    conversation text NOT NULL DEFAULT 'general',
    sender_id text NOT NULL,
    body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_message_room_idx ON public.chat_message (workspace_id, conversation, id DESC);
CREATE TABLE public.chat_read (
    workspace_id text NOT NULL REFERENCES public.workspace(id) ON DELETE CASCADE,
    user_id text NOT NULL,
    conversation text NOT NULL,
    last_read_id bigint NOT NULL,
    PRIMARY KEY (workspace_id, user_id, conversation)
);
