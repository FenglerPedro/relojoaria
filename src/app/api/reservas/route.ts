import type { NextRequest } from "next/server";

const MODELOS = ["abend", "mitternacht", "morgen"];
const STATUS: Record<string, number> = { ok: 201, numero_ocupado: 409, email_repetido: 409, dados_invalidos: 422 };

async function rpc(fn: string, body: unknown) {
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
    headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  return r.json();
}

export async function GET(req: NextRequest) {
  const modelo = req.nextUrl.searchParams.get("modelo") ?? "";
  if (!MODELOS.includes(modelo)) return Response.json({ status: "dados_invalidos" }, { status: 422 });
  try {
    return Response.json({ ocupados: await rpc("numeros_ocupados", { p_modelo: modelo }) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ status: "falha" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return Response.json({ status: "dados_invalidos" }, { status: 422 }); }
  if (b?.site) return Response.json({ status: "ok" }, { status: 201 }); // campo-isca preenchido: robô
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const nome = s(b?.nome), email = s(b?.email), gravacao = s(b?.gravacao), modelo = s(b?.modelo), numero = Number(b?.numero);
  const ok = MODELOS.includes(modelo) && Number.isInteger(numero) && numero >= 1 && numero <= 144
    && nome.length >= 2 && nome.length <= 80 && gravacao.length <= 14 && email.length <= 160 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  if (!ok) return Response.json({ status: "dados_invalidos" }, { status: 422 });
  try {
    const status: string = await rpc("reservar", { p_modelo: modelo, p_numero: numero, p_nome: nome, p_email: email, p_gravacao: gravacao });
    return Response.json({ status }, { status: STATUS[status] ?? 500 });
  } catch (e) {
    console.error(e);
    return Response.json({ status: "falha" }, { status: 502 });
  }
}
