ALTER TABLE public.chat_message
    ADD COLUMN file_name text,
    ADD COLUMN file_image boolean NOT NULL DEFAULT false,
    ADD COLUMN file_data bytea CHECK (octet_length(file_data) <= 2097152);
