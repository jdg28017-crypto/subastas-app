"use strict";
const CLAVE = "subastas_estado_v1";
const $ = (s) => document.querySelector(s);
let datos = [], vista = "todas", desdeLista = false;

// Estado del usuario (interesante / seguimiento / descartada + notas): solo en este dispositivo.
function leer() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}"); } catch { return {}; } }
function guardar(e) { try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch {} }
let usuario = leer();
const est = (id) => usuario[id] || {};
function poner(id, cambios) { usuario[id] = Object.assign({}, usuario[id], cambios); guardar(usuario); }

const num = (x, d = 0) => Number(x).toLocaleString("es-ES", { maximumFractionDigits: d, useGrouping: "always" });
const eur = (x) => (x ? num(x) + " €" : "—");
const TIPO = { vivienda: "vivienda", rustica: "finca rústica", solar: "solar", edificio: "edificio o inmueble" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const zona = (p) => String(p || "").split("_").map(mayus).join(" ");

const DIA = 864e5;
const esNueva = (s) => s.visto && Date.now() - new Date(s.visto) < 3 * DIA;
function restante(s) {
  if (s.estado === "suspendida") return { txt: "suspendida", urg: false, cerrada: true };
  if (s.estado === "finalizada") return { txt: "finalizada", urg: false, cerrada: true };
  if (!s.fin) return { txt: "sin fecha de cierre", urg: false, cerrada: false };
  const ms = new Date(s.fin) - new Date();
  if (ms < 0) return { txt: "cerrada", urg: false, cerrada: true };
  const h = ms / 36e5, d = Math.floor(h / 24);
  return { txt: d >= 2 ? `cierra en ${d} días` : h >= 1 ? `cierra en ${Math.floor(h)} h` : "cierra en menos de 1 h", urg: h < 72, cerrada: false };
}
const fecha = (f) => (f ? new Date(f).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "sin fecha");

// En qué pestaña sale. Los filtros de zona y puntuación mandan en todas.
function enVista(s, v) {
  const e = est(s.id).estado;
  if (v === "descartadas") return e === "descartada";
  if (e === "descartada") return false;
  if (v === "interesantes") return e === "interesante";
  if (v === "seguimiento") return e === "seguimiento";
  return !restante(s).cerrada && (v !== "nuevas" || esNueva(s));
}
function pasaFiltros(s) {
  const p = $("#f-perfil").value, m = $("#f-sem").value;
  return (!p || s.perfil === p) && (m !== "verde" || s.semaforo === "verde") && (m !== "ambar" || s.semaforo !== "rojo");
}

const VACIO = {
  todas: "No hay ninguna subasta abierta con estos filtros.", nuevas: "Ninguna nueva en los últimos 3 días con estos filtros.",
  interesantes: "Aún no has marcado ninguna como interesante.", seguimiento: "No sigues ninguna subasta.", descartadas: "No has descartado ninguna.",
};
function pintar() {
  const o = $("#f-orden").value, filtradas = datos.filter(pasaFiltros);
  document.querySelectorAll("#tabs button").forEach((b) => {
    const n = filtradas.filter((s) => enVista(s, b.dataset.v)).length;
    b.dataset.t = b.dataset.t || b.textContent;
    b.innerHTML = esc(b.dataset.t) + (n ? ` <small>${n}</small>` : "");
    b.classList.toggle("on", b.dataset.v === vista);
    b.setAttribute("aria-pressed", b.dataset.v === vista);
  });
  const l = filtradas.filter((s) => enVista(s, vista)).sort((a, b) =>
    o === "fin" ? (a.fin || "9").localeCompare(b.fin || "9") : o === "valor" ? (a.valor || 1e12) - (b.valor || 1e12) : b.score - a.score);
  $("#lista").innerHTML = l.length ? l.map(tarjeta).join("") : `<p class="vacio">${VACIO[vista]}</p>`;
  document.querySelectorAll(".card").forEach((c) => (c.onclick = () => { desdeLista = true; location.hash = encodeURIComponent(c.dataset.id); }));
}

// Dominio, ocupación y cargas: lo que declara la ficha del portal; «no consta» si no lo dice.
const SIT = [["dominio", "Dominio"], ["ocupacion", "Ocupación"], ["cargas", "Cargas"]], SIGNO = { ok: "✓", mal: "✕", duda: "?" };
const situacion = (s) => `<span class="sit">${SIT.map(([k, t]) => { const x = s.situacion[k]; return `<span class="${x.nivel}"><i aria-hidden="true">${SIGNO[x.nivel]}</i><span>${t}: ${esc(x.txt)}</span></span>`; }).join("")}</span>`;

function tarjeta(s) {
  const u = est(s.id), r = restante(s);
  const extra = [s.m2 ? num(s.m2) + " m²" : "", s.anio || "", s.km_costa != null ? num(s.km_costa, 1) + " km del mar" : "", s.min_coche ? num(s.min_coche) + " min en coche" : ""].filter(Boolean).join(" · ");
  return `<button class="card ${s.semaforo}" data-id="${esc(s.id)}">
    <span class="fila"><span class="tit">${esc(s.municipio)} · ${esc(TIPO[s.tipo_bien] || s.tipo_bien)}</span><span class="score ${s.semaforo}">${s.score}</span></span>
    <span class="mut dos">${esc(s.titulo)}</span>
    ${extra ? `<span class="mut">${esc(extra)}</span>` : ""}
    ${situacion(s)}
    <span class="fila pie"><span class="precio">${eur(s.valor)}</span><span class="mut">${r.txt}</span></span>
    <span class="pills">${esNueva(s) ? '<span class="pill nueva">nueva</span>' : ""}${r.urg ? '<span class="pill urg">cierra pronto</span>' : ""}${s.con_pujas ? '<span class="pill puj">con pujas</span>' : ""}${u.estado ? `<span class="pill">${esc(u.estado)}</span>` : ""}</span></button>`;
}

const CASILLAS = [["notaSimple", "Nota simple pedida"], ["edicto", "Edicto leído completo"], ["visita", "Visitada o vista por fuera / Street View"],
  ["ocupacion", "Ocupación comprobada"], ["planeamiento", "Planeamiento y uso del suelo mirados en el ayuntamiento"],
  ["costes", "Calculados impuestos y gastos (ITP, registro, reforma)"], ["deposito", "Depósito consignado"]];
const ESTADOS = [["interesante", "⭐ Interesante"], ["seguimiento", "👁 Seguimiento"], ["descartada", "🗑 Descartar"]];

function botones(u) {
  return ESTADOS.map(([k, t]) => `<button class="b ${u.estado === k ? "on" : ""}" data-e="${k}" aria-pressed="${u.estado === k}">${k === "descartada" && u.estado === k ? "↩ Recuperar" : t}</button>`).join("");
}
function bloqueIA(a) {
  if (!a) return "";
  const l = [a.explicacion, a.cargas_resumen ? "Cargas: " + a.cargas_resumen : "", ...(Array.isArray(a.riesgos) ? a.riesgos : [])].filter(Boolean);
  return `<h3>Lectura automática del texto (IA)</h3><ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p class="mut">${esc(a.aviso || "")}</p>`;
}

function abrir(id) {
  const s = datos.find((x) => x.id === id), hoja = $("#hoja");
  if (!s) { cerrar(); return; }
  const u = est(id), r = restante(s);
  const fila = (t, v) => (v ? `<tr><td>${t}</td><td>${v}</td></tr>` : "");
  const enlace = (h, t, c = "") => (h ? `<a class="b ${c}" href="${esc(h)}" target="_blank" rel="noopener">${t}</a>` : "");
  const dto = s.tasacion && s.valor && s.tasacion > s.valor ? Math.round((1 - s.valor / s.tasacion) * 100) : 0;
  const cifra = (t, v) => `<div><span>${t}</span><b>${v}</b></div>`;
  hoja.innerHTML = `<div><div class="cerrar"><button class="b" id="x">← Volver</button></div>
  <h2><span class="score ${s.semaforo}">${s.score}</span> ${esc(s.municipio)} (${esc(s.provincia)})</h2>
  <p>${esc(s.titulo)}</p>
  <div id="estados">${botones(u)}</div>
  <div class="cifras">${cifra("Valor de subasta", eur(s.valor))}${cifra("Tasación", eur(s.tasacion) + (dto ? ` <small class="mut">(−${dto} %)</small>` : ""))}${cifra("Depósito", eur(s.deposito))}${s.m2 && s.valor ? cifra("Valor por m²", num(s.valor / s.m2) + " €/m²") : ""}</div>
  <h3>Qué se subasta y en qué estado</h3>${situacion(s)}
  <p class="mut">Según la ficha del portal. Confírmalo con el edicto y la nota simple.</p>
  ${s.banderas.length ? `<div class="ojo"><h3>⚠️ Ojo</h3><ul>${s.banderas.map((b) => `<li>${esc(b.texto)}</li>`).join("")}</ul></div>` : ""}
  <table class="datos">
    ${fila("Cierre", `${fecha(s.fin)} (${r.txt})`)}
    ${fila("Pujas", s.con_pujas === 1 ? "ha recibido pujas (el importe exige sesión en el portal)" : s.con_pujas === 0 ? "ninguna en la última lectura" : "sin dato")}
    ${fila("Cargas (texto)", s.cargas ? esc(s.cargas) : "no figuran en la parte pública del portal")}
    ${fila("Posesión (texto)", esc(s.posesion_texto || "no consta") + (s.visitable === 0 ? " · no visitable" : s.visitable === 1 ? " · visitable" : ""))}
    ${fila("Vivienda habitual", s.vivienda_habitual === 1 ? "sí, del deudor" : s.vivienda_habitual === 0 ? "no" : "")}
    ${fila("Procedimiento", [s.procedimiento, s.autoridad].filter(Boolean).map(esc).join(" · "))}
    ${fila("Superficie y año", s.m2 ? num(s.m2) + " m² construidos" + (s.anio ? " · " + s.anio : "") : "")}
    ${fila("Costa", s.km_costa != null ? num(s.km_costa, 1) + " km" : "")}
    ${fila("Desde Madrid", s.min_coche ? num(s.min_coche) + " min en coche" : "")}
    ${fila("Registro", esc(s.inscripcion))}
    ${fila("Identificador", esc(s.id.replace(/^F\d+:/, "")))}
  </table>
  ${s.ortofoto ? `<img src="${esc(s.ortofoto)}" alt="Vista aérea de la parcela" loading="lazy"><p class="mut">Vista aérea del PNOA (IGN), centrada en la referencia catastral.</p>` : ""}
  <p>${enlace(s.url, "Abrir la subasta", "pri")}${enlace(s.catastro, "🗺 Catastro")}${s.lat ? enlace(`https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}`, "📍 Mapa") + enlace(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${s.lat},${s.lon}`, "🚶 Street View") : ""}</p>
  ${s.descripcion ? `<h3>Descripción</h3><p class="mut">${esc(s.descripcion)}${s.descripcion.length >= 700 ? "…" : ""}</p>` : ""}
  ${bloqueIA(s.ia)}
  <h3>Por qué ${s.score} puntos</h3>
  <table class="pts">${s.desglose.map((d) => `<tr class="${d.puntos ? "" : "cero"}"><td>${d.puntos > 0 ? "+" : ""}${num(d.puntos, 1)}</td><td>${esc(mayus(d.factor.replace(/_/g, " ")))}: ${esc(d.nota)}</td></tr>`).join("")}</table>
  <h3>Mis notas y comprobaciones</h3>
  ${CASILLAS.map(([k, t]) => `<label class="c"><input type="checkbox" data-c="${k}" ${u[k] ? "checked" : ""}> ${t}</label>`).join("")}
  <label>Cargas (míralas en el portal con tu sesión)<input data-c="cargas" value="${esc(u.cargas)}"></label>
  <label>Puja actual<input data-c="puja" value="${esc(u.puja)}" inputmode="decimal"></label>
  <label>Notas<textarea data-c="nota" rows="4">${esc(u.nota)}</textarea></label>
  <p class="aviso">Informa, no recomienda. Las cargas anteriores se mantienen tras la adjudicación; la ocupación es el riesgo más habitual.
  Para pujar hace falta registrarse en el portal (certificado o Cl@ve) y consignar el depósito: la puja la haces tú allí.</p></div>`;
  hoja.hidden = false; hoja.scrollTop = 0; document.body.classList.add("ficha");
  $("#x").onclick = () => { if (desdeLista) history.back(); else location.hash = ""; };
  const img = hoja.querySelector("img");
  if (img) img.onerror = () => { img.nextElementSibling.remove(); img.remove(); };
  $("#estados").onclick = (e) => {
    const k = e.target.closest("[data-e]")?.dataset.e;
    if (!k) return;
    poner(id, { estado: est(id).estado === k ? "" : k });
    $("#estados").innerHTML = botones(est(id));
  };
  // «input» y no «change»: lo escrito se guarda aunque se cierre la app sin salir del campo
  hoja.querySelectorAll("[data-c]").forEach((c) => (c.oninput = () => poner(id, { [c.dataset.c]: c.type === "checkbox" ? c.checked : c.value })));
}
function cerrar() { $("#hoja").hidden = true; $("#hoja").innerHTML = ""; document.body.classList.remove("ficha"); pintar(); }

// La ficha abierta va en la dirección: el botón «atrás» del móvil vuelve a la lista en vez de salir de la app.
function rutear() {
  let id = "";
  try { id = decodeURIComponent(location.hash.slice(1)); } catch {}
  if (id) abrir(id); else cerrar();
}

async function iniciar() {
  try {
    const r = await fetch("data.json?" + Date.now());
    const j = await r.json(), g = new Date(j.generado), u = j.umbrales || { verde: 65, ambar: 45 };
    datos = j.subastas;
    const viejo = Date.now() - g > 2 * DIA;
    $("#generado").textContent = (viejo ? "⚠️ sin actualizar desde " : "actualizado ") + g.toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    $("#generado").classList.toggle("viejo", viejo);
    $("#leyenda").textContent = `Puntuación de 0 a 100: verde desde ${u.verde}, ámbar desde ${u.ambar}.`;
  } catch { $("#lista").innerHTML = '<p class="vacio">No se pueden cargar los datos. Reintenta con conexión.</p>'; return; }
  const perfiles = [...new Set(datos.map((s) => s.perfil))].sort();
  $("#f-perfil").innerHTML += perfiles.map((p) => `<option value="${esc(p)}">${esc(zona(p))}</option>`).join("");
  document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => { vista = b.dataset.v; pintar(); }));
  ["#f-perfil", "#f-sem", "#f-orden"].forEach((s) => ($(s).onchange = pintar));
  window.addEventListener("hashchange", rutear);
  rutear();
}
iniciar();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
