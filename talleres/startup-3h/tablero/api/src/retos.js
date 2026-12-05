// Retos bonus: desafíos extra que el facilitador asigna a los equipos que van rápido.
// A diferencia de las cartas de caos (un obstáculo al azar), un reto es constructivo y se elige a mano.
// El equipo ve el objetivo y los pasos en su panel; el facilitador ve además las notas docente.

const retos = [
  {
    id: "una-sola-nube",
    emoji: "🧩",
    titulo: "Una sola nube: API y front en Vercel",
    nivel: "Avanzado",
    duracion: "20–30 min",
    objetivo:
      "Simplifiquen la arquitectura: eliminen Render y dejen la API y el frontend juntos en Vercel. Pasan de tres proveedores a dos (Vercel y Supabase).",
    porque:
      "Menos piezas que vigilar, un solo despliegue y adiós a CORS (la API y la página comparten dominio). Pero van a toparse con los límites de serverless: ese es el aprendizaje.",
    pasos: [
      {
        titulo: "Entiendan el cambio",
        detalle:
          "Hoy su API es un servidor siempre encendido en Render. Va a volverse una función serverless: un trozo de código que Vercel despierta con cada petición y luego apaga.",
      },
      {
        titulo: "Creen la función serverless",
        detalle:
          "En el proyecto del front en Vercel, creen una carpeta api/ y dentro una función que atienda todas las rutas de su API. Vercel ejecuta como función todo archivo dentro de api/.",
      },
      {
        titulo: "Cambien al Transaction pooler de Supabase",
        detalle:
          "En Supabase → Connect → Transaction pooler (puerto 6543). Serverless abre y cierra muchas conexiones cortas, así que este pooler es el indicado, no el Session pooler de la Misión 1. Pongan esa cadena como DATABASE_URL en Vercel (Settings → Environment Variables).",
      },
      {
        titulo: "Llamen a la API desde el mismo sitio",
        detalle:
          "Como ahora el front y la API comparten dominio, cambien las llamadas de API_URL + \"/api/...\" a solo \"/api/...\". Borren la variable API_URL: ya no hace falta.",
      },
      {
        titulo: "Quiten CORS",
        detalle:
          "Ya no hay dos orígenes distintos. Borren la variable CORS_ORIGIN y el middleware de CORS de la API. Si quitarlo no rompe nada, acaban de demostrar para qué servía (y para qué no).",
      },
      {
        titulo: "Apaguen Render y limpien el pipeline",
        detalle:
          "Suspendan o borren el servicio de Render. En GitHub Actions, quiten el paso que desplegaba a Render; las pruebas siguen corriendo igual.",
      },
      {
        titulo: "Prueben y midan",
        detalle:
          "Abran su app en Vercel, guarden un registro y véanlo llegar a Supabase. Fíjense en la primera petición: ahora el arranque en frío también le toca a la API.",
      },
    ],
    listoCuando:
      "La app funciona completa desde un solo dominio de Vercel, sin Render, y un registro nuevo llega a Supabase.",
    notasDocente:
      "La clave técnica es el Transaction pooler (6543) y crear el pool de conexiones FUERA del handler, para reusarlo en invocaciones tibias; con el Session pooler se agotan las conexiones. Límite de ~10 s por invocación en el plan free de Vercel (para esta app sobra). El arranque en frío ahora también afecta a la API. Trade-off real: ganan simplicidad, pierden portabilidad (quedan más atados a Vercel). Cierre ideal: que escriban un ADR-006 con esa decisión. Gotcha de monorepo: la función en Vercel necesita las dependencias (express, pg) y acceso al código de la API; lo más simple es una función catch-all que importe la app de Express, con un vercel.json que reescriba /api/* hacia ella.",
  },
];

const porId = new Map(retos.map((r) => [r.id, r]));

// Lo que ve un equipo (sin las notas docente)
const publico = (r) => {
  const { notasDocente, ...resto } = r;
  return resto;
};

module.exports = { retos, porId, publico };
