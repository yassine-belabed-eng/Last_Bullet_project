// Formulaire d'enregistrement d'une activité (page /activite).
// Envoie POST /activity/add avec le token de l'utilisateur connecté.

/** Même normalisation que le serveur (utils/slug.js) pour repérer un spot existant. */
function slugify(name) {
  return String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "2023-06-01" + "10:30" -> "202306011030" (format de la base). */
function toDate12(date, time) {
  if (!date || !time) return "";
  return date.replace(/-/g, "") + time.replace(":", "").slice(0, 4);
}

const CHAMPS = {
  dateBegin: "début",
  dateEnd: "fin",
  spotName: "nom du spot",
  spotAdress: "adresse",
  nbBathers: "baigneurs",
  nbFishingBoat: "bateaux de pêche",
  nbPleasureBoat: "bateaux de plaisance",
  nbSailBoat: "bateaux à voile",
  products: "produits utilisés",
  detectedProducts: "pollutions observées",
  detectedOther: "précision « Autre »",
};

document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("formActivity");
  const message = document.getElementById("formMessage");
  const btnSubmit = document.getElementById("btnSubmit");

  const inputSpotName = document.getElementById("inputNameSpot");
  const inputAdresseSpot = document.getElementById("inputAdresseSpot");
  const spotHint = document.getElementById("spotHint");
  const spotsList = document.getElementById("spotsList");
  const inputDateStart = document.getElementById("inputStartDate");
  const inputDateEnd = document.getElementById("inputEndDate");
  const inputHourStart = document.getElementById("inputStartHour");
  const inputHourEnd = document.getElementById("inputEndHour");
  const inputBathers = document.getElementById("inputNbBathers");
  const inputNbSailBoat = document.getElementById("inputNbSailBoat");
  const inputNbFishingBoat = document.getElementById("inputNbFishingBoat");
  const inputNbPleasureBoat = document.getElementById("inputNbPleasureBoat");
  const usedContainer = document.getElementById("usedProducts");
  const detectedContainer = document.getElementById("detectedProducts");
  const otherGroup = document.getElementById("detectedOtherGroup");
  const inputOther = document.getElementById("inputDetectedOther");

  /** slug -> spot existant */
  let spotsBySlug = new Map();

  function showMessage(type, text) {
    message.className = "alert alert-" + type;
    message.textContent = text;
  }

  function clearMessage() {
    message.className = "";
    message.textContent = "";
  }

  // --- Connexion requise ---------------------------------------------------
  const token = localStorage.getItem("token");
  if (!token) {
    document.getElementById("loginRequired").hidden = false;
    form.hidden = true;
    return;
  }

  // --- Valeurs par défaut : aujourd'hui -------------------------------------
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const today =
    now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
  inputDateStart.value = today;
  inputDateEnd.value = today;
  inputDateStart.max = today;
  inputDateStart.addEventListener("change", function () {
    if (!inputDateEnd.value || inputDateEnd.value < inputDateStart.value) {
      inputDateEnd.value = inputDateStart.value;
    }
  });

  // --- Spots existants -----------------------------------------------------
  function loadSpots() {
    return fetch("./api/v1/spots")
      .then((res) => (res.ok ? res.json() : { spots: [] }))
      .then((data) => {
        spotsBySlug = new Map();
        spotsList.replaceChildren();
        data.spots.forEach((spot) => {
          spotsBySlug.set(spot.slug || slugify(spot.name), spot);
          const option = document.createElement("option");
          option.value = spot.name;
          option.label = spot.address;
          spotsList.appendChild(option);
        });
        updateSpotHint();
      })
      .catch(() => {});
  }

  function updateSpotHint() {
    const name = inputSpotName.value.trim();
    const spot = name ? spotsBySlug.get(slugify(name)) : null;
    spotHint.classList.toggle("spot-existant", Boolean(spot));
    spotHint.classList.toggle("text-muted", !spot);
    if (spot) {
      spotHint.textContent =
        "Spot existant : « " + spot.name + " » (" + spot.address + ")";
      if (!inputAdresseSpot.value.trim()) {
        inputAdresseSpot.value = spot.address;
      }
    } else if (name) {
      spotHint.textContent = "Nouveau spot : il sera créé à l'enregistrement.";
    } else {
      spotHint.textContent =
        "Choisissez un spot existant pour éviter les doublons.";
    }
  }

  inputSpotName.addEventListener("input", updateSpotHint);
  inputSpotName.addEventListener("change", updateSpotHint);

  // --- Produits (cases à cocher générées depuis l'API) ----------------------
  function checkbox(product, prefix) {
    const col = document.createElement("div");
    col.className = "col-12 col-sm-6 col-lg-4";
    const wrapper = document.createElement("div");
    wrapper.className = "custom-control custom-checkbox mb-2";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.className = "custom-control-input";
    input.id = prefix + product.id;
    input.value = product.name;
    input.name = prefix;
    const label = document.createElement("label");
    label.className = "custom-control-label";
    label.htmlFor = input.id;
    label.textContent = product.name;
    wrapper.append(input, label);
    col.appendChild(wrapper);
    return col;
  }

  function loadProducts() {
    return fetch("./api/v1/products")
      .then((res) => {
        if (!res.ok) throw new Error(res.status);
        return res.json();
      })
      .then((data) => {
        usedContainer.replaceChildren();
        detectedContainer.replaceChildren();
        data.products.forEach((product) => {
          if (product.category === "detecte") {
            const box = checkbox(product, "detected");
            detectedContainer.appendChild(box);
            if (product.name === "Autre") {
              box.querySelector("input").addEventListener("change", (e) => {
                otherGroup.hidden = !e.target.checked;
                if (!e.target.checked) inputOther.value = "";
              });
            }
          } else {
            usedContainer.appendChild(checkbox(product, "used"));
          }
        });
      })
      .catch(() => {
        usedContainer.textContent = "Impossible de charger les produits.";
        detectedContainer.textContent = "";
      });
  }

  function checkedValues(container) {
    return Array.from(container.querySelectorAll("input:checked")).map(
      (i) => i.value
    );
  }

  loadSpots();
  loadProducts();

  // --- Envoi ---------------------------------------------------------------
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearMessage();

    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      showMessage("danger", "Merci de compléter les champs en rouge.");
      return;
    }

    const dateBegin = toDate12(inputDateStart.value, inputHourStart.value);
    const dateEnd = toDate12(inputDateEnd.value, inputHourEnd.value);
    if (dateEnd <= dateBegin) {
      showMessage("danger", "La fin de l'activité doit être après le début.");
      inputHourEnd.focus();
      return;
    }

    const body = {
      dateBegin,
      dateEnd,
      spotName: inputSpotName.value.trim(),
      spotAdress: inputAdresseSpot.value.trim(),
      nbBathers: inputBathers.value,
      nbFishingBoat: inputNbFishingBoat.value,
      nbPleasureBoat: inputNbPleasureBoat.value,
      nbSailBoat: inputNbSailBoat.value,
      products: checkedValues(usedContainer),
      detectedProducts: checkedValues(detectedContainer),
      detectedOther: inputOther.value.trim(),
    };

    btnSubmit.disabled = true;
    fetch("./activity/add", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(body),
    })
      .then((res) =>
        res
          .json()
          .catch(() => ({}))
          .then((data) => ({ res, data }))
      )
      .then(({ res, data }) => {
        if (res.status === 401) {
          localStorage.removeItem("token");
          showMessage(
            "warning",
            "Votre session a expiré : reconnectez-vous puis renvoyez le formulaire."
          );
          return;
        }
        if (!res.ok) {
          const details = Array.isArray(data.fields)
            ? " : " +
              data.fields
                .map((f) => (CHAMPS[f.field] || f.field) + " " + f.message)
                .join(", ")
            : "";
          showMessage("danger", "Activité non enregistrée" + details + ".");
          return;
        }
        showMessage("success", "Activité enregistrée, merci !");
        form.classList.remove("was-validated");
        form
          .querySelectorAll("input[type=checkbox]")
          .forEach((c) => (c.checked = false));
        otherGroup.hidden = true;
        inputOther.value = "";
        loadSpots();
      })
      .catch(() => {
        showMessage("danger", "Erreur réseau : activité non enregistrée.");
      })
      .finally(() => {
        btnSubmit.disabled = false;
      });
  });
});
