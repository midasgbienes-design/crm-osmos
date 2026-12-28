// Del análisis de agua al sistema de tratamiento.
//
// `recomendar` aplica reglas de tratamiento conocidas a los valores del agua cruda y
// dimensiona cada etapa. Es un PREDISEÑO para cotizar con criterio: el diseño final lo
// confirma el técnico con el caudal real, la prueba de campo y la ficha del fabricante.

export type Valores = Partial<Record<string, number>>;
export type Uso = "consumo" | "domestico" | "proceso";

export type Demanda = {
  modo: "personas" | "volumen";
  unidades: number; // apartamentos, habitaciones, aulas…
  personas: number; // por unidad
  litros: number; // por persona y día
  m3dia: number; // cuando modo = volumen
  horas: number; // horas de operación de la planta al día
  osmosisPct: number | null; // porción del agua que pasa por ósmosis; null = lo decide el sistema
};

export const DEMANDA_INICIAL: Demanda = { modo: "personas", unidades: 20, personas: 4, litros: 200, m3dia: 10, horas: 12, osmosisPct: null };

export type Etapa = {
  clave: string;
  nombre: string;
  motivos: string[];
  tamano: string;
  operacion?: string;
};

export type Recomendacion = {
  etapas: Etapa[];
  m3dia: number;
  gpm: number; // caudal de diseño
  osmosisPct: number;
  notas: string[];
  consumos: { nombre: string; cantidad: string }[];
};

const GAL = 264.172; // galones por m³
const TANQUES = [8, 10, 12, 13, 14, 16, 18, 21, 24, 30, 36, 42, 48, 63]; // diámetros comerciales, pulgadas
const RESINA = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];
export const ORDEN_ETAPAS = ["cloracion", "lecho", "hierro", "carbon", "suavizador", "ph", "microfiltro", "osmosis", "uv"];

export const NOMBRE_ETAPA: Record<string, string> = {
  cloracion: "Dosificación de cloro",
  hierro: "Filtro de hierro y manganeso",
  lecho: "Filtro multimedia",
  carbon: "Filtro de carbón activado",
  suavizador: "Suavizador",
  ph: "Corrector de pH",
  microfiltro: "Prefiltro de 5 micras",
  osmosis: "Ósmosis inversa",
  uv: "Lámpara ultravioleta",
};

const n1 = (x: number) => new Intl.NumberFormat("es-DO", { maximumFractionDigits: 1 }).format(x);
const n0 = (x: number) => new Intl.NumberFormat("es-DO", { maximumFractionDigits: 0 }).format(x);
const mayor = (lista: number[], x: number) => lista.find((v) => v >= x) ?? null;

// Tanque (o tanques en paralelo) para un caudal a cierta velocidad de filtración (gpm/pie²).
function tanque(gpm: number, velocidad: number) {
  for (let q = 1; q <= 12; q++) {
    const diametro = mayor(TANQUES, Math.sqrt((4 * (gpm / q / velocidad)) / Math.PI) * 12);
    if (diametro) return q === 1 ? `1 tanque de ${diametro}"` : `${q} tanques de ${diametro}" en paralelo`;
  }
  return "Diseño especial: caudal fuera de tanques comerciales";
}

export function caudales(d: Demanda) {
  const m3dia = d.modo === "volumen" ? d.m3dia : (d.unidades * d.personas * d.litros) / 1000;
  const gpm = (m3dia * GAL) / (Math.max(1, d.horas) * 60);
  return { m3dia, gpm };
}

