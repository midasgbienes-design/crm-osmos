"use client";

// Trabajo de campo con o sin señal. La ruta del día y las visitas por enviar se guardan
// en este equipo (IndexedDB); cada visita lleva una clave única para no duplicarse al reintentar.
import { supabase } from "@/lib/supabase/cliente";
import { subirServicio } from "./agua";
import { hoyISO, sumarDias } from "./contacto";
import type { CampoLectura } from "@/components/lecturas";

export type EquipoCampo = { id: string; serie: string; descripcion: string; tipo: string; ubicacion: string | null; cliente_id: string; equipo_componentes: { id: string; descripcion: string; producto_id: string | null; proximo_reemplazo: string | null }[] };
export type ClienteCampo = { id: string; nombre: string; direccion: string | null; ciudad: string | null; telefono: string | null; latitud: number | null; longitud: number | null };
export type VisitaCampo = {
  id: string; fecha_programada: string; servicio: string | null; ruta: string | null; estado: string; tecnico_id: string | null; iguala_id: string | null; cliente_id: string;
  clientes: ClienteCampo | null; igualas: { codigo: string; incluye_insumos: string | null } | null;
};
export type Ruta = { visitas: VisitaCampo[]; equipos: EquipoCampo[]; productos: { id: string; codigo: string; nombre: string }[]; empleado: string | null; guardada: string };
export type Borrador = {
  clave: string; visita_id: string | null; cliente_id: string; cliente: string; iguala_id: string | null; tipo: string; equipo_id: string | null;
  hora_inicio: string | null; hora_fin: string | null; latitud: number | null; longitud: number | null;
  lecturas: Record<string, Partial<Record<CampoLectura, string>>>; verificacion: Record<string, "bien" | "falla" | "no_aplica">;
  insumos: { producto_id: string; cantidad: string; cobertura: "incluido" | "facturable" }[]; fotos: Blob[]; firma: Blob | null;
  trabajo: string; observaciones: string; recibido_por: string; error?: string;
};

// ---- Almacén local
const abrir = () =>
  new Promise<IDBDatabase>((ok, mal) => {
    const r = indexedDB.open("osmos-campo", 1);
    r.onupgradeneeded = () => ["datos", "borradores", "cola"].forEach((t) => r.result.createObjectStore(t));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
async function usar<T>(tabla: string, modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, mal) => {
      const t = db.transaction(tabla, modo);
      const r = f(t.objectStore(tabla));
      t.oncomplete = () => ok(r.result as T);
      t.onerror = t.onabort = () => mal(t.error);
    });
  } finally {
    db.close();
  }
}
export const guardarLocal = (tabla: string, clave: string, v: unknown) => usar<void>(tabla, "readwrite", (s) => s.put(v, clave));
export const leerLocal = <T,>(tabla: string, clave: string) => usar<T | undefined>(tabla, "readonly", (s) => s.get(clave));
export const borrarLocal = (tabla: string, clave: string) => usar<void>(tabla, "readwrite", (s) => s.delete(clave));
export const listarLocal = <T,>(tabla: string) => usar<T[]>(tabla, "readonly", (s) => s.getAll());

const deRed = (m: string) => !navigator.onLine || /failed to fetch|network|load failed|fetch/i.test(m);

// ---- Ruta: visitas atrasadas y de los próximos 7 días
export async function cargarRuta(usuario: string): Promise<{ ruta: Ruta; sinConexion: boolean }> {
  const clave = `ruta-${usuario}`;
  try {
    const sb = supabase();
    const hoy = hoyISO();
    const [emp, v, p] = await Promise.all([
      sb.rpc("mi_empleado"),
      sb.from("visitas").select("id,fecha_programada,servicio,ruta,estado,tecnico_id,iguala_id,cliente_id,clientes(id,nombre,direccion,ciudad,telefono,latitud,longitud),igualas(codigo,incluye_insumos)")
        .gte("fecha_programada", sumarDias(hoy, -45)).lte("fecha_programada", sumarDias(hoy, 7)).in("estado", ["programada", "completada"]).order("fecha_programada"),
      sb.from("productos").select("id,codigo,nombre").eq("activo", true).in("tipo", ["insumo", "repuesto"]).order("nombre"),
    ]);
    if (v.error) throw new Error(v.error.message);
    const visitas = (v.data ?? []) as unknown as VisitaCampo[];
    const ids = [...new Set(visitas.filter((x) => x.estado === "programada").map((x) => x.cliente_id))];
    const e = ids.length ? await sb.from("equipos_instalados").select("id,serie,descripcion,tipo,ubicacion,cliente_id,equipo_componentes(id,descripcion,producto_id,proximo_reemplazo)").in("cliente_id", ids).neq("estado", "retirado").order("serie") : { data: [], error: null };
    if (e.error) throw new Error(e.error.message);
    const ruta: Ruta = { visitas, equipos: (e.data ?? []) as unknown as EquipoCampo[], productos: p.data ?? [], empleado: (emp.data as string | null) ?? null, guardada: new Date().toISOString() };
    await guardarLocal("datos", clave, ruta).catch(() => {});
    return { ruta, sinConexion: false };
  } catch (x) {
    const m = x instanceof Error ? x.message : String(x);
    const previa = deRed(m) ? await leerLocal<Ruta>("datos", clave).catch(() => undefined) : undefined;
    if (previa) return { ruta: previa, sinConexion: true };
    throw new Error(deRed(m) ? "No hay conexión y este equipo todavía no tiene una ruta guardada." : m);
  }
}

