"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { useDatos } from "@/lib/usar-datos";
import { hoyISO } from "@/lib/contacto";
import { cargarAnalisis, cargarParametros, evaluar, explicarAgua, GRUPOS_AGUA, subirServicio, valoresCrudos, type Parametro } from "@/lib/agua";
import { DEMANDA_INICIAL, recomendar, type Demanda, type Uso } from "@/lib/tratamiento";
import { limiteTexto, PanelDemanda, Tren } from "@/components/agua";
import { Aviso, Encabezado } from "@/components/ui";
import { Cargando } from "@/components/mensajes";

type Op = { id: string; nombre: string };
type Fuente = Op & { sector: string | null; cliente_id: string | null; prospecto_id: string | null };

export default function NuevoAnalisis() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp.get("id");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [valores, setValores] = useState<Record<string, { crudo: string; tratado: string }>>({});
  const [conTratada, setConTratada] = useState(false);
  const [todos, setTodos] = useState(false);
  const [uso, setUso] = useState<Uso>("consumo");
  const [demanda, setDemanda] = useState<Demanda>(DEMANDA_INICIAL);
  const [dueno, setDueno] = useState(sp.get("prospecto") ? `p:${sp.get("prospecto")}` : sp.get("cliente") ? `c:${sp.get("cliente")}` : "");
  const [tipo, setTipo] = useState("laboratorio");

  const { datos, error: errCarga } = useDatos(async () => {
    const sb = supabase();
    const [parametros, clientes, prospectos, fuentes, previo] = await Promise.all([
      cargarParametros(),
      sb.from("clientes").select("id,nombre").neq("estado", "inactivo").order("nombre").limit(1000),
      sb.from("prospectos").select("id,nombre,empresa").in("estado", ["nuevo", "contactado", "calificado"]).order("fecha", { ascending: false }).limit(500),
      sb.from("fuentes_agua").select("id,nombre,sector,cliente_id,prospecto_id").eq("activa", true).order("nombre"),
      id ? cargarAnalisis(id) : null,
    ]);
    return {
      parametros,
      clientes: (clientes.data ?? []) as Op[],
      prospectos: (prospectos.data ?? []).map((p) => ({ id: p.id, nombre: p.empresa ?? p.nombre })) as Op[],
      fuentes: (fuentes.data ?? []) as Fuente[],
      previo: previo?.analisis ?? null,
    };
  }, [id]);

  const previo = datos?.previo;
  useEffect(() => {
    if (!previo) return;
    setValores(Object.fromEntries(previo.analisis_parametros.filter((p) => p.clave).map((p) => [p.clave!, { crudo: p.valor_crudo ?? "", tratado: p.valor_tratado ?? "" }])));
    setConTratada(previo.analisis_parametros.some((p) => p.valor_tratado));
    setUso(previo.uso);
    setTipo(previo.tipo);
    setDueno(previo.cliente_id ? `c:${previo.cliente_id}` : previo.prospecto_id ? `p:${previo.prospecto_id}` : "");
    if (previo.diseno?.demanda) setDemanda({ ...DEMANDA_INICIAL, ...previo.diseno.demanda });
  }, [previo]);

  const r = useMemo(() => recomendar(valoresCrudos(Object.entries(valores).map(([clave, v]) => ({ clave, crudo: v.crudo }))), uso, demanda), [valores, uso, demanda]);

  if (errCarga) return <Aviso tono="bad">{errCarga}</Aviso>;
  if (!datos || (id && !previo)) return id && datos ? <Aviso tono="warn">Análisis no encontrado.</Aviso> : <Cargando />;

  const [clase, duenoId] = dueno.split(":");
  const fuentes = datos.fuentes.filter((f) => (clase === "c" ? f.cliente_id === duenoId : clase === "p" ? f.prospecto_id === duenoId : false));
  const visibles = datos.parametros.filter((p) => todos || p.basico || valores[p.clave]?.crudo || valores[p.clave]?.tratado);
  const fuera = visibles.filter((p) => evaluar(valores[p.clave]?.crudo, p.minimo, p.maximo) === false).length;
  const poner = (k: string, c: "crudo" | "tratado", v: string) => setValores((x) => ({ ...x, [k]: { ...(x[k] ?? { crudo: "", tratado: "" }), [c]: v } }));

  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setGuardando(true);
    setError(null);
    try {
      let archivo = previo?.archivo_url ?? null;
      const pdf = f.get("archivo") as File | null;
      if (pdf && pdf.size) {
        if (pdf.size > 8 * 1024 * 1024) throw new Error("El archivo pasa de 8 MB. Use uno más liviano.");
        archivo = await subirServicio(`analisis/${crypto.randomUUID()}.${pdf.name.split(".").pop()?.toLowerCase() ?? "pdf"}`, pdf, pdf.type || "application/pdf");
      }
      const { data, error } = await supabase().rpc("guardar_analisis", {
        p: {
          id, cliente_id: clase === "c" ? duenoId : null, prospecto_id: clase === "p" ? duenoId : null,
          fuente_id: f.get("fuente_id"), fuente: f.get("fuente"), fecha: f.get("fecha"), tipo, uso, laboratorio: f.get("laboratorio"), notas: f.get("notas"),
          equipo_id: previo?.equipo_id ?? sp.get("equipo"), archivo_url: archivo, diseno: { demanda },
          parametros: Object.entries(valores).map(([k, v]) => ({ clave: k, crudo: v.crudo, tratado: conTratada ? v.tratado : "" })),
        },
      });
      if (error) throw new Error(explicarAgua(error.message));
      router.push(`/analisis/?id=${data}&ok=${encodeURIComponent("Análisis guardado.")}`);
    } catch (x) {
      setError(x instanceof Error ? x.message : String(x));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setGuardando(false);
    }
  };

  const campo = (p: Parametro, c: "crudo" | "tratado") => {
    const v = valores[p.clave]?.[c] ?? "";
    const ok = evaluar(v, p.minimo, p.maximo);
    return (
      <input
        aria-label={`${p.nombre}, agua ${c === "crudo" ? "cruda" : "tratada"}`}
        aria-invalid={ok === false}
        value={v}
        onChange={(e) => poner(p.clave, c, e.target.value)}
        placeholder={p.maximo === 0 ? "Ausencia" : ""}
        className={`input h-10 text-right ${ok === false ? "border-[#C53030] bg-[#FFF5F5] font-bold text-[#A12020]" : ok ? "border-[#7FBF9A]" : ""}`}
      />
    );
  };

  return (
    <>
      <Encabezado
        migas={[{ texto: "Agua y laboratorio", href: "/agua/analisis/" }, { texto: id ? previo!.codigo : "Nuevo análisis" }]}
        titulo={id ? "Editar análisis" : "Nuevo análisis de agua"}
        descripcion="Escriba los resultados. El sistema los compara con la norma y arma el tratamiento mientras usted escribe."
      />
      {error ? <Aviso tono="bad">{error}</Aviso> : null}
      <form onSubmit={guardar} className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label" htmlFor="dueno">Cliente o prospecto *</label>
              <select id="dueno" required value={dueno} onChange={(e) => setDueno(e.target.value)} className="input">
                <option value="">Seleccione…</option>
                <optgroup label="Clientes">{datos.clientes.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.nombre}</option>)}</optgroup>
                <optgroup label="Prospectos">{datos.prospectos.map((c) => <option key={c.id} value={`p:${c.id}`}>{c.nombre}</option>)}</optgroup>
              </select>
            </div>
            {fuentes.length ? (
              <div>
                <label className="label" htmlFor="fuente_id">Pozo o fuente</label>
                <select key={dueno} id="fuente_id" name="fuente_id" defaultValue={previo?.fuente_id ?? (fuentes.length === 1 ? fuentes[0].id : "")} className="input">
                  <option value="">— Otra —</option>
                  {fuentes.map((x) => <option key={x.id} value={x.id}>{x.nombre}{x.sector ? `, ${x.sector}` : ""}</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="label" htmlFor="fuente">De dónde viene el agua</label>
                <input id="fuente" name="fuente" defaultValue={previo?.fuente ?? ""} placeholder="Pozo, cisterna, acueducto…" className="input" />
              </div>
            )}
            <div>
              <label className="label" htmlFor="fecha">Fecha de la muestra</label>
              <input id="fecha" name="fecha" type="date" defaultValue={previo?.fecha ?? hoyISO()} max={hoyISO()} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="uso">Uso del agua</label>
              <select id="uso" value={uso} onChange={(e) => setUso(e.target.value as Uso)} className="input">
                <option value="consumo">Consumo humano</option><option value="domestico">Uso doméstico (no beber)</option><option value="proceso">Proceso industrial</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="tipo">Tipo de análisis</label>
              <select id="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="input">
                <option value="laboratorio">Laboratorio</option><option value="campo">Prueba de campo</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="laboratorio">{tipo === "campo" ? "Equipo de medición" : "Laboratorio"}</label>
              <input id="laboratorio" name="laboratorio" defaultValue={previo?.laboratorio ?? ""} className="input" />
            </div>
          </section>

          <section className="card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-osmos-navy">Resultados</h2>
              <label className="flex min-h-[36px] items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={conTratada} onChange={(e) => setConTratada(e.target.checked)} className="h-4 w-4 accent-osmos-navy" />
                También hay muestra de agua tratada
              </label>
            </div>
            {Object.entries(GRUPOS_AGUA).map(([g, nombre]) => {
              const lista = visibles.filter((p) => p.grupo === g);
              return lista.length ? (
                <fieldset key={g} className="mb-4">
                  <legend className="mb-1 text-[13px] font-semibold text-osmos-tealdark">{nombre}</legend>
                  {lista.map((p) => (
                    <div key={p.clave} className={`grid items-center gap-x-3 gap-y-1 border-t border-osmos-soft py-2 ${conTratada ? "grid-cols-[minmax(0,1fr)_92px_92px] sm:grid-cols-[minmax(0,1fr)_130px_130px]" : "grid-cols-[minmax(0,1fr)_120px] sm:grid-cols-[minmax(0,1fr)_160px]"}`}>
                      <div className="min-w-0">
                        <span className="text-sm font-semibold">{p.nombre}</span>
                        <span className="block text-xs text-osmos-muted">{limiteTexto(p)}{p.maximo === 0 || p.maximo === null ? (p.unidad ? ` (${p.unidad})` : "") : ""}</span>
                      </div>
                      {campo(p, "crudo")}
                      {conTratada ? campo(p, "tratado") : null}
                    </div>
                  ))}
                </fieldset>
              ) : null;
            })}
            <button type="button" onClick={() => setTodos((t) => !t)} className="btn-secondary">{todos ? "Mostrar solo los básicos" : `Mostrar los ${datos.parametros.length} parámetros`}</button>
            <p className="mt-2 text-xs text-osmos-muted">Acepta valores como «&lt; 0.05», «Ausencia» o «No detectado». {conTratada ? "Primera columna: agua cruda. Segunda: agua tratada." : ""}</p>
          </section>

          <section className="card grid gap-3 p-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="archivo">Informe del laboratorio (PDF o foto)</label>
              <input id="archivo" name="archivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="block w-full text-sm file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-osmos-hover file:px-3 file:font-bold file:text-osmos-navy" />
              {previo?.archivo_url ? <p className="mt-1 text-xs text-osmos-muted">Ya hay un archivo guardado. Si sube otro, lo reemplaza.</p> : null}
            </div>
            <div>
              <label className="label" htmlFor="notas">Observaciones</label>
              <textarea id="notas" name="notas" rows={2} defaultValue={previo?.notas ?? ""} className="input h-auto py-2" />
            </div>
          </section>
        </div>

        <aside className="card flex flex-col gap-4 p-4 xl:sticky xl:top-[76px] xl:max-h-[calc(100vh-92px)] xl:overflow-y-auto">
          <div>
            <h2 className="text-base font-bold text-osmos-navy">Tratamiento recomendado</h2>
            <p className="text-sm text-osmos-muted">{fuera ? `${fuera} parámetro${fuera > 1 ? "s" : ""} fuera de límite` : "Se actualiza con cada resultado"}</p>
          </div>
          <Tren r={r} compacto />
          <PanelDemanda d={demanda} onCambio={setDemanda} r={r} />
          <p className="text-xs text-osmos-muted">Prediseño para cotizar. Un técnico debe confirmarlo con el caudal real y la ficha del fabricante.</p>
          <div className="flex gap-2">
            <button type="submit" disabled={guardando} className="btn-primary h-11 flex-1">{guardando ? "Guardando…" : "Guardar análisis"}</button>
            <Link href={id ? `/analisis/?id=${id}` : "/agua/analisis/"} className="btn-secondary h-11">Cancelar</Link>
          </div>
        </aside>
      </form>
    </>
  );
}
