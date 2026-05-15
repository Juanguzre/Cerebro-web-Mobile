const endpoints = {
  torneos: "/api/admin/torneos",
};
const TOURNAMENT_TIME_ZONE = "America/Bogota";
const SYSTEM_DATE_FORMATTER = new Intl.DateTimeFormat("es-CO", {
  timeZone: TOURNAMENT_TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

let torneoId = "";
let isCreateMode = false;
let currentTorneo = null;
let baseConfigForMerge = {};
let managedConfigKeys = new Set();
let initialAdvancedConfigText = "{}";
let originalFechaInicioRaw = "";
let originalFechaFinRaw = "";
let fechaInicioDirty = false;
let fechaFinDirty = false;

const TOURNAMENT_TYPE_SERIE = "SERIE";
const TOURNAMENT_TYPE_PVP = "PVP";
const PVP_DIFFICULTY_LABEL_BY_KEY = {
  "muy-facil": "Principiante",
  facil: "Iniciado",
  medio: "Intermedio",
  dificil: "Avanzado",
  experto: "Experto",
  maestro: "Profesional",
};
const SERIE_CONFIG_KEYS = [
  "serieVersion",
  "dificultad",
  "numeroTableros",
  "duracionMaximaMin",
];
const PVP_CONFIG_KEYS = ["bracketMode", "bracketSize", "difficultyKey"];

function byId(id) {
  return document.getElementById(id);
}

function setStatus(message) {
  const el = byId("detailStatus");
  if (el) el.textContent = message;
}

async function getJson(url, options = {}) {
  return window.AdminAuth.fetchJson(url, options);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeDateInput(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const withTimeSeparator = raw.includes(" ") ? raw.replace(" ", "T") : raw;
  const withExpandedTimezone = withTimeSeparator.replace(
    /([+-]\d{2})(\d{2})$/,
    "$1:$2",
  );
  return withExpandedTimezone.replace(/\.(\d{3})\d+/, ".$1");
}

function parseSystemDateValue(value) {
  const normalized = normalizeDateInput(value);
  if (!normalized) return null;

  const hasExplicitTimezone = /(?:[zZ]|[+-]\d{2}:\d{2})$/.test(normalized);
  const isoWithoutZonePattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
  const candidate =
    !hasExplicitTimezone && isoWithoutZonePattern.test(normalized)
      ? `${normalized}Z`
      : normalized;

  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function formatSystemDate(value) {
  const raw = String(value || "").trim();
  if (!raw) return "Sin definir";
  const parsed = parseSystemDateValue(raw);
  if (!parsed) return raw.replace("T", " ");
  return SYSTEM_DATE_FORMATTER.format(parsed);
}

function formatElapsedSeconds(value) {
  const totalSeconds = Number(value);
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "-";

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function getBracketStatusLabel(value) {
  const status = String(value || "").trim().toUpperCase();
  if (status === "LISTO") return "Listo";
  if (status === "FINALIZADO") return "Finalizado";
  if (status === "PENDIENTE") return "Pendiente";
  return status || "Sin estado";
}

function getBracketStatusTone(value) {
  const status = String(value || "").trim().toUpperCase();
  if (status === "LISTO") return "ok";
  if (status === "FINALIZADO") return "warning";
  return "outline";
}

function getBracketChampionMatch(rounds) {
  const finalRound = Array.isArray(rounds) && rounds.length ? rounds[rounds.length - 1] : null;
  const matches = Array.isArray(finalRound?.matches) ? finalRound.matches : [];
  return matches.find((match) => String(match?.winner?.userId || "").trim()) || null;
}

function formatNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : "0";
}

function getDisplayName(row) {
  const displayName = String(row?.usuarioNombre || "").trim();
  const userId = String(row?.usuarioId || "").trim();
  return displayName || userId || "Usuario";
}

function getDiagnosticLabel(value) {
  const status = String(value || "").trim().toUpperCase();
  const labels = {
    CON_RESULTADO: "Con resultado",
    INSCRITO_SIN_SESION: "Sin sesion",
    SESION_INICIADA_SIN_RESULTADO: "Sesion abierta",
    SESION_FINALIZADA_SIN_RESULTADO: "Finalizada sin resultado",
    SESION_EXPIRADA_SIN_RESULTADO: "Expirada",
    SESION_ABANDONADA_SIN_RESULTADO: "Abandonada",
    SESION_SIN_RESULTADO: "Sesion sin resultado",
  };
  return labels[status] || status || "Sin diagnostico";
}

function getDiagnosticTone(value) {
  const status = String(value || "").trim().toUpperCase();
  if (status === "CON_RESULTADO") return "ok";
  if (status === "INSCRITO_SIN_SESION" || status === "SESION_INICIADA_SIN_RESULTADO") {
    return "warn";
  }
  return "danger";
}

function sortRankingByTime(rows) {
  return [...rows].sort((left, right) => {
    const leftTime = Number(left?.tiempo);
    const rightTime = Number(right?.tiempo);
    const safeLeftTime = Number.isFinite(leftTime) ? leftTime : Number.MAX_SAFE_INTEGER;
    const safeRightTime = Number.isFinite(rightTime) ? rightTime : Number.MAX_SAFE_INTEGER;
    if (safeLeftTime !== safeRightTime) return safeLeftTime - safeRightTime;

    const leftDate = new Date(left?.fechaRegistro || 0).getTime();
    const rightDate = new Date(right?.fechaRegistro || 0).getTime();
    return leftDate - rightDate;
  });
}

function setSectionVisibility(sectionId, visible) {
  const section = byId(sectionId);
  if (section) {
    section.style.display = visible ? "" : "none";
  }
}

function renderParticipants(participants) {
  const body = byId("participantesBody");
  const count = byId("participantesCount");
  if (!body) return;

  const rows = Array.isArray(participants) ? participants : [];
  if (count) count.textContent = String(rows.length);

  if (!rows.length) {
    body.innerHTML =
      '<tr><td colspan="2" class="history-empty">No hay participantes registrados.</td></tr>';
    return;
  }

  body.innerHTML = rows
    .map((row) => {
      return `
        <tr>
          <td>${escapeHtml(getDisplayName(row))}</td>
          <td>${escapeHtml(formatSystemDate(row?.fechaUnion))}</td>
        </tr>
      `;
    })
    .join("");
}

function renderRanking(ranking) {
  const body = byId("rankingBody");
  const count = byId("rankingCount");
  if (!body) return;

  const rows = sortRankingByTime(Array.isArray(ranking) ? ranking : []);
  if (count) count.textContent = String(rows.length);

  if (!rows.length) {
    body.innerHTML =
      '<tr><td colspan="4" class="history-empty">No hay resultados registrados.</td></tr>';
    return;
  }

  body.innerHTML = rows
    .map((row, index) => {
      return `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(getDisplayName(row))}</td>
          <td>${escapeHtml(formatElapsedSeconds(row?.tiempo))}</td>
          <td>${escapeHtml(formatSystemDate(row?.fechaRegistro))}</td>
        </tr>
      `;
    })
    .join("");
}

function renderBracket(bracket) {
  const body = byId("bracketBody");
  const count = byId("bracketCount");
  const meta = byId("bracketMeta");
  if (!body) return;

  const rounds = Array.isArray(bracket?.rounds) ? bracket.rounds : [];
  const championMatch = getBracketChampionMatch(rounds);
  const championName = String(championMatch?.winner?.name || "").trim();
  if (count) count.textContent = String(rounds.length);
  if (meta) {
    const mode = String(bracket?.bracketMode || "ELIMINACION_SIMPLE")
      .replaceAll("_", " ")
      .toLowerCase();
    const size = bracket?.bracketSize || "-";
    meta.textContent = rounds.length
      ? `Bracket ${mode}. Cupos configurados: ${size}.`
      : "La llave se generara cuando el torneo PvP pase a ACTIVO y complete su cupo.";
  }

  const summaryCards = [];
  if (championName) {
    summaryCards.push(`
      <article class="bracket-admin-summary-card bracket-admin-summary-card--champion">
        <span>Campeon actual</span>
        <strong>${escapeHtml(championName)}</strong>
        <p>${escapeHtml(
          championMatch?.roundTitle
            ? `Gano la ${String(championMatch.roundTitle).toLowerCase()}.`
            : "Gano el torneo PvP.",
        )}</p>
      </article>
    `);
  }

  if (!rounds.length) {
    body.innerHTML =
      '<div class="history-empty">No hay bracket generado todavia.</div>';
    return;
  }

  body.innerHTML = `
    ${summaryCards.length ? `<div class="bracket-admin-summary-grid">${summaryCards.join("")}</div>` : ""}
    ${rounds
      .map((round) => {
      const matches = Array.isArray(round?.matches) ? round.matches : [];
      return `
        <section class="bracket-admin-round">
          <header class="bracket-admin-round-head">
            <strong>${escapeHtml(round?.title || `Ronda ${round?.roundNumber || ""}`)}</strong>
            <span>Ronda ${escapeHtml(round?.roundNumber ?? "-")}</span>
          </header>
          <div class="bracket-admin-match-list">
            ${matches
              .map(
                (match) => `
                  <article class="bracket-admin-match${String(match?.winner?.userId || "").trim() ? " bracket-admin-match--finished" : ""}">
                    <div class="bracket-admin-match-head">
                      <span>Match ${escapeHtml(match?.matchNumber ?? "-")}</span>
                      <span class="bracket-admin-status bracket-admin-status--${escapeHtml(getBracketStatusTone(match?.status))}">
                        ${escapeHtml(getBracketStatusLabel(match?.status))}
                      </span>
                    </div>
                    <div class="bracket-admin-player-row">
                      <span>${escapeHtml(match?.playerA?.name || "Por definir")}</span>
                      <span class="bracket-admin-vs">vs</span>
                      <span>${escapeHtml(match?.playerB?.name || "Por definir")}</span>
                    </div>
                    ${
                      String(match?.winner?.userId || "").trim()
                        ? `<p class="bracket-admin-winner">Ganador: <strong>${escapeHtml(match?.winner?.name || "Jugador")}</strong></p>`
                        : ""
                    }
                    ${
                      String(match?.pvpMatchId || "").trim()
                        ? `<p class="bracket-admin-meta">Match PvP: ${escapeHtml(match?.pvpMatchId)}</p>`
                        : ""
                    }
                  </article>
                `,
              )
              .join("")}
          </div>
        </section>
      `;
    })
    .join("")}
  `;
}

function renderDiagnosticSummary(summary) {
  const target = byId("sesionesDiagnosticoSummary");
  if (!target) return;

  const safeSummary = isPlainObject(summary) ? summary : {};
  const stats = [
    ["Inscritos", safeSummary.inscritos],
    ["Resultados", safeSummary.resultados],
    ["Sin resultado", safeSummary.sinResultado],
    ["Sin sesion", safeSummary.sinSesion],
    ["Sesion abierta", safeSummary.conSesionIniciada],
    ["Finalizadas", safeSummary.conSesionFinalizada],
    ["Expiradas", safeSummary.conSesionExpirada],
    ["Huerfanas", safeSummary.sesionesHuerfanas],
  ];

  target.innerHTML = stats
    .map(
      ([label, value]) => `
        <div class="diagnostic-stat">
          <span>${escapeHtml(label)}</span>
          <strong>${escapeHtml(formatNumber(value))}</strong>
        </div>
      `,
    )
    .join("");
}

function getLatestSessionActivity(sessions) {
  const rows = Array.isArray(sessions) ? sessions : [];
  let latest = "";
  for (const session of rows) {
    const candidate = String(session?.fechaFin || session?.fechaInicio || "").trim();
    if (!candidate) continue;
    if (!latest || new Date(candidate).getTime() > new Date(latest).getTime()) {
      latest = candidate;
    }
  }
  return latest;
}

function renderSessionList(sessions) {
  const rows = Array.isArray(sessions) ? sessions : [];
  if (!rows.length) return '<span class="history-empty">Sin sesiones</span>';

  return `
    <div class="diagnostic-mini-list">
      ${rows
        .map(
          (session) => `
            <span>${escapeHtml(session?.estado || "SIN_ESTADO")} - intento ${escapeHtml(
              session?.intentoNumero ?? "-",
            )} - ${escapeHtml(formatElapsedSeconds(session?.tiempoTranscurrido))}</span>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderResultCell(result) {
  if (!result) return '<span class="history-empty">Sin resultado oficial</span>';
  return `
    <div class="diagnostic-mini-list">
      <span>Puntaje: ${escapeHtml(result.puntaje ?? "-")}</span>
      <span>Tiempo: ${escapeHtml(formatElapsedSeconds(result.tiempo))}</span>
    </div>
  `;
}

function renderSessionDiagnostic(payload) {
  const body = byId("sesionesDiagnosticoBody");
  const count = byId("sesionesDiagnosticoCount");
  if (!body) return;

  const audit = isPlainObject(payload) ? payload : {};
  const rows = Array.isArray(audit.participantes) ? audit.participantes : [];
  if (count) count.textContent = String(rows.length);
  renderDiagnosticSummary(audit.resumen);

  const directError = String(audit.error || "").trim();
  const tableErrors = isPlainObject(audit.errores)
    ? Object.entries(audit.errores).filter(([, value]) => String(value || "").trim())
    : [];

  if (directError) {
    body.innerHTML = `
      <tr>
        <td colspan="5" class="history-empty">
          No fue posible cargar el diagnostico: ${escapeHtml(directError)}
        </td>
      </tr>
    `;
    return;
  }

  if (!rows.length) {
    const errorText = tableErrors.length
      ? `No hay datos completos. Errores: ${tableErrors
          .map(([key, value]) => `${key}: ${value}`)
          .join(" | ")}`
      : "No hay datos de sesiones para este torneo.";
    body.innerHTML = `<tr><td colspan="5" class="history-empty">${escapeHtml(errorText)}</td></tr>`;
    return;
  }

  body.innerHTML = rows
    .map((row) => {
      const latestActivity =
        row?.resultado?.fechaRegistro || getLatestSessionActivity(row?.sesiones) || row?.fechaUnion;
      const tone = getDiagnosticTone(row?.estadoDiagnostico);
      return `
        <tr>
          <td>${escapeHtml(getDisplayName(row))}</td>
          <td>
            <span class="diagnostic-badge diagnostic-badge--${tone}">
              ${escapeHtml(getDiagnosticLabel(row?.estadoDiagnostico))}
            </span>
            <p class="diagnostic-detail">${escapeHtml(row?.detalleDiagnostico || "")}</p>
          </td>
          <td>${renderSessionList(row?.sesiones)}</td>
          <td>${renderResultCell(row?.resultado)}</td>
          <td>${escapeHtml(formatSystemDate(latestActivity))}</td>
        </tr>
      `;
    })
    .join("");
}

function mergeDiagnosticParticipantNames(diagnostic, participants) {
  const audit = isPlainObject(diagnostic) ? diagnostic : {};
  const rows = Array.isArray(audit.participantes) ? audit.participantes : [];
  const participantsById = new Map(
    (Array.isArray(participants) ? participants : [])
      .map((row) => [String(row?.usuarioId || "").trim(), row])
      .filter(([id]) => Boolean(id)),
  );

  return {
    ...audit,
    participantes: rows.map((row) => {
      const userId = String(row?.usuarioId || "").trim();
      const participant = participantsById.get(userId);
      return {
        ...row,
        usuarioNombre: row?.usuarioNombre || participant?.usuarioNombre || null,
      };
    }),
  };
}

function toDateTimeLocal(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";

  // Si la API devuelve un datetime sin zona (ej: 2026-03-10T19:41),
  // se mantiene tal cual para evitar corrimientos por timezone.
  const noZoneMatch = raw.match(
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2}(?:\.\d{1,3})?)?$/,
  );
  if (noZoneMatch) {
    return `${noZoneMatch[1]}T${noZoneMatch[2]}`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${h}:${min}`;
}

function formatDateAsLocalDateTime(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${h}:${min}`;
}

function buildTournamentInviteLink(tournamentId, codigoAcceso = "") {
  const normalizedTournamentId = String(tournamentId || "").trim();
  if (!normalizedTournamentId) return "";

  const inviteUrl = new URL(`/torneos/${normalizedTournamentId}`, window.location.origin);
  const normalizedCode = String(codigoAcceso || "").trim();
  if (normalizedCode) {
    inviteUrl.searchParams.set("codigo", normalizedCode);
  }
  return inviteUrl.toString();
}

function fromDateTimeLocal(value, options = {}) {
  const raw = String(value || "").trim();
  if (!raw) return undefined;

  const keepOriginal = Boolean(options.keepOriginal);
  const originalRaw = String(options.originalRaw || "").trim();
  if (keepOriginal && originalRaw) {
    return originalRaw;
  }

  // Mantener el valor local del input evita corrimientos por timezone
  // en los flujos donde el backend devuelve datetime sin zona.
  const localIsoNoZone = raw.match(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/,
  );
  if (localIsoNoZone) {
    return raw;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

function setValue(id, value) {
  const el = byId(id);
  if (el) el.value = value ?? "";
}

function setSelectValue(id, value, fallback = "") {
  const el = byId(id);
  if (!el || !el.options) return;
  const next = String(value ?? "").trim();
  const hasOption = Array.from(el.options).some((opt) => opt.value === next);
  el.value = hasOption ? next : fallback;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeTournamentType(value) {
  return String(value || "").trim().toUpperCase() === TOURNAMENT_TYPE_PVP
    ? TOURNAMENT_TYPE_PVP
    : TOURNAMENT_TYPE_SERIE;
}

function getSerieConfigVersion(config) {
  if (
    isPlainObject(config) &&
    (Number(config.serieVersion) === 1 ||
      Object.prototype.hasOwnProperty.call(config, "duracionMaximaMin"))
  ) {
    return "1";
  }
  return "2";
}

function syncConfigBuilderUi(tournamentType) {
  const normalizedType = normalizeTournamentType(tournamentType);
  const serieFields = byId("serieConfigFields");
  const pvpFields = byId("pvpConfigFields");
  const helpText = byId("configHelpText");
  const serieVersion = String(byId("cfgSerieVersion")?.value || "2").trim() || "2";
  const isLegacySerie = normalizedType === TOURNAMENT_TYPE_SERIE && serieVersion === "1";
  const ascendingBoardCount = Number(byId("cfgNumeroTableros")?.value || 6);
  const needsManualDifficulty =
    normalizedType === TOURNAMENT_TYPE_SERIE &&
    (isLegacySerie || ascendingBoardCount === 1);
  const ascendingCountField = byId("cfgNumeroTablerosField");
  const legacyCountField = byId("cfgNumeroTablerosLegacyField");
  const legacyDurationField = byId("cfgDuracionMaximaMinField");
  const difficultyField = byId("cfgDificultadField");
  const difficultyStaticField = byId("cfgDificultadStaticField");
  const difficultyStatic = byId("cfgDificultadStatic");

  if (serieFields) {
    serieFields.style.display =
      normalizedType === TOURNAMENT_TYPE_SERIE ? "" : "none";
  }
  if (pvpFields) {
    pvpFields.style.display =
      normalizedType === TOURNAMENT_TYPE_PVP ? "" : "none";
  }
  if (ascendingCountField) {
    ascendingCountField.style.display =
      normalizedType === TOURNAMENT_TYPE_SERIE && !isLegacySerie ? "" : "none";
  }
  if (legacyCountField) {
    legacyCountField.style.display = isLegacySerie ? "" : "none";
  }
  if (legacyDurationField) {
    legacyDurationField.style.display = isLegacySerie ? "" : "none";
  }
  if (difficultyField) {
    difficultyField.style.display =
      normalizedType === TOURNAMENT_TYPE_SERIE && needsManualDifficulty
        ? ""
        : "none";
  }
  if (difficultyStaticField) {
    difficultyStaticField.style.display =
      normalizedType === TOURNAMENT_TYPE_SERIE &&
      !isLegacySerie &&
      !needsManualDifficulty
        ? ""
        : "none";
  }
  if (difficultyStatic) {
    difficultyStatic.textContent =
      ascendingBoardCount === 18
        ? "Ascendente: tres tableros por cada dificultad."
        : ascendingBoardCount === 12
          ? "Ascendente: dos tableros por cada dificultad."
          : "Ascendente: una partida por cada dificultad.";
  }
  if (helpText) {
    helpText.textContent =
      normalizedType === TOURNAMENT_TYPE_PVP
        ? "Configura la dificultad PvP y el tamano del bracket. Esta fase solo prepara el torneo desde admin."
        : isLegacySerie
          ? "Serie por tiempo: defines dificultad, cantidad de tableros y un tiempo maximo total. Si el tiempo se agota, se conserva el puntaje logrado en los tableros completados."
          : "Serie ascendente: 1, 6, 12 o 18 tableros. Si eliges 1, seleccionas dificultad; en las demas opciones la progresion sube sola y cada reto vence a los 45 minutos.";
  }
}

function cloneConfig(value) {
  if (!isPlainObject(value)) return {};
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return {};
  }
}

function getCreateDefaults() {
  const now = new Date();
  const start = new Date(now.getTime() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return {
    nombre: "",
    tipo: TOURNAMENT_TYPE_SERIE,
    estado: "BORRADOR",
    creadorId: "",
    descripcion: "",
    fechaInicio: formatDateAsLocalDateTime(start),
    fechaFin: formatDateAsLocalDateTime(end),
    recurrencia: "NINGUNA",
    esPublico: true,
    configuracion: {
      serieVersion: 2,
      dificultad: "Intermedio",
      numeroTableros: 6,
      duracionMaximaMin: 15,
    },
  };
}

function inferExtraType(value) {
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}

function clearExtraRuleRows() {
  const rows = byId("extraRulesRows");
  if (rows) rows.innerHTML = "";
}

function createExtraRuleRow(initial = {}) {
  const row = document.createElement("div");
  row.className = "extra-rule-row";

  const keyInput = document.createElement("input");
  keyInput.type = "text";
  keyInput.className = "extra-key";
  keyInput.placeholder = "clave";
  keyInput.value = String(initial.key || "").trim();

  const typeSelect = document.createElement("select");
  typeSelect.className = "extra-type";
  typeSelect.innerHTML = `
    <option value="string">Texto</option>
    <option value="number">Numero</option>
    <option value="boolean">Booleano</option>
  `;

  const valueWrap = document.createElement("div");
  valueWrap.className = "extra-value-wrap";

  const valueInput = document.createElement("input");
  valueInput.type = "text";
  valueInput.className = "extra-value";
  valueInput.placeholder = "valor";

  const boolSelect = document.createElement("select");
  boolSelect.className = "extra-value-bool";
  boolSelect.innerHTML = `
    <option value="true">true</option>
    <option value="false">false</option>
  `;

  valueWrap.append(valueInput, boolSelect);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "extra-remove";
  removeBtn.textContent = "Quitar";
  removeBtn.addEventListener("click", () => row.remove());

  row.append(keyInput, typeSelect, valueWrap, removeBtn);

  const applyTypeUi = () => {
    const isBoolean = typeSelect.value === "boolean";
    valueInput.style.display = isBoolean ? "none" : "";
    boolSelect.style.display = isBoolean ? "" : "none";
  };

  const type = ["string", "number", "boolean"].includes(initial.type)
    ? initial.type
    : "string";
  typeSelect.value = type;

  if (type === "boolean") {
    boolSelect.value = initial.value === false ? "false" : "true";
  } else {
    valueInput.value = initial.value == null ? "" : String(initial.value);
  }

  typeSelect.addEventListener("change", applyTypeUi);
  applyTypeUi();
  return row;
}

function addExtraRuleRow(initial = {}) {
  const rows = byId("extraRulesRows");
  if (!rows) return;
  rows.appendChild(createExtraRuleRow(initial));
}

function fillConfigBuilder(configuracion, tournamentType = TOURNAMENT_TYPE_SERIE) {
  const normalizedType = normalizeTournamentType(tournamentType);
  const config = isPlainObject(configuracion) ? configuracion : {};
  const serieVersion = getSerieConfigVersion(config);
  baseConfigForMerge = {};
  managedConfigKeys = new Set(
    normalizedType === TOURNAMENT_TYPE_PVP ? PVP_CONFIG_KEYS : SERIE_CONFIG_KEYS,
  );

  setSelectValue("cfgSerieVersion", serieVersion, "2");
  syncConfigBuilderUi(normalizedType);

  setValue(
    "cfgDuracionMaximaMin",
    Object.prototype.hasOwnProperty.call(config, "duracionMaximaMin")
      ? config.duracionMaximaMin
      : 15,
  );
  setSelectValue(
    "cfgDificultad",
    Object.prototype.hasOwnProperty.call(config, "dificultad")
      ? String(config.dificultad || "")
      : "Intermedio",
    "Intermedio",
  );
  setValue(
    "cfgNumeroTableros",
    Object.prototype.hasOwnProperty.call(config, "numeroTableros")
      ? config.numeroTableros
      : Object.prototype.hasOwnProperty.call(config, "cantidadTableros")
        ? config.cantidadTableros
        : Object.prototype.hasOwnProperty.call(config, "tableros")
          ? config.tableros
          : 6,
  );
  setValue(
    "cfgNumeroTablerosLegacy",
    Object.prototype.hasOwnProperty.call(config, "numeroTableros")
      ? config.numeroTableros
      : Object.prototype.hasOwnProperty.call(config, "cantidadTableros")
        ? config.cantidadTableros
        : Object.prototype.hasOwnProperty.call(config, "tableros")
          ? config.tableros
          : 3,
  );
  syncConfigBuilderUi(normalizedType);
  setSelectValue(
    "cfgBracketMode",
    Object.prototype.hasOwnProperty.call(config, "bracketMode")
      ? String(config.bracketMode || "")
      : "ELIMINACION_SIMPLE",
    "ELIMINACION_SIMPLE",
  );
  setSelectValue(
    "cfgBracketSize",
    Object.prototype.hasOwnProperty.call(config, "bracketSize")
      ? String(config.bracketSize || "")
      : "8",
    "8",
  );
  setSelectValue(
    "cfgDifficultyKey",
    Object.prototype.hasOwnProperty.call(config, "difficultyKey")
      ? String(config.difficultyKey || "")
      : "medio",
    "medio",
  );

  const normalizedSerieBoardCount =
    Object.prototype.hasOwnProperty.call(config, "numeroTableros")
      ? Number(config.numeroTableros)
      : Object.prototype.hasOwnProperty.call(config, "cantidadTableros")
        ? Number(config.cantidadTableros)
        : Object.prototype.hasOwnProperty.call(config, "tableros")
          ? Number(config.tableros)
          : serieVersion === "1"
            ? 3
            : 6;
  const normalizedSerieDifficulty =
    Object.prototype.hasOwnProperty.call(config, "dificultad")
      ? String(config.dificultad || "") || "Intermedio"
      : "Intermedio";
  const normalizedConfig = {
    ...(normalizedType === TOURNAMENT_TYPE_PVP
      ? {
          bracketMode:
            Object.prototype.hasOwnProperty.call(config, "bracketMode")
              ? String(config.bracketMode || "") || "ELIMINACION_SIMPLE"
              : "ELIMINACION_SIMPLE",
          bracketSize:
            Object.prototype.hasOwnProperty.call(config, "bracketSize")
              ? config.bracketSize
              : 8,
          difficultyKey:
            Object.prototype.hasOwnProperty.call(config, "difficultyKey")
              ? String(config.difficultyKey || "") || "medio"
              : "medio",
        }
      : {
          serieVersion: serieVersion === "1" ? 1 : 2,
          ...(serieVersion === "1" || normalizedSerieBoardCount === 1
            ? { dificultad: normalizedSerieDifficulty }
            : {}),
          numeroTableros: normalizedSerieBoardCount,
          ...(serieVersion === "1"
            ? {
                duracionMaximaMin:
                  Object.prototype.hasOwnProperty.call(config, "duracionMaximaMin")
                    ? config.duracionMaximaMin
                    : 15,
              }
            : {}),
        }),
  };

  const json = JSON.stringify(normalizedConfig, null, 2);
  setValue("configuracion", json);
  initialAdvancedConfigText = json.trim();
}

function fillForm(torneo) {
  currentTorneo = torneo || null;
  const tournamentType = normalizeTournamentType(torneo?.tipo);
  setValue("nombre", torneo?.nombre || "");
  setSelectValue("tipo", tournamentType, TOURNAMENT_TYPE_SERIE);
  setValue("estadoActual", torneo?.estado || "");
  const creatorId = String(torneo?.creadorId || "").trim();
  const creatorName = String(torneo?.creadorNombre || "").trim();
  setValue("creadorId", creatorName && creatorId ? `${creatorName} (${creatorId})` : creatorId);
  setValue("codigoAcceso", torneo?.codigoAcceso || "");
  setValue("descripcion", torneo?.descripcion || "");
  originalFechaInicioRaw = String(torneo?.fechaInicio || "").trim();
  originalFechaFinRaw = String(torneo?.fechaFin || "").trim();
  fechaInicioDirty = false;
  fechaFinDirty = false;
  setValue("fechaInicio", toDateTimeLocal(originalFechaInicioRaw));
  setValue("fechaFin", toDateTimeLocal(originalFechaFinRaw));
  setSelectValue(
    "recurrencia",
    String(torneo?.recurrencia || "NINGUNA").trim().toUpperCase(),
    "NINGUNA",
  );
  fillConfigBuilder(torneo?.configuracion, tournamentType);

  const esPublico = byId("esPublico");
  if (esPublico) esPublico.checked = Boolean(torneo?.esPublico);

  const nuevoEstado = byId("nuevoEstado");
  if (nuevoEstado) nuevoEstado.value = torneo?.estado || "BORRADOR";
  setSectionVisibility("bracketSection", tournamentType === TOURNAMENT_TYPE_PVP);
  setAccessCodeUi();
}

function setAccessCodeUi() {
  const esPublico = Boolean(byId("esPublico")?.checked);
  const codigoInput = byId("codigoAcceso");
  const copyBtn = byId("copyCodigoBtn");
  const copyInviteBtn = byId("copyInviteBtn");
  const hint = byId("codigoAccesoHint");
  if (!codigoInput || !copyBtn || !copyInviteBtn || !hint) return;

  const codigo = String(codigoInput.value || "").trim();
  if (esPublico) {
    copyBtn.disabled = true;
    copyInviteBtn.disabled = true;
    hint.textContent = "No aplica para torneos publicos.";
    return;
  }

  if (codigo) {
    copyBtn.disabled = false;
    copyInviteBtn.disabled = !String(torneoId || "").trim();
    hint.textContent =
      "Comparte preferiblemente la invitacion. El codigo tambien sirve desde el panel de torneos.";
    return;
  }

  copyBtn.disabled = true;
  copyInviteBtn.disabled = true;
  hint.textContent = isCreateMode
    ? "Se generara automaticamente al crear el torneo privado."
    : "No hay codigo disponible aun. Guarda cambios para generar uno.";
}

async function copyTextToClipboard(value) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return true;
  }

  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textArea);
  return copied;
}

async function onCopyCodigoAcceso() {
  const esPublico = Boolean(byId("esPublico")?.checked);
  if (esPublico) {
    setStatus("El torneo es publico, no usa codigo de acceso.");
    return;
  }

  const codigo = String(byId("codigoAcceso")?.value || "").trim();
  if (!codigo) {
    setStatus("No hay codigo de acceso disponible para copiar.");
    return;
  }

  try {
    const copied = await copyTextToClipboard(codigo);
    if (!copied) throw new Error("No se pudo copiar");
    setStatus("Codigo de acceso copiado al portapapeles.");
  } catch {
    setStatus("No se pudo copiar automaticamente. Copialo manualmente.");
  }
}

async function onCopyInviteLink() {
  const esPublico = Boolean(byId("esPublico")?.checked);
  if (esPublico) {
    setStatus("El torneo es publico, no necesita invitacion privada.");
    return;
  }

  const normalizedTournamentId = String(torneoId || "").trim();
  if (!normalizedTournamentId) {
    setStatus("Guarda el torneo primero para generar una invitacion.");
    return;
  }

  const codigo = String(byId("codigoAcceso")?.value || "").trim();
  if (!codigo) {
    setStatus("No hay codigo de acceso disponible para construir la invitacion.");
    return;
  }

  const inviteLink = buildTournamentInviteLink(normalizedTournamentId, codigo);
  if (!inviteLink) {
    setStatus("No se pudo construir la invitacion del torneo.");
    return;
  }

  try {
    const copied = await copyTextToClipboard(inviteLink);
    if (!copied) throw new Error("No se pudo copiar");
    setStatus("Invitacion copiada al portapapeles.");
  } catch {
    setStatus("No se pudo copiar automaticamente. Copiala manualmente.");
  }
}

function setCreateModeUi() {
  const detailTitle = byId("detailTitle");
  const saveBtn = byId("saveBtn");
  const estadoSection = byId("estadoSection");

  if (detailTitle) detailTitle.textContent = "Crear Torneo";
  if (saveBtn) saveBtn.textContent = "Crear torneo";
  if (estadoSection) estadoSection.style.display = "none";
  setSectionVisibility("participantesSection", false);
  setSectionVisibility("rankingSection", false);
  setSectionVisibility("sesionesDiagnosticoSection", false);
  setSectionVisibility("bracketSection", false);
  setStatus("Completa el formulario para crear un torneo.");
}

function setEditModeUi() {
  const detailTitle = byId("detailTitle");
  const saveBtn = byId("saveBtn");
  const estadoSection = byId("estadoSection");

  if (detailTitle) detailTitle.textContent = "Detalle de Torneo";
  if (saveBtn) saveBtn.textContent = "Guardar cambios";
  if (estadoSection) estadoSection.style.display = "";
  setSectionVisibility("participantesSection", true);
  setSectionVisibility("rankingSection", true);
  setSectionVisibility("sesionesDiagnosticoSection", true);
  setSectionVisibility("bracketSection", false);
}

function parseOptionalNumberField(id, fieldName) {
  const raw = String(byId(id)?.value || "").trim();
  if (!raw) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`${fieldName} debe ser un numero valido.`);
  }
  return value;
}

function parseExtraRulesOrThrow() {
  const rows = Array.from(
    document.querySelectorAll("#extraRulesRows .extra-rule-row"),
  );
  const output = {};

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const key = String(row.querySelector(".extra-key")?.value || "").trim();
    const type = String(row.querySelector(".extra-type")?.value || "string").trim();
    const valueInput = row.querySelector(".extra-value");
    const boolSelect = row.querySelector(".extra-value-bool");
    const hasTextValue = String(valueInput?.value || "").trim().length > 0;

    if (!key && !hasTextValue) {
      continue;
    }
    if (!key) {
      throw new Error(`La regla extra #${index + 1} necesita una clave.`);
    }
    if ([...SERIE_CONFIG_KEYS, ...PVP_CONFIG_KEYS].includes(key)) {
      throw new Error(`La clave "${key}" ya existe en reglas comunes.`);
    }
    if (Object.prototype.hasOwnProperty.call(output, key)) {
      throw new Error(`La clave "${key}" esta repetida en reglas extra.`);
    }

    if (type === "number") {
      const valueNumber = Number(valueInput?.value);
      if (!Number.isFinite(valueNumber)) {
        throw new Error(`La regla "${key}" debe tener un numero valido.`);
      }
      output[key] = valueNumber;
      continue;
    }

    if (type === "boolean") {
      output[key] = String(boolSelect?.value || "false") === "true";
      continue;
    }

    output[key] = String(valueInput?.value || "");
  }

  return output;
}

function buildAssistedConfigOrThrow(tournamentType) {
  const normalizedType = normalizeTournamentType(tournamentType);

  if (normalizedType === TOURNAMENT_TYPE_PVP) {
    const bracketMode =
      String(byId("cfgBracketMode")?.value || "").trim().toUpperCase() ||
      "ELIMINACION_SIMPLE";
    const bracketSize = parseOptionalNumberField(
      "cfgBracketSize",
      "Cupos del bracket",
    );
    const difficultyKey = String(byId("cfgDifficultyKey")?.value || "").trim();

    if (!["ELIMINACION_SIMPLE"].includes(bracketMode)) {
      throw new Error("Por ahora solo se soporta eliminacion simple.");
    }

    if (bracketSize === undefined || ![4, 8, 16].includes(bracketSize)) {
      throw new Error("Cupos del bracket debe ser 4, 8 o 16.");
    }

    if (!difficultyKey || !PVP_DIFFICULTY_LABEL_BY_KEY[difficultyKey]) {
      throw new Error("Debes seleccionar una dificultad PvP valida.");
    }

    return {
      bracketMode,
      bracketSize,
      difficultyKey,
    };
  }

  const serieVersion = String(byId("cfgSerieVersion")?.value || "2").trim() || "2";
  const dificultad = String(byId("cfgDificultad")?.value || "").trim();
  if (serieVersion === "1") {
    const numeroTableros = parseOptionalNumberField(
      "cfgNumeroTablerosLegacy",
      "Numero de tableros",
    );
    const duracionMaximaMin = parseOptionalNumberField(
      "cfgDuracionMaximaMin",
      "Tiempo maximo",
    );
    if (numeroTableros === undefined || numeroTableros <= 0) {
      throw new Error("Numero de tableros debe ser mayor a 0.");
    }
    if (!dificultad) {
      throw new Error("Debes seleccionar una dificultad.");
    }
    if (duracionMaximaMin === undefined || duracionMaximaMin <= 0) {
      throw new Error("Tiempo maximo debe ser mayor a 0.");
    }

    return {
      serieVersion: 1,
      dificultad,
      numeroTableros,
      duracionMaximaMin,
    };
  }

  const numeroTableros = parseOptionalNumberField(
    "cfgNumeroTableros",
    "Numero de tableros",
  );
  if (numeroTableros === undefined || ![1, 6, 12, 18].includes(numeroTableros)) {
    throw new Error("Numero de tableros debe ser 1, 6, 12 o 18.");
  }
  if (numeroTableros === 1 && !dificultad) {
    throw new Error("Debes seleccionar una dificultad.");
  }

  return {
    serieVersion: 2,
    ...(numeroTableros === 1 ? { dificultad } : {}),
    numeroTableros,
  };
}

function parseJsonConfigOrThrow(raw) {
  const text = String(raw || "").trim();
  const source = text || "{}";
  let parsed = null;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new Error("Configuracion invalida: debe ser JSON valido.");
  }
  if (!isPlainObject(parsed)) {
    throw new Error("Configuracion invalida: debe ser un objeto JSON.");
  }
  return parsed;
}

