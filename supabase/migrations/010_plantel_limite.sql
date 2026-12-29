-- 010: la política del plantel consultaba su propia tabla (recursión infinita → error 500).
-- El límite de 60 integrantes pasa a un trigger.
drop policy if exists plantel_propio on public.plantel;
create policy plantel_propio on public.plantel for all
  using (equipo_id = (select auth.uid()))
  with check (equipo_id = (select auth.uid()));

create or replace function public.limitar_plantel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.plantel where equipo_id = new.equipo_id) >= 60 then
    raise exception 'Llegaste al máximo de 60 integrantes.' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists plantel_limite on public.plantel;
create trigger plantel_limite before insert on public.plantel for each row execute function public.limitar_plantel();
