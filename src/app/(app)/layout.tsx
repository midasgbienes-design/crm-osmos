"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { BarraMovil, Menu, useUrgentes } from "@/components/menu";
import { Buscador } from "@/components/buscador";
import { Icono } from "@/components/iconos";
import { esGerencia, ProveedorSesion, useSesion } from "@/components/sesion";
import { etiqueta } from "@/lib/formato";

const CREAR: { texto: string; href: string; roles: string[] }[] = [
  { texto: "Análisis de agua", href: "/analisis/nuevo/", roles: ["ventas", "tecnico"] },
  { texto: "Cotización", href: "/cotizacion/nueva/", roles: ["ventas"] },
  { texto: "Prospecto", href: "/prospectos/", roles: ["ventas"] },
  { texto: "Oportunidad", href: "/editar/?f=comercial/oportunidades&volver=/pipeline/", roles: ["ventas"] },
  { texto: "Cliente", href: "/editar/?f=comercial/clientes", roles: ["ventas"] },
  { texto: "Iguala", href: "/iguala/nueva/", roles: ["ventas", "tecnico"] },
  { texto: "Orden de servicio", href: "/orden/nueva/", roles: ["ventas", "tecnico"] },
];

// Menú desplegable que se cierra al tocar fuera, con Escape o al cambiar de pantalla.
function Desplegable({ boton, clase, etiquetaBoton, children }: { boton: React.ReactNode; clase: string; etiquetaBoton: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { if (ref.current) ref.current.open = false; }, [path]);
  useEffect(() => {
    const fuera = (e: Event) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && ref.current) ref.current.open = false; };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fuera); document.removeEventListener("keydown", tecla); };
  }, []);
  return (
    <details ref={ref} className="relative">
      <summary aria-label={etiquetaBoton} className={`${clase} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>{boton}</summary>
      <div className="entrar absolute right-0 top-[calc(100%+8px)] z-40 flex min-w-[220px] flex-col rounded-xl border border-osmos-line bg-white p-1.5 shadow-flotante">{children}</div>
    </details>
  );
}

const OPCION = "flex min-h-[40px] items-center rounded-lg px-3 text-left text-sm font-medium hover:bg-osmos-hover";

function Marco({ children }: { children: React.ReactNode }) {
  const { usuario, perfil } = useSesion();
  const rol = perfil?.rol;
  const [menu, setMenu] = useState(false);
  const [buscar, setBuscar] = useState(false);
  const [conexion, setConexion] = useState(true);
  const urgentes = useUrgentes();
  const cerrarMenu = useCallback(() => setMenu(false), []);
  const cerrarBuscar = useCallback(() => setBuscar(false), []);
  const nombre = perfil?.nombre ?? usuario.email ?? "Usuario";
  const iniciales = nombre.replace(/[[\]]/g, "").split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const crear = CREAR.filter((c) => esGerencia(rol) || c.roles.includes(rol ?? ""));

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setBuscar(true); }
    };
    const red = () => setConexion(navigator.onLine);
    red();
    window.addEventListener("keydown", tecla);
    window.addEventListener("online", red);
    window.addEventListener("offline", red);
    return () => { window.removeEventListener("keydown", tecla); window.removeEventListener("online", red); window.removeEventListener("offline", red); };
  }, []);

  return (
    <div className="flex min-h-screen">
      <div className="print:hidden lg:flex"><Menu abierto={menu} cerrar={cerrarMenu} urgentes={urgentes} /></div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[60px] items-center gap-2.5 border-b border-osmos-line bg-white px-4 md:px-6 print:hidden">
          <Link href="/" className="lg:hidden" aria-label="Inicio">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icono-192.png" alt="Osmos" className="h-10 w-10 rounded-lg" />
          </Link>
          <button type="button" onClick={() => setBuscar(true)} className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg bg-osmos-bg px-3 text-left text-sm text-osmos-muted hover:bg-osmos-hover md:max-w-md">
            <Icono nombre="buscar" />
            <span className="flex-1 truncate">Buscar cliente, equipo o documento</span>
            <kbd className="hidden rounded border border-osmos-line bg-white px-1.5 font-sans text-[11px] md:block">Ctrl K</kbd>
          </button>
          <span className="ml-auto hidden md:block" />
          {crear.length ? (
            <Desplegable etiquetaBoton="Crear" clase="btn-primary h-10 gap-1.5 !px-3" boton={<><Icono nombre="mas" /><span className="hidden sm:inline">Crear</span></>}>
              {crear.map((c) => <Link key={c.href} href={c.href} className={OPCION}>{c.texto}</Link>)}
            </Desplegable>
          ) : null}
          <Desplegable
            etiquetaBoton="Mi cuenta"
            clase="flex h-10 items-center gap-2.5 rounded-lg px-1 hover:bg-osmos-bg md:pr-3"
            boton={
              <>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-osmos-teal text-[13px] font-bold text-white">{iniciales}</span>
                <span className="hidden flex-col leading-4 md:flex">
                  <span className="text-[13px] font-semibold">{nombre}</span>
                  <span className="text-xs text-osmos-muted">{etiqueta(rol ?? "consulta")}</span>
                </span>
              </>
            }
          >
            <Link href="/cuenta/" className={OPCION}>Mi cuenta y contraseña</Link>
            <button type="button" onClick={() => supabase().auth.signOut()} className={OPCION}>Salir</button>
          </Desplegable>
        </header>

        {!conexion ? <div role="status" className="bg-osmos-yellow px-5 py-2 text-sm font-semibold text-osmos-navy print:hidden">Sin conexión. Las visitas de campo se guardan en este equipo y se envían cuando vuelva la señal.</div> : null}
        {rol === "consulta" || !perfil ? (
          <div className="bg-osmos-yellow px-5 py-2 text-sm font-semibold text-osmos-navy print:hidden">
            Su usuario aún no tiene un rol asignado. Pida al administrador que le asigne uno para ver la información.
          </div>
        ) : null}

        <main className="mx-auto flex w-full min-w-0 max-w-[1560px] flex-1 flex-col gap-4 px-4 pb-24 pt-5 md:px-6 lg:pb-10 print:max-w-none print:p-0">
          <Suspense fallback={<p className="text-sm text-osmos-muted">Cargando…</p>}>{children}</Suspense>
        </main>
      </div>
      <BarraMovil abrirMenu={() => setMenu(true)} urgentes={urgentes} />
      <Buscador abierto={buscar} cerrar={cerrarBuscar} />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProveedorSesion>
      <Marco>{children}</Marco>
    </ProveedorSesion>
  );
}
