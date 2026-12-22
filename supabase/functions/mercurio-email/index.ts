import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(str: string) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildEmailHtml(opts: {
  title: string;
  intro: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote: string;
}) {
  const buttonBlock = opts.ctaUrl && opts.ctaLabel
    ? `<div style="margin:28px 0;text-align:center;">
        <a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;padding:13px 26px;border-radius:9px;background:linear-gradient(135deg,#6c5ce7,#5b4ee6);color:#ffffff;font-weight:700;font-size:15px;text-decoration:none;">
          ${escapeHtml(opts.ctaLabel)}
        </a>
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#64748b;word-break:break-all;">
        Si el botón no funciona, copia y pega este enlace en tu navegador:<br/>
        <a href="${escapeHtml(opts.ctaUrl)}" style="color:#6c5ce7;">${escapeHtml(opts.ctaUrl)}</a>
      </p>`
    : "";

  return `<!doctype html>
<html lang="es">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;box-shadow:0 12px 32px rgba(15,23,42,0.06);">
    <div style="padding:24px 28px;background:linear-gradient(135deg,#0d1527,#162340);color:#ffffff;">
      <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;">mercurio<span style="color:#8b7cf6;">.</span></div>
      <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">Plataforma de Operaciones Logísticas</div>
    </div>
    <div style="padding:28px;">
      <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">${escapeHtml(opts.title)}</h2>
      <p style="margin:0;font-size:14.5px;line-height:1.6;color:#475569;">${escapeHtml(opts.intro)}</p>
      ${buttonBlock}
      <hr style="border:0;border-top:1px solid #eef2f7;margin:26px 0 16px;" />
      <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">${escapeHtml(opts.footerNote)}</p>
    </div>
  </div>
</body>
</html>`;
}

async function sendViaProvider(
  cfg: { provider: string; api_key: string; from_email: string; from_name: string },
  to: string,
  subject: string,
  html: string,
) {
  if (cfg.provider === "brevo") {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": cfg.api_key,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: cfg.from_name || "Mercurio Operaciones", email: cfg.from_email },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Brevo (${res.status}): ${errBody.slice(0, 220)}`);
    }
    return;
  }

  if (cfg.provider === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${cfg.from_name || "Mercurio Operaciones"} <${cfg.from_email}>`,
        to: [to],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Resend (${res.status}): ${errBody.slice(0, 220)}`);
    }
    return;
  }

  throw new Error(`Proveedor no soportado: ${cfg.provider}`);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "Método no permitido" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ ok: false, error: "Variables de Supabase no configuradas" }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido" }, 400);
  }

  const action = String(body.action ?? "");

  const { data: cfg, error: cfgErr } = await supabaseAdmin
    .from("mercurio_email_config")
    .select("provider, api_key, from_email, from_name, enabled")
    .eq("id", 1)
    .maybeSingle();

  if (cfgErr) {
    return jsonResponse({ ok: false, error: "No fue posible leer la configuración de correo" }, 500);
  }

  if (action === "test_email") {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!jwt) {
      return jsonResponse({ ok: false, error: "Autenticación requerida" }, 401);
    }

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(jwt);
    if (userErr || !userData?.user) {
      return jsonResponse({ ok: false, error: "Sesión inválida o expirada" }, 401);
    }

    const role = userData.user.app_metadata?.mercurio_role;
    if (role !== "admin") {
      return jsonResponse({ ok: false, error: "Requiere rol administrador" }, 403);
    }

    const to = String(body.to ?? "").trim().toLowerCase();
    if (!to || !to.includes("@")) {
      return jsonResponse({ ok: false, error: "Ingresa un correo destino válido" }, 400);
    }

    if (!cfg || !cfg.api_key || !cfg.from_email) {
      return jsonResponse({
        ok: false,
        error: "Primero guarda la API Key y el correo remitente antes de enviar una prueba.",
      }, 400);
    }

    try {
      const html = buildEmailHtml({
        title: "Prueba de correo exitosa",
        intro: `Tu integración de correo con ${cfg.provider.toUpperCase()} está funcionando correctamente en Mercurio Operaciones. Los enlaces de recuperación de contraseña y notificaciones ya pueden enviarse desde ${cfg.from_email}.`,
        footerNote: `Correo de prueba solicitado por ${userData.user.email ?? "administrador"} desde Configuración → Servicio de correo.`,
      });
      await sendViaProvider(cfg, to, "Prueba de correo · Mercurio Operaciones", html);
      return jsonResponse({
        ok: true,
        provider: cfg.provider,
        message: `Correo de prueba enviado a ${to} vía ${cfg.provider.toUpperCase()}.`,
      });
    } catch (err) {
      return jsonResponse({
        ok: false,
        error: err instanceof Error ? err.message : "Error enviando correo de prueba",
      }, 400);
    }
  }

  if (action === "password_recovery") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const redirectTo = typeof body.redirectTo === "string" && body.redirectTo.startsWith("http")
      ? body.redirectTo
      : undefined;

    if (!email || !email.includes("@")) {
      return jsonResponse({ ok: false, error: "Ingresa un correo electrónico válido" }, 400);
    }

    if (!cfg?.enabled || !cfg?.api_key || !cfg?.from_email) {
      return jsonResponse({ ok: false, fallback: true, reason: "not_configured" }, 200);
    }

    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: redirectTo ? { redirectTo } : undefined,
    });

    // No revelar si el correo existe o no en la base de datos
    if (linkErr || !linkData?.properties?.action_link) {
      return jsonResponse({ ok: true, sent: true, provider: cfg.provider });
    }

    try {
      const html = buildEmailHtml({
        title: "Restablece tu contraseña",
        intro: "Recibimos una solicitud para restablecer la contraseña de tu cuenta en Mercurio Operaciones. Haz clic en el siguiente botón para definir una nueva contraseña segura.",
        ctaLabel: "Restablecer contraseña",
        ctaUrl: linkData.properties.action_link,
        footerNote: "Si no solicitaste este cambio, puedes ignorar este mensaje con tranquilidad. El enlace expirará automáticamente por seguridad.",
      });
      await sendViaProvider(cfg, email, "Recuperación de contraseña · Mercurio", html);
      return jsonResponse({ ok: true, sent: true, provider: cfg.provider });
    } catch (err) {
      return jsonResponse({
        ok: false,
        error: err instanceof Error ? err.message : "No fue posible enviar el correo de recuperación",
      }, 502);
    }
  }

  return jsonResponse({ ok: false, error: "Acción no válida" }, 400);
});
