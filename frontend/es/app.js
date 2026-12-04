/* Built by tools/make_es_js.py from frontend/app.js. Do not edit: change the English file or tools/es_js_text.py. */
/* Dear Deadline: screens.
   Everything the person types stays in this page's memory. Nothing is written
   to cookies or browser storage, and closing the tab forgets it all. */
(function () {
  "use strict";

  var state;
  var screen = document.getElementById("screen");
  var datebar = document.getElementById("datebar");
  var STEPS = ["Your notice", "Sus fechas", "A few questions", "Your options"];
  // The page and the helper behind it are released together. If the helper
  // answering is older than this page, say so plainly instead of failing later.
  var NEEDS_VERSION = "0.15.0";
  var stale = false;
  /* Set by the Spanish page (es/shell.js): which helpers it has, where the others are, and its own addresses for the helper program. */
  var ES = window.DD_ES || null;

  function reset() {
    state = { meta: state ? state.meta : null, facts: {}, answers: {}, statements: {}, budget: {}, result: null, sample: null, read: {}, otherDates: [], picture: null, photoLines: {}, q: 0 };
  }
  reset();

  // ---------- small helpers ----------

  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    el.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") el.textContent = attrs[k];
      else if (k === "style") el.style.cssText = attrs[k];
      else if (k === "on") Object.keys(attrs.on).forEach(function (ev) { el.addEventListener(ev, attrs.on[ev]); });
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) el.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  // Replace an element's contents. Goes through h() so nested lists are flattened.
  function fill(el, children) {
    var holder = h("div", {}, children);
    el.replaceChildren.apply(el, Array.prototype.slice.call(holder.childNodes));
  }

  /* A screen's "Back" button becomes a "Go back" link at the top of the card, where people look for it first. */
  function goBackOnTop() {
    var buttons = screen.querySelectorAll("button.quiet"), back = null;
    for (var i = 0; i < buttons.length; i++) if (buttons[i].textContent === "Atrás") { back = buttons[i]; break; }
    if (!back) return;
    var row = back.parentNode;
    back.className = "back"; back.textContent = "Volver";
    screen.insertBefore(back, screen.firstChild);
    if (row && row.classList.contains("row") && !row.children.length) row.remove();
  }

  /* At the end of a result: the helpers people most often need next. Only on result screens,
     which are the ones with a "Print this" button, so forms stay short. */
  var NAMES = {
    "overpayment": "El Seguro Social dice que me pagó de más", "check-amount": "No entiendo cómo llegaron a esa cantidad", "notice-check": "¿Está completo mi aviso de pago de más?",
    "withholding": "Me están quitando demasiado de mi pago", "disability-ended": "Dicen que mi incapacidad terminó", "decision-appeal": "Me negaron un beneficio o no estoy de acuerdo con una decisión",
    "disability-wait": "Mi caso de incapacidad está tardando demasiado", "ssa-call": "No logro comunicarme con el Seguro Social", "locked-out": "No puedo entrar a mi cuenta del Seguro Social",
    "find-letter": "Otra carta del Seguro Social", "medicare-letter": "Un aviso, una factura o una negación de Medicare", "medicare-bill": "¿La factura de mi médico coincide con mi resumen de Medicare?",
    "medicare-costs": "¿Podría un programa pagar mis costos de Medicare?", "plan-appeal": "Mi plan de Medicare negó atención o un medicamento", "renewal": "Revisar mi renovación antes de enviarla",
    "asked-again": "Me pidieron otra vez pruebas que ya envié", "benefit-hearing": "Me negaron, redujeron o quitaron SNAP o Medicaid", "hearing-prep": "Prepararme para mi audiencia",
    "hearing-decision": "Gané mi audiencia, pero nada cambió", "paperwork": "Perdí Medicaid o SNAP por papeles", "medicaid-ending": "Mi Medicaid se termina",
    "work-rules": "Mantener SNAP o Medicaid con las reglas de 80 horas", "missed-interview": "Falté a mi entrevista de SNAP", "stolen-snap": "Me robaron mis beneficios de SNAP",
    "work-check": "Trabajo mientras recibo beneficios", "ssi-limit": "¿Estoy por debajo del límite de $2,000 de SSI?", "report-change": "Algo cambió en mi vida",
    "filed": "Llevar un registro de lo que envié", "is-it-real": "¿Es real este mensaje?", "helper-permission": "¿Puede alguien hablar con la agencia por mí?",
    "helper-board": "Ayudo a varias personas", "earnings-record": "¿Falta un año en mi registro de ganancias?", "fema-proof": "FEMA pide pruebas de que yo vivía allí",
    "late-appeal": "Se me pasó el plazo para apelar", "payment-missing": "Mi pago no llegó", "benefit-offset": "Me quitan parte de mi beneficio por una deuda",
    "medicare-irmaa": "Mi prima de Medicare es más alta por mis ingresos", "after-death": "Murió alguien que recibía beneficios",
    "work-restart": "Mis beneficios se detuvieron cuando volví a trabajar", "ssi-help": "Mi SSI bajó por la ayuda que recibo", "amount-changed": "La cantidad de mi beneficio cambió",
    "snap-overpayment": "El estado dice que me pagó SNAP de más", "va-debt": "Recibí una carta de deuda del VA", "disability-review": "Me enviaron un formulario de revisión de incapacidad",
    "ra-overpayment": "Florida dice que me pagó desempleo de más", "voucher-ending": "Me van a quitar mi vale de vivienda (Sección 8)", "estate-recovery": "Medicaid pide dinero de la sucesión de un familiar",
    "partb-late": "No me inscribí a tiempo en la Parte B de Medicare", "fairness-act": "Tengo una pensión pública. ¿Cambió mi Seguro Social?",
    "benefit-math": "Revisar cómo calcularon mi beneficio de jubilación",
    "notice-code": "Buscar el número de mi carta", "earn-more": "Si gano más, ¿qué pasa con mis beneficios?",
    "no-answer": "Envié algo y nadie me contestó", "other-programs": "Otras ayudas para las que podría calificar",
    "proof-of-benefits": "Obtener prueba de mis beneficios", "payee": "Ayuda con un representante de beneficiario",
    "black-out": "Tapar datos privados", "photos-to-pdf": "Hacer un solo PDF con mis fotos", "shrink-file": "Achicar un archivo al límite para subirlo",
    "monthly-income": "Ingreso mensual de mi pago", "payee-log": "Registro de gastos del representante de beneficiario", "cover-sheet": "Hoja de presentación para fax o correo", "day-counter": "Contador de días",
    "my-benefits": "Mis beneficios", "my-case": "Mi caso", "learn": "Entender su situación", "glossary": "Glosario", "rent-check": "Revisar cómo calcularon mi renta de vivienda", "utility-shutoff": "Me pueden cortar la luz o el gas",
    "wic-practice": "Practicar una primera compra con WIC"
  };
  /* Program guides: who each program is for and where to apply. The facts and links come from rules/programs.json. */
  var GUIDES = [
    { id: "snap", name: "SNAP: ayuda para comida", line: "Money each month for groceries on an EBT card. Florida: apply through ACCESS.", keys: "snap food stamps ebt groceries access apply" },
    { id: "medicaid", name: "Medicaid", line: "Free or low-cost health coverage. Florida: apply through ACCESS; children may get KidCare.", keys: "medicaid health coverage kidcare access apply" },
    { id: "social-security", name: "Seguro Social: jubilación, sobrevivientes e incapacidad", line: "Monthly benefits based on work: when and how to apply.", keys: "social security retirement survivors disability ssdi apply" },
    { id: "ssi", name: "SSI", line: "Monthly payments for people 65 or older, blind or disabled, with little income and few resources.", keys: "ssi supplemental security income apply disability" },
    { id: "medicare", name: "Medicare", line: "Health insurance at 65 or after disability benefits: when to sign up and help with costs.", keys: "medicare sign up enroll part a part b extra help savings" },
    { id: "housing", name: "Ayuda para la vivienda", line: "Housing Choice Vouchers and public housing: where to apply and how waiting lists work.", keys: "housing section 8 voucher public housing rent apply waiting list pha" },
    { id: "energy", name: "Ayuda con las facturas de energía", line: "LIHEAP: help paying heating, cooling and crisis energy bills. Florida: through local agencies.", keys: "liheap energy electric bill heating cooling utility help apply" },
    { id: "phone", name: "Descuento de teléfono e internet", line: "Lifeline: a monthly discount on phone or internet for people on certain programs or with low income.", keys: "lifeline phone internet discount broadband" },
    { id: "wic", name: "WIC", line: "Food, nutrition help and breastfeeding support for pregnant women, new mothers, babies and children under 5.", keys: "wic women infants children formula pregnant baby" },
    { id: "school-meals", name: "Comidas escolares gratis o a precio reducido", line: "Meals at school for children in families with low income or on SNAP.", keys: "school meals lunch breakfast free reduced price children" },
    { id: "child-care", name: "Ayuda para pagar el cuidado de niños", line: "Florida School Readiness and VPK: where to apply.", keys: "child care daycare school readiness vpk subsidy" },
    { id: "unemployment", name: "Desempleo", line: "Florida Reemployment Assistance: who can apply and how.", keys: "unemployment reemployment assistance job lost laid off florida" },
    { id: "tax-credits", name: "Créditos de impuestos y ayuda gratis con los impuestos", line: "The Earned Income Tax Credit, the Child Tax Credit and free tax preparation.", keys: "eitc earned income tax credit child tax credit free tax help vita refund" },
    { id: "health-insurance", name: "Seguro médico del Mercado", line: "Plans at HealthCare.gov, with savings based on income, and when you can sign up.", keys: "healthcare.gov marketplace obamacare aca health insurance plan" },
    { id: "student-aid", name: "Ayuda para estudiar", line: "The FAFSA for federal grants, work-study and loans for college or career school.", keys: "fafsa pell grant student aid college financial aid" },
    { id: "veterans", name: "Beneficios para veteranos", line: "VA health care, disability compensation and pension: where to apply.", keys: "va veterans benefits disability compensation pension health care" }
  ];
  GUIDES.forEach(function (g) { NAMES["program/" + g.id] = g.name; });
  /* The library: plain-language articles. Each sentence comes from a sourced rule row (rules/library.json). */
  var ARTICLES = [
    { id: "overpayment", name: "Si el Seguro Social dice que le pagaron de más", line: "Lo que un aviso de sobrepago tiene que decirle, los plazos que le protegen y lo que puede pedir.", keys: "overpayment paid too much waiver appeal repay withhold" },
    { id: "appeal-steps", name: "Cómo funciona una apelación al Seguro Social", line: "El plazo para apelar una decisión, y los cuatro pasos por los que puede pasar una apelación.", keys: "appeal reconsideration hearing judge appeals council court denied" },
    { id: "good-cause", name: "¿Se le pasó el plazo para apelar? Cómo pedir más tiempo", line: "Todavía puede pedirlo después del plazo. Esto es lo que mira el Seguro Social y las razones que acepta.", keys: "good cause late missed deadline more time extension" },
    { id: "deadlines", name: "Cómo se cuentan los plazos de los beneficios", line: "Cuándo empieza a correr el plazo de una carta, qué pasa con los fines de semana y feriados, y cómo contar los días.", keys: "deadline count days weekend holiday mail 5 days received" },
    { id: "disability-ended", name: "Cuando suspenden los beneficios por incapacidad", line: "Cómo seguir recibiendo los pagos mientras apela, los plazos y los formularios.", keys: "disability ended cessation continue benefits ssa-792 ssa-789 appeal" },
    { id: "disability-review", name: "Revisiones de la incapacidad", line: "Por qué el Seguro Social revisa los beneficios por incapacidad, cada cuánto, y qué pasa si no contesta.", keys: "continuing disability review cdr ssa-455 ssa-454 redetermination" },
    { id: "work-disability", name: "Trabajar mientras recibe beneficios por incapacidad", line: "El período de trabajo de prueba, los 36 meses que siguen, y cómo reanudar los beneficios si tiene que dejar de trabajar.", keys: "work disability trial work period sga substantial gainful activity ticket to work expedited reinstatement" },
    { id: "work-retirement", name: "Trabajar mientras recibe beneficios de jubilación", line: "La prueba de ganancias antes de la plena edad de jubilación, y por qué los beneficios retenidos no se pierden.", keys: "work retirement earnings test full retirement age withheld" },
    { id: "ssi-resources", name: "El límite de $2,000 del SSI en lo que tiene", line: "Qué cuenta para el límite, qué no cuenta, y cómo evitar un sobrepago.", keys: "ssi resources limit 2000 bank savings able account" },
    { id: "ssi-living", name: "Cómo afecta al SSI la ayuda con el alquiler y las cuentas", line: "Por qué el SSI puede bajar cuando otra persona paga sus gastos de vivienda, y cuándo no baja.", keys: "ssi in-kind support maintenance shelter rent living arrangement" },
    { id: "reporting", name: "Cambios que tiene que informar al Seguro Social", line: "Qué informar, con qué rapidez, y qué pasa si no lo hace.", keys: "report change address work income move marriage" },
    { id: "part-b-late", name: "Inscribirse tarde en la Parte B de Medicare", line: "La multa por inscripción tardía, cuándo puede inscribirse, y los períodos especiales que evitan la multa.", keys: "medicare part b late penalty enrollment special enrollment period" },
    { id: "irmaa", name: "Primas de Medicare más altas por sus ingresos (IRMAA)", line: "Cómo los ingresos de hace dos años fijan su prima de la Parte B, y cómo pedir una nueva decisión.", keys: "irmaa income related monthly adjustment amount premium ssa-44" },
    { id: "medicare-costs", name: "Ayuda para pagar los costos de Medicare", line: "Los Programas de Ahorros de Medicare y la Ayuda Adicional: qué pagan y los límites de ingresos.", keys: "medicare savings program qmb slmb qi extra help premium" },
    { id: "medicare-bills", name: "Facturas, avisos y apelaciones de planes de Medicare", line: "Cómo leer un Resumen de Medicare (Medicare Summary Notice), revisar una factura y apelar la negación de un plan.", keys: "medicare summary notice bill advantage plan denial appeal drug" },
    { id: "fair-hearings", name: "Audiencias imparciales del SNAP y Medicaid", line: "Cómo pedir una audiencia en Florida, seguir recibiendo beneficios mientras espera, y sus derechos en la audiencia.", keys: "fair hearing snap medicaid florida dcf appeal continue benefits" },
    { id: "renewals", name: "Renovaciones, pedidos de pruebas y casos cerrados por papeles", line: "Cuánto tiempo le dan, qué tiene que hacer primero la agencia, y cómo reabrir un caso cerrado por papeles.", keys: "renewal recertification proof verification closed paperwork reopen" },
    { id: "snap-overpayment", name: "Cuando el estado dice que recibió SNAP de más", line: "Los tres tipos de reclamos del SNAP, cuánto pueden descontar cada mes, y su derecho a una audiencia.", keys: "snap overpayment claim repay ipv household error agency error" },
    { id: "snap-work-rules", name: "Las reglas de trabajo del SNAP y Medicaid", line: "El requisito de trabajo, el límite de 3 meses, quién está exento, y cómo se cuentan los meses.", keys: "snap work requirement abawd 80 hours time limit exempt medicaid work" },
    { id: "stolen-snap", name: "Si le robaron sus beneficios del SNAP", line: "Qué hacer en seguida, y cómo proteger su tarjeta EBT.", keys: "stolen snap ebt skimming card lock pin" },
    { id: "payee", name: "Representantes de beneficiario", line: "Cuando otra persona maneja los beneficios de alguien: derechos, apelaciones, deberes e informes.", keys: "representative payee manage benefits misuse" },
    { id: "permission", name: "Dejar que alguien le ayude con una agencia", line: "Qué formulario permite que un familiar o alguien que le ayuda hable por usted con el Seguro Social, Medicare o el DCF de Florida.", keys: "authorized representative ssa-1696 ssa-3288 cms-10106 permission help" },
    { id: "scams", name: "Cómo reconocer una estafa con beneficios", line: "Lo que las agencias nunca hacen, cómo revisar un mensaje, y dónde denunciarlo.", keys: "scam fraud fake call text phishing" },
    { id: "after-death", name: "Cuando muere alguien que recibía beneficios", line: "Qué pagos hay que devolver, el pago de $255, los beneficios para sobrevivientes y la recuperación de Medicaid de la herencia.", keys: "death died survivors 255 return payment estate recovery" },
    { id: "housing-rent", name: "Cómo se calcula el alquiler de la vivienda", line: "Cómo fija su alquiler la autoridad de vivienda, las deducciones, y cómo pedir una revisión cuando cambian sus ingresos.", keys: "rent 30 percent income housing voucher public housing deductions" },
    { id: "utility-shutoff", name: "Si le pueden cortar la luz o el gas", line: "Las reglas de Florida sobre avisos de corte, necesidades médicas, disputas y ayuda para pagar la factura.", keys: "utility shutoff electric gas disconnect liheap medical" },
    { id: "va-debt", name: "Cartas de deuda de VA", line: "Renuncias (waivers), plazos para detener el cobro, y apelaciones de deudas de beneficios de VA.", keys: "va debt waiver veterans overpayment 5655" },
    { id: "ra-overpayment", name: "Sobrepagos de desempleo en Florida", line: "La apelación de 20 días, cómo se cobra el pago, y cuándo no se puede descontar de beneficios futuros.", keys: "unemployment reemployment assistance overpayment appeal florida" },
    { id: "medicaid-ending", name: "Cuando termina Medicaid", line: "Opciones de cobertura después de Medicaid: KidCare para niños y HealthCare.gov para adultos.", keys: "medicaid ending lost coverage kidcare healthcare.gov marketplace" },
    { id: "offsets", name: "Cuando le descuentan otras deudas de los beneficios", line: "Qué deudas se pueden descontar del Seguro Social, cuáles no, y el aviso que tiene que recibir antes.", keys: "garnish offset student loan debt treasury levy" }
  ];
  ARTICLES.forEach(function (a) { NAMES["learn/" + a.id] = a.name; });
  function articleWay(a) { var f = function () { location.hash = "learn/" + a.id; }; f.where = "learn/" + a.id; return way(a.name, a.line, f, null, null, a.keys); }

  function guideWay(g) { var f = function () { location.hash = "program/" + g.id; }; f.where = "program/" + g.id; return way(g.name, g.line, f, null, null, g.keys); }
  var RELATED = {
    "overpayment": ["withholding", "check-amount", "notice-check"], "check-amount": ["overpayment", "notice-check"], "notice-check": ["overpayment", "check-amount"],
    "withholding": ["overpayment", "ssa-call"], "disability-ended": ["decision-appeal", "disability-wait"], "decision-appeal": ["disability-wait", "helper-permission"],
    "disability-wait": ["ssa-call", "helper-permission"], "ssa-call": ["filed", "locked-out"], "locked-out": ["ssa-call", "is-it-real"], "find-letter": ["ssa-call", "filed"],
    "medicare-letter": ["plan-appeal", "medicare-bill", "medicare-costs"], "medicare-bill": ["medicare-costs", "medicare-letter"], "medicare-costs": ["medicare-bill", "plan-appeal"],
    "plan-appeal": ["helper-permission", "filed"], "renewal": ["asked-again", "paperwork"], "asked-again": ["paperwork", "filed"],
    "benefit-hearing": ["hearing-prep", "hearing-decision"], "hearing-prep": ["hearing-decision", "helper-permission"], "hearing-decision": ["filed", "benefit-hearing"],
    "paperwork": ["renewal", "benefit-hearing", "medicaid-ending"], "medicaid-ending": ["paperwork", "benefit-hearing"], "work-rules": ["renewal", "benefit-hearing"],
    "missed-interview": ["renewal", "benefit-hearing"], "stolen-snap": ["is-it-real", "filed"], "rent-check": ["filed"], "utility-shutoff": ["filed"],
    "work-check": ["report-change", "ssi-limit"], "ssi-limit": ["report-change", "overpayment"], "report-change": ["work-check", "filed"], "filed": ["asked-again", "ssa-call"],
    "is-it-real": ["stolen-snap", "locked-out"], "helper-permission": ["helper-board"], "helper-board": ["helper-permission"],
    "late-appeal": ["decision-appeal", "filed"], "payment-missing": ["ssa-call", "locked-out"], "benefit-offset": ["withholding", "ssa-call"],
    "medicare-irmaa": ["medicare-costs", "filed"], "after-death": ["ssa-call", "filed"], "work-restart": ["work-check", "ssa-call"],
    "ssi-help": ["report-change", "ssi-limit"], "amount-changed": ["withholding", "medicare-irmaa"],
    "snap-overpayment": ["benefit-hearing", "hearing-prep", "filed"], "va-debt": ["benefit-offset", "filed"], "disability-review": ["disability-ended", "ssa-call"],
    "ra-overpayment": ["filed", "benefit-offset"], "voucher-ending": ["rent-check", "hearing-prep"], "estate-recovery": ["after-death", "filed"],
    "partb-late": ["medicare-costs", "medicare-irmaa"], "fairness-act": ["amount-changed", "ssa-call"],
    "benefit-math": ["earnings-record", "amount-changed"],
    "notice-code": ["find-letter", "medicare-letter"], "earn-more": ["work-check", "report-change", "other-programs"],
    "no-answer": ["filed", "ssa-call", "helper-permission"], "other-programs": ["medicare-costs", "earn-more"],
    "proof-of-benefits": ["asked-again", "renewal"], "payee": ["helper-permission", "report-change"]
  };
  function related() {
    var where = (location.hash || "").replace(/^#/, "").split("/")[0], list = RELATED[where === "letter" ? "medicare-letter" : where];
    if (!list) return;
    var printing = Array.prototype.some.call(screen.querySelectorAll("button"), function (b) { return b.textContent === "Imprimir esto"; });
    if (!printing) return;
    screen.appendChild(h("nav", { class: "related", "aria-label": "Lo que suele hacer falta después" }, h("p", { text: "Lo que suele hacer falta después" }),
      h("ul", {}, list.map(function (k) { return h("li", {}, h("a", { href: ES && ES.elsewhere[k] ? ES.home + "#" + ES.elsewhere[k] : "#" + k, text: NAMES[k] })); }),
        BOARD_FOR[where] && window.Modules && window.Modules.community ? h("li", { class: "community-link" }, h("a", { href: "#community/" + BOARD_FOR[where], text: "Talk with others about this" })) : null,
        h("li", {}, h("a", { href: ES ? ES.home : "/", text: "Todas las herramientas", on: { click: function (ev) { ev.preventDefault(); location.hash = ""; } } })))));
  }

  /* "Did this help?" under a finished kit: one tap, counted with the helper's name and nothing else. */
  var answered = {};
  function helpedBox() {
    var where = partNow();
    if (!where || answered[where] || !state.meta || !state.meta.counting) return;
    var kit = Array.prototype.some.call(screen.querySelectorAll("button"), function (b) { return /^Print\b/.test(b.textContent); });
    if (!kit) return;
    var box = h("section", { class: "helped", "aria-labelledby": "helped-title" });
    function answer(value) {
      return function () {
        answered[where] = true;
        try { fetch("/api/helped", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ module: where, answer: value }) }).catch(function () {}); } catch (e) { /* never in the way */ }
        fill(box, [h("p", { class: "helped-thanks", role: "status", text: "Gracias. Se contó su respuesta y no se envió nada más." })]);
      };
    }
    fill(box, [h("h2", { id: "helped-title", text: "¿Le ayudó esto?" }),
      h("p", { class: "small", text: "Un toque. Solo se cuenta su respuesta, con el nombre de esta herramienta. Puede volver y responder cuando la agencia le conteste." }),
      h("div", { class: "helped-row" },
        [["yes", "Sí"], ["partly", "En parte"], ["no", "No"], ["waiting", "Todavía espero respuesta"]].map(function (o) {
          return h("button", { type: "button", class: "quiet", text: o[1], on: { click: answer(o[0]) } });
        }))]);
    screen.appendChild(box);
  }

  /* The thin line under the card: how far through the whole helper this screen is. */
  function overall() {
    var box = document.getElementById("overall"), bar = screen.querySelector(".progress");
    if (!box) return;
    if (!bar) { box.hidden = true; return; }
    var pct = bar.getAttribute("data-pct");
    document.getElementById("overall-fill").style.setProperty("--pct", pct + "%");
    document.getElementById("overall-text").textContent = pct + "% complete";
    box.hidden = false;
  }

  function show() {
    document.body.classList.remove("landing");            // only the home page is wide
    fill(screen, Array.prototype.slice.call(arguments));
    goBackOnTop(); overall(); related(); helpedBox();
    screen.classList.remove("in"); void screen.offsetWidth; screen.classList.add("in");   // restart the settle-in
    document.getElementById("main").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  /* One anonymous tally mark per part and stage, at most once per page load. No details are sent. */
  var counted = {}, example = false;
  /* A made-up example has been opened: until the next start, marks are tallied apart. */
  function trying() { example = true; }
  function count(part, stage, late) {
    if (stage === "start") example = false;
    var key = part + "." + stage + (example ? ".sample" : "");
    if (counted[key] || !state.meta || !state.meta.counting) return;
    counted[key] = true;
    try { fetch("/api/count", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ module: part, event: stage, late: late === true, sample: example }) }).catch(function () {}); } catch (e) { /* counting never gets in the way */ }
  }
  /* One case file for this visit: letters with their dates, and what was sent. It lives in the page
     until the person saves it as a file; this site keeps nothing. */
  window.__case = window.__case || { entries: [], letters: [] };
  /* "Add to my timeline": keeps this letter's dates beside every other letter's; a later letter never replaces them. */
  function timelineButton(title, noticeDate, dates) {
    var btn = quiet("Agregar estas fechas a mi cronología", function () {
      var keep = dates.filter(function (d) { return d && /^\d{4}-\d{2}-\d{2}$/.test(d.date || ""); }).map(function (d) { return { label: String(d.label || "").slice(0, 160), date: d.date }; });
      window.__case.letters.push({ title: String(title).slice(0, 160), notice_date: noticeDate || "", dates: keep, added: new Date().toISOString().slice(0, 10) });
      btn.textContent = "Agregado. Ver mi cronología"; btn.onclick = function () { location.hash = "filed"; };
    });
    return btn;
  }
  /* Save unfinished work as a file, and open it again later. Only the module's own answers are saved. */
  var PROGRESS = "benefits-letter-helper-progress";
  function saveProgress(module, data) {
    return quiet("Save my progress as a file", function () {
      window.UI.download("my-progress-" + module + ".json", "application/json", JSON.stringify({ kind: PROGRESS, version: 1, module: module, saved: new Date().toISOString().slice(0, 10), data: typeof data === "function" ? data() : data }, null, 1));
    });
  }
  function openProgress(file, status) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var d; try { d = JSON.parse(String(fr.result)); } catch (e) { d = null; }
      var to = { bill: "medicare-bill", rent: "rent-check", renewal: "renewal", workrules: "work-rules" };
      if (!d || d.kind !== PROGRESS || !to[d.module] || !window.Modules[d.module] || !window.Modules[d.module].resume) { status.textContent = "That file is not saved work from this site."; return; }
      window.__resume = { module: d.module, data: d.data }; location.hash = to[d.module];
    };
    fr.readAsText(file);
  }
  /* A module's start() calls this first: if saved work is waiting for it, it is handed over. */
  /* Saved work is only ever text, numbers, yes/no and lists of those; anything else is dropped. */
  function plain(v, depth) {
    depth = depth || 0;
    if (depth > 4) return null;
    if (typeof v === "string") return v.slice(0, 500);
    if (typeof v === "number" || typeof v === "boolean" || v === null) return v;
    if (Array.isArray(v)) return v.slice(0, 50).map(function (x) { return plain(x, depth + 1); });
    if (typeof v === "object") { var o = {}; Object.keys(v).slice(0, 60).forEach(function (k) { if (/^[a-z_0-9]{1,40}$/.test(k)) o[k] = plain(v[k], depth + 1); }); return o; }
    return null;
  }
  function takeResume(module) { var r = window.__resume; if (r && r.module === module) { window.__resume = null; return plain(r.data); } return null; }

  /* "I sent this": opens the record of what was sent with this kit's details filled in. */
  function sentButton(what, about, how) {
    return quiet("Ya envié esto: agregarlo a mi registro", function () { window.__record = { what: what, about: about || "", how: how || "mail" }; location.hash = "filed"; });
  }
  function isLate(result) { return result.deadlines.items.some(function (i) { return i.id === "appeal" && i.status === "passed"; }); }

  function api(path, body) {
    if (ES && ES.api[path]) path = ES.api[path];
    var opts = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
    return fetch(path, opts).then(function (res) {
      return res.json().then(function (data) { return { ok: res.ok, data: data }; });
    });
  }

  var MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function niceDate(iso) {
    var p = iso.split("-");
    return Number(p[2]) + " de " + MONTHS[Number(p[1]) - 1] + " de " + p[0];
  }
  function daysText(item) {
    if (item.status === "today") return "Hoy";
    if (item.status === "passed") return "Venció hace " + Math.abs(item.days_left) + (item.days_left === -1 ? " día" : " días");
    return item.days_left === 1 ? "Queda 1 día" : "Quedan " + item.days_left + " días";
  }
  function money(n) { return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function link(url, text) { return h("a", { href: url, target: "_blank", rel: "noopener noreferrer", text: text || url }); }
  // The statute or regulation behind a rule, so a person can name it when they write to the agency.
  function lawLinks(list, lead) {
    if (!list || !list.length) return null;
    var out = [lead || " La ley: "];
    list.forEach(function (c, n) { if (n) out.push("; "); out.push(link(c.url, c.cite)); });
    out.push(".");
    return h("span", { class: "law" }, out);
  }
  function lawText(list) { return (list || []).map(function (c) { return c.cite + " (" + c.url + ")"; }).join("; "); }
  function go(text, fn, type) { return h("button", { class: "go", type: type || "button", text: text, on: fn ? { click: fn } : {} }); }
  function quiet(text, fn) { return h("button", { class: "quiet", type: "button", text: text, on: { click: fn } }); }
  function row() { return h("div", { class: "row" }, Array.prototype.slice.call(arguments)); }

  function progress(step, detail, steps) {
    steps = steps || STEPS;
    // Share of the whole helper done: the last section is 100%, and questions count part-way through theirs.
    var part = /(\d+) of (\d+)/.exec(detail || ""), within = part ? (Number(part[1]) - 1) / Number(part[2]) : 0;
    var pct = step >= steps.length - 1 ? 100 : Math.max(5, Math.round((step + within) / (steps.length - 1) * 100));
    return h("div", { class: "progress", "data-pct": String(Math.min(pct, 100)) },
      h("ol", { "aria-hidden": "true" }, steps.map(function (_, i) {
        return h("li", { class: i < step ? "done" : (i === step ? "now" : null), text: steps[i] });
      })),
      h("span", { text: "Section " + (step + 1) + " de " + steps.length + ": " + steps[step] + (detail ? ", " + detail : "") }),
      // On wide screens the steps are named under the bar, so only the detail is shown in words.
      detail ? h("em", { "aria-hidden": "true", text: detail.charAt(0).toUpperCase() + detail.slice(1) }) : null);
  }

  function failed() {
    show(h("div", { class: "alert", role: "alert", text: "La página no pudo comunicarse con la herramienta, así que no se calculó nada. Revise su conexión y empiece otra vez." }),
      row(go("Volver al inicio", home)));
  }

  /* The helper on screen now, by its counter name: used to count a kit that was printed or downloaded. */
  var COUNT_AS = { filed: "filed-log", "utility-shutoff": "utility" };
  function partNow() {
    var where = (location.hash || "").replace(/^#/, "").split("/")[0], part = COUNT_AS[where] || where;
    var known = state.meta && state.meta.counted;
    return part && known && known.indexOf(part) >= 0 ? part : "";      // only parts the counter knows, so nothing is refused
  }
  window.addEventListener("beforeprint", function () { var p = partNow(); if (p) count(p, "saved"); });

  function download(name, type, text) {
    var p = partNow(); if (p && type !== "application/json") count(p, "saved");     // a saved-progress file is not a finished kit
    var url = URL.createObjectURL(new Blob([text], { type: type }));
    var a = h("a", { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* The yellow bar that keeps the dates in view. parts: [[words before, deadline item], ...]; nothing hides it. */
  function setDatebar(parts) {
    if (!parts || !parts.length) { datebar.hidden = true; return; }
    fill(datebar, parts.map(function (p) {
      return h("span", {}, p[0] + " ", h("b", { text: niceDate(p[1].date) }), " (" + daysText(p[1]).toLowerCase() + ")");
    }));
    datebar.hidden = false;
  }

  function updateDatebar() {
    if (!state.result) { setDatebar(null); return; }
    var items = state.result.deadlines.items;
    setDatebar([["Hold off collection by", items[0]], ["Appeal by", items[1]]]);
  }

  /* The timeline runs from the notice date to day 65. `day` is how many days
     have passed since the notice; null draws the empty illustration.
     `marks` are the two dates that matter, as [day number, what it is for]. */
  function timeline(day, marks) {
    marks = marks || [[30, "holds off collection"], [60, "is the appeal date"]];
    var pct = function (d) { return Math.max(0, Math.min(100, d / 65 * 100)) + "%"; };
    var words = marks.map(function (m) { return "day " + m[0] + " " + m[1]; }).join(", ");
    return h("div", { class: "tl" + (day === null ? "" : " live"), role: "img", "aria-label": day === null
        ? "Timeline: " + words + "."
        : "Timeline: today is day " + day + " after the notice. On it, " + words + "." },
      h("div", { class: "tl-track" },
        day !== null ? h("div", { class: "tl-fill" + (day > 60 ? " late" : ""), style: "width:" + pct(day) }) : null,
        marks.map(function (m, i) {
          return h("div", { class: "tl-mark" + (i === marks.length - 1 ? " end" : ""), style: "left:" + pct(m[0]) }, h("span", { text: "Day " + m[0] }));
        }),
        day !== null ? h("div", { class: "tl-today", style: "left:" + (day > 65 ? "100%" : pct(Math.max(day, 3))), text: day > 65 ? "Today, day " + day : "Today" }) : null),
      // Early on, the Today marker sits where the "Notice date" label would be, so the label gives way.
      h("div", { class: "tl-ends" }, h("span", { text: day !== null && day < 12 ? "\u00a0" : "Notice date" }), h("span", { text: "Day 65" })));
  }

  // ---------- start ----------

  /* `due` is how long the letter gives, shown in marker; `plain` shows it without the marker. */
  function way(title, text, fn, due, plain, keys) {
    var where = fn && fn.where;
    return h("li", { "data-keys": ((keys || "") + " " + title + " " + text).toLowerCase(), "data-go": where || null, "data-programs": where ? (TAGS[where] || []).join(" ") : null },
      h("button", { class: "way", type: "button", on: { click: fn } },
        h("b", { text: title }), h("span", { text: text }), due ? h("small", { class: plain ? "none" : null, text: due }) : null, h("i", { "aria-hidden": "true", text: "›" })),
      where && NAMES[where] ? star(where, title) : null);
  }

  /* ---- The hub: programs to filter by, saved helpers and recently used ones. Kept only in this browser. */
  var PROGRAMS = [["all", "Everything"], ["ssa", "Social Security and SSI"], ["medicare", "Medicare"], ["medicaid", "Medicaid and health coverage"], ["snap", "SNAP: ayuda para comida"],
    ["housing", "Housing"], ["energy", "Energy and phone"], ["family", "WIC, child care and school meals"], ["work", "Work and unemployment"], ["tax", "Taxes and credits"],
    ["school", "Ayuda para estudiar"], ["va", "Veterans"], ["paperwork", "Paperwork tools"]];
  var TAGS = {};
  [["ssa", "after-death amount-changed benefit-math benefit-offset check-amount decision-appeal disability-ended disability-review disability-wait earnings-record fairness-act find-letter late-appeal locked-out notice-check overpayment payee payment-missing proof-of-benefits ssa-call ssi-help ssi-limit withholding work-check work-restart report-change earn-more helper-permission is-it-real no-answer filed other-programs program/social-security program/ssi"],
   ["medicare", "medicare-bill medicare-costs medicare-irmaa medicare-letter partb-late plan-appeal is-it-real helper-permission other-programs proof-of-benefits program/medicare"],
   ["medicaid", "renewal asked-again benefit-hearing paperwork medicaid-ending work-rules hearing-prep hearing-decision estate-recovery helper-permission is-it-real no-answer other-programs filed program/medicaid program/health-insurance"],
   ["snap", "renewal asked-again benefit-hearing paperwork work-rules missed-interview hearing-prep hearing-decision stolen-snap snap-overpayment earn-more other-programs is-it-real helper-permission no-answer filed monthly-income program/snap"],
   ["housing", "rent-check voucher-ending fema-proof earn-more is-it-real helper-permission monthly-income program/housing"],
   ["energy", "utility-shutoff other-programs program/energy program/phone"],
   ["family", "wic-practice other-programs program/wic program/child-care program/school-meals"],
   ["work", "ra-overpayment work-check work-rules earn-more work-restart monthly-income program/unemployment"],
   ["tax", "proof-of-benefits program/tax-credits"],
   ["school", "program/student-aid"],
   ["va", "va-debt program/veterans"],
   ["paperwork", "black-out photos-to-pdf shrink-file monthly-income payee-log cover-sheet day-counter helper-board filed no-answer proof-of-benefits my-benefits my-case"],
   ["ssa", "my-case learn/overpayment learn/appeal-steps learn/good-cause learn/deadlines learn/disability-ended learn/disability-review learn/work-disability learn/work-retirement learn/ssi-resources learn/ssi-living learn/reporting learn/payee learn/permission learn/scams learn/after-death learn/offsets"],
   ["medicare", "learn/part-b-late learn/irmaa learn/medicare-costs learn/medicare-bills"],
   ["medicaid", "my-case learn/fair-hearings learn/renewals learn/snap-work-rules learn/medicaid-ending learn/permission"],
   ["snap", "my-case learn/fair-hearings learn/renewals learn/snap-overpayment learn/snap-work-rules learn/stolen-snap"],
   ["housing", "learn/housing-rent"], ["energy", "learn/utility-shutoff"], ["work", "learn/ra-overpayment learn/work-disability learn/work-retirement learn/snap-work-rules"], ["va", "learn/va-debt"]
  ].forEach(function (g) { g[1].split(" ").forEach(function (w) { (TAGS[w] = TAGS[w] || []).push(g[0]); }); });

  function kept(key) { try { var v = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(v) ? v.filter(function (w) { return typeof w === "string" && NAMES[w]; }) : []; } catch (e) { return []; } }
  function keep(key, list) { try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch (e) { return false; } }
  function star(where, title) {
    var on = kept("dd.saved").indexOf(where) >= 0;
    return h("button", { class: "fav", type: "button", "aria-pressed": String(on), "aria-label": (on ? "Remove from saved helpers: " : "Save this helper: ") + title,
      title: on ? "Saved" : "Guardar", text: on ? "\u2605" : "\u2606", on: { click: function (ev) {
        var list = kept("dd.saved"), i = list.indexOf(where), b = ev.currentTarget;
        if (i >= 0) list.splice(i, 1); else list.unshift(where);
        keep("dd.saved", list.slice(0, 24));
        var now = list.indexOf(where) >= 0;
        b.setAttribute("aria-pressed", String(now)); b.textContent = now ? "\u2605" : "\u2606"; b.title = now ? "Saved" : "Guardar";
        b.setAttribute("aria-label", (now ? "Remove from saved helpers: " : "Save this helper: ") + title);
        var box = document.getElementById("mine"); if (box) box.replaceWith(mine());
      } } });
  }
  function remember(where) {
    if (!NAMES[where]) return;
    var list = kept("dd.recent").filter(function (w) { return w !== where; });
    list.unshift(where); keep("dd.recent", list.slice(0, 6));
  }
  function mine() {
    var saved = kept("dd.saved"), recent = kept("dd.recent").filter(function (w) { return saved.indexOf(w) < 0; });
    var link = function (w) { return h("li", {}, h("a", { href: "#" + w, text: NAMES[w] })); };
    return h("div", { id: "mine", class: "mine" },
      h("p", { class: "mine-top" }, h("a", { class: "mine-page", href: "#my-benefits", text: "Mis beneficios" }),
        h("span", { class: "small", text: " Your programs, dates and papers in one list, kept only on this device." })),
      saved.length ? [h("p", { class: "group-small", text: "Saved helpers" }), h("ul", { class: "mine-list" }, saved.map(link))] : null,
      recent.length ? [h("p", { class: "group-small", text: "Recently used" }), h("ul", { class: "mine-list" }, recent.map(link))] : null);
  }
  function programChips() {
    function pick(id) {
      var root = document.querySelector(".help"), n = 0;
      document.querySelectorAll(".chips button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-p") === id)); });
      var box = document.getElementById("finder"); if (box && box.value) { box.value = ""; }
      root.classList.toggle("searching", id !== "all");
      root.querySelectorAll(".ways li[data-keys]").forEach(function (li) {
        var hit = id !== "all" && (" " + (li.getAttribute("data-programs") || "") + " ").indexOf(" " + id + " ") >= 0;
        li.classList.toggle("hit", hit); if (hit) n += 1;
      });
      root.querySelectorAll(".band").forEach(function (b) { b.classList.toggle("nohit", id !== "all" && !b.querySelector("li.hit")); });
      var st = document.querySelector(".finder-status");
      if (st) st.textContent = id === "all" ? "" : n + " helper" + (n === 1 ? "" : "s") + " and guides for " + PROGRAMS.filter(function (p) { return p[0] === id; })[0][1] + ".";
    }
    return h("div", { class: "chips", role: "group", "aria-label": "Show the helpers for one program" },
      PROGRAMS.map(function (p) { return h("button", { type: "button", "data-p": p[0], "aria-pressed": String(p[0] === "all"), text: p[1], on: { click: function () { pick(p[0]); } } }); }));
  }

  /* Home, in two parts. First, what this site does and how it helps, with one arrow down.
     Then every way in, laid out across the page in three groups. Only what is built is offered. */
  function home() {
    if (ES) { location.href = ES.home; return; }
    reset(); updateDatebar();
    if (location.hash) history.replaceState(null, "", location.pathname);
    var go = function (where) { var f = function () { location.hash = where; }; f.where = where; return f; };
    show(
      h("section", { class: "hero", "aria-labelledby": "hero-title" },
        h("div", { class: "hero-text" },
          h("h1", { id: "hero-title", text: "Understand your benefits letter or bill before its deadline passes." }),
          h("p", { class: "hero-lead", text: "Benefit letters often give you only 10, 30 or 60 days to act. This site works out your dates, checks the figures, explains what you can ask for, and gives you a ready-to-send kit." }),
          h("ol", { class: "hero-steps" },
            h("li", {}, h("b", { text: "Find your dates" }), h("span", { text: "Worked out from the date on your letter, with weekends and holidays counted." })),
            h("li", {}, h("b", { text: "See your options" }), h("span", { text: "What you can ask for, which form it uses, and which request may fit you." })),
            h("li", {}, h("b", { text: "Leave with a kit" }), h("span", { text: "A filled-in draft, a checklist of what to include, and dates for your calendar." }))),
          h("p", { class: "hero-trust", text: "Free and independent. No sign-up, no Social Security number, no answers saved." }),
          h("form", { class: "hero-find", role: "search", on: { submit: function (ev) {
              ev.preventDefault();
              var q = document.getElementById("hero-q").value, box = document.getElementById("finder");
              box.value = q; box.dispatchEvent(new Event("input"));
              document.getElementById("help-with").scrollIntoView({ block: "start" }); box.focus({ preventScroll: true });
            } } },
            h("label", { for: "hero-q", text: "Know what your letter is about? Search the helpers" }),
            h("div", { class: "hero-find-row" },
              h("input", { id: "hero-q", type: "search", autocomplete: "off", placeholder: "Overpayment, pay stubs, EBT card…" }),
              h("button", { class: "go", type: "submit", text: "Search" })))),
        heroLetter(),
        h("div", { class: "hero-down" },
          h("button", { class: "down", type: "button", on: { click: toHelp } },
            h("span", { class: "down-circle", "aria-hidden": "true" }),
            h("span", { text: "See what it can help with" })))),
      h("section", { class: "help", "aria-labelledby": "help-with" },
        h("h2", { id: "help-with", tabindex: "-1", text: "What do you need help with?" }),
        h("p", { class: "help-lead", text: "Search with a word from your letter, or pick the card that matches your situation. Where a letter gives you a set time to act, the time is marked on its card." }),
        h("ul", { class: "doors" },
          h("li", {}, h("a", { href: "#help-with", on: { click: function (ev) { ev.preventDefault(); var f = document.getElementById("finder"); if (f) f.focus(); } } }, h("b", { text: "Find" }), h("span", { text: "Search every helper, tool, guide and article." }))),
          h("li", {}, h("a", { href: "#learn" }, h("b", { text: "Understand" }), h("span", { text: "Plain explanations of the rules, each with its source." }))),
          h("li", {}, h("a", { href: "#my-case" }, h("b", { text: "Build my case" }), h("span", { text: "Dates, timeline, evidence and one packet, kept on this device." })))),
        finder(),
        h("p", { class: "code-find" }, "Have a form or notice number, like SSA-632 or CMS-10003? ", h("a", { href: "#notice-code", text: "Buscar el número de mi carta" })),
        programChips(),
        mine(),
        h("div", { class: "bands" },
          band("ssa", "I have a letter from Social Security", [
              way("It says I was paid too much", "An overpayment notice asking for money back.", go("overpayment"), "30 and 60 days", null, "overpayment overpaid owe repay money back waiver reconsideration"),
              way("It says my disability has ended", "After a medical review of your condition. Part of this one has a short window.", go("disability-ended"), "15 and 60 days", null, "cessation cdr medical review ssdi stopped"),
              way("It says my claim was denied, or I disagree with a decision", "See your appeal date and which step of appeal comes next.", go("decision-appeal"), "60 days", null, "denial denied appeal reconsideration hearing ssi ssdi"),
              way("Me están quitando demasiado de mi pago", "Ask for a lower overpayment repayment rate: a budget, the amounts that matter and a letter.", go("withholding"), null, null, "withholding withheld ssa-634 lower rate repayment budget 50%"),
              way("I don't understand how they got the amount", "Check the month-by-month figures on an overpayment notice and see what to ask.", go("check-amount"), null, null, "figures total months amount math"),
              way("Otra carta del Seguro Social", "A review form, an award letter, an SSI notice and more. Find yours and see what to do.", go("find-letter"), null, null, "award cola review ssi notice letter other")
            ], [
              way("¿Está completo mi aviso de pago de más?", "Check it against what Social Security's rules say every notice must tell you, and ask for an explanation.", go("notice-check"), null, null, "overpayment notice missing explanation pom"),
              way("Mi caso de incapacidad está tardando demasiado", "See if Social Security may handle it first, and get a request and a note for your member of Congress.", go("disability-wait"), null, null, "wait backlog slow dire need critical congress hearing delay"),
              way("I can't reach anyone at Social Security", "When to call, what to have ready, what to say, and a log of each try.", go("ssa-call"), null, null, "phone call hold wait 800 callback appointment"),
              way("I'm locked out of my Social Security account", "Login.gov or ID.me: other ways to prove who you are, and what you can do without the account.", go("locked-out"), null, null, "login.gov id.me my social security account password verify identity locked"),
              way("¿Falta un año en mi registro de ganancias?", "Compare a W-2 with the earnings on your Social Security statement and prepare a correction request.", go("earnings-record"), null, null, "earnings record statement w-2 w2 missing year wages ssa-7008 correction"),
              way("Se me pasó el plazo para apelar", "The 60 days have passed. Ask Social Security to accept a late appeal, with a statement of good cause.", go("late-appeal"), null, null, "late appeal missed deadline good cause 60 days extension"),
              way("Mi pago no llegó", "When your Social Security or SSI payment was due, and the day you can report it missing.", go("payment-missing"), null, null, "missing payment check deposit late not received schedule wednesday direct express"),
              way("Me quitan parte de mi beneficio por una deuda", "Student loans, taxes, child support and other debts: what can be taken, and the federal limit.", go("benefit-offset"), null, null, "garnish garnishment offset treasury student loan debt taken levy bank frozen"),
              way("My Medicare premium is higher because of my income", "See your 2026 income tier and whether form SSA-44 could lower it after retirement or another life change.", go("medicare-irmaa"), null, null, "irmaa income related premium ssa-44 magi high income part b part d surcharge medicare"),
              way("La cantidad de mi beneficio cambió", "Compare the old and new amounts: the cost-of-living increase, the Medicare premium, or something taken out.", go("amount-changed"), null, null, "amount changed lower less more cola increase payment different went down"),
              way("Mi SSI bajó por la ayuda que recibo", "Help with rent or utilities can lower SSI. See your share and what may stop the reduction.", go("ssi-help"), null, null, "ssi ism in-kind support maintenance one-third reduction rent living with family pmv vtr"),
              way("Mis beneficios se detuvieron cuando volví a trabajar", "Ask to restart disability benefits within 5 years, without a new application.", go("work-restart"), null, null, "expedited reinstatement exr restart ssdi ssi stopped work earnings sga ssa-371"),
              way("Murió alguien que recibía beneficios", "Which payments to send back, the $255 payment, survivors benefits and who to tell.", go("after-death"), null, null, "death died passed away spouse widow funeral lump sum 255 survivor return payment"),
              way("Revisar cómo calcularon mi beneficio de jubilación", "For a retirement benefit that started in 2026: enter your earnings and see each step of the calculation beside your award letter.", go("benefit-math"), null, null, "retirement benefit calculation math check award letter pia aime earnings record amount wrong how much worked out"),
              way("Me enviaron un formulario de revisión de incapacidad", "The short or long review form: what to send, what to keep, and what happens if it is not returned.", go("disability-review"), null, null, "cdr continuing disability review ssa-455 ssa-454 update report medical review form"),
              way("Tengo una pensión pública. ¿Cambió mi Seguro Social?", "The 2025 law that ended two reductions for teachers, public workers and their spouses: what to check.", go("fairness-act"), null, null, "fairness act wep gpo windfall elimination government pension offset teacher police firefighter retroactive back pay"),
              way("Obtener prueba de mis beneficios", "A landlord, lender or program wants proof of income: the benefit verification letter, the fastest way to get it, and the SSA-1099.", go("proof-of-benefits"), null, null, "proof of income benefit verification letter budget letter award letter landlord loan housing ssa-1099 1099 tax"),
              way("Ayuda con un representante de beneficiario", "Someone will manage your benefits, or you manage someone's: the dates to object, your rights, reports and saved money.", go("payee"), "10 and 60 days", null, "representative payee rep payee manage benefits misuse ssa-11 ssa-623 accounting report advance designation")
            ]),
          h("div", { class: "band band-med", "data-band": "med" },
            h("p", { class: "group", text: "I have a letter about Medicare" }),
            h("div", { class: "med-row" },
              h("ul", { class: "ways" },
                way("Un aviso, una factura o una negación de Medicare", "A claims summary, a premium bill, a plan's refusal to cover care, or care that is ending.", go("medicare-letter"), null, null, "msn summary notice premium irmaa hospital discharge"),
                way("Does my doctor's bill match my Medicare notice?", "Compare the bill with your Medicare Summary Notice and get the question to ask the billing office.", go("medicare-bill"), null, null, "doctor bill billing qmb balance"),
                way("¿Podría un programa pagar mis costos de Medicare?", "Compare your income and savings with the limits for Medicare Savings Programs and Extra Help.", go("medicare-costs"), null, null, "qmb slmb qi extra help part b premium savings program"),
                way("Mi plan de Medicare negó atención o un medicamento", "Advantage or drug plan: the date to appeal, a fast appeal, a letter and a statement for your doctor.", go("plan-appeal"), "65 days", null, "advantage part d drug prescription denied prior authorization appeal"),
                way("No me inscribí a tiempo en la Parte B de Medicare", "The late penalty for the years you went without, the special sign-up periods, and your next chance.", go("partb-late"), null, null, "part b late enrollment penalty general enrollment special enrollment period cms-40b cms-l564 employer coverage 65")),
              h("div", { class: "med-quick" },
                h("p", { text: "Or go straight to a common one:" }),
                h("ul", {}, MEDICARE_QUICK.map(function (q) {
                  return h("li", {}, h("button", { type: "button", class: "quick", on: { click: go("letter/" + q[0]) }, text: q[1] }));
                }))))),
          band("state", "SNAP, Medicaid, housing and other programs", [
              way("Check my renewal before I send it", "Medicaid or SNAP: dates, what is missing, each page, and a cover sheet.", go("renewal"), null, null, "renewal recertification review form documents proof pay stubs"),
              way("Me pidieron otra vez pruebas que ya envié", "Match what the new notice asks for with what you sent, person by person and date by date, and get the question to ask.", go("asked-again"), null, null, "proof pay stubs documents again already sent verification receipt upload"),
              way("My SNAP or Medicaid was denied, cut or stopped", "The date to ask for a hearing, the earlier date to keep benefits while you wait, and a request.", go("benefit-hearing"), "30 to 90 days", null, "denied cut stopped hearing appeal fair hearing reduced"),
              way("I lost Medicaid or SNAP over paperwork", "The window to send the papers and get your case looked at again without starting over.", go("paperwork"), "30 or 90 days", null, "lost closed procedural reconsideration paperwork terminated"),
              way("Mi Medicaid se termina. ¿Qué pasa con cada uno de nosotros?", "A line for each person: KidCare for children, HealthCare.gov dates for adults, and the gap to watch in Florida.", go("medicaid-ending"), null, null, "medicaid ending kidcare chip marketplace healthcare.gov children coverage"),
              way("Keep SNAP or Medicaid under the 80-hour rules", "See which ways out may apply, which months count, and get a proof packet.", go("work-rules"), "80 hours a month", null, "work requirement abawd 80 hours exemption")
            ], [
              way("Falté a mi entrevista de SNAP", "See the date to reschedule by and the words to use on the call.", go("missed-interview"), "30 days", null, "interview missed reschedule"),
              way("Build my case for a hearing or appeal", "Your dates, a timeline, your evidence and why you disagree, made into one packet to send or bring.", go("my-case"), null, null, "hearing appeal evidence case file packet exhibits timeline prepare statement disagree outline witness"),
              way("Gané mi audiencia, pero nada cambió", "The date it should have happened by, and a letter asking for the decision to be carried out.", go("hearing-decision"), null, null, "hearing decision won compliance not carried out restore"),
              way("Me robaron mis beneficios de SNAP", "Stop more theft today, lock the card, and a statement for the police report.", go("stolen-snap"), null, null, "ebt card stolen skimming theft fraud lock"),
              way("Revisar cómo calcularon mi renta de vivienda", "Voucher or public housing: redo the rent formula, find missing deductions, or see why your rent changed.", go("rent-check"), null, null, "rent housing section 8 voucher hud public housing"),
              way("Me pueden cortar la luz o el gas", "Florida: who to call today, what to ask, crisis help with the bill, and what to bring.", go("utility-shutoff"), null, null, "electric gas utility shutoff disconnect bill liheap"),
              way("FEMA pide pruebas de que yo vivía allí", "After a disaster: what the letter may be asking for, which papers can show you lived in the home, and your response date.", go("fema-proof"), null, null, "fema disaster hurricane flood occupancy proof residence home lived"),
              way("El estado dice que me pagó SNAP de más", "The date to ask for a hearing, what can be taken each month, and words for your request.", go("snap-overpayment"), "90 days", null, "snap overpayment claim overissuance owe repay food stamps demand letter ebt recoup"),
              way("Me van a quitar mi vale de vivienda (Sección 8)", "Section 8: the informal hearing, your right to see the file, and a request to hand in.", go("voucher-ending"), "Date on the notice", null, "voucher section 8 termination terminated informal hearing housing authority pha hcv"),
              way("Medicaid pide dinero de la sucesión de un familiar", "After a death: who the state cannot collect from, and how to ask for a hardship waiver.", go("estate-recovery"), null, null, "medicaid estate recovery merp claim probate died nursing home heir hardship waiver"),
              way("Recibí una carta de deuda del VA", "A benefit overpayment: the dates to dispute it, ask for a waiver or set up a plan.", go("va-debt"), "30 days", null, "va veterans debt management center overpayment waiver 5655 dispute compensation pension gi bill education"),
              way("Florida dice que me pagó desempleo de más", "Reemployment assistance: the appeal date and what Florida's law says about repaying.", go("ra-overpayment"), "20 days", null, "unemployment reemployment assistance overpayment florida floridacommerce deo appeal fraud repay")
            ]),
          band("none", "No letter, or not sure", [
              way("Trabajo mientras recibo beneficios", "Check whether your pay could lead to an overpayment, before a letter comes.", go("work-check"), null, null, "work earnings job ssdi ssi income pay stubs paycheck"),
              way("I already sent something and I'm waiting", "Add what you sent and the proof to your case timeline, so it is ready if you need it.", go("my-case"), null, null, "record log sent waiting proof timeline case"),
              way("I'm not sure a letter, call or message is real", "Social Security, Medicare, SNAP, Medicaid or housing: check it against the agencies' own warning signs.", go("is-it-real"), null, null, "scam fraud text call real fake"),
              way("Si gano más, ¿qué pasa con mis beneficios?", "A raise or more hours: the estimated change to SSI, SSDI, SNAP and rent, and the limits to watch.", go("earn-more"), null, null, "raise job work hours earn more cliff lose benefits ssi ssdi snap rent sga 1619b"),
              way("Envié algo y nadie me contestó", "When an answer was due, a follow-up letter, and who can step in, such as your member of Congress.", go("no-answer"), null, null, "no answer no response waiting late follow up status congress ombudsman"),
              way("Otras ayudas para las que podría calificar", "Food, phone, energy and Medicare help: compare your income with each program's limit.", go("other-programs"), null, null, "other programs qualify eligible lifeline liheap wic snap extra help screener")
            ], [
              way("¿Estoy por debajo del límite de $2,000 de SSI?", "What may count on the 1st of each month, and what the rules let you leave out.", go("ssi-limit"), null, null, "ssi resources savings bank 2000 able account"),
              way("Algo cambió en mi vida", "See what to report to Social Security and by when, and get the words to report it.", go("report-change"), null, null, "report change move address married income"),
              way("¿Puede alguien hablar con la agencia por mí?", "The form for each program, who signs it, and what a helper can do without one.", go("helper-permission"), null, null, "family helper representative authorize permission caregiver daughter son"),
              way("I help several people with their paperwork", "A deadline board with nicknames only. Saved as a file on your device, never on this site.", go("helper-board"), null, null, "caseworker volunteer board deadlines several people"),
              way("Practicar una primera compra con WIC", "Two short puzzles with a made-up balance, using Florida WIC's size rules.", go("wic-practice"), null, null, "wic grocery practice")
            ]),
          band("tools", "Paperwork tools", [
              way("Mis beneficios", "All your programs, renewal dates, deadlines and papers in one list. Kept only on this device.", go("my-benefits"), null, null, "my benefits dashboard list renewal dates documents organize"),
              way("Tapar datos privados", "Hide your Social Security, claim, card and account numbers on a photo, a PDF or copied text before you share it.", go("black-out"), null, null, "redact hide black out privacy ssn number photo pdf share"),
              way("Hacer un solo PDF con mis fotos", "Turn photos of pay stubs, bills or an ID into one PDF to upload, email or fax.", go("photos-to-pdf"), null, null, "pdf photos combine merge scan upload pictures pay stubs"),
              way("Achicar un archivo al límite para subirlo", "Make a PDF or photo smaller so a state portal or email accepts it.", go("shrink-file"), null, null, "compress shrink smaller file size upload limit mb pdf photo"),
              way("Ingreso mensual de mi pago", "Weekly, every-two-weeks or twice-a-month pay as the monthly amount SNAP, SSI and housing ask for.", go("monthly-income"), null, null, "income monthly pay stub weekly biweekly paycheck wages convert snap ssi housing")
            ], [
              way("Contador de días", "What date is 10, 30, 60 or 90 days after the date on a letter, in calendar days or workdays.", go("day-counter"), null, null, "days count deadline calendar business workdays date calculator"),
              way("Hoja de presentación para fax o correo", "A first page for papers you fax, mail or hand in, so they reach your file.", go("cover-sheet"), null, null, "fax cover sheet mail send papers documents"),
              way("Registro de gastos del representante de beneficiario", "For a representative payee: what was received, spent and saved, with totals for the yearly report.", go("payee-log"), null, null, "payee log spending ledger accounting report expenses saved")
            ]),
          band("programs", "Programs: who they are for and how to apply", GUIDES.slice(0, 6).map(guideWay), GUIDES.slice(6).map(guideWay)),
          band("learn", "Understand: how the rules work", ARTICLES.slice(0, 6).map(articleWay), ARTICLES.slice(6).map(articleWay).concat([
              way("Glosario", "What the words on your letter mean, each with its official source.", go("glossary"), null, null, "glossary words terms meaning define definition")]))),
        h("p", { class: "help-community community-link" }, "Want to hear from people in the same situation? ", h("a", { href: "#community", text: "Talk with others" })),
        h("div", { class: "resume" },
          h("label", { for: "progressfile" }, "Open work you saved earlier", h("span", { class: "hint", text: "A progress file or a record you saved from this site. It is opened on this device." })),
          h("input", { id: "progressfile", type: "file", accept: ".json,application/json", on: { change: function (ev) {
            var f = ev.target.files && ev.target.files[0], st = document.getElementById("progress-status");
            if (!f) return;
            var fr = new FileReader();
            fr.onload = function () { var d; try { d = JSON.parse(String(fr.result)); } catch (e) { d = null; }
              if (d && d.kind === "benefits-letter-helper-record") { window.__openRecord = d; location.hash = "filed"; return; }
              if (d && d.kind === "benefits-letter-helper-board") { window.__openBoard = d; location.hash = "helper-board"; return; }
              openProgress(f, st); };
            fr.readAsText(f);
          } } }),
          h("p", { id: "progress-status", class: "status", role: "status" })),
        h("p", { class: "small" }, "Your letter is not uploaded anywhere. ", h("a", { href: "/about", text: "About this tool, privacy and testing" }))));
    document.body.classList.add("landing");
  }

  /* Common Medicare letters, linked straight from the home page. Each id is a letter in the catalogue. */
  var MEDICARE_QUICK = [
    ["msn", "Medicare Summary Notice (a list of claims)"],
    ["irmaa", "Higher premium because of income"],
    ["ma-denial", "Medicare Advantage plan refused care"],
    ["partd-denial", "Drug plan refused a prescription"],
    ["nomnc", "Nursing, home health or hospice care is ending"],
    ["hospital-im", "Being discharged from hospital too soon"],
    ["premium-bill", "A bill for a Medicare premium"],
    ["part-d-lep", "Late enrollment penalty for drug coverage"]];

  /* The arrow: bring the cards into view and put keyboard focus on their heading. */
  /* A group of helpers: the most used first, the rest behind one button. */
  function band(id, title, shown, more) {
    var list = h("ul", { class: "ways", id: "ways-" + id }, shown, more.map(function (li) { li.classList.add("extra"); return li; }));
    var btn = more.length ? h("button", { class: "more", type: "button", "aria-expanded": "false", "aria-controls": "ways-" + id,
      text: "Show " + more.length + " more", on: { click: function (ev) {
        var box = ev.currentTarget.closest(".band"), open = !box.classList.contains("open");
        box.classList.toggle("open", open); ev.currentTarget.setAttribute("aria-expanded", String(open));
        ev.currentTarget.textContent = open ? "Show fewer" : "Show " + more.length + " more";
        if (open) { var first = box.querySelector(".extra .way"); if (first) first.focus(); }
      } } }) : null;
    return h("div", { class: "band band-" + id, "data-band": id }, h("p", { class: "group", text: title }), list, btn);
  }

  /* Search the helpers by the words on a letter. Runs on this device; nothing is sent. */
  function finder() {
    var status = h("p", { class: "finder-status", role: "status", "aria-live": "polite" });
    function run(q) {
      var words = q.toLowerCase().split(/[^a-z0-9$.%-]+/).filter(function (w) { return w.length > 1; });
      var root = document.querySelector(".help");
      root.classList.toggle("searching", words.length > 0);
      var n = 0;
      root.querySelectorAll(".ways li[data-keys]").forEach(function (li) {
        var keys = li.getAttribute("data-keys"), hit = words.length && words.every(function (w) { return keys.indexOf(w) >= 0; });
        li.classList.toggle("hit", !!hit); if (hit) n += 1;
      });
      root.querySelectorAll(".band").forEach(function (b) { b.classList.toggle("nohit", words.length > 0 && !b.querySelector("li.hit")); });
      status.textContent = !words.length ? "" : (n ? n + " helper" + (n === 1 ? "" : "s") + " match" + (n === 1 ? "es" : "") + "." :
        "No helper matches those words. Try one word from the letter's title, or open \"Another Social Security letter\" or \"A Medicare notice, bill or denial\".");
    }
    var input = h("input", { id: "finder", type: "search", autocomplete: "off", spellcheck: "false", placeholder: "For example: pay stubs, EBT card, hearing, overpayment",
      on: { input: function (ev) { run(ev.target.value); }, keydown: function (ev) { if (ev.key === "Escape") { ev.target.value = ""; run(""); } } } });
    return h("div", { class: "finder" },
      h("label", { for: "finder" }, "Search the helpers", h("span", { class: "hint", text: "Type a word or two from your letter. The search runs on this device." })),
      input, status);
  }

  function toHelp() {
    var target = document.getElementById("help-with");
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
  }

  /* A made-up overpayment notice and the dates this site works out from it.
     The dates are the ones the deadline engine gives for a notice dated April 2, 2026. */
  function heroLetter() {
    var lines = function (widths) { return widths.map(function (w) { return h("span", { class: "ln", style: "width:" + w + "%" }); }); };
    return h("figure", { class: "hero-art" },
      h("div", { class: "paper", "aria-hidden": "true" },
        h("span", { class: "paper-tag", text: "Made-up example" }),
        h("b", { class: "paper-title", text: "Notice of overpayment" }),
        lines([62, 40]),
        h("p", { class: "paper-date" }, "Date: ", h("mark", { text: "April 2, 2026" })),
        lines([96, 70]),
        h("p", { class: "paper-amt", text: "You were paid $3,140 more than you should have been." }),
        lines([92, 84, 55])),
      h("div", { class: "found" },
        h("p", { class: "found-title", text: "What this site works out" }),
        h("p", { class: "found-for", text: "For the made-up notice dated April 2, 2026:" }),
        h("dl", {},
          h("div", {}, h("dt", { text: "May 2, 2026" }), h("dd", { text: "Ask by this date to hold off collection" })),
          h("div", {}, h("dt", { text: "June 1, 2026" }), h("dd", { text: "Appeal by this date" })),
          h("div", {}, h("dt", { text: "June 8, 2026" }), h("dd", { text: "Latest appeal date. Day 65 is a Saturday, so it moves to Monday." })))),
      h("figcaption", { class: "small", text: "Example: an overpayment notice dated April 2, 2026, and the dates worked out from it." }));
  }

  function otherLetter() {
    show(
      h("h1", { class: "long", text: "Este sitio todavía no cubre esa carta" }),
      h("p", { class: "lead", text: "Tiene herramientas completas para tres cartas del Seguro Social, y una página más corta para otras cartas comunes del Seguro Social y de Medicare. También tiene una revisión para quienes trabajan mientras reciben beneficios, una herramienta para informar un cambio y una revisión de mensajes de estafa." }),
      h("h2", { text: "Lo que se aplica a la mayoría de las cartas del Seguro Social" }),
      h("ul", {},
        h("li", { text: "Lea hoy la parte de su carta sobre cómo apelar. Algunos derechos duran solo unos días desde la fecha de la carta." }),
        h("li", { text: "El plazo general para apelar una decisión del Seguro Social es de 60 días desde que usted recibió la carta." }),
        h("li", {}, "Seguro Social: 1-800-772-1213 (TTY 1-800-325-0778). ", link("https://www.ssa.gov/locator/", "Buscar una oficina local")),
        h("li", {}, "Las oficinas de ayuda legal ayudan con las cartas del Seguro Social, por lo general sin costo si sus ingresos son bajos. ", link("https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help", "Buscar ayuda legal"))),
      row(quiet("Atrás", home)));
  }

  function route() {
    if (!state.meta || stale) return;                     // not loaded yet, or the program behind the page is out of date
    var where = location.hash.replace("#", "");
    if (ES && !ES.here[where.split("/")[0]]) { location.replace(ES.elsewhere[where] ? ES.home + "#" + ES.elsewhere[where] : ES.home); return; }
    remember(where);
    if ((where === "community" || where.indexOf("community/") === 0) && window.Modules && window.Modules.community) window.Modules.community.start(where.split("/")[1]);
    else if (where === "my-benefits" && window.Modules && window.Modules.mine) window.Modules.mine.start();
    else if (where === "learn" && window.Modules && window.Modules.learn) window.Modules.learn.index();
    else if (where.indexOf("learn/") === 0 && window.Modules && window.Modules.learn) window.Modules.learn.article(where.slice(6));
    else if ((where === "glossary" || where.indexOf("glossary/") === 0) && window.Modules && window.Modules.learn) window.Modules.learn.glossary();
    else if (where === "my-case" && window.Modules && window.Modules.mycase) window.Modules.mycase.start();
    else if (where.indexOf("program/") === 0 && window.Modules && window.Modules.mine) window.Modules.mine.guide(where.slice(8));
    else if (where === "overpayment") start();
    else if (where === "disability-ended" && window.Modules && window.Modules.cessation) window.Modules.cessation.start();
    else if (where === "work-check" && window.Modules && window.Modules.work) window.Modules.work.start();
    else if (where === "decision-appeal" && window.Modules && window.Modules.denial) window.Modules.denial.start();
    else if (where === "report-change" && window.Modules && window.Modules.report) window.Modules.report.start();
    else if (where === "is-it-real" && window.Modules && window.Modules.scam) window.Modules.scam.start();
    else if (where === "find-letter" && window.Modules && window.Modules.letters) window.Modules.letters.start("ssa");
    else if (where === "check-amount" && window.Modules && window.Modules.amount) window.Modules.amount.start();
    else if (where === "filed" && window.Modules && window.Modules.log) window.Modules.log.start();
    else if (where === "medicare-letter" && window.Modules && window.Modules.letters) window.Modules.letters.start("medicare");
    else if (where === "medicare-bill" && window.Modules && window.Modules.bill) window.Modules.bill.start();
    else if (where === "work-rules" && window.Modules && window.Modules.workrules) window.Modules.workrules.start();
    else if (where === "missed-interview" && window.Modules && window.Modules.workrules) window.Modules.workrules.interview();
    else if (where === "renewal" && window.Modules && window.Modules.renewal) window.Modules.renewal.start();
    else if (where === "rent-check" && window.Modules && window.Modules.rent) window.Modules.rent.start();
    else if (where === "benefit-hearing" && window.Modules && window.Modules.hearing) window.Modules.hearing.start();
    else if (where === "utility-shutoff" && window.Modules && window.Modules.utility) window.Modules.utility.start();
    else if (where === "notice-check" && window.Modules && window.Modules.noticeCheck) window.Modules.noticeCheck.start();
    else if (where === "ssi-limit" && window.Modules && window.Modules.ssiLimit) window.Modules.ssiLimit.start();
    else if (where === "plan-appeal" && window.Modules && window.Modules.planAppeal) window.Modules.planAppeal.start();
    else if (where === "disability-wait" && window.Modules && window.Modules.disWait) window.Modules.disWait.start();
    else if (NEXT[where] && window.Modules && window.Modules.nextSteps) window.Modules.nextSteps[NEXT[where]]();
    else if (where === "asked-again" && window.Modules && window.Modules.askedAgain) window.Modules.askedAgain.start();
    else if (FIXES[where] && window.Modules && window.Modules.fixes) window.Modules.fixes[FIXES[where]].start();
    else if (SSAMORE[where] && window.Modules && window.Modules.ssamore) window.Modules.ssamore[SSAMORE[where]].start();
    else if (SSALIFE[where] && window.Modules && window.Modules.ssalife) window.Modules.ssalife[SSALIFE[where]].start();
    else if (MOREHELP[where] && window.Modules && window.Modules.morehelp) window.Modules.morehelp[MOREHELP[where]].start();
    else if (where === "benefit-math" && window.Modules && window.Modules.benefitmath) window.Modules.benefitmath.start();
    else if (EXTRAS[where] && window.Modules && window.Modules.extras) window.Modules.extras[EXTRAS[where]].start();
    else if (window.Modules && window.Modules.tools && Object.prototype.hasOwnProperty.call(window.Modules.tools, where)) window.Modules.tools[where].start();
    else if (where === "wic-practice" && window.Modules && window.Modules.wic) window.Modules.wic.start();
    else if (where === "helper-board" && window.Modules && window.Modules.board) window.Modules.board.start();
    else if (where === "ssi-wages" && window.Modules && window.Modules.worksheets) window.Modules.worksheets.start("wages");
    else if (where === "ssi-medicaid" && window.Modules && window.Modules.worksheets) window.Modules.worksheets.start("medicaid");
    else if (where === "earnings-record" && window.Modules && window.Modules.worksheets) window.Modules.worksheets.start("earnings");
    else if (where === "fema-proof" && window.Modules && window.Modules.worksheets) window.Modules.worksheets.start("fema");
    else if (where.indexOf("letter/") === 0 && window.Modules && window.Modules.letters) window.Modules.letters.startAt(where.slice(7));
    else home();
  }
  window.addEventListener("hashchange", route);
  /* "/" jumps to the search box on the home page, as on many sites. */
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var t = ev.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    var box = document.getElementById("finder");
    if (box) { ev.preventDefault(); box.focus(); }
  });
  var NEXT = { "helper-permission": "permission", "hearing-prep": "hearingPrep", "hearing-decision": "decision", "medicaid-ending": "medicaidEnd" };
  var FIXES = { "medicare-costs": "costs", "stolen-snap": "stolen", "locked-out": "locked", "ssa-call": "calls", "withholding": "withhold", "paperwork": "paperwork" };
  var SSAMORE = { "late-appeal": "late", "payment-missing": "payday", "benefit-offset": "offset", "medicare-irmaa": "irmaa" };
  // Which community board goes with each helper ("Talk with others about this").
  var BOARD_FOR = {
    "overpayment": "overpayment", "check-amount": "overpayment", "notice-check": "overpayment", "withholding": "overpayment",
    "decision-appeal": "appeals", "late-appeal": "appeals", "disability-ended": "disability", "disability-wait": "disability", "work-restart": "disability", "work-check": "disability",
    "payment-missing": "payments", "amount-changed": "payments", "benefit-offset": "payments", "earnings-record": "payments",
    "ssi-limit": "ssi", "ssi-help": "ssi", "report-change": "ssi", "ssa-call": "reaching-ssa", "locked-out": "reaching-ssa", "find-letter": "reaching-ssa", "is-it-real": "reaching-ssa",
    "medicare-letter": "medicare", "medicare-bill": "medicare", "medicare-costs": "medicare", "plan-appeal": "medicare", "medicare-irmaa": "medicare",
    "missed-interview": "snap", "stolen-snap": "snap", "work-rules": "snap", "renewal": "medicaid", "medicaid-ending": "medicaid", "paperwork": "medicaid", "asked-again": "medicaid",
    "rent-check": "housing", "utility-shutoff": "housing", "benefit-hearing": "hearings", "hearing-prep": "hearings", "hearing-decision": "hearings",
    "after-death": "after-death", "helper-permission": "helping", "helper-board": "helping", "fema-proof": "disaster",
    "snap-overpayment": "snap", "voucher-ending": "housing", "estate-recovery": "after-death", "disability-review": "disability", "partb-late": "medicare", "fairness-act": "payments", "benefit-math": "payments",
    "earn-more": "disability", "no-answer": "reaching-ssa", "proof-of-benefits": "reaching-ssa", "payee": "helping"
  };
  var EXTRAS = { "notice-code": "code", "earn-more": "cliff", "no-answer": "followup", "other-programs": "screener", "proof-of-benefits": "proof", "payee": "payee", "monthly-income": "income", "day-counter": "days" };
  var SSALIFE = { "after-death": "died", "work-restart": "restart", "ssi-help": "ssihelp", "amount-changed": "changed" };
  var MOREHELP = { "snap-overpayment": "snap", "va-debt": "va", "disability-review": "review", "ra-overpayment": "ra", "voucher-ending": "voucher", "estate-recovery": "estate",
    "partb-late": "partb", "fairness-act": "fairness" };

  function start() {
    count("overpayment", "start");
    reset(); updateDatebar();
    show(
      h("h1", {}, "Two dates on your overpayment notice decide what you can still do."),
      h("p", { class: "lead", text: "Ask within 30 days and Social Security holds off collecting. Appeal within 60. Find your dates, see which request may fit, and leave with a kit you can file today." }),
      timeline(null),
      h("ul", { class: "ways" },
        way("Upload or paste my notice", "A PDF, a photo or the text. It is opened on your device, and identity numbers are blacked out.", noticeScreen),
        way("Type in the details myself", "You only need the date printed on the notice to begin.", function () { factsForm(); }),
        way("Try a made-up notice first", "See how it works. Nothing about you is needed.", sampleList)),
      row(quiet("How did they get this amount?", function () { location.hash = "check-amount"; }), quiet("I have a different letter", home)));
  }

  function sampleList() {
    api("/api/samples").then(function (res) {
      show(
        h("h1", { text: "Pick a made-up notice" }),
        h("p", { class: "lead", text: "Four situations. The people, amounts and dates are invented." }),
        h("ul", { class: "ways" }, res.data.map(function (s) { return way(s.title, s.story, function () { useSample(s); }); })),
        row(quiet("Atrás", start)));
    }).catch(failed);
  }

  function useSample(s) {
    trying();
    state.sample = s;
    state.facts = Object.assign({}, s.facts);
    state.answers = Object.assign({}, s.answers);
    state.statements = Object.assign({}, s.statements);
    factsForm();
  }

  // ---------- upload or paste, read on the device ----------

  var FILE_PROBLEMS = {
    too_big: "That file is larger than 20 MB, which is too large to be a notice. Choose a smaller file, or type the details.",
    too_long: "That PDF has more than 30 pages. Save just the pages of the notice, or type the details.",
    locked: "That PDF is protected by a password, so it cannot be opened here. Open it yourself and copy the text, or type the details.",
    not_pdf: "That file could not be opened as a PDF. It may be damaged. Paste the text or type the details instead.",
    no_reader: "The PDF reader could not start in this browser. Paste the text or type the details instead.",
    bad_picture: "That picture could not be shown in this browser. Some phone photos (HEIC) need converting to JPEG first. You can also type the details.",
    bad_text: "No se pudo leer ese archivo. Pegue el texto.",
    unknown_kind: "That kind of file cannot be opened here. Choose a PDF, a photo or a text file."
  };

  function showPicture(nodes, note) {
    state.picture = { nodes: nodes, note: note };
    state.read = {}; state.otherDates = []; state.photoLines = {};
    factsForm();
  }

  function noticeScreen() {
    var box = h("textarea", { id: "pasted", class: "paste", spellcheck: "false" });
    var status = h("p", { class: "status", role: "status" });
    var out = h("div", {});
    var wrongLetter = false;
    function problem(code) { status.textContent = ""; fill(out, [h("p", { class: "err", role: "alert", text: FILE_PROBLEMS[code] || FILE_PROBLEMS.unknown_kind })]); }

    function readIt(pages) {
      if (!box.value.trim()) { fill(out, [h("p", { class: "err", role: "alert", text: "Choose a file, or paste or type the words from your notice first." })]); box.focus(); return; }
      var red = window.NoticeReader.redact(box.value);
      var found = window.NoticeReader.extract(box.value);
      box.value = red.text;   // the original, with its numbers, is gone from the page
      state.picture = null;
      state.read = {}; state.photoLines = {};
      state.otherDates = found.other_dates || [];
      delete found.other_dates;
      Object.keys(found).forEach(function (k) { state.facts[k] = found[k]; state.read[k] = "Read from your text. Check it."; });
      wrongLetter = window.NoticeReader.kind(red.text) === "cessation";
      status.textContent = pages ? "Lectura de " + pages + (pages === 1 ? " página" : " páginas") + " en este dispositivo. No se subió nada." : "";
      results(red, found);
    }

    function results(red, found) {
      var names = { notice_date: "Notice date", overpaid_amount: "Cantidad", period: "Months covered", benefit_type: "Benefit type" };
      var list = Object.keys(found).map(function (k) {
        var v = k === "notice_date" ? niceDate(found[k]) : (k === "overpaid_amount" ? money(found[k]) : String(found[k]));
        return h("div", {}, h("dt", { text: names[k] }), h("dd", { text: v }));
      });
      var ai = state.meta.ai_reader || {};
      var missing = !found.notice_date || found.overpaid_amount === undefined;
      fill(out, [
        h("h2", { text: red.count ? red.count + (red.count === 1 ? " number was" : " numbers were") + " blacked out" : "No identity numbers were found" }),
        h("p", { text: red.count ? "The box above now shows your text with those numbers covered. Check that none is still visible; if one is, delete it." : "If your text has a Social Security or claim number in it, delete it from the box above." }),
        list.length ? [h("p", { text: "This is what was read. You will check each one on the next screen." }), h("dl", { class: "facts" }, list)]
          : h("p", { text: "No date or amount could be read from that text. You can type them on the next screen." }),
        h("p", { class: "small", text: "Your notice stays on this device. Only the details you confirm next are sent to work out your dates." }),
        wrongLetter ? h("div", { class: "alert", role: "alert" }, "This reads like a letter saying your disability has ended, not an overpayment notice. That letter has a 15-day window. ",
          h("a", { href: "#disability-ended", text: "Use the disability-ended helper instead" })) : null,
        ai.available && missing ? aiOffer(ai) : null,
        row(go("Check these details", function () { factsForm(); }))]);
      out.querySelector("h2").scrollIntoView({ block: "start" });
    }

    /* Optional and off unless the site's operator has set up an AI service.
       Nothing is sent until the person presses the button. */
    function aiOffer(ai) {
      var note = h("p", { class: "status", role: "status" });
      var btn = quiet("Send the blacked-out text to the AI reader", function () {
        btn.disabled = true; note.textContent = "Asking the AI reader…";
        api("/api/read", { text: box.value }).then(function (res) {
          if (!res.ok) { note.textContent = res.data.error || "The AI reader could not help. Type the details on the next screen."; btn.disabled = false; return; }
          var got = res.data.found || {}, n = 0;
          Object.keys(got).forEach(function (k) { if (state.facts[k] === undefined || state.facts[k] === "") { state.facts[k] = got[k]; state.read[k] = "Read by the AI reader. Check it."; n += 1; } });
          note.textContent = n ? "The AI reader filled in " + n + (n === 1 ? " detail" : " details") + ". Check each one on the next screen." : "The AI reader found nothing more. Type the details on the next screen.";
        }).catch(function () { note.textContent = "The AI reader could not be reached. Type the details on the next screen."; btn.disabled = false; });
      });
      return h("div", { class: "opt" },
        h("h3", { text: "Some details could not be read" }),
        h("p", { text: "You can type them yourself on the next screen. Or you can ask an AI service to try: the text in the box above, with numbers blacked out, would be sent to " + ai.provider + ". Nothing is sent unless you press the button." }),
        btn, note);
    }

    function openFile(file) {
      if (!file) return;
      var name = (file.name || "").toLowerCase(), type = file.type || "";
      fill(out, []);
      if (type === "text/plain" || /\.txt$/.test(name)) {
        if (file.size > 200000) { problem("too_big"); return; }
        var fr = new FileReader();
        fr.onload = function () { box.value = String(fr.result); readIt(); };
        fr.onerror = function () { problem("bad_text"); };
        fr.readAsText(file);
      } else if (type === "application/pdf" || /\.pdf$/.test(name)) {
        status.textContent = "Leyendo su PDF en este dispositivo…";
        window.PdfText.open(file).then(function (res) {
          if (res.kind === "text") { box.value = res.text; readIt(res.pages); }
          else showPicture(res.pictures, "This PDF is a picture of the notice.");
        }).catch(function (e) { problem(e && e.code); });
      } else if (/^image\//.test(type) || /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/.test(name)) {
        if (file.size > window.PdfText.MAX_BYTES) { problem("too_big"); return; }
        var url = URL.createObjectURL(file);
        var img = h("img", { alt: "Your notice" });
        img.onload = function () { showPicture([img], "This is your photo."); };
        img.onerror = function () { URL.revokeObjectURL(url); problem("bad_picture"); };
        img.src = url;
      } else problem("unknown_kind");
    }

    show(
      progress(0),
      h("h1", { class: "long", text: "Upload or paste your notice" }),
      h("p", { class: "lead", text: "It is opened on this device and is not uploaded. Numbers that look like a Social Security or claim number are blacked out before anything is read." }),
      h("label", { for: "noticefile" }, "Choose a PDF, a photo or a text file", h("span", { class: "hint", text: "A PDF with words in it is read for you. A photo or scan is shown beside the form for you to copy from." })),
      h("input", { id: "noticefile", type: "file", accept: ".pdf,.txt,application/pdf,text/plain,image/*", on: { change: function (ev) { openFile(ev.target.files && ev.target.files[0]); } } }),
      status,
      h("label", { for: "pasted" }, "O pegue las palabras aquí", h("span", { class: "hint", text: "Copy them from an email or a PDF, or type the first page." })),
      box,
      row(go("Black out numbers and read it", function () { readIt(); }), quiet("Atrás", start)),
      out);
  }

  // ---------- enter and confirm the facts ----------

  function field(id, label, hint, control, problems, wasRead) {
    control.id = id;
    var bad = problems && problems[id];
    if (bad) control.setAttribute("aria-invalid", "true");
    return [
      h("label", { for: id }, label, wasRead ? h("span", { class: "read", text: wasRead === true ? "Read from your text. Check it." : wasRead }) : null,
        hint ? h("span", { class: "hint", text: hint }) : null),
      control,
      wasRead && state.photoLines && state.photoLines[id] ? photoLine(state.photoLines[id]) : null,
      bad ? h("p", { class: "err", role: "alert", text: problems[id] }) : null];
  }

  /* The line of the photo a detail was read from, with the part used marked. */
  function photoLine(hit) {
    var at = hit.line.toLowerCase().indexOf(hit.match.toLowerCase());
    return h("p", { class: "photo-line" }, "From the photo: ", at < 0 ? hit.line : [hit.line.slice(0, at), h("mark", { text: hit.line.slice(at, at + hit.match.length) }), hit.line.slice(at + hit.match.length)]);
  }

  /* A photo or scanned page, shown from the device's own memory. It is never sent. */
  function viewer() {
    var pane = h("div", { class: "viewer-pane", tabindex: "0", role: "group", "aria-label": "Your notice, shown on this device" }, state.picture.nodes);
    var zoom = 1;
    function set(step) { zoom = Math.max(1, Math.min(4, zoom + step)); pane.setAttribute("data-zoom", String(zoom)); }
    var said = h("p", { class: "status", role: "status" });
    var nodes = state.picture.nodes;
    function turnIt() {
      var c = window.PhotoRead.turn(nodes[0]);
      state.picture.nodes = nodes = [c]; fill(pane, [c]); said.textContent = "Turned. Turn again until the words read across.";
    }
    function readIt() {
      said.textContent = "Reading the words on this device. This can take a minute…";
      nodes.reduce(function (p, n) {
        return p.then(function (all) { return window.PhotoRead.read(n).then(function (res) { return { text: all.text + res.text + "\n", lines: all.lines.concat(res.lines) }; }); });
      }, Promise.resolve({ text: "", lines: [] })).then(function (res) {
        var red = window.NoticeReader.redact(res.text), found = window.NoticeReader.extract(red.text);
        var lines = window.NoticeReader.redact(res.lines.join("\n")).text.split("\n");
        delete found.other_dates;
        state.read = {}; state.photoLines = {};
        Object.keys(found).forEach(function (k) {
          state.facts[k] = found[k]; state.read[k] = "Read from your photo. Check it against the line below.";
          var hit = window.PhotoRead.lineFor(lines, found[k]); if (hit) state.photoLines[k] = hit;
        });
        state.picture.note = Object.keys(found).length ? "Some details were read from your photo." : "No details could be read from this photo.";
        factsForm();
      }).catch(function () {
        said.textContent = "Photos cannot be read automatically on this copy of the tool. Type what you see into the boxes below.";
      });
    }
    var pictures = !!window.PhotoRead && nodes.length > 0 && nodes.every(function (n) { return n.tagName === "IMG" || n.tagName === "CANVAS"; });
    var canRead = pictures && !!(state.meta.photo_reader || window.Tesseract);
    return h("div", { class: "viewer" },
      h("p", {}, h("b", { text: state.picture.note }), " It is shown here from this device and is not uploaded. Type what you see into the boxes below" + (canRead ? ", or let this device read it" : "") + ". Leave out any Social Security or claim number."),
      pane,
      row(quiet("Make it bigger", function () { set(1); }), quiet("Hacerlo más pequeño", function () { set(-1); }),
        pictures && nodes.length === 1 ? quiet("Turn the photo", turnIt) : null, canRead ? go("Read the words on this device", readIt) : null),
      said);
  }

  function factsForm(problems) {
    var f = state.facts, r = state.read;
    var now = new Date();
    var maxDate = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    var names = { retirement: "Retirement", disability: "Disability", survivor: "Survivor", ssi: "SSI (Supplemental Security Income)", unknown: "I'm not sure" };
    var benefit = h("select", {}, state.meta.benefit_types.map(function (b) {
      return h("option", { value: b, text: names[b], selected: (f.benefit_type || "unknown") === b ? "selected" : null });
    }));
    var ids = ["notice_date", "arrived_date", "overpaid_amount", "period", "reason", "benefit_type", "stated_withholding"];
    var form = h("form", { novalidate: "novalidate", on: { submit: function (ev) {
      ev.preventDefault();
      ids.forEach(function (id) { state.facts[id] = document.getElementById(id).value; });
      loadDates();
    } } },
      field("notice_date", "Date printed on the notice",
        r.notice_date && state.otherDates && state.otherDates.length
          ? "Your text has more than one date. Make sure this is the one printed at the top of the notice, not a deadline."
          : "Usually at the top of the first page.",
        h("input", { type: "date", value: f.notice_date || "", max: maxDate, required: "required" }), problems, r.notice_date),
      field("arrived_date", "If it came late: the day the notice arrived", "Optional. Only if it arrived more than 5 days after the date printed on it. Keep the envelope.",
        h("input", { type: "date", value: f.arrived_date || "", max: maxDate }), problems),
      field("overpaid_amount", "Amount Social Security says was overpaid", "Leave blank if you cannot find it.",
        h("input", { type: "text", inputmode: "decimal", value: f.overpaid_amount || "", autocomplete: "off" }), problems, r.overpaid_amount),
      field("period", "Months the notice covers", "For example: January 2026 to June 2026.",
        h("input", { type: "text", value: f.period || "", autocomplete: "off" }), problems, r.period),
      field("reason", "Reason the notice gives", "Copy the sentence that explains why.",
        h("input", { type: "text", value: f.reason || "", autocomplete: "off" }), problems),
      field("benefit_type", "Type of benefit", null, benefit, problems, r.benefit_type),
      field("stated_withholding", "What the notice says will be taken or must be repaid", "For example: $400 from each monthly payment.",
        h("input", { type: "text", value: f.stated_withholding || "", autocomplete: "off" }), problems),
      row(go("These details are right", null, "submit"), quiet("Atrás", start)));
    show(
      progress(0),
      h("h1", { text: state.sample ? "Check what the notice says" : (state.picture ? "Copy the details from your notice" : "What does your notice say?") }),
      h("p", { class: "lead", text: "Nothing is worked out until you confirm these details. Leave out any Social Security or claim number." }),
      state.sample ? h("div", { class: "letter", text: state.sample.notice_text }) : null,
      state.picture ? viewer() : null,
      problems ? h("div", { class: "alert", role: "alert", text: "Some details need fixing before your dates can be worked out." }) : null,
      form);
    if (problems) { var first = document.querySelector("[aria-invalid=true]"); if (first) first.focus(); }
  }

  function evaluate() {
    return api("/api/evaluate", { facts: state.facts, answers: state.answers, statements: state.statements, budget: state.budget });
  }

  function loadDates() {
    evaluate().then(function (res) {
      if (!res.ok) { factsForm(res.data.problems || {}); return; }
      state.result = res.data; updateDatebar(); datesScreen();
    }).catch(failed);
  }

  // ---------- dates ----------

  function calendarFile() {
    var d = state.result.deadlines;
    var stamp = d.today.replace(/-/g, "") + "T000000Z";
    function event(item, title) {
      var day = item.date.replace(/-/g, "");
      var next = new Date(Date.parse(item.date + "T00:00:00Z") + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
      return ["BEGIN:VEVENT", "UID:" + item.id + "-" + day + "@dear-deadline", "DTSTAMP:" + stamp,
        "DTSTART;VALUE=DATE:" + day, "DTEND;VALUE=DATE:" + next, "SUMMARY:" + title,
        "DESCRIPTION:Counted from the notice dated " + niceDate(d.notice_date).replace(",", "\\,") + ". Made by an independent tool\\, not by Social Security.",
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + title, "TRIGGER:-P7D", "END:VALARM",
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + title, "TRIGGER:-P1D", "END:VALARM", "END:VEVENT"].join("\r\n");
    }
    var body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dear Deadline//EN",
      event(d.items[0], "Last day to ask Social Security to hold off collection"),
      event(d.items[1], "Appeal the overpayment notice by today to be safe (early date)"),
      event(d.items[2], "Latest day to appeal the overpayment notice\\, if it took 5 days to arrive"), "END:VCALENDAR"].join("\r\n");
    download("overpayment-notice-dates.ics", "text/calendar", body);
  }

  function datesScreen() {
    count("overpayment", "dates", isLate(state.result));
    var d = state.result.deadlines, w = state.result.withholding;
    var day = 30 - d.items[0].days_left;
    show(
      progress(1),
      h("h1", {}, "Sus fechas"),
      h("p", { class: "lead", text: "Counted from the notice date of " + niceDate(d.notice_date) + ". If you stop here, write these down." }),
      timeline(day),
      h("ul", { class: "dates" }, d.items.map(function (i, n) {
        return h("li", { class: n >= 2 ? "aside" : null },
          h("div", {},
            h("p", { class: "when" }, h("span", { class: n < 2 && i.status !== "passed" ? "hl" : null, text: niceDate(i.date) })),
            h("p", { class: "left " + i.status, text: daysText(i) })),
          h("div", {},
            h("h3", { text: i.label }),
            h("p", { class: "small" }, i.rule + " " + i.note + " ", link(i.source, "Fuente"), lawLinks(i.law))));
      })),
      d.advice.map(function (a) { return h("p", { text: a }); }),
      row(quiet("Agregar estas fechas a mi calendario", calendarFile)),
      h("h2", { text: "How much can be taken each month" }),
      w.stated_on_notice ? h("p", { text: "Your notice says: " + w.stated_on_notice + "." }) : null,
      h("p", {}, h("b", { text: w.action || "Follow the amount on your notice." })),
      w.sources_disagree ? h("p", { class: "small", text: "Why we do not quote a rate: Social Security's own pages give different defaults." }) : null,
      h("ul", { class: "small" }, w.notes.map(function (n) { return h("li", {}, n.text + " ", link(n.source, "Fuente"), lawLinks(n.law)); })),
      row(go("Answer a few questions", function () { state.q = 0; question(); }), quiet("Change notice details", function () { factsForm(); })));
  }

  // ---------- questions ----------

  function question() {
    var qs = state.meta.questions;
    if (state.q >= qs.length) { ownWords(); return; }
    var q = qs[state.q], current = state.answers[q.id];
    function answer(value, text) {
      return h("button", { class: "answer", type: "button", "data-answer": value, "aria-pressed": current === value ? "true" : "false",
        on: { click: function () { state.answers[q.id] = value; state.q += 1; question(); } }, text: text });
    }
    show(
      progress(2, "question " + (state.q + 1) + " de " + qs.length),
      h("h1", { class: "long", text: q.text }),
      q.hint ? h("p", { class: "lead", text: q.hint }) : null,
      h("div", { class: "answers" }, answer("yes", "Sí"), answer("no", "No"), answer("unknown", "I don't know")),
      row(quiet("Atrás", function () { if (state.q === 0) datesScreen(); else { state.q -= 1; question(); } })));
  }

  function ownWords() {
    var a = state.answers;
    var asks = [["what_happened", "What happened, in your own words?", "A few sentences is enough. This goes into your draft exactly as you write it."]];
    if (a.amount_wrong === "yes") asks.push(["why_wrong", "Why do you think the amount is wrong?", null]);
    var money_matters = a.cannot_afford === "yes" || a.unfair_other === "yes" || a.rate_too_high === "yes";
    if (money_matters) asks.push(["hardship", "Why would paying it back, or paying this fast, be hard or unfair?", "For example what your income has to cover each month."]);
    var form = h("form", { on: { submit: function (ev) {
      ev.preventDefault();
      asks.forEach(function (x) { state.statements[x[0]] = document.getElementById(x[0]).value; });
      if (a.cannot_afford === "yes" || a.rate_too_high === "yes") budgetScreen(); else finish();
    } } },
      asks.map(function (x) { return field(x[0], x[1], x[2], h("textarea", { maxlength: "2000" }, state.statements[x[0]] || "")); }),
      row(go("Continuar", null, "submit"), quiet("Atrás", function () { state.q = state.meta.questions.length - 1; question(); })));
    show(progress(2, "your own words"),
      h("h1", { class: "long", text: "Add your own words, if you want to" }),
      h("p", { class: "lead", text: "Every box is optional. Leave out any Social Security number." }),
      form);
  }

  function budgetScreen(problems) {
    var fields = state.meta.budget_fields;
    if (!fields || !fields.length) { finish(); return; }   // no worksheet available: go straight to the options
    var sum = h("div", { class: "sum", "aria-live": "polite" });
    function num(id) { var v = parseFloat(String(document.getElementById("budget_" + id).value).replace(/[$,]/g, "")); return isNaN(v) ? 0 : v; }
    function tally() {
      var income = num("income"), out = 0;
      fields.slice(1).forEach(function (f) { out += num(f.id); });
      var left = income - out;
      sum.replaceChildren(h("span", { text: left < 0 ? "Short each month" : "Left each month" }), h("span", { text: money(Math.abs(left)) }));
    }
    var form = h("form", { novalidate: "novalidate", on: { input: tally, submit: function (ev) {
      ev.preventDefault();
      fields.forEach(function (f) { state.budget[f.id] = document.getElementById("budget_" + f.id).value; });
      finish(budgetScreen);
    } } },
      fields.map(function (f, i) {
        var id = "budget_" + f.id, bad = problems && problems[id];
        return [h("div", { class: "money" + (i === 0 ? " first" : "") },
          h("label", { for: id, text: f.label }),
          h("input", { id: id, type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "0", value: state.budget[f.id] || "", "aria-invalid": bad ? "true" : null })),
          bad ? h("p", { class: "err", role: "alert", text: f.label + ": " + problems[id] }) : null];
      }),
      sum,
      row(go("Use these figures", null, "submit"), quiet("Skip this", function () { state.budget = {}; finish(); })));
    show(progress(2, "monthly budget"),
      h("h1", { class: "long", text: "What comes in and goes out each month?" }),
      h("p", { class: "lead", text: "Rough figures are fine. The total goes into your draft, and the waiver and lower-rate forms ask for the same numbers." }),
      form);
    tally();
  }

  function finish(retry) {
    evaluate().then(function (res) {
      if (!res.ok) { if (retry && res.data.problems) retry(res.data.problems); else failed(); return; }
      state.result = res.data; updateDatebar(); options();
    }).catch(failed);
  }

  // ---------- options ----------

  var FLAG = { may_fit: "May fit", need_more_info: "Need more information", not_indicated: "Your answers do not point here" };

  function options() {
    var ev = state.result.evaluation;
    var title = ev.headline === "cannot_determine" ? "We can't tell which request fits"
      : (ev.fits.length > 1 ? "More than one request may fit" : "One request may fit");
    var ordered = ev.options.slice().sort(function (a, b) { return (a.status === "may_fit" ? 0 : 1) - (b.status === "may_fit" ? 0 : 1); });
    show(
      progress(3),
      h("h1", { class: "long", text: title }),
      h("p", { class: "lead", text: ev.summary + " Social Security makes the decision; this shows what your answers point to, and why." }),
      ordered.map(function (o) {
        return h("div", { class: "opt" + (o.status === "may_fit" ? " fit" : "") },
          h("p", { class: "flag " + o.status, text: FLAG[o.status] }),
          h("h3", {}, o.name, h("span", { class: "form", text: "Form " + o.form })),
          h("p", { text: o.reason }),
          h("p", { class: "small" }, "Use it when: " + o.when + " Time limit: " + o.time_limit + " ", link(o.source, "Fuente"), lawLinks(o.law)));
      }),
      h("p", { class: "small", text: state.result.math_check.text }),
      row(go("Get my kit", kit), quiet("Cambiar mis respuestas", function () { state.q = 0; question(); })));
  }

  // ---------- kit ----------

  function kitText(k) {
    var out = [k.title.toUpperCase(), "", k.act_today.summary, "", "SUS FECHAS"];
    k.act_today.dates.forEach(function (d) { out.push("- " + d.label + ": " + niceDate(d.date) + " (" + daysText(d) + ")"); });
    k.act_today.advice.forEach(function (a) { out.push(a); });
    k.requests.forEach(function (r) {
      out.push("", r.name.toUpperCase() + " (Form " + r.form + ", " + r.official_name + ")", r.why, "Official form: " + r.form_url);
      if (r.online_url) out.push("Online: " + r.online_url);
      out.push("Time limit: " + r.time_limit);
      if (r.law && r.law.length) out.push("The law behind this request: " + lawText(r.law));
      if (r.draft.length) { out.push("", "Draft to copy onto the form:"); r.draft.forEach(function (l) { out.push("  " + l); }); }
      out.push("", "Documents to gather:"); r.documents.forEach(function (d) { out.push("- " + d); });
    });
    if (k.ask_for_record.show) { out.push("", "ASK FOR THE PAYMENT RECORD", k.ask_for_record.script); k.ask_for_record.steps.forEach(function (s, i) { out.push((i + 1) + ". " + s); }); }
    out.push("", "HOW TO FILE"); k.how_to_file.forEach(function (s, i) { out.push((i + 1) + ". " + s); });
    out.push("", "FACTS TO REVIEW"); k.facts_to_review.forEach(function (f) { out.push("- " + f.label + ": " + f.value); });
    out.push("", "GET HELP", k.get_help.text + " " + k.get_help.legal_aid_finder, "Social Security: " + k.get_help.phone + " (TTY " + k.get_help.tty + ")", "", k.disclaimer);
    return out.join("\r\n");
  }

  function kit() {
    count("overpayment", "kit");
    var k = state.result.kit;
    var said = h("p", { class: "status", role: "status" });
    function copyDraft(lines) {
      return h("button", { class: "copy", type: "button", text: "Copy this draft", on: { click: function (ev) {
        var btn = ev.currentTarget, text = lines.join("\n\n");
        var done = function () { btn.textContent = "Copiado"; setTimeout(function () { btn.textContent = "Copy this draft"; }, 2500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { btn.textContent = "Seleccione el texto y cópielo a mano"; });
        else btn.textContent = "Seleccione el texto y cópielo a mano";
      } } });
    }
    show(
      h("h1", { text: k.title }),
      h("p", { class: "lead", text: k.act_today.summary }),
      row(go("Imprimir o guardar como PDF", function () { window.print(); }),
        quiet("Descargar como texto", function () { download("overpayment-notice-kit.txt", "text/plain", kitText(k)); }),
        quiet("Add dates to my calendar", calendarFile),
        sentButton("appeal", "Overpayment notice dated " + niceDate(state.facts.notice_date)),
        timelineButton("Overpayment notice", state.facts.notice_date, k.act_today.dates)),
      h("h2", { text: "Sus fechas" }),
      h("ul", {}, k.act_today.dates.map(function (d, n) { return h("li", {}, d.label + ": ", h("b", { class: d.status === "passed" || n > 1 ? null : "hl", text: niceDate(d.date) }), " (" + daysText(d).toLowerCase() + ")"); })),
      k.act_today.advice.map(function (a) { return h("p", { text: a }); }),
      k.requests.map(function (r) {
        return [
          h("h2", {}, r.name + ", Form " + r.form),
          h("p", { text: r.why }),
          h("p", {}, "Official form (" + r.official_name + "): ", link(r.form_url), r.online_url ? [". Online: ", link(r.online_url)] : null),
          h("p", { class: "small", text: "Time limit: " + r.time_limit + (r.phone_note ? " " + r.phone_note : "") }),
          r.law && r.law.length ? h("p", { class: "small" }, lawLinks(r.law, "The law behind this request, which you can name in your letter: ")) : null,
          r.draft.length ? [h("h3", { text: "Draft to copy onto the form" }), h("div", { class: "draft" }, r.draft.map(function (l) { return h("p", { text: l }); })), copyDraft(r.draft)] : null,
          h("h3", { text: "Documents to gather" }),
          h("ul", {}, r.documents.map(function (doc) { return h("li", { text: doc }); }))];
      }),
      k.budget ? [
        h("h2", { text: "Your monthly budget" }),
        h("dl", { class: "facts" },
          h("div", {}, h("dt", { text: "Income" }), h("dd", { text: money(k.budget.income) })),
          k.budget.lines.map(function (l) { return h("div", {}, h("dt", { text: l.label }), h("dd", { text: money(l.amount) })); }),
          h("div", {}, h("dt", { text: k.budget.left < 0 ? "Short each month" : "Left each month" }), h("dd", {}, h("b", { text: money(Math.abs(k.budget.left)) }))))] : null,
      k.ask_for_record.show ? [
        h("h2", { text: "Ask Social Security for the payment record" }),
        h("p", { text: k.ask_for_record.why }),
        h("div", { class: "draft" }, h("p", { text: k.ask_for_record.script })),
        h("ol", {}, k.ask_for_record.steps.map(function (s) { return h("li", { text: s }); }))] : null,
      h("h2", { text: "How to file" }),
      h("ol", {}, k.how_to_file.map(function (s) { return h("li", { text: s }); })),
      h("h2", { text: "Facts to review before you file" }),
      h("dl", { class: "facts" }, k.facts_to_review.map(function (f) { return h("div", {}, h("dt", { text: f.label }), h("dd", { text: f.value })); })),
      h("h2", { text: "Get help" }),
      h("p", {}, k.get_help.text + " ", link(k.get_help.legal_aid_finder, "Find free legal aid")),
      h("p", {}, "Social Security: " + k.get_help.phone + " (TTY " + k.get_help.tty + "). ", link(k.get_help.office_locator, "Buscar una oficina local")),
      h("p", { class: "small", text: k.disclaimer + " Rules checked as of " + state.result.rules_as_of + "." }),
      row(go("I know what to do next", function () { said.textContent = "Good. Print or download this page before you close it; it is not saved anywhere."; }),
        quiet("Start over", start)),
      said);
  }

  // ---------- boot ----------

  api("/api/meta").then(function (res) {
    state.meta = res.data;
    document.getElementById("rules-date").textContent = res.data.rules_as_of;
    if (res.data.version !== NEEDS_VERSION) {
      stale = true;                                       // from here on, changing the address must not open a helper
      show(h("h1", { class: "long", text: "Hay que reiniciar la herramienta" }),
        h("div", { class: "alert", role: "alert", text: "Esta página se actualizó, pero el programa que la atiende todavía es el anterior, así que algunos pasos fallarían." }),
        h("p", { text: "Si lo usa en su propia computadora: presione Ctrl+C en la ventana de la Terminal, inícielo otra vez con python backend/app.py y vuelva a cargar esta página." }),
        h("p", { class: "small", text: "La página espera la versión " + NEEDS_VERSION + "; el programa informa " + (res.data.version || "una versión anterior") + "." }));
      return;
    }
    // The helpers are in scripts that load after this one. If the answer arrives first, wait for them before opening a helper.
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", route); else route();
  }).catch(failed);

  /* Shared building blocks for the other letter modules. */
  /* Shared form pieces for the newer helpers. */
  function choice(name, legend, options, value, problems, hint) {
    var bad = problems && problems[name];
    return h("fieldset", { class: "ticks choice", id: name, "aria-invalid": bad ? "true" : null, tabindex: bad ? "-1" : null },
      h("legend", { text: legend }), hint ? h("p", { class: "hint", text: hint }) : null,
      options.map(function (o) {
        var id = name + "_" + o[0];
        return h("label", { class: "tick", for: id }, h("input", { type: "radio", name: name, id: id, value: o[0], checked: value === o[0] ? "checked" : null }), h("span", { text: o[1] }));
      }),
      bad ? h("p", { class: "err", role: "alert", text: problems[name] }) : null);
  }
  function picked(name) { var el = document.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ""; }
  function ticks(name, legend, options, chosen, problems, hint) {
    var bad = problems && problems[name];
    return h("fieldset", { class: "ticks", id: name, "aria-invalid": bad ? "true" : null, tabindex: bad ? "-1" : null },
      h("legend", { text: legend }), hint ? h("p", { class: "hint", text: hint }) : null,
      options.map(function (o) {
        var id = name + "_" + o[0];
        return h("label", { class: "tick", for: id }, h("input", { type: "checkbox", id: id, value: o[0], checked: (chosen || []).indexOf(o[0]) >= 0 ? "checked" : null }), h("span", { text: o[1] }));
      }),
      bad ? h("p", { class: "err", role: "alert", text: problems[name] }) : null);
  }
  function ticked(name) { return Array.prototype.map.call(document.querySelectorAll('#' + name + ' input[type=checkbox]:checked'), function (el) { return el.value; }); }
  function draftBox(title, text, file) {
    return h("div", { class: "draft" }, h("h3", { text: title }), h("pre", { class: "draft-text", text: text }),
      h("button", { class: "copy", type: "button", text: "Copiar este texto", on: { click: function (ev) {
        var btn = ev.currentTarget;
        try { navigator.clipboard.writeText(text).then(function () { btn.textContent = "Copiado"; }); } catch (e) { btn.textContent = "Seleccione el texto y cópielo"; }
      } } }), " ",
      file ? h("button", { class: "copy", type: "button", text: "Descargarlo", on: { click: function () { download(file, "text/plain", text); } } }) : null);
  }
  function sources(list) {
    return h("ul", { class: "small sources" }, list.map(function (r) { return h("li", {}, r.plain + " ", link(r.source, "Fuente")); }));
  }
  function firstProblem() { var bad = document.querySelector("[aria-invalid=true]"); if (bad) bad.focus(); }

  window.UI = {
    trying: trying, sentButton: sentButton, timelineButton: timelineButton, saveProgress: saveProgress, takeResume: takeResume, choice: choice, picked: picked, ticks: ticks, ticked: ticked, draftBox: draftBox, sources: sources, firstProblem: firstProblem, money: money,
    h: h, fill: fill, show: show, api: api, niceDate: niceDate, daysText: daysText, link: link, lawLinks: lawLinks, lawText: lawText, go: go, quiet: quiet, row: row,
    progress: progress, failed: failed, download: download, timeline: timeline, field: field, way: way, count: count, isLate: isLate, otherLetter: otherLetter, setDatebar: setDatebar,
    home: home, meta: function () { return state.meta; }, names: function () { return NAMES; }, guides: function () { return GUIDES; }, articles: function () { return ARTICLES; }
  };
})();