function buildConfigOrThrow() {
  const assisted = buildAssistedConfigOrThrow(byId("tipo")?.value || "");
  const json = JSON.stringify(assisted, null, 2);
  setValue("configuracion", json);
  return assisted;
}

function buildPayloadFromForm() {
  const tournamentType = normalizeTournamentType(byId("tipo")?.value || "");
  const payload = {
    nombre: (byId("nombre")?.value || "").trim(),
    descripcion: (byId("descripcion")?.value || "").trim(),
    tipo: tournamentType,
    esPublico: Boolean(byId("esPublico")?.checked),
    fechaInicio: fromDateTimeLocal(byId("fechaInicio")?.value || "", {
      keepOriginal: !fechaInicioDirty,
      originalRaw: originalFechaInicioRaw,
    }),
    fechaFin: fromDateTimeLocal(byId("fechaFin")?.value || "", {
      keepOriginal: !fechaFinDirty,
      originalRaw: originalFechaFinRaw,
    }),
    recurrencia:
      (byId("recurrencia")?.value || "").trim().toUpperCase() || "NINGUNA",
    configuracion: buildConfigOrThrow(),
  };

  if (!payload.nombre) throw new Error("El nombre es obligatorio.");
  if (!payload.descripcion) throw new Error("La descripcion es obligatoria.");
  if (!payload.tipo) throw new Error("El tipo es obligatorio.");
  if (!payload.fechaInicio) throw new Error("Fecha inicio invalida.");
  if (!payload.fechaFin) throw new Error("Fecha fin invalida.");

  return payload;
}

