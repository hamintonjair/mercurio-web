-- Configuración segura del servicio de correo (Brevo / Resend) administrable desde Mercurio Web
CREATE TABLE IF NOT EXISTS public.mercurio_email_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  provider text NOT NULL DEFAULT 'brevo' CHECK (provider IN ('brevo', 'resend')),
  api_key text NOT NULL DEFAULT '',
  from_email text NOT NULL DEFAULT '',
  from_name text NOT NULL DEFAULT 'Mercurio Operaciones',
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);

ALTER TABLE public.mercurio_email_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mercurio_email_config FROM public, anon, authenticated;

INSERT INTO public.mercurio_email_config (id, provider, api_key, from_email, from_name, enabled)
VALUES (1, 'brevo', '', '', 'Mercurio Operaciones', false)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.mercurio_get_email_config()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.mercurio_email_config%ROWTYPE;
  v_masked text := '';
BEGIN
  IF NOT public.has_mercurio_role(ARRAY['admin']) THEN
    RAISE EXCEPTION 'Requiere rol administrador para consultar la configuración de correo' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.mercurio_email_config WHERE id = 1;

  IF length(coalesce(v_row.api_key, '')) > 8 THEN
    v_masked := left(v_row.api_key, 6) || '••••••••' || right(v_row.api_key, 4);
  ELSIF length(coalesce(v_row.api_key, '')) > 0 THEN
    v_masked := '••••••••';
  END IF;

  RETURN jsonb_build_object(
    'provider', coalesce(v_row.provider, 'brevo'),
    'from_email', coalesce(v_row.from_email, ''),
    'from_name', coalesce(v_row.from_name, 'Mercurio Operaciones'),
    'enabled', coalesce(v_row.enabled, false),
    'has_api_key', length(coalesce(v_row.api_key, '')) > 0,
    'api_key_masked', v_masked,
    'updated_at', v_row.updated_at,
    'updated_by', v_row.updated_by
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.mercurio_save_email_config(
  p_provider text,
  p_api_key text DEFAULT NULL,
  p_from_email text DEFAULT '',
  p_from_name text DEFAULT 'Mercurio Operaciones',
  p_enabled boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_provider text := lower(nullif(btrim(p_provider), ''));
  v_from_email text := lower(coalesce(btrim(p_from_email), ''));
  v_from_name text := left(coalesce(nullif(btrim(p_from_name), ''), 'Mercurio Operaciones'), 120);
  v_clean_key text := nullif(btrim(coalesce(p_api_key, '')), '');
  v_final_key text;
BEGIN
  IF NOT public.has_mercurio_role(ARRAY['admin']) THEN
    RAISE EXCEPTION 'Requiere rol administrador para guardar la configuración de correo' USING ERRCODE = '42501';
  END IF;

  IF v_provider IS NULL OR v_provider NOT IN ('brevo', 'resend') THEN
    RAISE EXCEPTION 'Proveedor inválido. Usa Brevo o Resend.' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(v_clean_key, api_key, '') INTO v_final_key
  FROM public.mercurio_email_config
  WHERE id = 1;

  v_final_key := coalesce(v_final_key, v_clean_key, '');

  IF p_enabled AND (v_final_key = '' OR v_from_email = '' OR position('@' IN v_from_email) < 2) THEN
    RAISE EXCEPTION 'Para activar el envío debes ingresar API Key y correo remitente válido.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.mercurio_email_config (id, provider, api_key, from_email, from_name, enabled, updated_at, updated_by)
  VALUES (1, v_provider, v_final_key, v_from_email, v_from_name, coalesce(p_enabled, false), now(), v_actor)
  ON CONFLICT (id) DO UPDATE
  SET provider = EXCLUDED.provider,
      api_key = EXCLUDED.api_key,
      from_email = EXCLUDED.from_email,
      from_name = EXCLUDED.from_name,
      enabled = EXCLUDED.enabled,
      updated_at = now(),
      updated_by = v_actor;

  INSERT INTO legacy.acciones (guia, usuario, accion, fecha)
  VALUES ('CONFIG-EMAIL', v_actor, left('CONFIG CORREO: ' || upper(v_provider) || CASE WHEN p_enabled THEN ' (ACTIVO)' ELSE ' (INACTIVO)' END, 70), current_timestamp);

  RETURN public.mercurio_get_email_config();
END;
$$;

REVOKE ALL ON FUNCTION public.mercurio_get_email_config() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mercurio_get_email_config() TO authenticated;

REVOKE ALL ON FUNCTION public.mercurio_save_email_config(text, text, text, text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mercurio_save_email_config(text, text, text, text, boolean) TO authenticated;