// ---- Envío
async function enviar(b: Borrador, usuario: string) {
  const carpeta = `ordenes/${b.clave}`;
  const fotos: string[] = [];
  for (let i = 0; i < b.fotos.length; i++) fotos.push(await subirServicio(`${carpeta}/foto-${i + 1}.jpg`, b.fotos[i], "image/jpeg"));
  const firma = b.firma ? await subirServicio(`${carpeta}/firma.png`, b.firma, "image/png") : null;
  const lecturas = Object.entries(b.lecturas).filter(([, l]) => Object.values(l).some((x) => x)).map(([equipo_id, l]) => ({ equipo_id, ...l }));
  const { data, error } = await supabase().rpc("completar_visita", {
    p: {
      clave_local: b.clave, visita_id: b.visita_id, cliente_id: b.cliente_id, iguala_id: b.iguala_id, equipo_id: b.equipo_id, tipo: b.tipo,
      fecha: new Date(b.hora_fin ?? Date.now()).toLocaleDateString("sv-SE"), hora_inicio: b.hora_inicio, hora_fin: b.hora_fin, latitud: b.latitud, longitud: b.longitud,
      trabajo_realizado: b.trabajo, observaciones: b.observaciones, recibido_por: b.recibido_por, verificacion: b.verificacion,
      insumos: b.insumos.filter((i) => i.producto_id && Number(i.cantidad) > 0), lecturas, fotos, firma,
    },
  });
  if (error) throw new Error(error.message);
  await borrarLocal("cola", `${usuario}/${b.clave}`);
  return String(data);
}

export type EnCola = { usuario: string; borrador: Borrador };

// Pone la visita en la cola y trata de enviarla. Devuelve el id de la orden, o null si quedó pendiente.
export async function terminarVisita(b: Borrador, usuario: string, claveBorrador: string) {
  await guardarLocal("cola", `${usuario}/${b.clave}`, { usuario, borrador: b } satisfies EnCola);
  await borrarLocal("borradores", claveBorrador);
  try {
    return await enviar(b, usuario);
  } catch (x) {
    const m = x instanceof Error ? x.message : String(x);
    if (!deRed(m)) await guardarLocal("cola", `${usuario}/${b.clave}`, { usuario, borrador: { ...b, error: m } } satisfies EnCola);
    return null;
  }
}

export async function pendientes(usuario: string) {
  return (await listarLocal<EnCola>("cola").catch(() => [])).filter((x) => x.usuario === usuario).map((x) => x.borrador);
}

let enviando = false;
export async function enviarPendientes(usuario: string) {
  if (enviando || !navigator.onLine) return 0;
  enviando = true;
  let n = 0;
  try {
    for (const b of await pendientes(usuario)) {
      try {
        await enviar(b, usuario);
        n++;
      } catch (x) {
        const m = x instanceof Error ? x.message : String(x);
        if (deRed(m)) break;
        await guardarLocal("cola", `${usuario}/${b.clave}`, { usuario, borrador: { ...b, error: m } } satisfies EnCola);
      }
    }
  } finally {
    enviando = false;
  }
  return n;
}

// Foto reducida a 1,400 px para que suba rápido con datos móviles.
export async function reducirFoto(archivo: File): Promise<Blob> {
  const img = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const e = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * e);
  c.height = Math.round(img.height * e);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo leer la foto"))), "image/jpeg", 0.78));
}
