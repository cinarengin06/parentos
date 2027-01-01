begin;
create extension if not exists pgtap with schema extensions;
select plan(5);
create temporary table check_plan(category text,status text);
create trigger check_completion before insert or update of status,category on check_plan
for each row execute function private.guard_plan_completion();
insert into check_plan values ('Sınav','confirmed'),('Etkinlik','confirmed'),('Ödev','confirmed');
select throws_ok($$update check_plan set status='completed' where category='Sınav'$$,'23514','EVENT_NOT_COMPLETABLE','exam stays on calendar');
select throws_ok($$update check_plan set status='completed' where category='Etkinlik'$$,'23514','EVENT_NOT_COMPLETABLE','competition stays on calendar');
select lives_ok($$update check_plan set status='completed' where category='Ödev'$$,'study can be completed');
select lives_ok($$insert into check_plan values ('Ödeme','completed')$$,'payment can be completed');
select lives_ok($$update check_plan set status='dismissed' where category='Etkinlik'$$,'explicit removal remains available');
select * from finish();
rollback;
