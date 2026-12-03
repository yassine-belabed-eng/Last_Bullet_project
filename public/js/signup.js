const MESSAGES = {
  EMAIL_ALREADY_USED: "cette adresse mail est déjà utilisée",
  TOO_MANY_REQUESTS: "trop de tentatives, réessayez dans quelques minutes",
};

const CHAMPS = {
  userFirstName: "prénom",
  userLastName: "nom",
  userAge: "âge",
  userEmail: "adresse mail",
  userPassword: "mot de passe",
  userPasswordConf: "vérification du mot de passe",
};

/** Message lisible à partir de la réponse d'erreur de l'API. */
function messageErreur(body) {
  if (body.code === "INVALID_FIELD" && Array.isArray(body.fields)) {
    return body.fields
      .map((f) => (CHAMPS[f.field] || f.field) + " : " + f.message)
      .join(", ");
  }
  return MESSAGES[body.code] || "erreur inconnue";
}

document.addEventListener("DOMContentLoaded", function () {
  const inputFirstName = document.getElementById("inputFirstName");
  const inputLastName = document.getElementById("inputLastName");
  const inputEmail = document.getElementById("inputEmail");
  const inputAge = document.getElementById("inputAge");
  const inputPassword = document.getElementById("inputPassword");
  const inputPasswordConf = document.getElementById("inputVerifPassword");
  const btnSubmit = document.getElementById("btnSubmit");

  document
    .getElementById("inscription")
    .addEventListener("submit", function (e) {
      e.preventDefault();

      const firstname = inputFirstName.value.trim();
      const lastname = inputLastName.value.trim();
      const email = inputEmail.value.trim();
      const age = inputAge.value.trim();
      const pass = inputPassword.value.trim();
      const passConf = inputPasswordConf.value.trim();

      const body = JSON.stringify({
        userFirstName: firstname,
        userLastName: lastname,
        userAge: age,
        userEmail: email,
        userPassword: pass,
        userPasswordConf: passConf,
      });

      const headers = {
        Accept: "application/json",
        "Content-Type": "application/json",
      };

      fetch("./user/signup", {
        method: "POST",
        mode: "cors",
        headers,
        body,
      })
        .then((res) => {
          if (!res.ok) {
            res.json().then((body) => {
              console.error("Inscription refusée :", body.code);
              document.getElementById("erreur").textContent =
                "Impossible de s'inscrire : " + messageErreur(body);
            });

            return;
          }

          res.text().then((txt) => {
            localStorage.setItem("token", JSON.parse(txt).token);
            localStorage.setItem("email", email);
            document.location.replace("./");
          });
        })
        .catch((err) => {
          console.error(err);
          // Afficher l'erreur
        });
    });
});
