-- Better Auth counts recent login and sign-up requests here.
CREATE TABLE public."rateLimit" (
    id            text PRIMARY KEY,
    key           text NOT NULL UNIQUE,
    count         integer NOT NULL,
    "lastRequest" bigint NOT NULL
);