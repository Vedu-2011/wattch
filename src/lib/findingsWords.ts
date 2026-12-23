/** Words for "What the data shows" on /research, EN + ES. Every number comes from data/study/findings.json, none typed here. */
import type { AreaFindings, Findings, SizeFindings, YearKwh } from "@/lib/findings";
import { YEAR_KWH } from "@/lib/research";

const loc = (lang: "en" | "es") => (v: number) => v.toLocaleString(lang === "es" ? "es-US" : "en-US");
const cents = (v: number) => `${Math.abs(v).toFixed(2)}¢`;
/** +12.83¢ / −0.05¢ */
export const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${cents(v)}`;
const share = (a: AreaFindings) => `${a.creditSharePct.toFixed(1)}%`;

const [SMALL, MID, BIG] = YEAR_KWH;
const at = (a: AreaFindings, k: YearKwh): SizeFindings => a.sizes[`${k}`];
const all = (f: Findings) => [f.areas.houston, f.areas.dallas].flatMap((a) => YEAR_KWH.map((k) => at(a, k)));
const widestMedian = (f: Findings) => Math.max(...all(f).map((s) => Math.abs(s.gap.median)));
const widestP90 = (f: Findings) => Math.max(...all(f).map((s) => s.gap.p90));

const en = loc("en"), es = loc("es");

export const FINDINGS_WORDS = {
  en: {
    h: "2. What the data shows",
    points: (f: Findings) => {
      const { houston: h, dallas: d } = f.areas;
      return [
        `Usage credits are rare. ${h.creditPlans} of ${h.verified} verified Houston plans (${share(h)}) and ${d.creditPlans} of ${d.verified} in Dallas–Fort Worth (${share(d)}) take money off only in months when you use a set amount, ${en(Math.min(h.creditMinKwh, d.creditMinKwh))} kWh or more.`,
        `But most of them sit at the top of a price sort. The ${h.cheapestRunCredit} Houston plans with the lowest advertised prices are all usage-credit plans, and so are the ${d.cheapestRunCredit} lowest in Dallas–Fort Worth.`,
        `For most plans, the advertised ${en(f.stickerKwh)} kWh price is a fair guide. Over a whole year, the median plan's real price lands within ${cents(widestMedian(f))} per kWh of it at every home size, and nine in ten plans cost at most ${cents(widestP90(f))} more.`,
        `For usage-credit plans, it isn't. In Houston the median one really costs ${cents(at(h, SMALL).gapCredit.median)} more per kWh than advertised for a small home, ${cents(at(h, MID).gapCredit.median)} more for an average home and ${cents(at(h, BIG).gapCredit.median)} more for a big one.`,
        `So the order changes. Sorted by real yearly cost for an average home, ${at(h, MID).moved} of ${h.ranked} Houston plans move more than ${f.movePlaces} places, and ${at(h, MID).movedCredit} of those are usage-credit plans. In Dallas–Fort Worth it's ${at(d, MID).moved} of ${d.ranked}, and ${at(d, MID).movedCredit} of those.`,
        `The two areas look alike, and ${f.sharedPlans} of the plans with a yearly price are sold under the same name in both. One difference: for an average home, the median usage-credit plan costs ${cents(at(d, MID).gapCredit.median)} more than advertised in Dallas–Fort Worth, against ${cents(at(h, MID).gapCredit.median)} in Houston.`,
      ];
    },
    chartH: "Real yearly price minus advertised price",
    chartSub: "Median plan, cents per kWh. The black line is the advertised price at 1,000 kWh.",
    credit: "Usage-credit plans", other: "All other plans",
    size: { [SMALL]: "Small home", [MID]: "Average home", [BIG]: "Big home" } as Record<YearKwh, string>,
    perMonth: (k: number) => `${en(k)} kWh a month`,
    tip: (plans: number, min: string, max: string) => `${plans} plans, from ${min} to ${max}`,
    tableH: "See every number as a table",
    cols: (credit: number, other: number) => ["Home", "All plans: median", "All plans: 90th percentile", `${credit} usage-credit plans: median and range`, `${other} other plans: median and range`],
    range: (min: string, max: string) => `${min} to ${max}`,
    movedCol: (places: number) => `Plans that move more than ${places} places`,
    movedCell: (m: number, of: number) => `${m} of ${of}`,
    movedMid: (m: number) => `${m} with ties at the middle place`,
    howH: "How I counted",
    how: [
      "Only verified plans count, and the price gaps use only plans with a yearly price. Real price means the yearly cost divided by the year's kWh, before taxes. The gap is that minus the 1,000 kWh price listed on Power to Choose.",
      `Each area is sorted twice: by advertised price and by yearly cost. When plans tie, I count the smallest move the tie allows. Giving tied plans the middle place instead makes some counts higher, and the table shows both.`,
      "Code works out every number here from the two CSV files below (scripts/research-findings.ts in the GitHub repo).",
    ],
    careH: "Read it with care",
    care: (f: Findings) => {
      const { houston: h, dallas: d } = f.areas;
      return [
        `These are shares of plans, not of customers. The data doesn't say how many homes are on each plan.`,
        `The usage-credit group is small: ${h.creditPlans} Houston plans and ${d.creditPlans} in Dallas–Fort Worth, on one day.`,
        `${h.shortTerm} Houston plans and ${d.shortTerm} Dallas–Fort Worth plans with a yearly price have contracts under 12 months. Their yearly cost assumes the price stays the same all year.`,
        "A missed credit isn't the only cause. A big home earns these credits every month and still pays more per kWh than advertised, because the same dollars are spread over more kWh.",
        "Part of a small home's gap is ordinary: fixed monthly charges are spread over fewer kWh. Advertised prices are also rounded to 0.1¢, so a gap of a few hundredths means no real difference.",
        "For a few plans, the price on Power to Choose isn't the price on the plan's own label. The files have both.",
      ];
    },
    askH: "Three open questions this data could help answer",
    ask: [
      "How many homes are on a usage-credit plan, and how many months a year do they miss the credit? This needs enrollment or smart-meter data joined to these labels.",
      "Do companies set credit levels to look good at the usage points the label prints? The thresholds and the three printed prices are both in the files.",
      "Which of the three printed prices puts plans closest to their real yearly order, for homes of different sizes? The files have the prices and the yearly costs.",
    ],
  },
  es: {
    h: "2. Qué muestran los datos",
    points: (f: Findings) => {
      const { houston: h, dallas: d } = f.areas;
      return [
        `Los créditos por consumo son pocos. ${h.creditPlans} de ${h.verified} planes verificados de Houston (${share(h)}) y ${d.creditPlans} de ${d.verified} en Dallas–Fort Worth (${share(d)}) descuentan dinero solo en los meses en que usas cierta cantidad, ${es(Math.min(h.creditMinKwh, d.creditMinKwh))} kWh o más.`,
        `Pero la mayoría de ellos quedan en los primeros lugares al ordenar por precio. Los ${h.cheapestRunCredit} planes de Houston con los precios anunciados más bajos tienen todos crédito por consumo, y también los ${d.cheapestRunCredit} más bajos de Dallas–Fort Worth.`,
        `Para la mayoría de los planes, el precio anunciado con ${es(f.stickerKwh)} kWh es una buena guía. En un año entero, el precio real del plan mediano queda a no más de ${cents(widestMedian(f))} por kWh de ese precio con cada tamaño de hogar, y nueve de cada diez planes cuestan como mucho ${cents(widestP90(f))} más.`,
        `Para los planes con crédito por consumo, no lo es. En Houston, el plan mediano de ese grupo cuesta en realidad ${cents(at(h, SMALL).gapCredit.median)} más por kWh de lo anunciado en un hogar pequeño, ${cents(at(h, MID).gapCredit.median)} más en uno promedio y ${cents(at(h, BIG).gapCredit.median)} más en uno grande.`,
        `Por eso cambia el orden. Al ordenar por el costo anual real de un hogar promedio, ${at(h, MID).moved} de ${h.ranked} planes de Houston se mueven más de ${f.movePlaces} lugares, y ${at(h, MID).movedCredit} de ellos tienen crédito por consumo. En Dallas–Fort Worth son ${at(d, MID).moved} de ${d.ranked}, y ${at(d, MID).movedCredit} de ellos.`,
        `Las dos zonas se parecen, y ${f.sharedPlans} de los planes con precio anual se venden con el mismo nombre en ambas. Una diferencia: en un hogar promedio, el plan mediano con crédito por consumo cuesta ${cents(at(d, MID).gapCredit.median)} más de lo anunciado en Dallas–Fort Worth, frente a ${cents(at(h, MID).gapCredit.median)} en Houston.`,
      ];
    },
    chartH: "Precio anual real menos precio anunciado",
    chartSub: "Plan mediano, centavos por kWh. La línea negra es el precio anunciado con 1,000 kWh.",
    credit: "Planes con crédito por consumo", other: "Todos los demás planes",
    size: { [SMALL]: "Hogar pequeño", [MID]: "Hogar promedio", [BIG]: "Hogar grande" } as Record<YearKwh, string>,
    perMonth: (k: number) => `${es(k)} kWh al mes`,
    tip: (plans: number, min: string, max: string) => `${plans} planes, de ${min} a ${max}`,
    tableH: "Ver todos los números en una tabla",
    cols: (credit: number, other: number) => ["Hogar", "Todos los planes: mediana", "Todos los planes: percentil 90", `${credit} planes con crédito por consumo: mediana y rango`, `${other} planes restantes: mediana y rango`],
    range: (min: string, max: string) => `de ${min} a ${max}`,
    movedCol: (places: number) => `Planes que se mueven más de ${places} lugares`,
    movedCell: (m: number, of: number) => `${m} de ${of}`,
    movedMid: (m: number) => `${m} con los empates en el lugar del medio`,
    howH: "Cómo conté",
    how: [
      "Solo cuentan los planes verificados, y las diferencias de precio usan solo los planes con precio anual. El precio real es el costo anual dividido entre los kWh del año, sin impuestos. La diferencia es ese precio menos el de 1,000 kWh que aparece en Power to Choose.",
      `Cada zona se ordena dos veces: por precio anunciado y por costo anual. Si hay planes empatados, cuento el movimiento más pequeño que permite el empate. Si a los planes empatados se les da el lugar del medio, algunas cuentas suben; la tabla muestra las dos.`,
      "Un programa calcula cada número de esta sección con los dos archivos CSV de abajo (scripts/research-findings.ts en el repositorio de GitHub).",
    ],
    careH: "Léelo con cuidado",
    care: (f: Findings) => {
      const { houston: h, dallas: d } = f.areas;
      return [
        "Son proporciones de planes, no de clientes. Los datos no dicen cuántos hogares tiene cada plan.",
        `El grupo con crédito por consumo es pequeño: ${h.creditPlans} planes de Houston y ${d.creditPlans} de Dallas–Fort Worth, en un solo día.`,
        `${h.shortTerm} planes de Houston y ${d.shortTerm} de Dallas–Fort Worth con precio anual tienen contratos de menos de 12 meses. Su costo anual supone que el precio no cambia en todo el año.`,
        "Perder el crédito no es la única causa. Un hogar grande recibe estos créditos todos los meses y aun así paga más por kWh de lo anunciado, porque los mismos dólares se reparten entre más kWh.",
        "Parte de la diferencia en un hogar pequeño es normal: los cargos fijos del mes se reparten entre menos kWh. Además, los precios anunciados se redondean a 0.1¢, así que unas centésimas no son una diferencia real.",
        "En unos pocos planes, el precio de Power to Choose no es el de la etiqueta del plan. Los archivos tienen los dos.",
      ];
    },
    askH: "Tres preguntas abiertas que estos datos pueden ayudar a responder",
    ask: [
      "¿Cuántos hogares tienen un plan con crédito por consumo y cuántos meses al año pierden el crédito? Hace falta unir datos de clientes o de medidores inteligentes con estas etiquetas.",
      "¿Las compañías fijan el nivel del crédito para verse bien en los consumos que imprime la etiqueta? Los umbrales y los tres precios impresos están en los archivos.",
      "¿Cuál de los tres precios impresos ordena los planes de la forma más parecida a su costo anual real, en hogares de distinto tamaño? Los archivos tienen los precios y los costos anuales.",
    ],
  },
};
