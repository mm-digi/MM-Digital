-- Public bucket for MM Academy profile pictures. The website resizes each
-- picture to a small square JPEG in the browser and uploads it with the
-- secret key, so no upload policies are needed for students.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('academy-avatars', 'academy-avatars', true, 524288, array['image/jpeg'])
on conflict (id) do nothing;
