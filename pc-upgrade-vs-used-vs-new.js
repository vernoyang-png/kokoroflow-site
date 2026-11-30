"use strict";

const options = ["Upgrade current PC", "Buy used or refurbished", "Buy new"];
const fields = [
  { key: "upfront", label: "Upfront cost", required: true },
  { key: "months", label: "Expected months of use", required: true, integer: true },
  { key: "repairs", label: "Future repairs (total)" },
  { key: "running", label: "Running costs per month" },
  { key: "resale", label: "Resale value at end" },
  { key: "saleToday", label: "Sale of current PC today" }
];
const examples = [
  { upfront: 180, months: 24, repairs: 60, running: 4, resale: 20 },
  { upfront: 420, months: 36, repairs: 100, running: 3, resale: 90, saleToday: 50 },
  { upfront: 800, months: 60, repairs: 60, running: 2, resale: 160, saleToday: 50 }
];

function calculate({ upfront, months, repairs, running, resale, saleToday = 0 }) {
  const cash = upfront - saleToday;
  const total = cash + repairs + running * months - resale;
  return { cash, total, monthly: total / months };
}

const form = document.querySelector("#calculator");
const quotes = document.querySelector("#quotes");
const currency = document.querySelector("#currency");
const summary = document.querySelector("#summary");
const results = document.querySelector("#results");
const inputs = options.map((name, index) => {
  const fieldset = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = name;
  fieldset.append(legend);
  quotes.append(fieldset);

  return fields.filter(field => index > 0 || field.key !== "saleToday").map(field => {
    const wrapper = document.createElement("div");
    wrapper.className = "field";
    const label = document.createElement("label");
    const input = document.createElement("input");
    const id = "option-" + index + "-" + field.key;
    label.htmlFor = id;
    label.textContent = field.label;
    input.id = id;
    input.type = "number";
    input.inputMode = field.integer ? "numeric" : "decimal";
    input.min = field.integer ? "1" : "0";
    input.max = field.integer ? "600" : "1000000000";
    input.step = field.integer ? "1" : "any";
    input.required = Boolean(field.required);
    wrapper.append(label, input);
    fieldset.append(wrapper);
    return { ...field, input };
  });
});

function render() {
  const formatter = new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency.value,
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const money = value => formatter.format(value);
  const cents = value => Math.round(value * 100);
  const invalid = [];
  let missing = false;
  const quotes = inputs.map((group, index) => Object.fromEntries(group.map(({ input, key, label, required }) => {
    const blank = input.value === "" && !input.validity.badInput;
    const valid = input.validity.valid || (blank && required);
    if (valid) input.removeAttribute("aria-invalid");
    else input.setAttribute("aria-invalid", "true");
    if (!valid) invalid.push(options[index] + " / " + label + " (" + input.min + "–" + input.max + ")");
    if (blank && required) missing = true;
    return [key, blank ? 0 : input.valueAsNumber];
  })));

  results.replaceChildren();
  results.hidden = Boolean(invalid.length) || missing;
  if (invalid.length) {
    summary.textContent = "Check " + invalid[0] + ". Expected months must be a whole number.";
    return;
  }
  if (missing) {
    summary.textContent = "Enter an upfront amount and expected months for each option.";
    return;
  }

  const compared = quotes.map(calculate);
  const lowest = Math.min(...compared.map(row => cents(row.monthly)));
  const winners = options.filter((_, index) => cents(compared[index].monthly) === lowest);
  const sortedCosts = compared.map(row => cents(row.monthly)).sort((a, b) => a - b);
  const replacementMonthly = Math.min(compared[1].monthly, compared[2].monthly);
  const breakEven = quotes[0].upfront + (replacementMonthly - compared[0].monthly) * quotes[0].months;
  const headline = winners.length > 1
    ? "Tied at displayed precision: " + winners.join(" and ") + "."
    : "Lowest monthly cost: " + winners[0] + ", " + money((sortedCosts[1] - lowest) / 100) + " per month below the next option.";
  const threshold = breakEven < 0
    ? " Even a zero-cost upgrade would cost more per month than the cheaper replacement."
    : " Upfront upgrade price to match the cheaper replacement: about " + money(breakEven) + ".";
  summary.textContent = headline + threshold;

  compared.forEach((row, index) => {
    const card = document.createElement("article");
    card.className = "option";
    card.toggleAttribute("data-lowest", cents(row.monthly) === lowest);
    const title = document.createElement("h3");
    title.textContent = options[index];
    const monthly = document.createElement("strong");
    monthly.className = "monthly";
    monthly.textContent = money(cents(row.monthly) / 100) + " / mo";
    const detail = document.createElement("dl");
    for (const [label, amount] of [
      ["Cash needed now", money(row.cash)],
      ["Net cost over " + quotes[index].months + " months", money(row.total)]
    ]) {
      const term = document.createElement("dt");
      const value = document.createElement("dd");
      term.textContent = label;
      value.textContent = amount;
      detail.append(term, value);
    }
    card.append(title, monthly, detail);
    results.append(card);
  });
}

form.addEventListener("input", render);
form.addEventListener("submit", event => event.preventDefault());
form.addEventListener("reset", () => requestAnimationFrame(render));
document.querySelector("#example").addEventListener("click", () => {
  inputs.forEach((group, index) => group.forEach(({ key, input }) => {
    input.value = examples[index][key];
  }));
  render();
});
render();
