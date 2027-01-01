-- Preserve the deployed delivery logic and channel configuration.
do $$
declare
  dispatcher regprocedure;
  definition text;
  updated text;
begin
  foreach dispatcher in array array[
    to_regprocedure('private.dispatch_plan_push()'),
    to_regprocedure('private.dispatch_event_push()')
  ] loop
    if dispatcher is null then continue; end if;
    definition := pg_get_functiondef(dispatcher);
    updated := replace(replace(definition,'''title'',''PlanO','''title'',''planO'),
                       '''title'',''Planimo','''title'',''planO');
    if updated <> definition then execute updated; end if;
  end loop;
end $$;
