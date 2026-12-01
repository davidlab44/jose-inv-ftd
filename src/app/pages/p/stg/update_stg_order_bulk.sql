-- Assumes the physical table is public.stg. Change if your table is public.mnt_stg.
CREATE OR REPLACE FUNCTION public.update_stg_order_bulk(p_id_cc integer, p_items jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  affected integer;
  expected integer;
BEGIN
  IF p_id_cc IS NULL OR p_id_cc <= 0 OR p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Invalid reorder payload';
  END IF;
  expected := jsonb_array_length(p_items);
  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_items) AS x(id integer, "order" integer)
    WHERE x.id IS NULL OR x."order" IS NULL OR x."order" <= 0
  ) OR expected <> (
    SELECT count(DISTINCT x.id) FROM jsonb_to_recordset(p_items) AS x(id integer, "order" integer)
  ) THEN
    RAISE EXCEPTION 'Invalid or duplicate item';
  END IF;
  UPDATE public.stg AS s
  SET data = jsonb_set(s.data, '{order}', to_jsonb(x."order"), true)
  FROM jsonb_to_recordset(p_items) AS x(id integer, "order" integer)
  WHERE s.id = x.id AND s.data->>'id_cc' = p_id_cc::text;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> expected THEN
    RAISE EXCEPTION 'Some stages do not belong to this CC or are unavailable';
  END IF;
  RETURN affected;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.update_stg_order_bulk(integer, jsonb) FROM PUBLIC;
-- GRANT EXECUTE ON FUNCTION public.update_stg_order_bulk(integer, jsonb) TO your_api_role;
NOTIFY pgrst, 'reload schema';
