-- 2026-12-02: "Өдрийн давтлага" ба "Алдааны дэвтэр"
-- Supabase → SQL Editor → энэ файлыг бүтнээр нь ажиллуулна. Дахин ажиллуулахад аюулгүй.
--
-- Шинэ хүснэгт хэрэггүй: асуулт бүрийн хариулт attempts.answers-д аль хэдийн хадгалагддаг тул
-- давтлагын хуваарь (1 → 3 → 7 → 14 хоног) болон алдааны жагсаалтыг тэндээс тооцно (src/lib/review.js).
-- Зөвхөн attempts.kind-д 2 шинэ утга нэмнэ:
--   review — өдрийн давтлага (topic_id = 'review:ОООО-СС-ӨӨ', өдөрт нэг удаа оноо тоологдоно)
--   fix    — алдааны дэвтрийн засвар (оноо өгөхгүй)

alter table attempts drop constraint if exists attempts_kind_check;
alter table attempts add constraint attempts_kind_check
  check (kind in ('lesson', 'mcq', 'match', 'order', 'review', 'fix'));

-- Сурагч бүрийн давтлагын түүхийг хурдан олох
create index if not exists attempts_user_kind on attempts (user_id, kind, created_at);