async function loadTorneo(options = {}) {
  const silent = Boolean(options.silent);
  if (!torneoId) {
    if (!silent) setStatus("No se recibio el id del torneo.");
    return null;
  }

  try {
    const encodedId = encodeURIComponent(torneoId);
    const [
      torneoResult,
      participantesResult,
      rankingResult,
      sesionesDiagnosticoResult,
    ] = await Promise.allSettled([
      getJson(`${endpoints.torneos}/${encodedId}`),
      getJson(`${endpoints.torneos}/${encodedId}/participantes`),
      getJson(`${endpoints.torneos}/${encodedId}/ranking`),
      getJson(`${endpoints.torneos}/${encodedId}/sesiones/diagnostico`),
    ]);

    if (torneoResult.status !== "fulfilled") {
      throw torneoResult.reason;
    }

    const torneoPayload = torneoResult.value;
    const torneo = torneoPayload?.data || torneoPayload;
    const bracketResult =
      normalizeTournamentType(torneo?.tipo) === TOURNAMENT_TYPE_PVP
        ? await Promise.allSettled([
            getJson(`${endpoints.torneos}/${encodedId}/bracket`),
          ]).then((results) => results[0])
        : null;
    const participantes =
      participantesResult.status === "fulfilled"
        ? participantesResult.value?.data || participantesResult.value || []
        : [];
    const ranking =
      rankingResult.status === "fulfilled"
        ? rankingResult.value?.data || rankingResult.value || []
        : [];
    const bracket =
      bracketResult?.status === "fulfilled"
        ? bracketResult.value?.data || bracketResult.value || null
        : null;
    const sesionesDiagnostico =
      sesionesDiagnosticoResult.status === "fulfilled"
        ? sesionesDiagnosticoResult.value?.data || sesionesDiagnosticoResult.value || {}
        : { error: sesionesDiagnosticoResult.reason?.message || "Endpoint no disponible" };
    const sesionesDiagnosticoConNombres = mergeDiagnosticParticipantNames(
      sesionesDiagnostico,
      participantes,
    );

    fillForm(torneo);
    renderParticipants(participantes);
    renderRanking(ranking);
    renderBracket(bracket);
    renderSessionDiagnostic(sesionesDiagnosticoConNombres);

    if (!silent) {
      const warnings = [];
      if (participantesResult.status !== "fulfilled") warnings.push("participantes");
      if (rankingResult.status !== "fulfilled") warnings.push("ranking");
      if (
        normalizeTournamentType(torneo?.tipo) === TOURNAMENT_TYPE_PVP &&
        bracketResult?.status !== "fulfilled"
      ) {
        warnings.push("bracket");
      }
      if (sesionesDiagnosticoResult.status !== "fulfilled") warnings.push("diagnostico de sesiones");

      if (warnings.length) {
        setStatus(
          `Torneo cargado: ${torneo?.nombre || torneoId}. No fue posible recuperar ${warnings.join(" y ")} en este momento.`,
        );
      } else {
        setStatus(`Torneo cargado: ${torneo?.nombre || torneoId}`);
      }
    }
    return torneo;
  } catch (error) {
    renderParticipants([]);
    renderRanking([]);
    renderBracket(null);
    renderSessionDiagnostic({});
    if (!silent) setStatus(`Error al cargar torneo: ${error.message}`);
    return null;
  }
}