export function recomendar(v: Valores, uso: Uso, d: Demanda): Recomendacion {
  const base = caudales(d);
  let { m3dia, gpm } = base;
  let galDia = m3dia * GAL;
  const etapas: Etapa[] = [];
  const notas: string[] = [];
  const consumos: Recomendacion["consumos"] = [];
  const x = (k: string) => v[k];
  const sobre = (k: string, lim: number) => x(k) !== undefined && x(k)! > lim;
  const agregar = (clave: string, motivos: string[], tamano: string, operacion?: string) => etapas.push({ clave, nombre: NOMBRE_ETAPA[clave], motivos, tamano, operacion });

  const bacterias = sobre("coliformes", 0) || sobre("ecoli", 0);
  const fe = x("hierro") ?? 0;
  const mn = x("manganeso") ?? 0;
  const h2s = x("sulfuro") ?? 0;
  const metales = fe > 0.3 || mn > 0.08 || h2s > 0.05;
  const dureza = x("dureza") ?? 0;

  // Sales y contaminantes disueltos que solo la ósmosis baja de forma general
  const sales: string[] = [];
  const revisar: [string, number, string, string][] = [
    ["tds", 1000, "Sólidos disueltos", "mg/L"], ["cloruros", 250, "Cloruros", "mg/L"], ["sulfatos", 250, "Sulfatos", "mg/L"], ["sodio", 200, "Sodio", "mg/L"],
    ["nitratos", 50, "Nitratos", "mg/L"], ["nitritos", 3, "Nitritos", "mg/L"], ["fluoruro", 1.5, "Fluoruro", "mg/L"], ["arsenico", 0.01, "Arsénico", "mg/L"],
    ["cromo", 0.05, "Cromo", "mg/L"], ["plomo", 0.01, "Plomo", "mg/L"], ["cadmio", 0.003, "Cadmio", "mg/L"], ["mercurio", 0.001, "Mercurio", "mg/L"],
  ];
  for (const [k, lim, nombre, u] of revisar) if (sobre(k, lim)) sales.push(`${nombre} en ${x(k)} ${u} (límite ${lim})`);
  const mejoraSabor = uso === "consumo" && sales.length === 0 && (x("tds") ?? 0) > 500;
  const osmosis = sales.length > 0 || mejoraSabor;
  if (!Object.keys(v).length) return { etapas: [], ...base, osmosisPct: d.osmosisPct ?? 100, notas: ["Escriba los resultados del agua cruda para recomendar un sistema."], consumos: [] };

  // La ósmosis desecha parte del agua: el pretratamiento debe procesar también ese desecho.
  // Si solo se busca mejorar el sabor, basta tratar la de beber y cocinar.
  const pct = Math.min(100, Math.max(1, d.osmosisPct ?? (sales.length ? 100 : 10))) / 100;
  const RECUPERACION = 0.6;
  if (osmosis) {
    const factor = 1 - pct + pct / RECUPERACION;
    m3dia *= factor;
    gpm *= factor;
    galDia *= factor;
  }

  // 1. Cloro: desinfecta y oxida el hierro antes de filtrarlo
  if (bacterias || metales) {
    const dosis = 0.7 * fe + 1.3 * mn + 2.1 * h2s + (bacterias ? 2 : 1);
    const litros = (dosis * m3dia) / 120; // hipoclorito al 12% ≈ 120 g de cloro por litro
    agregar("cloracion",
      [bacterias ? "Hay bacterias en el agua cruda" : "", metales ? "Oxida el hierro y el manganeso para poder filtrarlos" : ""].filter(Boolean),
      `Bomba dosificadora y tanque; dosis inicial ${n1(dosis)} mg/L`,
      `≈ ${n1(litros)} L de hipoclorito al 12% por día. Dejar al menos 20 minutos de contacto.`);
    consumos.push({ nombre: "Hipoclorito al 12%", cantidad: `${n1(litros * 30)} L al mes` });
  }

  // 2. Hierro, manganeso y sulfuro
  if (metales) {
    agregar("hierro",
      [fe > 0.3 ? `Hierro en ${fe} mg/L (límite 0.3)` : "", mn > 0.08 ? `Manganeso en ${mn} mg/L (límite 0.08)` : "", h2s > 0.05 ? `Sulfuro en ${h2s} mg/L (límite 0.05)` : ""].filter(Boolean),
      `${tanque(gpm, 4)} con medio catalítico`, "Retrolavado automático cada 1 a 3 días.");
  }

  // 3. Turbidez
  if ((x("turbidez") ?? 0) > (osmosis ? 1 : 5) || (x("color") ?? 0) > 15) {
    agregar("lecho",
      [(x("turbidez") ?? 0) > 1 ? `Turbidez en ${x("turbidez")} UNT` : "", (x("color") ?? 0) > 15 ? `Color en ${x("color")} Pt-Co` : ""].filter(Boolean),
      `${tanque(gpm, 5)} con antracita, arena y grava`, "Retrolavado automático.");
  }

  // 4. Carbón: quita el cloro que se dosificó y protege la resina y la membrana
  if (bacterias || metales || (x("cloro") ?? 0) > 0.1 || (x("color") ?? 0) > 15) {
    const pies = (gpm * 3) / 7.48;
    agregar("carbon",
      [bacterias || metales ? "Retira el cloro dosificado antes de la resina y la membrana" : (x("cloro") ?? 0) > 0.1 ? `Trae cloro (${x("cloro")} mg/L)` : "", "Quita olor, color y sabor"].filter(Boolean),
      `${n1(Math.max(1, pies))} pies³ de carbón (3 minutos de contacto)`, "Cambiar el carbón cada 12 a 24 meses.");
  }

  // 5. Dureza
  if (dureza > 180 || (osmosis && dureza > 120)) {
    const granos = dureza / 17.1;
    const porDia = granos * galDia;
    const porCapacidad = (porDia * 2) / 24000; // regenerar cada 2 días a 24,000 granos/pie³
    const porCaudal = gpm / 5;
    const pies = mayor(RESINA, Math.max(porCapacidad, porCaudal, 1));
    const total = pies ?? Math.ceil(Math.max(porCapacidad, porCaudal));
    const salLb = (porDia / 24000) * 10;
    agregar("suavizador",
      [`Dureza en ${n0(dureza)} mg/L (${n1(granos)} granos): ${dureza > 400 ? "supera el límite de 400 y " : ""}forma sarro`, osmosis ? "Evita que la membrana se incruste" : ""].filter(Boolean),
      pies ? `${n1(pies)} pies³ de resina${gpm > 20 ? ", dúplex si no puede parar" : ""}` : `≈ ${n0(total)} pies³ de resina repartidos en varios tanques`,
      `Regenera cada ${n1((total * 24000) / Math.max(1, porDia))} días.`);
    consumos.push({ nombre: "Sal en pellets (sacos de 25 kg)", cantidad: `${n1((salLb * 30) / 55.1)} al mes` });
    if (uso !== "proceso" && dureza > 180 && porDia > 100000) {
      notas.push(`El consumo de sal es alto. Mezclar con agua sin suavizar hasta quedar en 120 mg/L ahorra cerca del ${n0((120 / dureza) * 100)}% de la sal.`);
    }
    if (osmosis && pct === 1 && base.m3dia > 20) notas.push("Para este volumen compare el suavizador con dosificar antiincrustante: puede costar menos de operar.");
  } else if (dureza > 120) {
    notas.push(`La dureza (${n0(dureza)} mg/L) es moderada: un suavizador es opcional, útil si hay calentadores o calderas.`);
  }

  // 6. pH ácido
  if (x("ph") !== undefined && x("ph")! < 6.5) agregar("ph", [`pH en ${x("ph")} (mínimo 6.5): agua corrosiva`], `${tanque(gpm, 5)} con calcita`, "Reponer calcita 1 o 2 veces al año.");
  if (sobre("ph", 8.5)) notas.push(`El pH (${x("ph")}) está alto: revisar alcalinidad antes de decidir una corrección con ácido.`);

  // 7–8. Ósmosis inversa
  if (osmosis) {
    const producto = base.m3dia * pct;
    const galOI = producto * GAL;
    const gpd = (galOI * 24) / Math.max(1, d.horas);
    const chicas = Math.ceil(gpd / 1600);
    const membranas = chicas > 12 ? `${Math.ceil(gpd / 6400)} membranas de 8"×40"` : `${chicas} membrana${chicas > 1 ? "s" : ""} de 4"×40"`;
    agregar("microfiltro", ["Protege la membrana de partículas"], `Portacartucho para ${n1((base.gpm * pct) / RECUPERACION)} gpm`, "Cambiar el cartucho cuando la presión caiga 10 a 15 psi.");
    agregar("osmosis", sales.length ? sales : [`Sólidos disueltos en ${x("tds")} mg/L: dentro de la norma, pero la ósmosis mejora el sabor`],
      gpd < 600 ? `Equipo de ${n0(Math.max(100, Math.ceil(gpd / 50) * 50))} GPD bajo mesada o de pared` : `≈ ${n0(Math.ceil(gpd / 100) * 100)} GPD · ${membranas}`,
      `Produce ${n1(producto)} m³/día y desecha ≈ ${n1(producto / RECUPERACION - producto)} m³/día (recuperación de 60%).`);
    if (pct === 1 && base.m3dia > 5 && uso !== "proceso") notas.push("Pasar toda el agua por ósmosis encarece el sistema. Evalúe tratar solo la de beber y cocinar (5 a 10%).");
    if (!sales.length && pct < 1) notas.push(`La ósmosis trata solo el ${n0(pct * 100)}% del agua, para beber y cocinar. El resto queda filtrada y suavizada.`);
    if (sobre("silice", 25)) notas.push(`Sílice en ${x("silice")} mg/L: bajar la recuperación o dosificar antiincrustante.`);
    if (sales.length && pct < 1) notas.push(`Solo el ${n0(pct * 100)}% del agua queda sin exceso de sales: hay que señalizar qué llaves son para beber.`);
  } else if (uso === "consumo" || bacterias) {
    agregar("microfiltro", ["Pulido final antes de la lámpara"], `Portacartucho para ${n1(gpm)} gpm`, "Cambiar el cartucho cada 3 meses.");
  }

  // 9. UV: barrera final
  if (bacterias || (uso === "consumo" && etapas.length > 0)) {
    agregar("uv", [bacterias ? "Segunda barrera contra bacterias" : "Protege el agua almacenada"], `Lámpara para ${n1(Math.max(1, osmosis && !bacterias ? base.gpm * pct : base.gpm))} gpm o más`, "Cambiar la lámpara cada 12 meses.");
  }

  if (sobre("amonio", 0.5)) notas.push(`Amonio en ${x("amonio")} mg/L: buscar posible filtración de aguas negras y ajustar la dosis de cloro.`);
  if (sobre("nitratos", 50)) notas.push("Nitratos sobre el límite: no usar esta agua para preparar biberones mientras no se trate. Hervirla no los elimina.");
  if (sobre("cloruros", 250)) notas.push("Cloruros altos en un pozo pueden indicar intrusión de agua de mar: conviene medir de nuevo en temporada seca.");
  const claves = Object.keys(v);
  const faltan = [["dureza", "dureza"], ["hierro", "hierro"], ["tds", "sólidos disueltos"], ["ecoli", "E. coli"], ["nitratos", "nitratos"]].filter(([k]) => !claves.includes(k)).map(([, t]) => t);
  if (faltan.length) notas.unshift(`Faltan resultados de ${faltan.join(", ")}: el tren puede cambiar cuando se midan.`);

  etapas.sort((a, b) => ORDEN_ETAPAS.indexOf(a.clave) - ORDEN_ETAPAS.indexOf(b.clave));
  return { etapas, ...base, osmosisPct: pct * 100, notas, consumos };
}
