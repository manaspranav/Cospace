-- Who last changed each object on a board: {"objectId": {"name": "...", "at": "..."}}
ALTER TABLE public.board ADD COLUMN editors jsonb NOT NULL DEFAULT '{}'::jsonb;
