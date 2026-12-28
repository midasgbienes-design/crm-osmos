"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Cotizador, type CotizacionInicial } from "@/components/cotizador";
import { Aviso, Encabezado } from "@/components/ui";
import { Cargando } from "@/components/mensajes";
import { supabase } from "@/lib/supabase/cliente";
import { cargarAnalisis, resumen } from "@/lib/agua";
import { recomendar } from "@/lib/tratamiento";
import { formatoFecha, formatoNumero } from "@/lib/formato";
import { useDatos } from "@/lib/usar-datos";
import { datosCotizador, guardarCotizacion } from "@/lib/cotizacion";

export default function NuevaCotizacion() {
  const router = useRouter();
  const sp = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const analisisId = sp.get("analisis");
  const { datos, error: errCarga } = useDatos(async () => {
    const [cot, a] = await Promise.all([datosCotizador(), analisisId ? cargarAnalisis(analisisId) : null]);
    if (!a) return { cot, inicial: { cliente_id: sp.get("cliente"), prospecto_id: sp.get("prospecto") } as CotizacionInicial, requerido: [] as { etapa: string; tamano: string; producto: string | null }[], pendientes: 0, codigo: null };
    // Una línea por etapa del tren; usa el producto del catálogo marcado para esa etapa.
    const s = resumen(a.analisis);
    const r = recomendar(s.valores, a.analisis.uso, s.demanda);
    const { data } = await supabase().from("productos").select("id,nombre,precio_venta,etapa_tratamiento").eq("activo", true).not("etapa_tratamiento", "is", null).order("nombre");
    const lineas = r.etapas.map((e) => {
      const p = data?.find((x) => x.etapa_tratamiento === e.clave);
      return { producto_id: p?.id ?? null, descripcion: p ? p.nombre : `${e.nombre}: ${e.tamano}`, cantidad: 1, precio: Number(p?.precio_venta ?? 0), descuento_pct: 0 };
    });
    return {
      cot, codigo: a.analisis.codigo, requerido: r.etapas.map((e) => { const p = data?.find((x) => x.etapa_tratamiento === e.clave); return { etapa: e.nombre, tamano: e.tamano, producto: p?.nombre ?? null }; }), pendientes: lineas.filter((l) => !l.precio).length,
      inicial: {
        cliente_id: a.analisis.cliente_id, prospecto_id: a.analisis.cliente_id ? null : a.analisis.prospecto_id, lineas,
        notas: `Sistema propuesto según el análisis de agua ${a.analisis.codigo} del ${formatoFecha(a.analisis.fecha)}, para ${formatoNumero(r.m3dia)} m³ al día (${formatoNumero(Math.round(r.gpm * 10) / 10)} gpm).`,
      } as CotizacionInicial,
    };
  }, [analisisId]);

  const guardar = async (f: FormData) => {
    const r = await guardarCotizacion(f);
    if (r.error) {
      setError(r.error);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (analisisId && r.id) await supabase().from("cotizaciones").update({ analisis_id: analisisId }).eq("id", r.id);
    router.push(`/cotizacion/?id=${r.id}&ok=${encodeURIComponent("Cotización guardada.")}`);
  };

  return (
    <>
      <Encabezado
        migas={[{ texto: "Osmos ERP", href: "/" }, { texto: "Comercial", href: "/comercial/" }, { texto: "Cotizaciones", href: "/comercial/cotizaciones/" }, { texto: "Nueva" }]}
        titulo="Nueva cotización"
        descripcion="Los precios salen del catálogo. El margen se calcula con el costo promedio de inventario."
      />
      {error ?? errCarga ? <Aviso tono="bad">{error ?? errCarga}</Aviso> : null}
      {datos?.codigo ? (
        <section className="card p-4">
          <h2 className="text-base font-bold text-osmos-navy">Lo que pide el análisis {datos.codigo}</h2>
          <p className="mb-2 text-sm text-osmos-muted">Compruebe que cada equipo del catálogo tenga el tamaño requerido antes de guardar. El sistema no compara capacidades.</p>
          <div className="relative overflow-x-auto"><table className="w-full text-sm">
            <thead><tr>{["Etapa", "Tamaño requerido", "Producto puesto en la cotización"].map((h) => <th key={h} className="th !px-0">{h}</th>)}</tr></thead>
            <tbody>{datos.requerido.map((x) => <tr key={x.etapa}><td className="border-t border-osmos-soft py-1.5 pr-4">{x.etapa}</td><td className="border-t border-osmos-soft py-1.5 pr-4 font-semibold">{x.tamano}</td><td className={`border-t border-osmos-soft py-1.5 ${x.producto ? "" : "text-[#7A5600]"}`}>{x.producto ?? "Falta elegirlo y ponerle precio"}</td></tr>)}</tbody>
          </table></div>
          {datos.pendientes ? <p className="mt-2 text-sm">Para que salga solo la próxima vez, asigne la «Etapa de tratamiento» a sus productos en el catálogo.</p> : null}
        </section>
      ) : null}
      {!datos ? (
        <Cargando />
      ) : (
        <Cotizador onGuardar={guardar} {...datos.cot} inicial={datos.inicial} />
      )}
    </>
  );
}