async function createTorneo() {
  const payload = buildPayloadFromForm();
  const response = await getJson(endpoints.torneos, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const created = response?.data || response;
  const createdId = String(created?._id || "").trim();
  if (!createdId) {
    setStatus("Torneo creado, pero no se recibio id del registro.");
    return;
  }

  setStatus(`Torneo creado correctamente (${createdId}). Redirigiendo...`);
  window.location.href = `/tabs/torneo-detalle.html?id=${encodeURIComponent(createdId)}`;
}

async function updateTorneo() {
  const payload = buildPayloadFromForm();
  await getJson(`${endpoints.torneos}/${encodeURIComponent(torneoId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  setStatus("Torneo actualizado correctamente.");
  await loadTorneo();
}

async function onSave(event) {
  event.preventDefault();

  try {
    if (isCreateMode) {
      await createTorneo();
      return;
    }
    await updateTorneo();
  } catch (error) {
    setStatus(
      isCreateMode
        ? `Error al crear torneo: ${error.message}`
        : `Error al actualizar torneo: ${error.message}`,
    );
  }
}

async function onUpdateEstado() {
  if (isCreateMode || !torneoId) return;
  const estado = byId("nuevoEstado")?.value || "";
  if (!estado) {
    setStatus("Selecciona un estado valido.");
    return;
  }

  try {
    await getJson(`${endpoints.torneos}/${encodeURIComponent(torneoId)}/estado`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado, razon: "Cambio desde dashboard admin" }),
    });
    const torneoPostPatch = await loadTorneo({ silent: true });
    const estadoFinal = String(torneoPostPatch?.estado || "").trim();
    if (estadoFinal && estadoFinal !== estado) {
      setStatus(
        `Se solicito estado ${estado}, pero el torneo quedo en ${estadoFinal} por sincronizacion automatica de fechas.`,
      );
      return;
    }
    setStatus(`Estado actualizado a ${estado}.`);
  } catch (error) {
    setStatus(`Error al actualizar estado: ${error.message}`);
  }
}

function onTournamentTypeChange() {
  const nextType = normalizeTournamentType(byId("tipo")?.value || "");
  const currentType = normalizeTournamentType(currentTorneo?.tipo);
  const sourceConfig =
    currentType === nextType ? currentTorneo?.configuracion : {};
  fillConfigBuilder(sourceConfig, nextType);
  if (!isCreateMode) {
    setSectionVisibility("bracketSection", nextType === TOURNAMENT_TYPE_PVP);
  }
}

window.addEventListener("load", () => {
  const session = window.AdminAuth.requireSession();
  if (!session) return;
  window.AdminAuth.bindLogoutButtons();

  const params = new URLSearchParams(window.location.search);
  torneoId = (params.get("id") || "").trim();
  const mode = (params.get("mode") || "").trim().toLowerCase();
  isCreateMode = mode === "create" || !torneoId;

  const form = byId("torneoForm");
  const updateEstadoBtn = byId("updateEstadoBtn");
  const addExtraRuleBtn = byId("addExtraRuleBtn");
  const cfgPermitirEmpates = byId("cfgPermitirEmpates");
  const copyCodigoBtn = byId("copyCodigoBtn");
  const copyInviteBtn = byId("copyInviteBtn");
  const esPublico = byId("esPublico");
  const tipoInput = byId("tipo");
  const cfgSerieVersion = byId("cfgSerieVersion");
  const cfgNumeroTableros = byId("cfgNumeroTableros");
  const fechaInicioInput = byId("fechaInicio");
  const fechaFinInput = byId("fechaFin");

  if (form) form.addEventListener("submit", onSave);
  if (updateEstadoBtn) updateEstadoBtn.addEventListener("click", onUpdateEstado);
  if (addExtraRuleBtn) {
    addExtraRuleBtn.addEventListener("click", () => addExtraRuleRow({}));
  }
  if (cfgPermitirEmpates) {
    cfgPermitirEmpates.addEventListener("change", () => {
      cfgPermitirEmpates.dataset.hasValue = "1";
    });
  }
  if (copyCodigoBtn) copyCodigoBtn.addEventListener("click", onCopyCodigoAcceso);
  if (copyInviteBtn) copyInviteBtn.addEventListener("click", onCopyInviteLink);
  if (esPublico) esPublico.addEventListener("change", setAccessCodeUi);
  if (tipoInput) tipoInput.addEventListener("change", onTournamentTypeChange);
  if (cfgSerieVersion) {
    cfgSerieVersion.addEventListener("change", () => {
      syncConfigBuilderUi(byId("tipo")?.value || TOURNAMENT_TYPE_SERIE);
    });
  }
  if (cfgNumeroTableros) {
    cfgNumeroTableros.addEventListener("change", () => {
      syncConfigBuilderUi(byId("tipo")?.value || TOURNAMENT_TYPE_SERIE);
    });
  }
  if (fechaInicioInput) {
    const markInicioDirty = () => {
      fechaInicioDirty = true;
    };
    fechaInicioInput.addEventListener("input", markInicioDirty);
    fechaInicioInput.addEventListener("change", markInicioDirty);
  }
  if (fechaFinInput) {
    const markFinDirty = () => {
      fechaFinDirty = true;
    };
    fechaFinInput.addEventListener("input", markFinDirty);
    fechaFinInput.addEventListener("change", markFinDirty);
  }

  if (isCreateMode) {
    setCreateModeUi();
    fillForm(getCreateDefaults());
    return;
  }

  setEditModeUi();
  loadTorneo();
});
