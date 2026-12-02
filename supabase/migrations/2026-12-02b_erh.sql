-- 2026-12-02b: Нэвтэрсэн хэрэглэгчийн хүснэгтэд хандах эрх (GRANT)
-- Supabase → SQL Editor → энэ файлыг бүтнээр нь ажиллуулна. Дахин ажиллуулахад аюулгүй.
--
-- Шинэ Supabase төсөлд SQL-ээр үүсгэсэн хүснэгтэд "authenticated" эрх автоматаар өгөгдөхөө больсон тул
-- сайт "permission denied for table profiles" гэж алдаа өгнө. Энд зөвхөн RLS дүрэмд (schema.sql) тохирох
-- хамгийн бага эрхийг өгнө — мөр бүрийг хэн харах/өөрчлөхийг RLS дүрэм шийдсээр байна.
-- anon (нэвтрээгүй) хэрэглэгчид ямар ч хүснэгтийн эрх өгөхгүй. app_settings (багшийн код) хэнд ч нээлттэй биш.

grant usage on schema public to authenticated;

grant select, update on profiles to authenticated;                  -- профайл: өөрийнхөө, багш бүгдийг
grant select, insert on attempts to authenticated;                  -- оролдлого: өөрийнхөө, багш бүгдийг харна
grant select, insert, delete on custom_questions to authenticated;  -- нэмэх/устгах нь зөвхөн багш (RLS)
grant select, insert, delete on assignments to authenticated;       -- нэмэх/устгах нь зөвхөн багш (RLS)

grant execute on function is_teacher() to authenticated;            -- RLS дүрмүүд дотор ашиглагдана
grant execute on function touch_login() to authenticated;
grant execute on function promote_all_students() to authenticated;  -- дотроо багш мөн эсэхийг шалгана
grant execute on function teacher_reset_password(uuid, text) to authenticated;
