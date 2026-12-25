import { AREAS } from "@/lib/plans/ptc";

/**
 * /privacy in English and Spanish. Written from the code: change it whenever the site or the extension starts
 * collecting, sending or keeping something new. privacyWords.test.ts checks the claims a test can check.
 */
/** Change this with any change to the text. */
export const PRIVACY_UPDATED = "2026-12-24";
/** Public, and already where the project lives. */
export const PRIVACY_CONTACT = "https://github.com/Vedu-2011/wattch/issues";
export const VERCEL_PRIVACY = "https://vercel.com/legal/privacy-notice";
/** Every browser-storage key the site uses (Wall.tsx), named on the page. */
export const STORAGE_KEYS = Object.keys(AREAS).map((a) => `wattch-wall-seen-${a}`);

type Section = { id: string; title: string; points: readonly string[] };

export const PRIVACY_WORDS = {
  en: {
    title: "Wattch — privacy",
    desc: "What Wattch learns when you use the site or the Chrome extension, where it goes, and what stays on your device.",
    h1: "Privacy",
    lead: "Wattch has no accounts, ads, cookies or visitor-tracking tools, and no database of visitors. It never asks for your name, address or account number. Your usage numbers do travel in the page's link, and here is what that means.",
    updated: (d: string) => `Last updated ${d}. This covers the website and the Chrome extension.`,
    sections: [
      { id: "visit", title: "When you open a page", points: [
        "The site runs on Vercel, a hosting company. Each time you open a page, Vercel gets your internet (IP) address, the page's full address, the time and what kind of browser you use. Any web host gets these.",
        "I can see some of that in Vercel's records for a while. I use it only to keep the site working.",
      ] },
      { id: "usage", title: "When you type your usage", points: [
        "Your monthly kWh, the 12 months from your bill if you type them, your filters and the plans you open go into the page's address. That is how a link can show the same result again. It also means they can show up in Vercel's records.",
        "Wattch uses those numbers to work out your costs. It doesn't save them.",
        "Anyone you send the link to can see the numbers in it. If you post it, the app you post it in opens the link to make a preview picture.",
      ] },
      { id: "meter", title: "When you load a Smart Meter Texas file", points: [
        "Your browser reads the file. The file is never sent to Wattch.",
        "12 monthly totals are worked out from it. If the file has times of day, so is the share of each month's power you used in four parts of the day and week (like nights), which makes 48 percentages. All of it goes into the page's address, like the months you type.",
        "How a home uses power by time of day can hint at when people are home. Share that link only with people you trust.",
      ] },
      { id: "remind", title: "When you make a reminder", points: [
        "The date your plan ends, and the plan's name if there is one, are in the link that makes the calendar file. Wattch makes the file and doesn't keep a copy. There are no emails or texts.",
        "The calendar file on the switch checklist is made in your own browser.",
      ] },
      { id: "check", title: "When you check a label again", points: [
        "Wattch's server opens the power company's label for you. The company sees the server, not you.",
        "The answer is kept for about a minute so other people asking about the same plan get it too. It has nothing in it about who asked.",
      ] },
      { id: "ai", title: "Where AI is used", points: [
        "I use AI from Anthropic to read the plan labels before they go on the site, and a tool called Anakin to open some of the label pages. Both get plan labels only. Nothing about visitors goes to them.",
      ] },
      { id: "device", title: "What stays on your device", points: [
        `The plan list saves one small note in your browser for each area, so its opening animation plays only once. It is called ${STORAGE_KEYS[0]} or ${STORAGE_KEYS[1]}, it is never sent, and it goes away when you close the tab.`,
        "The site sets no cookies. Your browser's history keeps the links you opened, with the numbers in them.",
      ] },
      { id: "extension", title: "The Chrome extension", points: [
        "It runs only on powertochoose.org. It looks at the plan table on that page to match each plan, inside your browser.",
        "It saves one thing in your browser: your monthly kWh. It stays until you change it or remove the extension.",
        "It sends nothing by itself. When you click a plan's link to Wattch, that link carries the plan's number and your kWh, and opens this site.",
      ] },
      { id: "links", title: "Links to other sites", points: [
        "Power companies, Power to Choose, Smart Meter Texas and the other sites I link to have their own privacy rules. Signing up for a plan happens on the company's site, never here.",
      ] },
      { id: "young", title: "If you are under 18", points: [
        "You can use everything here without saying who you are. Choosing a power plan is a grown-up's job, so look at the results with a parent or guardian.",
      ] },
    ] as readonly Section[],
    vercelLink: "Vercel's own privacy page",
    askTitle: "To get something removed, or to ask me something",
    ask: [
      "I have no saved list of visitors, so there is nothing under your name for me to delete. To clear what is on your device, clear your browser history and remove the extension.",
      "Vercel's own rules say how long it keeps its records.",
    ],
    contactLead: "For anything else, write to me on",
    contact: "the project's public GitHub page",
    contactNote: "It needs a GitHub account, and anyone can read what you write there, so please leave out private details like your address or account number.",
  },
  es: {
    title: "Wattch — privacidad",
    desc: "Qué sabe Wattch cuando usas el sitio o la extensión de Chrome, a dónde va y qué se queda en tu dispositivo.",
    h1: "Privacidad",
    lead: "Wattch no tiene cuentas, anuncios, cookies ni herramientas para rastrear visitantes, y no tiene una base de datos de visitantes. Nunca te pide tu nombre, tu dirección ni tu número de cuenta. Tus números de consumo sí viajan en el enlace de la página, y aquí explico qué significa eso.",
    updated: (d: string) => `Última actualización: ${d}. Esto incluye el sitio web y la extensión de Chrome.`,
    sections: [
      { id: "visit", title: "Cuando abres una página", points: [
        "El sitio funciona en Vercel, una empresa de alojamiento web. Cada vez que abres una página, Vercel recibe tu dirección de internet (IP), la dirección completa de la página, la hora y qué tipo de navegador usas. Cualquier empresa de alojamiento recibe eso.",
        "Yo puedo ver una parte en los registros de Vercel por un tiempo. Solo la uso para que el sitio siga funcionando.",
      ] },
      { id: "usage", title: "Cuando escribes tu consumo", points: [
        "Tus kWh al mes, los 12 meses de tu factura si los escribes, tus filtros y los planes que abres van en la dirección de la página. Así un enlace puede mostrar el mismo resultado otra vez. También significa que pueden aparecer en los registros de Vercel.",
        "Wattch usa esos números para calcular tus costos. No los guarda.",
        "Cualquier persona a la que le mandes el enlace puede ver los números que lleva. Si lo publicas, la aplicación donde lo publicas abre el enlace para hacer una imagen de vista previa.",
      ] },
      { id: "meter", title: "Cuando cargas un archivo de Smart Meter Texas", points: [
        "Tu navegador lee el archivo. El archivo nunca se envía a Wattch.",
        "De él salen 12 totales mensuales. Si el archivo trae las horas, también sale qué parte de la luz de cada mes usaste en cuatro momentos del día y de la semana (como las noches), que son 48 porcentajes. Todo eso va en la dirección de la página, igual que los meses que escribes.",
        "La hora a la que una casa usa luz puede dar una idea de cuándo hay gente. Comparte ese enlace solo con personas de confianza.",
      ] },
      { id: "remind", title: "Cuando creas un recordatorio", points: [
        "La fecha en que termina tu plan, y el nombre del plan si lo hay, van en el enlace que crea el archivo de calendario. Wattch crea el archivo y no guarda copia. No hay correos ni mensajes de texto.",
        "El archivo de calendario de la lista para cambiarte se crea en tu propio navegador.",
      ] },
      { id: "check", title: "Cuando revisas una etiqueta otra vez", points: [
        "El servidor de Wattch abre por ti la etiqueta de la compañía de luz. La compañía ve al servidor, no a ti.",
        "La respuesta se guarda más o menos un minuto para que también les sirva a otras personas que pregunten por el mismo plan. No dice nada de quién preguntó.",
      ] },
      { id: "ai", title: "Dónde se usa la IA", points: [
        "Uso la IA de Anthropic para leer las etiquetas de los planes antes de ponerlas en el sitio, y una herramienta llamada Anakin para abrir algunas de esas páginas. Las dos reciben solo etiquetas de planes. No les llega nada de los visitantes.",
      ] },
      { id: "device", title: "Qué se queda en tu dispositivo", points: [
        `La lista de planes guarda una nota pequeña en tu navegador por cada zona, para que su animación de entrada salga solo una vez. Se llama ${STORAGE_KEYS[0]} o ${STORAGE_KEYS[1]}, nunca se envía y se borra cuando cierras la pestaña.`,
        "El sitio no pone cookies. El historial de tu navegador guarda los enlaces que abriste, con los números que llevan.",
      ] },
      { id: "extension", title: "La extensión de Chrome", points: [
        "Solo funciona en powertochoose.org. Mira la tabla de planes de esa página para reconocer cada plan, dentro de tu navegador.",
        "Guarda una sola cosa en tu navegador: tus kWh al mes. Se queda ahí hasta que la cambies o quites la extensión.",
        "No envía nada por su cuenta. Cuando haces clic en el enlace de un plan hacia Wattch, ese enlace lleva el número del plan y tus kWh, y abre este sitio.",
      ] },
      { id: "links", title: "Enlaces a otros sitios", points: [
        "Las compañías de luz, Power to Choose, Smart Meter Texas y los otros sitios que enlazo tienen sus propias reglas de privacidad. Un plan se contrata en el sitio de la compañía, nunca aquí.",
      ] },
      { id: "young", title: "Si tienes menos de 18 años", points: [
        "Puedes usar todo sin decir quién eres. Escoger un plan de luz le toca a un adulto, así que mira los resultados con tu mamá, tu papá o tu tutor.",
      ] },
    ] as readonly Section[],
    vercelLink: "La página de privacidad de Vercel (en inglés)",
    askTitle: "Para borrar algo o preguntarme algo",
    ask: [
      "No tengo una lista guardada de visitantes, así que no hay nada con tu nombre que yo pueda borrar. Para borrar lo que está en tu dispositivo, borra el historial de tu navegador y quita la extensión.",
      "Las reglas de Vercel dicen cuánto tiempo guarda sus registros.",
    ],
    contactLead: "Para cualquier otra cosa, escríbeme en",
    contact: "la página pública del proyecto en GitHub",
    contactNote: "Necesitas una cuenta de GitHub, y cualquiera puede leer lo que escribas ahí, así que no pongas datos privados como tu dirección o tu número de cuenta.",
  },
} as const;
