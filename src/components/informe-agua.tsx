// Informe de análisis de agua para el cliente, en la hoja timbrada de Osmos.
import { etiqueta, formatoFecha, formatoNumero } from "@/lib/formato";
import { resumen, veredicto, type Analisis, type Parametro } from "@/lib/agua";
import { recomendar } from "@/lib/tratamiento";
import { limiteTexto, Medidor } from "./agua";
import { Datos, Destinatario, Firmas, Membrete, Notas, TD, TH, type Empresa } from "./hoja-documento";

export function InformeAgua({ empresa: e, a, parametros }: { empresa: Empresa | null; a: Analisis; parametros: Parametro[] }) {
  const s = resumen(a);
  const v = veredicto(a);
  const r = recomendar(s.valores, a.uso, s.demanda);
  const normas = new Map(parametros.map((p) => [p.clave, p]));
  const fuera = [...new Set([...s.fueraTratada, ...s.fueraCruda])];
  const f = a.fuentes_agua;
  return (
    <>
      <Membrete empresa={e} titulo="Análisis de agua" subtitulo="Informe de resultados" />
      <Datos items={[["Informe", a.codigo], ["Fecha de muestra", formatoFecha(a.fecha)], ["Tipo", etiqueta(a.tipo)], ["Uso del agua", etiqueta(a.uso)]]} />
      <Destinatario
        p={a.clientes ?? a.prospectos}
        titulo="Preparado para"
        tituloExtra="Muestra"
        extra={[["Fuente", s.lugar], ...(f?.profundidad_pies ? [["Profundidad", `${formatoNumero(f.profundidad_pies)} pies`] as [string, string]] : []), ...(a.laboratorio ? [["Laboratorio", a.laboratorio] as [string, string]] : [])]}
      />
      <p className={`mb-4 rounded px-4 py-3 text-[14px] font-semibold ${v.tono === "ok" ? "bg-[#E3F4E8] text-[#1D6B3A]" : v.tono === "bad" ? "bg-[#FDE7E7] text-[#A12020]" : "bg-[#FFF4D6] text-[#5E4300]"}`}>{v.texto}</p>
      <table className="w-full border-collapse text-[12px]">
        <thead><tr>{["Parámetro", "Límite", "Agua cruda", ...(s.conTratada ? ["Agua tratada"] : []), "Resultado frente al límite"].map((h, i) => <th key={h} className={`${TH} ${i > 1 && !h.startsWith("Resultado") ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody>
          {a.analisis_parametros.map((p) => {
            const n = p.clave ? normas.get(p.clave) : undefined;
            return (
              <tr key={p.parametro} className="break-inside-avoid">
                <td className={`${TD} !py-1.5 font-semibold`}>{p.parametro}{p.unidad ? <span className="font-normal text-osmos-muted"> ({p.unidad})</span> : null}</td>
                <td className={`${TD} whitespace-nowrap !py-1.5 text-osmos-muted`}>{n ? limiteTexto({ ...n, unidad: null }) : "—"}</td>
                <td className={`${TD} !py-1.5 text-right tabular-nums ${p.cumple_crudo === false ? "font-bold text-[#A12020]" : ""}`}>{p.valor_crudo ?? "—"}</td>
                {s.conTratada ? <td className={`${TD} !py-1.5 text-right font-bold tabular-nums ${p.cumple === false ? "text-[#A12020]" : "text-osmos-tealdark"}`}>{p.valor_tratado ?? "—"}</td> : null}
                <td className={`${TD} w-[190px] !py-1`}>{n ? <Medidor p={n} crudo={p.valor_crudo} tratado={p.valor_tratado} /> : null}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[10px] text-osmos-muted">Círculo claro: agua cruda.{s.conTratada ? " Punto turquesa: agua tratada." : ""} Franja verde: dentro del límite. Límites de referencia: norma regional CAPRE y guías de la OMS.</p>
      {fuera.length ? (
        <section className="mt-5 break-inside-avoid text-[12px]">
          <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-osmos-navy">Qué significa para usted</h4>
          {fuera.map((p) => <p key={p.parametro} className="mb-1 leading-[17px]"><strong>{p.parametro}.</strong> {p.clave ? normas.get(p.clave)?.efecto : ""}</p>)}
        </section>
      ) : null}
      {!s.conTratada && r.etapas.length ? (
        <section className="mt-5 text-[12px]">
          <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-osmos-navy">Sistema que recomendamos</h4>
          <p className="mb-1.5 text-osmos-muted">Para {formatoNumero(r.m3dia)} m³ de agua al día ({formatoNumero(Math.round(r.gpm * 10) / 10)} galones por minuto). El diseño final se confirma en visita técnica.</p>
          {r.etapas.map((x, i) => (
            <div key={x.clave} className="grid break-inside-avoid grid-cols-[22px_170px_1fr] gap-2 border-t border-osmos-line py-1.5 leading-[16px]">
              <strong className="text-osmos-teal">{i + 1}</strong><strong className="text-osmos-navy">{x.nombre}</strong><span>{x.motivos.join(". ")}.</span>
            </div>
          ))}
        </section>
      ) : null}
      <Notas titulo="Observaciones" texto={a.notas} />
      <p className="mt-4 text-[10px] text-osmos-muted">Los resultados corresponden solo a la muestra analizada en la fecha indicada.</p>
      <Firmas firma={e?.firma_url} izquierda={e?.nombre_comercial ?? "Osmos"} derecha="Recibido por · Nombre y fecha" />
    </>
  );
}
