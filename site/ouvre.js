// Ouverture de l'app installée : petit chargeur (le reste est chargé seulement si besoin).
// - au lancement de l'app installée, joue l'animation choisie (une fois par session) ;
// - 5 touchers rapides sur le texte du pied de page ouvrent le panneau de choix (app installée seulement,
//   ou n'importe où avec ?labo dans l'adresse pour essayer sur ordinateur).
(function () {
  var app = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var labo = /[?&]labo\b/.test(location.search);
  if (!app && !labo) return;
  var reduit = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var choix = null; try { choix = JSON.parse(localStorage.getItem("pqc-ouverture")); } catch (e) { choix = null; }

  var auto = !reduit && choix && choix.id && choix.id !== "aucune" && !sessionStorage.getItem("pqc-ouvert");
  if (auto) {
    try { sessionStorage.setItem("pqc-ouvert", "1"); } catch (e) { /* pas de stockage de session */ }
    var v = document.createElement("div"); v.id = "ouv-voile"; v.style.cssText = "position:fixed;inset:0;background:#0f2436;z-index:9998";
    document.documentElement.appendChild(v);
    setTimeout(function () { var x = document.getElementById("ouv-voile"); if (x) x.remove(); }, 6000); // filet de sécurité
  }
  function mod() { return import("./ouverture/index.js"); }
  document.addEventListener("DOMContentLoaded", function () {
    if (auto) mod().then(function (m) { return m.jouer(choix.id, { grav: choix.grav, fin: choix.fin }); }).catch(function () { var x = document.getElementById("ouv-voile"); if (x) x.remove(); });
    var n = 0, t0 = 0, cible = document.querySelector(".site-footer p");
    if (!cible) return;
    cible.addEventListener("click", function () {
      var now = Date.now(); if (now - t0 > 2500) n = 0; if (!n) t0 = now; n++;
      if (n >= 5) { n = 0; mod().then(function (m) { m.ouvrirPanneau(); }); }
    });
  });
})();
