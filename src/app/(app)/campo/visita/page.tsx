"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { useDatos } from "@/lib/usar-datos";
import { formatoFecha } from "@/lib/formato";
import { hoyISO } from "@/lib/contacto";
import { borrarLocal, cargarRuta, guardarLocal, leerLocal, pendientes, reducirFoto, terminarVisita, type Borrador, type EquipoCampo } from "@/lib/campo";
import { CAMPOS_LECTURA, LECTURAS_POR_TIPO, type CampoLectura } from "@/components/lecturas";
import { Icono } from "@/components/iconos";
import { Aviso } from "@/components/ui";
import { Cargando } from "@/components/mensajes";
import { useSesion } from "@/components/sesion";

const REVISIONES: Record<string, string[]> = {
  osmosis: ["Sin fugas en carcasas y conexiones", "Bomba de alta sin ruido anormal", "Prefiltros revisados o cambiados", "Lavado (flush) funciona"],
  suavizador: ["Nivel de sal correcto", "Sin puente de sal en el tanque", "Hora y regeneración programadas"],
  filtro: ["Retrolavado realizado", "Válvula en posición de servicio"],
  uv: ["Lámpara encendida", "Funda de cuarzo limpia"],
  clorador: ["Bomba dosificadora trabaja", "Solución de cloro suficiente"],
  bomba: ["Arranca y para a la presión correcta", "Sin fugas ni vibración"],
  otro: ["Equipo operativo", "Sin fugas"],
};
const nuevo = (): Borrador => ({
  clave: crypto.randomUUID(), visita_id: null, cliente_id: "", cliente: "", iguala_id: null, tipo: "preventivo", equipo_id: null, hora_inicio: null, hora_fin: null, latitud: null, longitud: null,
  lecturas: {}, verificacion: {}, insumos: [], fotos: [], firma: null, trabajo: "", observaciones: "", recibido_por: "",
});

function Firma({ valor, onCambio }: { valor: Blob | null; onCambio: (b: Blob | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [vacia, setVacia] = useState(!valor);
  useEffect(() => {
    const c = ref.current!;
    const d = window.devicePixelRatio || 1;
    c.width = c.clientWidth * d;
    c.height = c.clientHeight * d;
    const ctx = c.getContext("2d")!;
    ctx.scale(d, d);
    ctx.lineWidth = 2.4;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = "#00246A";
    if (valor) createImageBitmap(valor).then((i) => ctx.drawImage(i, 0, 0, c.clientWidth, c.clientHeight));
    // Solo al abrir: redibujar en cada trazo borraría la firma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const punto = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  const trazando = useRef(false);
  return (
    <div className="relative">
      <canvas
        ref={ref}
        aria-label="Espacio para firmar"
        className="h-44 w-full touch-none rounded-xl border-2 border-dashed border-[#B8C4DD] bg-white"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); trazando.current = true; const x = ref.current!.getContext("2d")!; const [a, b] = punto(e); x.beginPath(); x.moveTo(a, b); x.lineTo(a + 0.1, b); x.stroke(); setVacia(false); }}
        onPointerMove={(e) => { if (!trazando.current) return; const x = ref.current!.getContext("2d")!; x.lineTo(...punto(e)); x.stroke(); }}
        onPointerUp={() => { trazando.current = false; ref.current!.toBlob((b) => onCambio(b), "image/png"); }}
        onPointerCancel={() => { trazando.current = false; }}
      />
      {vacia ? <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-osmos-muted">Firme aquí con el dedo</span> : (
        <button type="button" className="absolute right-2 top-2 rounded-lg bg-osmos-bg px-3 py-2 text-sm font-semibold" onClick={() => { const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setVacia(true); onCambio(null); }}>Borrar</button>
      )}
    </div>
  );
}

function Foto({ b, quitar }: { b: Blob; quitar: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const u = URL.createObjectURL(b); setUrl(u); return () => URL.revokeObjectURL(u); }, [b]);
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-osmos-bg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="Foto del servicio" className="h-full w-full object-cover" /> : null}
      <button type="button" aria-label="Quitar foto" onClick={quitar} className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-osmos-noche/70 text-white"><Icono nombre="cerrar" /></button>
    </div>
  );
}

