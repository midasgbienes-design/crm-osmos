"use client";

import { supabase } from "@/lib/supabase/cliente";
import { DEMANDA_INICIAL, type Demanda, type Uso, type Valores } from "./tratamiento";

export type Parametro = {
  clave: string; nombre: string; unidad: string | null; grupo: string; minimo: number | null; maximo: number | null;
  norma: string | null; efecto: string | null; basico: boolean; orden: number;
};
export type Resultado = { clave: string; crudo: string; tratado: string };
export type Diseno = { demanda?: Demanda };

export type Analisis = {
  id: string; codigo: string; fecha: string; tipo: string; uso: Uso; laboratorio: string | null; fuente: string | null; notas: string | null;
  archivo_url: string | null; cliente_id: string | null; prospecto_id: string | null; fuente_id: string | null; equipo_id: string | null; diseno: Diseno | null;
  clientes: { nombre: string; ciudad: string | null; telefono: string | null; email: string | null; rnc_cedula: string | null; direccion: string | null } | null;
  prospectos: { nombre: string; empresa: string | null; ciudad: string | null; telefono: string | null; email: string | null } | null;
  fuentes_agua: { nombre: string; tipo: string; sector: string | null; ciudad: string | null; profundidad_pies: number | null; caudal_gpm: number | null } | null;
  analisis_parametros: { clave: string | null; parametro: string; unidad: string | null; valor_crudo: string | null; valor_tratado: string | null; num_crudo: number | null; num_tratado: number | null; cumple: boolean | null; cumple_crudo: boolean | null }[];
};

export const FALTA_ACTUALIZAR = "Falta la última actualización de la base de datos. Ejecute en Supabase el archivo SQL que acompaña a esta versión.";
export const explicarAgua = (m: string) => (/does not exist|schema cache|could not find/i.test(m) ? FALTA_ACTUALIZAR : m);

export const GRUPOS_AGUA: Record<string, string> = {
  fisico: "Apariencia y equilibrio", mineral: "Minerales y dureza", metal: "Metales", nutriente: "Contaminación por nutrientes", microbiologico: "Bacterias y desinfección",
};

const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));

export async function cargarParametros() {
  const { data, error } = await supabase().from("parametros_agua").select("*").order("orden");
  if (error) throw new Error(explicarAgua(error.message));
  return (data ?? []).map((p) => ({ ...p, minimo: num(p.minimo), maximo: num(p.maximo) })) as Parametro[];
}

// Mismas reglas que numero_agua() y evaluar_agua() en la base de datos, para evaluar mientras se escribe.
export function numeroAgua(v: string | null | undefined): number | null {
  const t = (v ?? "").trim().toLowerCase();
  if (!t) return null;
  if (["ausencia", "ausente", "negativo", "no detectado", "no detectable", "nd", "n.d.", "no se detecta"].includes(t)) return 0;
  if (["presencia", "presente", "positivo"].includes(t)) return 1;
  const m = t.replace(/,/g, "").match(/[0-9]+\.?[0-9]*/);
  return m ? Number(m[0]) : null;
}

export function evaluar(v: string | null | undefined, min: number | null, max: number | null): boolean | null {
  const n = numeroAgua(v);
  if (n === null || (min === null && max === null)) return null;
  if ((v ?? "").trim().startsWith("<") && max !== null && n > max) return max === 0 && n <= 2 ? true : null;
  return (min === null || n >= min) && (max === null || n <= max);
}

export function valoresCrudos(r: { clave: string | null; crudo: string | null }[]): Valores {
  const v: Valores = {};
  for (const x of r) {
    const n = numeroAgua(x.crudo);
    // "< 1" en bacterias significa que no se detectaron
    if (x.clave && n !== null) v[x.clave] = (x.crudo ?? "").trim().startsWith("<") && ["coliformes", "ecoli"].includes(x.clave) && n <= 2 ? 0 : n;
  }
  return v;
}

export async function cargarAnalisis(id: string) {
  const [a, parametros] = await Promise.all([
    supabase()
      .from("analisis_agua")
      .select("*, clientes(nombre,ciudad,telefono,email,rnc_cedula,direccion), prospectos(nombre,empresa,ciudad,telefono,email), fuentes_agua(nombre,tipo,sector,ciudad,profundidad_pies,caudal_gpm), analisis_parametros(*)")
      .eq("id", id)
      .maybeSingle(),
    cargarParametros(),
  ]);
  if (a.error) throw new Error(explicarAgua(a.error.message));
  if (!a.data) return null;
  const analisis = a.data as unknown as Analisis;
  const orden = new Map(parametros.map((p) => [p.clave, p.orden]));
  analisis.analisis_parametros.sort((x, y) => (orden.get(x.clave ?? "") ?? 999) - (orden.get(y.clave ?? "") ?? 999));
  return { analisis, parametros };
}

export function resumen(a: Analisis) {
  const p = a.analisis_parametros;
  return {
    nombre: a.clientes?.nombre ?? a.prospectos?.empresa ?? a.prospectos?.nombre ?? "Sin cliente",
    lugar: a.fuentes_agua ? [a.fuentes_agua.nombre, a.fuentes_agua.sector, a.fuentes_agua.ciudad].filter(Boolean).join(", ") : a.fuente ?? "Fuente sin especificar",
    fueraCruda: p.filter((x) => x.cumple_crudo === false),
    fueraTratada: p.filter((x) => x.cumple === false),
    conTratada: p.some((x) => x.valor_tratado),
    valores: valoresCrudos(p.map((x) => ({ clave: x.clave, crudo: x.valor_crudo }))),
    demanda: { ...DEMANDA_INICIAL, ...(a.diseno?.demanda ?? {}) } as Demanda,
  };
}

// Frase para el cliente, sin tecnicismos.
export function veredicto(a: Analisis) {
  const r = resumen(a);
  if (r.conTratada && r.fueraTratada.length === 0) return { tono: "ok" as const, texto: "El agua tratada cumple con los límites en todo lo medido." };
  if (r.conTratada) return { tono: "bad" as const, texto: `El agua tratada no cumple en ${r.fueraTratada.map((x) => x.parametro).join(", ")}.` };
  if (r.fueraCruda.length) return { tono: "warn" as const, texto: `El agua necesita tratamiento: ${r.fueraCruda.length === 1 ? "un parámetro está" : `${r.fueraCruda.length} parámetros están`} fuera de los límites.` };
  return { tono: "ok" as const, texto: "El agua está dentro de los límites en todo lo medido." };
}

// Archivos privados (fotos, firmas, PDF del laboratorio)
export async function subirServicio(ruta: string, blob: Blob, tipo: string) {
  const { error } = await supabase().storage.from("servicio").upload(ruta, await blob.arrayBuffer(), { contentType: tipo });
  if (error && !/exists/i.test(error.message)) throw new Error(/not found/i.test(error.message) ? FALTA_ACTUALIZAR : error.message);
  return ruta;
}

export async function firmarServicio(rutas: (string | null | undefined)[]) {
  const lista = rutas.filter((r): r is string => Boolean(r) && !String(r).startsWith("http"));
  if (!lista.length) return {} as Record<string, string>;
  const { data } = await supabase().storage.from("servicio").createSignedUrls(lista, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path ?? "", d.signedUrl]));
}
