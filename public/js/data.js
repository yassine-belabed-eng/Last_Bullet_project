// Graphiques de la page /donnees (Chart.js).
//
// Couleurs : palette catégorielle validée (contrôle daltonisme), dans un
// ordre fixe — créneau 1 = produit utilisé, créneau 2 = pollution observée.
// L'orange est sous 3:1 de contraste : les valeurs sont donc écrites au bout
// des barres et chaque graphique a une vue tableau.

const COLORS = {
  utilise: "#257de0",
  detecte: "#f47230",
  sessions: "#257de0",
  textPrimary: "#191919",
  textSecondary: "#666666",
  grid: "#e7e7e7",
  axis: "#c2c2c2",
};

const CATEGORY_LABELS = {
  utilise: "Produit utilisé",
  detecte: "Pollution observée",
};

const MONTHS = [
  "janv.", "févr.", "mars", "avr.", "mai", "juin",
  "juil.", "août", "sept.", "oct.", "nov.", "déc.",
];

/** "2020-03" -> "mars 2020" */
function formatMonth(month) {
  const [year, m] = month.split("-");
  return MONTHS[Number(m) - 1] + " " + year;
}

/** Écrit la valeur au bout de chaque barre (étiquette directe). */
const valueLabels = {
  id: "valueLabels",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const horizontal = chart.options.indexAxis === "y";
    ctx.save();
    ctx.font = "12px system-ui, -apple-system, 'Segoe UI', sans-serif";
    ctx.fillStyle = COLORS.textPrimary;
    chart.data.datasets.forEach((dataset, i) => {
      const meta = chart.getDatasetMeta(i);
      if (meta.hidden) return;
      meta.data.forEach((bar, j) => {
        const value = dataset.data[j];
        if (value === null || value === undefined) return;
        if (horizontal) {
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(String(value), bar.x + 6, bar.y);
        } else {
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(String(value), bar.x, bar.y - 4);
        }
      });
    });
    ctx.restore();
  },
};

/** Options communes : grille discrète, axes sobres, info-bulles. */
function baseOptions(horizontal) {
  const valueAxis = {
    beginAtZero: true,
    grace: "10%", // place pour les étiquettes de valeur
    ticks: { precision: 0, color: COLORS.textSecondary },
    grid: { color: COLORS.grid },
    border: { color: COLORS.axis },
  };
  const categoryAxis = {
    ticks: { color: COLORS.textSecondary },
    grid: { display: false },
    border: { color: COLORS.axis },
  };
  return {
    indexAxis: horizontal ? "y" : "x",
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: "nearest", axis: horizontal ? "y" : "x", intersect: false },
    scales: horizontal
      ? { x: valueAxis, y: { ...categoryAxis, stacked: true } }
      : { x: categoryAxis, y: valueAxis },
    plugins: {
      legend: {
        position: "top",
        align: "start",
        labels: { color: COLORS.textSecondary, boxWidth: 12, boxHeight: 12 },
      },
      tooltip: {
        filter: (item) => item.raw !== null,
      },
    },
  };
}

/** Construit un tableau HTML (vue accessible des données). */
function renderTable(container, headers, rows) {
  const table = document.createElement("table");
  table.className = "table table-sm";
  const thead = table.createTHead().insertRow();
  headers.forEach((h) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = h;
    thead.appendChild(th);
  });
  const tbody = table.createTBody();
  rows.forEach((row) => {
    const tr = tbody.insertRow();
    row.forEach((cell) => (tr.insertCell().textContent = cell));
  });
  container.replaceChildren(table);
}

function fetchJson(url) {
  return fetch(url).then((res) => {
    if (!res.ok) throw new Error(url + " : " + res.status);
    return res.json();
  });
}

// --- Sessions par mois ------------------------------------------------------
function sessionsChart(records) {
  const empty = !records.length;
  document.getElementById("emptySessions").hidden = !empty;
  document.getElementById("chartSessions").parentElement.hidden = empty;
  renderTable(
    document.getElementById("tableSessions"),
    ["Mois", "Sessions"],
    records.map((r) => [formatMonth(r.month), r.count])
  );
  if (empty) return;

  const options = baseOptions(false);
  options.plugins.legend.display = false; // une seule série : le titre la nomme
  new Chart(document.getElementById("chartSessions"), {
    type: "bar",
    data: {
      labels: records.map((r) => formatMonth(r.month)),
      datasets: [
        {
          label: "Sessions",
          data: records.map((r) => r.count),
          backgroundColor: COLORS.sessions,
          borderRadius: { topLeft: 4, topRight: 4 },
          borderSkipped: "start",
          maxBarThickness: 32,
        },
      ],
    },
    options,
    plugins: [valueLabels],
  });
}

