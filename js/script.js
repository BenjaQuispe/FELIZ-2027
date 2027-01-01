(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const tarjeta = $("tarjeta"), audio = $("audio"), btnMusica = $("btnMusica");
  const aviso = $("aviso");
  const reducido = matchMedia("(prefers-reduced-motion: reduce)");

  /* ================= FUEGOS ARTIFICIALES ================= */
  const Fuegos = (() => {
    const canvas = $("fuegos"), ctx = canvas.getContext("2d");
    // cada: ms entre lanzamientos · n: partículas · v: fuerza · s: tamaño · polvo: destellos
    const NIVELES = {
      bajo:  { cada: 550, n: 90,  v: 4.6, s: 1.35, polvo: 60, rafaga: 1 },
      medio: { cada: 320, n: 140, v: 6.4, s: 1.6,  polvo: 80, rafaga: 2 },
      alto:  { cada: 170, n: 200, v: 8.5, s: 1.9,  polvo: 90, rafaga: 4 },
    };
    const COLORES = ["#ffd77a", "#fff3cf", "#f0a93c", "#ff7a6b", "#7fd4ff", "#c79bff", "#8dffb0"];
    const sprites = COLORES.map((c) => {
      const s = document.createElement("canvas"); s.width = s.height = 32;
      const g = s.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, "#fff"); r.addColorStop(.2, c); r.addColorStop(.45, c + "66"); r.addColorStop(1, c + "00");
      g.fillStyle = r; g.fillRect(0, 0, 32, 32); return s;
    });

    let W = 0, H = 0, escala = 1, max = 1500;
    let actual = { ...NIVELES.bajo }, meta = NIVELES.bajo, lectura = false;
    let cohetes = [], chispas = [], polvo = [], espera = 500, previo = 0;
    const azar = (a, b) => a + Math.random() * (b - a);

    let forzado = false;
    const suave = () => reducido.matches && !forzado;

    function ajustar() {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      escala = Math.max(.55, Math.min(1.5, Math.min(W, H) / 650));
      max = W < 700 ? 1600 : 3200;
      polvo = Array.from({ length: 90 }, () => ({
        x: azar(0, W), y: azar(0, H), r: azar(3, 9), fase: azar(0, 6.3), v: azar(.05, .25),
      }));
    }

    function dibujar(x, y, tam, color, alfa) {
      ctx.globalAlpha = Math.max(0, Math.min(1, alfa));
      ctx.drawImage(sprites[color], x - tam / 2, y - tam / 2, tam, tam);
    }

    // Zonas en pantalla de lectura. x, y van de 0 a 1 (y: 0 = arriba, 1 = abajo).
    // peso: qué tan seguido salen ahí.
    const ZONAS = [
      { peso: 30, x: [.04, .22], y: [.1, .85] },  // izquierda
      { peso: 30, x: [.78, .96], y: [.1, .85] },  // derecha
      { peso: 30, x: [.25, .75], y: [.68, .92] }, // medio, parte baja
      { peso: 10, x: [.3, .7],   y: [.1, .3] },   // medio, parte alta
    ];

    function elegirZona() {
      let r = Math.random() * ZONAS.reduce((s, z) => s + z.peso, 0);
      return ZONAS.find((z) => (r -= z.peso) < 0) || ZONAS[0];
    }

    function lanzar() {
      let x = azar(.1, .9) * W, y = azar(.1, .45) * H;
      if (lectura) {
        const zona = elegirZona();
        x = azar(...zona.x) * W;
        y = azar(...zona.y) * H;
      }
      const t = 45; // cuadros de subida
      cohetes.push({
        x, y: H + 5, vx: azar(-.4, .4), vy: (y - H) / t, t,
        color: Math.random() < .55 ? Math.floor(azar(0, 3)) : Math.floor(azar(0, COLORES.length)),
      });
    }

    function explotar(c) {
      const tipo = ["peonia", "peonia", "anillo", "sauce", "crepitar", "doble"][Math.floor(azar(0, 6))];
      const n = Math.round(actual.n * (W < 700 ? .65 : 1));
      const otro = Math.floor(azar(0, COLORES.length));
      for (let i = 0; i < n && chispas.length < max; i++) {
        const a = (i / n) * Math.PI * 2 + azar(-.05, .05);
        let f = actual.v * escala * (tipo === "anillo" ? 1 : Math.sqrt(Math.random()) * 1.1);
        const interior = tipo === "doble" && i % 3 === 0;
        if (interior) f *= .45;
        const sauce = tipo === "sauce";
        chispas.push({
          x: c.x, y: c.y, vx: Math.cos(a) * f, vy: Math.sin(a) * f,
          g: sauce ? .045 : .035, roce: sauce ? .955 : .965,
          vida: 1, gasto: sauce ? azar(.006, .009) : azar(.01, .018),
          color: sauce ? 0 : interior ? otro : c.color,
          tam: azar(5, 10) * actual.s * escala, titila: tipo === "crepitar",
        });
      }
      dibujar(c.x, c.y, 130 * actual.s * escala, c.color, .7); // fogonazo
    }

    function cuadro(ahora) {
      requestAnimationFrame(cuadro);
      const dt = Math.min(3, (ahora - previo) / 16.67 || 1) * 1.5; previo = ahora;

      // La intensidad cambia de forma progresiva hacia el nivel pedido.
      const k = 1 - Math.pow(.985, dt);
      for (const p in actual) actual[p] += ((suave() ? NIVELES.bajo : meta)[p] - actual[p]) * k;

      // Desvanece lo anterior (estelas) sin tapar la imagen de fondo.
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(.76, dt)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      espera -= dt * 16.67;
      if (espera <= 0) {
        for (let i = 0; i < Math.round(actual.rafaga); i++) lanzar();
        espera = actual.cada * azar(.7, 1.3);
      }

      for (let i = 0; i < actual.polvo && i < polvo.length; i++) {
        const p = polvo[i];
        p.y -= p.v * dt; p.fase += .03 * dt;
        if (p.y < -10) { p.y = H + 10; p.x = azar(0, W); }
        dibujar(p.x, p.y, p.r, i % 3, .25 + .35 * Math.sin(p.fase));
      }

      cohetes = cohetes.filter((c) => {
        c.x += c.vx * dt; c.y += c.vy * dt; c.t -= dt;
        dibujar(c.x, c.y, 9 * escala, c.color, 1);
        if (c.t > 0) return true;
        explotar(c); return false;
      });

      chispas = chispas.filter((s) => {
        const roce = Math.pow(s.roce, dt);
        s.vx *= roce; s.vy = s.vy * roce + s.g * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.vida -= s.gasto * dt;
        if (s.vida <= 0) return false;
        const brillo = s.titila && s.vida < .6 && Math.random() < .5 ? .1 : s.vida * 1.3;
        dibujar(s.x, s.y, s.tam * (.4 + s.vida * .6), s.color, brillo);
        return true;
      });
    }

    addEventListener("resize", ajustar);
    reducido.addEventListener("change", ajustar);
    ajustar();
    requestAnimationFrame(cuadro);

    return {
      nivel(n) { meta = NIVELES[n]; },
      modoLectura(v) { lectura = v; },
      activar() { forzado = true; },
      estallar(cantidad) { if (!suave()) for (let i = 0; i < cantidad; i++) setTimeout(lanzar, i * 130); },
    };
  })();

  const btnEfectos = $("btnEfectos");
  btnEfectos.hidden = false;
  btnEfectos.textContent = "🎆 ¡Más fuegos!";
  btnEfectos.addEventListener("click", () => {
    Fuegos.activar(); Fuegos.nivel("alto"); Fuegos.estallar(12); destello();
    despues(4000, () => Fuegos.nivel("medio"));
  });

  /* ================= ETAPAS ================= */
  let turno = 0, relojes = [];
  const despues = (ms, fn) => relojes.push(setTimeout(fn, ms));
  const limpiar = () => { relojes.forEach(clearTimeout); relojes = []; };

  function mostrar(id) {
    tarjeta.dataset.etapa = id;
    document.querySelectorAll(".etapa").forEach((s) => {
      const si = s.id === id;
      s.classList.toggle("activa", si);
      s.inert = !si;
    });
  }

  function destello() {
    const d = $("destello");
    d.classList.remove("activo"); void d.offsetWidth; d.classList.add("activo");
  }

  /* ================= MÚSICA ================= */
  function avisar(texto) {
    aviso.textContent = texto;
    if (texto) setTimeout(() => { if (aviso.textContent === texto) aviso.textContent = ""; }, 6000);
  }
  function pintarBoton() { btnMusica.textContent = audio.paused ? "▶ Reanudar música" : "❚❚ Pausar música"; }
  function fallaAudio() { btnMusica.hidden = true; avisar("No se pudo cargar la música, pero tu sorpresa continúa."); }
  function reproducir() {
    if (audio.error) return fallaAudio();
    btnMusica.hidden = false;
    audio.volume = .7;
    audio.play().catch(() => { if (audio.error) fallaAudio(); else pintarBoton(); });
  }
  audio.addEventListener("play", pintarBoton);
  audio.addEventListener("pause", pintarBoton);
  audio.addEventListener("error", () => { if (tarjeta.dataset.etapa !== "bienvenida") fallaAudio(); });
  btnMusica.addEventListener("click", () => (audio.paused ? reproducir() : audio.pause()));

  /* ================= FLUJO ================= */
  let datos = null;
  async function cargar() {
    if (datos) return datos;
    const r = await fetch("data/mensaje.json", { cache: "no-cache" });
    if (!r.ok) throw new Error(`No se pudo cargar data/mensaje.json (${r.status})`);
    datos = await r.json();
    $("saludo").textContent = datos.saludo;
    $("textoMensaje").replaceChildren(...datos.parrafos.map((t) => {
      const p = document.createElement("p"); p.className = "parrafo"; p.textContent = t; return p;
    }));
    return datos;
  }

  function celebrar(cantidad) {
    destello(); Fuegos.nivel("alto"); Fuegos.estallar(cantidad);
  }

  $("btnComenzar").addEventListener("click", async () => {
    limpiar(); reproducir();
    const miTurno = ++turno;
    mostrar("transicion");
    Fuegos.modoLectura(false); celebrar(14);
    try {
      const { ajustes } = await cargar();
      if (miTurno === turno) despues(ajustes.transicion_ms, () => mostrarCarta(ajustes));
    } catch (err) {
      console.error(err);
      mostrar("bienvenida");
      avisar("No pudimos cargar el mensaje. Inténtalo otra vez.");
    }
  });

  // Cada palabra va en su propio span para poder revelar línea por línea.
  function envolver(el) {
    el.replaceChildren(...el.textContent.split(/(\s+)/).map((t) => {
      if (!t.trim()) return document.createTextNode(t);
      const s = document.createElement("span"); s.className = "palabra"; s.textContent = t; return s;
    }));
  }

  // Agrupa las palabras según la línea que ocupan en esta pantalla.
  function lineas(el) {
    const grupos = [];
    let arriba = -Infinity;
    for (const s of el.querySelectorAll(".palabra")) {
      if (s.offsetTop - arriba > s.offsetHeight / 2) { grupos.push([]); arriba = s.offsetTop; }
      grupos[grupos.length - 1].push(s);
    }
    return grupos;
  }

  async function mostrarCarta(ajustes) {
    const miTurno = turno;
    const parrafos = [...$("textoMensaje").children];
    parrafos.forEach(envolver);
    await document.fonts.ready; // medir las líneas con la letra definitiva
    if (miTurno !== turno) return;
    $("carta").scrollTop = 0;
    Fuegos.modoLectura(true);
    mostrar("mensaje");
    $("saludo").focus({ preventScroll: true });

    let espera = ajustes.primera_pausa_ms;
    for (const parrafo of parrafos) {
      despues(espera, () => celebrar(8));
      for (const linea of lineas(parrafo)) {
        // La animación por JS se ve suave aunque el equipo tenga animaciones reducidas.
        linea.forEach((s, i) => s.animate([
          { opacity: 0, transform: "translateY(14px)", filter: "blur(8px)", textShadow: "0 0 18px #ffd77a" },
          { opacity: 1, filter: "blur(0)", textShadow: "0 0 16px #ffd77a", offset: .6 },
          { opacity: 1, transform: "none", filter: "blur(0)", textShadow: "0 0 0 transparent" },
        ], { duration: ajustes.duracion_linea_ms, delay: espera + i * ajustes.pausa_entre_palabras_ms,
             easing: "ease-out", fill: "forwards" }));
        despues(espera, () => linea[0].scrollIntoView({ behavior: "smooth", block: "nearest" }));
        espera += ajustes.pausa_entre_lineas_ms;
      }
      espera += ajustes.pausa_entre_parrafos_ms;
    }
    despues(espera, () => celebrar(12)); // cierre
  }

  $("btnReiniciar").addEventListener("click", () => {
    turno++; limpiar();
    audio.pause(); audio.currentTime = 0;
    btnMusica.hidden = true; aviso.textContent = "";
    Fuegos.modoLectura(false); Fuegos.nivel("bajo");
    mostrar("bienvenida");
    $("btnComenzar").focus({ preventScroll: true });
  });

  cargar().catch((e) => console.error(e));
})();