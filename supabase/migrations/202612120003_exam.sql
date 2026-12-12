alter table public.inbox_items
  drop constraint inbox_items_category_check,
  add constraint inbox_items_category_check
  check(category in ('Ödev','Etkinlik','Malzeme','İzin','Ödeme','Sınav','Diğer'));