// --- Produits par spot / par utilisateur (graphique filtré) ----------------
/**
 * Barres horizontales des produits d'une entité (spot ou utilisateur),
 * choisie dans une liste déroulante. Deux séries : utilisé / observé.
 */
function filteredProductsChart({ records, keyOf, labelOf, select, canvas, empty, table, entityLabel }) {
  const entities = new Map();
  records.forEach((r) => {
    if (!entities.has(keyOf(r))) entities.set(keyOf(r), labelOf(r));
  });

  const isEmpty = !entities.size;
  empty.hidden = !isEmpty;
  canvas.parentElement.hidden = isEmpty;
  select.disabled = isEmpty;
  renderTable(
    table,
    [entityLabel, "Produit", "Type", "Activités"],
    records.map((r) => [labelOf(r), r.product, CATEGORY_LABELS[r.category] || r.category, r.count])
  );
  if (isEmpty) return;

  select.replaceChildren();
  entities.forEach((label, key) => {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = label;
    select.appendChild(option);
  });

  const chart = new Chart(canvas, {
    type: "bar",
    data: { labels: [], datasets: [] },
    options: baseOptions(true),
    plugins: [valueLabels],
  });

  function update() {
    const selected = records.filter((r) => String(keyOf(r)) === select.value);
    const labels = selected.map((r) => r.product);
    // Une série par catégorie, toujours dans le même ordre et la même
    // couleur (la couleur suit la catégorie, jamais le rang).
    chart.data.labels = labels;
    chart.data.datasets = ["utilise", "detecte"].map((category) => ({
      label: CATEGORY_LABELS[category],
      data: selected.map((r) => (r.category === category ? r.count : null)),
      backgroundColor: COLORS[category],
      borderRadius: { topRight: 4, bottomRight: 4 },
      borderSkipped: "start",
      maxBarThickness: 22,
    }));
    // Hauteur selon le nombre de produits
    canvas.parentElement.style.height = Math.max(160, 48 + labels.length * 34) + "px";
    chart.resize();
    chart.update();
  }

  select.addEventListener("change", update);
  update();
}

document.addEventListener("DOMContentLoaded", function () {
  if (typeof Chart === "undefined") return;
  Chart.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', sans-serif";

  fetchJson("./api/v1/stats/sessions-by-month")
    .then((data) => sessionsChart(data.records))
    .catch(() => {
      document.getElementById("emptySessions").hidden = false;
      document.getElementById("emptySessions").textContent = "Données indisponibles.";
    });

  fetchJson("./api/v1/stats/products-by-spot")
    .then((data) =>
      filteredProductsChart({
        records: data.records,
        keyOf: (r) => r.spotId,
        labelOf: (r) => r.spot,
        select: document.getElementById("selectSpot"),
        canvas: document.getElementById("chartSpot"),
        empty: document.getElementById("emptySpot"),
        table: document.getElementById("tableSpot"),
        entityLabel: "Spot",
      })
    )
    .catch(() => {
      document.getElementById("emptySpot").hidden = false;
      document.getElementById("emptySpot").textContent = "Données indisponibles.";
    });

  fetchJson("./api/v1/stats/products-by-user")
    .then((data) =>
      filteredProductsChart({
        records: data.records,
        keyOf: (r) => r.userId,
        labelOf: (r) => r.user,
        select: document.getElementById("selectUser"),
        canvas: document.getElementById("chartUser"),
        empty: document.getElementById("emptyUser"),
        table: document.getElementById("tableUser"),
        entityLabel: "Utilisateur",
      })
    )
    .catch(() => {
      document.getElementById("emptyUser").hidden = false;
      document.getElementById("emptyUser").textContent = "Données indisponibles.";
    });
});

// --- Export CSV (authentifié) -----------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  const button = document.getElementById("btnExport");
  const message = document.getElementById("exportMessage");
  if (!button) return;

  button.addEventListener("click", function () {
    const token = localStorage.getItem("token");
    if (!token) {
      message.textContent = "Connectez-vous pour exporter les activités.";
      return;
    }
    button.disabled = true;
    message.textContent = "Préparation du fichier…";
    fetch("./api/v1/export/activities.csv", {
      headers: { Authorization: "Bearer " + token },
    })
      .then((res) => {
        if (res.status === 401) {
          localStorage.removeItem("token");
          throw new Error("Session expirée : reconnectez-vous.");
        }
        if (!res.ok) throw new Error("Export impossible pour le moment.");
        const disposition = res.headers.get("Content-Disposition") || "";
        const match = disposition.match(/filename="([^"]+)"/);
        return res.blob().then((blob) => ({
          blob,
          filename: match ? match[1] : "surfclean-activites.csv",
        }));
      })
      .then(({ blob, filename }) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        message.textContent = "Fichier téléchargé : " + filename;
      })
      .catch((err) => {
        message.textContent = err.message;
      })
      .finally(() => {
        button.disabled = false;
      });
  });
});
