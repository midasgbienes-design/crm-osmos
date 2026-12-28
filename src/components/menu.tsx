"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { moduloDeRuta, modulosDe } from "@/lib/modulos";
import { cargarAvisos } from "@/lib/avisos";
import { Icono } from "./iconos";
import { Rombo } from "./marca/rombo";
import { esGerencia, useSesion } from "./sesion";

const GRUPOS = ["Operaciones", "Finanzas", "Personas"] as const;
type Item = { href: string; nombre: string; icono: string; corto?: string };

// Pantallas de trabajo diario según el rol.
export function trabajoDe(rol?: string | null): Item[] {
  const g = esGerencia(rol);
  const lista: (Item & { ver: boolean })[] = [
    { href: "/", nombre: "Inicio", icono: "inicio", ver: true },
    { href: "/campo/", nombre: "Mi ruta de hoy", corto: "Mi ruta", icono: "campo", ver: g || rol === "tecnico" },
    { href: "/agenda/", nombre: "Agenda de servicio", corto: "Agenda", icono: "agenda", ver: g || rol === "tecnico" || rol === "ventas" },
    { href: "/pipeline/", nombre: "Embudo de ventas", corto: "Ventas", icono: "embudo", ver: g || rol === "ventas" },
    { href: "/avisos/", nombre: "Avisos", icono: "avisos", ver: true },
    { href: "/tableros/", nombre: "Tableros de gerencia", corto: "Tableros", icono: "tableros", ver: g || rol === "contabilidad" },
  ];
  return lista.filter((x) => x.ver);
}

const activa = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href.slice(0, -1)));

// Avisos urgentes e importantes, para la insignia del menú (se actualiza cada 10 minutos).
export function useUrgentes() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let activo = true;
    const contar = () => cargarAvisos().then((a) => activo && setN(a.filter((x) => x.prioridad <= 2).length)).catch(() => {});
    contar();
    const t = setInterval(contar, 600000);
    return () => { activo = false; clearInterval(t); };
  }, []);
  return n;
}

export function Menu({ abierto, cerrar, urgentes }: { abierto: boolean; cerrar: () => void; urgentes: number }) {
  const path = usePathname() ?? "/";
  const actual = moduloDeRuta(path);
  const { perfil } = useSesion();
  const rol = perfil?.rol;
  const modulos = modulosDe(rol);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(cerrar, [path]);

  const item = ({ href, nombre, icono }: Item, on: boolean, insignia?: number) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className={`relative flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-[14px] transition-colors ${
        on ? "bg-white/[0.12] font-semibold text-white before:absolute before:-left-3 before:h-6 before:w-1 before:rounded-r before:bg-osmos-yellow" : "font-medium text-[#C3CFE8] hover:bg-white/[0.06] hover:text-white"
      }`}
    >
      <Icono nombre={icono} />
      <span className="flex-1">{nombre}</span>
      {insignia ? <span className="rounded-full bg-osmos-yellow px-2 text-[11px] font-bold leading-5 text-osmos-navy" aria-label={`${insignia} avisos importantes`}>{insignia}</span> : null}
    </Link>
  );
  const titulo = (t: string) => <span className="px-3 pb-1 pt-5 text-[12px] font-semibold text-[#8FA3CF]">{t}</span>;

  return (
    <>
      {abierto ? <button type="button" aria-label="Cerrar menú" onClick={cerrar} className="fixed inset-0 z-40 bg-osmos-noche/60 lg:hidden" /> : null}
      <nav
        aria-label="Menú principal"
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col overflow-hidden bg-osmos-navy transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-[244px] lg:shrink-0 lg:translate-x-0 ${abierto ? "translate-x-0" : "invisible -translate-x-full lg:visible"}`}
      >
        <Rombo size={330} color="#fff" className="pointer-events-none absolute -bottom-20 -right-28 opacity-[0.05]" />
        <div className="flex h-[68px] shrink-0 items-center justify-between px-6">
          <Link href="/" aria-label="Osmos, inicio">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/osmos-wordmark-blanco.png" alt="Osmos" className="h-auto w-[118px]" />
          </Link>
          <button type="button" onClick={cerrar} aria-label="Cerrar menú" className="flex h-11 w-11 items-center justify-center text-white lg:hidden"><Icono nombre="cerrar" /></button>
        </div>
        <div className="relative flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-6 [scrollbar-color:#3A5A9A_transparent] [scrollbar-width:thin]">
          {trabajoDe(rol).map((x) => item(x, activa(path, x.href), x.href === "/avisos/" ? urgentes : undefined))}
          {GRUPOS.map((g) => {
            const lista = modulos.filter((m) => m.grupo === g);
            return lista.length ? (
              <div key={g} className="flex flex-col gap-0.5">
                {titulo(g)}
                {lista.map((m) => item({ href: `/${m.slug}/`, nombre: m.nombre, icono: m.icono }, actual === m.slug))}
              </div>
            ) : null;
          })}
          {esGerencia(rol) ? (
            <div className="flex flex-col gap-0.5">
              {titulo("Sistema")}
              {item({ href: "/configuracion/", nombre: "Configuración", icono: "configuracion" }, path.startsWith("/configuracion"))}
            </div>
          ) : null}
        </div>
      </nav>
    </>
  );
}

// Barra inferior del teléfono: las cuatro pantallas más usadas por el rol y el menú completo.
export function BarraMovil({ abrirMenu, urgentes }: { abrirMenu: () => void; urgentes: number }) {
  const path = usePathname() ?? "/";
  const { perfil } = useSesion();
  const rol = perfil?.rol;
  const orden = rol === "tecnico" ? ["/campo/", "/agenda/", "/avisos/", "/"] : ["/", "/pipeline/", "/agenda/", "/avisos/", "/tableros/"];
  const items = orden.map((h) => trabajoDe(rol).find((x) => x.href === h)).filter((x): x is Item => Boolean(x)).slice(0, 4);
  const clase = "relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold";
  return (
    <nav aria-label="Accesos rápidos" className="fixed inset-x-0 bottom-0 z-30 flex h-[62px] border-t border-osmos-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
      {items.map((x) => {
        const on = activa(path, x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? "page" : undefined} className={`${clase} ${on ? "text-osmos-navy before:absolute before:top-0 before:h-[3px] before:w-10 before:rounded-b before:bg-osmos-teal" : "text-osmos-muted"}`}>
            <Icono nombre={x.icono} />
            {x.corto ?? x.nombre}
            {x.href === "/avisos/" && urgentes ? <span className="absolute left-1/2 top-1.5 ml-1.5 rounded-full bg-osmos-yellow px-1.5 text-[10px] font-bold leading-4 text-osmos-navy">{urgentes}</span> : null}
          </Link>
        );
      })}
      <button type="button" onClick={abrirMenu} className={`${clase} text-osmos-muted`}><Icono nombre="menu" />Menú</button>
    </nav>
  );
}