const Paso = ({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) => (
  <section className="card flex flex-col gap-3 p-4">
    <div><h2 className="text-[17px] font-bold text-osmos-navy">{titulo}</h2>{ayuda ? <p className="text-sm text-osmos-muted">{ayuda}</p> : null}</div>
    {children}
  </section>
);

export default function VisitaCampo() {
  const sp = useSearchParams();
  const router = useRouter();
  const { usuario } = useSesion();
  const visitaId = sp.get("id");
  const [cliente, setCliente] = useState(sp.get("cliente") ?? "");
  const claveBorrador = `${usuario.id}/${visitaId ?? `libre-${cliente}`}`;
  const [b, setB] = useState<Borrador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviado = useRef(false);

  const { datos, error: errCarga } = useDatos(async () => {
    const { ruta } = await cargarRuta(usuario.id);
    const visita = visitaId ? ruta.visitas.find((v) => v.id === visitaId) ?? null : null;
    if (visitaId && !visita) throw new Error("Esta visita no está en la ruta. Puede haber sido movida.");
    if (visita && (visita.estado === "completada" || (await pendientes(usuario.id)).some((x) => x.visita_id === visita.id))) return { terminada: true as const };
    const id = visita?.cliente_id ?? cliente;
    let equipos = ruta.equipos.filter((e) => e.cliente_id === id);
    let clientes: { id: string; nombre: string }[] = [];
    let iguala = visita?.iguala_id ?? null;
    if (!visita) {
      const sb = supabase();
      const [c, e, g] = await Promise.all([
        sb.from("clientes").select("id,nombre").eq("estado", "activo").order("nombre").limit(1000),
        id ? sb.from("equipos_instalados").select("id,serie,descripcion,tipo,ubicacion,cliente_id,equipo_componentes(id,descripcion,producto_id,proximo_reemplazo)").eq("cliente_id", id).neq("estado", "retirado") : null,
        id ? sb.from("igualas").select("id").eq("cliente_id", id).in("estado", ["vigente", "por_renovar"]).limit(1).maybeSingle() : null,
      ]);
      clientes = c.data ?? [];
      equipos = (e?.data ?? []) as unknown as EquipoCampo[];
      iguala = g?.data?.id ?? null;
    }
    const nombre = visita?.clientes?.nombre ?? clientes.find((c) => c.id === id)?.nombre ?? "";
    const previo = id ? await leerLocal<Borrador>("borradores", claveBorrador).catch(() => undefined) : undefined;
    return { terminada: false as const, visita, clienteId: id, nombre, equipos, clientes, iguala, productos: ruta.productos, previo };
  }, [visitaId, cliente, usuario.id]);

  useEffect(() => {
    if (!datos || datos.terminada || !datos.clienteId) return;
    setB(datos.previo ?? { ...nuevo(), visita_id: visitaId, cliente_id: datos.clienteId, cliente: datos.nombre, iguala_id: datos.iguala, tipo: visitaId ? "preventivo" : "correctivo", equipo_id: datos.equipos.length === 1 ? datos.equipos[0].id : null });
  }, [datos, visitaId]);

  // Guarda el avance en el teléfono mientras se trabaja.
  useEffect(() => {
    if (!b?.hora_inicio || enviado.current) return;
    const t = setTimeout(() => { if (!enviado.current) guardarLocal("borradores", claveBorrador, b).catch(() => setError("No se pudo guardar el avance en este equipo: queda poco espacio.")); }, 400);
    return () => clearTimeout(t);
  }, [b, claveBorrador]);

  const revisiones = useMemo(() => (datos && !datos.terminada ? [...new Set(datos.equipos.flatMap((e) => REVISIONES[e.tipo] ?? REVISIONES.otro))] : []), [datos]);

  if (errCarga) return <div className="mx-auto flex w-full max-w-2xl flex-col gap-3"><Aviso tono="bad">{errCarga}</Aviso><Link href="/campo/" className="btn-secondary self-start">Volver a mi ruta</Link></div>;
  if (!datos) return <Cargando />;
  if (datos.terminada) return <div className="mx-auto flex w-full max-w-2xl flex-col gap-3"><Aviso tono="ok">Esta visita ya está completada.</Aviso><Link href="/campo/" className="btn-secondary self-start">Volver a mi ruta</Link></div>;

  if (!datos.clienteId) {
    return (
      <div className="campo mx-auto flex w-full max-w-2xl flex-col gap-4">
        <h1 className="text-2xl font-bold text-osmos-navy">Visita sin programar</h1>
        <Paso titulo="¿A qué cliente visita?">
          <select aria-label="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} className="input">
            <option value="">Seleccione…</option>
            {datos.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Paso>
      </div>
    );
  }
  if (!b) return <Cargando />;
  const set = (x: Partial<Borrador>) => setB((y) => (y ? { ...y, ...x } : y));

  const empezar = () => {
    set({ hora_inicio: new Date().toISOString() });
    navigator.geolocation?.getCurrentPosition((p) => set({ latitud: Number(p.coords.latitude.toFixed(6)), longitud: Number(p.coords.longitude.toFixed(6)) }), () => {}, { timeout: 15000, enableHighAccuracy: true });
  };

  const terminar = async () => {
    if (!b.trabajo.trim()) { setError("Escriba qué trabajo realizó."); document.getElementById("trabajo")?.focus(); return; }
    if (b.firma && !b.recibido_por.trim()) { setError("Escriba el nombre de quien firma."); document.getElementById("recibido")?.focus(); return; }
    setEnviando(true);
    setError(null);
    enviado.current = true;
    try {
      const id = await terminarVisita({ ...b, hora_fin: new Date().toISOString() }, usuario.id, claveBorrador);
      if (id) router.push(`/orden/?id=${id}&ok=${encodeURIComponent("Visita completada.")}`);
      else window.location.assign("/campo/?ok=" + encodeURIComponent("Visita guardada en este equipo. Se enviará cuando haya señal."));
    } catch (x) {
      enviado.current = false;
      setError(`No se pudo guardar: ${x instanceof Error ? x.message : x}`);
      setEnviando(false);
    }
  };

  const cabecera = (
    <header>
      <Link href="/campo/" className="text-sm font-semibold text-osmos-navy2 underline">Mi ruta</Link>
      <h1 className="mt-1 text-2xl font-bold leading-tight text-osmos-navy">{b.cliente}</h1>
      <p className="text-sm text-osmos-muted">{datos.visita?.servicio ?? "Servicio sin programar"}{datos.visita?.igualas?.incluye_insumos ? ` · La iguala incluye: ${datos.visita.igualas.incluye_insumos}` : ""}</p>
    </header>
  );

  if (!b.hora_inicio) {
    return (
      <div className="campo mx-auto flex w-full max-w-2xl flex-col gap-4">
        {cabecera}
        <Paso titulo="Equipos a revisar">
          {datos.equipos.length ? datos.equipos.map((e) => (
            <div key={e.id} className="border-t border-osmos-soft pt-3 first:border-0 first:pt-0">
              <strong className="block">{e.descripcion}</strong>
              <span className="text-sm text-osmos-muted">Serie {e.serie}{e.ubicacion ? ` · ${e.ubicacion}` : ""}</span>
              {e.equipo_componentes.filter((k) => k.proximo_reemplazo && k.proximo_reemplazo <= hoyISO()).map((k) => <span key={k.id} className="block text-sm font-semibold text-[#A12020]">Cambiar {k.descripcion} (venció {formatoFecha(k.proximo_reemplazo)})</span>)}
            </div>
          )) : <p className="text-sm text-osmos-muted">Este cliente no tiene equipos registrados.</p>}
        </Paso>
        <button type="button" onClick={empezar} className="btn-primary !h-14 text-lg">Empezar</button>
        <p className="text-center text-sm text-osmos-muted">Se registra la hora y, si lo permite, la ubicación del cliente para el mapa.</p>
      </div>
    );
  }

  const leer = (e: string, c: CampoLectura) => b.lecturas[e]?.[c] ?? "";
  return (
    <div className="campo mx-auto flex w-full max-w-2xl flex-col gap-4">
      {cabecera}
      {error ? <Aviso tono="bad">{error}</Aviso> : null}

      {datos.equipos.map((e) => {
        const te = Number(leer(e.id, "tds_entrada")), ts = Number(leer(e.id, "tds_salida"));
        const rechazo = e.tipo === "osmosis" && te > 0 && leer(e.id, "tds_salida") !== "" ? Math.round(1000 * (1 - ts / te)) / 10 : null;
        const pe = leer(e.id, "presion_entrada"), ps = leer(e.id, "presion_salida");
        const caida = pe !== "" && ps !== "" ? Number(pe) - Number(ps) : null;
        return (
          <Paso key={e.id} titulo={e.descripcion} ayuda={`Serie ${e.serie}. Anote lo que pueda medir.`}>
            <div className="grid grid-cols-2 gap-3">
              {(LECTURAS_POR_TIPO[e.tipo] ?? LECTURAS_POR_TIPO.otro).map((c) => (
                <div key={c}>
                  <label className="label" htmlFor={`${e.id}-${c}`}>{CAMPOS_LECTURA[c][0]}{CAMPOS_LECTURA[c][1] ? ` (${CAMPOS_LECTURA[c][1]})` : ""}</label>
                  <input id={`${e.id}-${c}`} type="number" inputMode="decimal" step="any" min={0} value={leer(e.id, c)} onChange={(x) => set({ lecturas: { ...b.lecturas, [e.id]: { ...b.lecturas[e.id], [c]: x.target.value } } })} className="input" />
                </div>
              ))}
            </div>
            {rechazo !== null ? <Aviso tono={rechazo >= 90 ? "ok" : "bad"}>Rechazo de sales: <strong>{rechazo}%</strong>. {rechazo >= 90 ? "La membrana trabaja bien." : "Está bajo. Revise sellos y membranas, y avise a la oficina."}</Aviso> : null}
            {caida !== null && caida >= 15 ? <Aviso tono="warn">Caída de {caida} psi: cambie los prefiltros.</Aviso> : null}
          </Paso>
        );
      })}

      {revisiones.length ? (
        <Paso titulo="Revisión">
          {revisiones.map((r) => (
            <div key={r} className="flex items-center justify-between gap-3 border-t border-osmos-soft pt-3 first:border-0 first:pt-0">
              <span className="text-[15px]">{r}</span>
              <span className="flex shrink-0 overflow-hidden rounded-lg border border-[#B8C4DD]">
                {([["bien", "Bien", "bg-[#1D6B3A] text-white"], ["falla", "Falla", "bg-[#A12020] text-white"]] as const).map(([v, t, on]) => (
                  <button key={v} type="button" aria-pressed={b.verificacion[r] === v} onClick={() => set({ verificacion: { ...b.verificacion, [r]: v } })} className={`h-11 px-3.5 text-sm font-semibold ${b.verificacion[r] === v ? on : "bg-white"}`}>{t}</button>
                ))}
              </span>
            </div>
          ))}
        </Paso>
      ) : null}

      <Paso titulo="Insumos usados" ayuda="Se descuentan del inventario.">
        {datos.equipos.length > 1 ? (
          <div>
            <label className="label" htmlFor="equipo">Equipo en que se usaron</label>
            <select id="equipo" value={b.equipo_id ?? ""} onChange={(e) => set({ equipo_id: e.target.value || null })} className="input"><option value="">— Varios o ninguno —</option>{datos.equipos.map((e) => <option key={e.id} value={e.id}>{e.descripcion} ({e.serie})</option>)}</select>
          </div>
        ) : null}
        {b.insumos.map((x, i) => {
          const cambiar = (y: Partial<typeof x>) => set({ insumos: b.insumos.map((z, k) => (k === i ? { ...z, ...y } : z)) });
          return (
            <div key={i} className="flex flex-col gap-2 rounded-xl bg-osmos-bg p-3">
              <select aria-label="Artículo" value={x.producto_id} onChange={(e) => cambiar({ producto_id: e.target.value })} className="input"><option value="">Seleccione…</option>{datos.productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
              <div className="grid grid-cols-[90px_1fr_48px] gap-2">
                <input aria-label="Cantidad" type="number" inputMode="decimal" min={0} step="any" value={x.cantidad} onChange={(e) => cambiar({ cantidad: e.target.value })} className="input" />
                <select aria-label="Cobertura" value={x.cobertura} onChange={(e) => cambiar({ cobertura: e.target.value as "incluido" })} className="input"><option value="incluido" disabled={!b.iguala_id}>Incluido en iguala</option><option value="facturable">Se factura</option></select>
                <button type="button" aria-label="Quitar artículo" onClick={() => set({ insumos: b.insumos.filter((_, k) => k !== i) })} className="btn-secondary !px-0"><Icono nombre="cerrar" /></button>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => set({ insumos: [...b.insumos, { producto_id: "", cantidad: "1", cobertura: b.iguala_id ? "incluido" : "facturable" }] })} className="btn-secondary self-start">Agregar insumo</button>
      </Paso>

      <Paso titulo="Fotos" ayuda="Hasta 6. Salen en el reporte del cliente.">
        <div className="grid grid-cols-3 gap-2">
          {b.fotos.map((f, i) => <Foto key={i} b={f} quitar={() => set({ fotos: b.fotos.filter((_, k) => k !== i) })} />)}
          {b.fotos.length < 6 ? (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#B8C4DD] text-sm font-semibold text-osmos-navy">
              <Icono nombre="camara" />Agregar
              <input type="file" accept="image/*" multiple className="sr-only" onChange={async (e) => {
                const archivos = [...(e.target.files ?? [])].slice(0, 6 - b.fotos.length);
                e.target.value = "";
                try { const nuevas = await Promise.all(archivos.map(reducirFoto)); setB((y) => (y ? { ...y, fotos: [...y.fotos, ...nuevas].slice(0, 6) } : y)); } catch { setError("No se pudo leer una de las fotos."); }
              }} />
            </label>
          ) : null}
        </div>
      </Paso>

      <Paso titulo="Qué se hizo">
        <div>
          <label className="label" htmlFor="tipo">Tipo de servicio</label>
          <select id="tipo" value={b.tipo} onChange={(e) => set({ tipo: e.target.value })} className="input"><option value="preventivo">Mantenimiento preventivo</option><option value="correctivo">Reparación</option><option value="instalacion">Instalación</option><option value="garantia">Garantía</option><option value="analisis">Toma de muestra</option></select>
        </div>
        <div><label className="label" htmlFor="trabajo">Trabajo realizado *</label><textarea id="trabajo" rows={3} value={b.trabajo} onChange={(e) => set({ trabajo: e.target.value })} className="input py-2" /></div>
        <div><label className="label" htmlFor="obs">Recomendaciones para el cliente</label><textarea id="obs" rows={2} value={b.observaciones} onChange={(e) => set({ observaciones: e.target.value })} className="input py-2" /></div>
      </Paso>

      <Paso titulo="Firma del cliente" ayuda="Si no hay quien firme, puede dejarla vacía.">
        <div><label className="label" htmlFor="recibido">Nombre de quien recibe</label><input id="recibido" value={b.recibido_por} onChange={(e) => set({ recibido_por: e.target.value })} autoComplete="off" className="input" /></div>
        <Firma key={b.clave} valor={b.firma} onCambio={(firma) => set({ firma })} />
      </Paso>

      {error ? <Aviso tono="bad">{error}</Aviso> : null}
      <button type="button" disabled={enviando} onClick={terminar} className="btn-primary !h-14 text-lg">{enviando ? "Enviando…" : "Terminar visita"}</button>
      <button type="button" onClick={async () => { if (!confirm("¿Descartar lo anotado en esta visita?")) return; enviado.current = true; await borrarLocal("borradores", claveBorrador); router.push("/campo/"); }} className="mx-auto min-h-[44px] text-sm font-semibold text-osmos-muted underline">Descartar lo anotado</button>
    </div>
  );
}
