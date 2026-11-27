const SIZES = ["36", "37", "38", "39", "40", "41", "42"];
const BAG_KEY = "zavera-waitlist";

const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav-links");
const bagButton = document.querySelector(".bag-link");
const bagCount = document.querySelector(".bag-count");
const productSheet = document.querySelector("#product-sheet");
const bagSheet = document.querySelector("#bag-sheet");
const bagLines = document.querySelector(".bag-lines");
const bagEmpty = document.querySelector(".bag-empty");
const bagCheckout = document.querySelector(".bag-checkout");
const orderSummary = document.querySelector(".order-summary");
const form = document.querySelector(".enquiry-form");
const note = form.querySelector(".form-note");

const productImage = productSheet.querySelector("img");
const productDesign = productSheet.querySelector(".eyebrow");
const productColor = productSheet.querySelector("h2");
const sizeGroup = productSheet.querySelector(".sizes");
const addButton = document.querySelector("#add-to-bag");
const productNote = productSheet.querySelector(".form-note");

let bag = loadBag();
let current = null;
let selectedSize = "";

toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(open));
});

nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  }
});

SIZES.forEach((size) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "size-btn";
  button.textContent = size;
  button.addEventListener("click", () => {
    selectedSize = size;
    productNote.textContent = "";
    sizeGroup.querySelectorAll(".size-btn").forEach((item) => {
      item.classList.toggle("is-selected", item === button);
    });
  });
  sizeGroup.append(button);
});

document.querySelectorAll(".color-card").forEach((card) => {
  card.addEventListener("click", () => openProduct(card));
});

bagButton.addEventListener("click", () => {
  nav.classList.remove("is-open");
  toggle.setAttribute("aria-expanded", "false");
  renderBag();
  bagSheet.showModal();
});

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

bagCheckout.addEventListener("click", () => bagSheet.close());

addButton.addEventListener("click", () => {
  if (!selectedSize) {
    productNote.textContent = "Choose a size.";
    return;
  }

  const existing = bag.find(
    (item) =>
      item.design === current.design &&
      item.color === current.color &&
      item.size === selectedSize
  );

  if (existing) {
    existing.qty += 1;
  } else {
    bag.push({ ...current, size: selectedSize, qty: 1 });
  }

  saveBag();
  productSheet.close();
  renderBag();
  bagSheet.showModal();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const phone = String(data.get("phone") || "").trim();
  const email = String(data.get("email") || "").trim();

  if (bag.length === 0) {
    note.textContent = "Choose a colour and the size you wear first.";
    return;
  }

  if (!name || !phone) {
    note.textContent = "Leave your name and phone number.";
    return;
  }

  note.textContent = "Saving your size…";

  try {
    const response = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        email,
        items: bag.map((item) => ({
          design: item.design,
          color: item.color,
          size: item.size,
          qty: item.qty,
        })),
      }),
    });
    const saved = await response.json();
    if (!response.ok) {
      note.textContent = saved.error || "The list could not be saved.";
      return;
    }

    const sizes = bag.map((item) => `${item.design}, ${item.color}, size ${item.size}`).join("; ");
    bag = [];
    saveBag();
    renderBag();
    form.reset();
    note.textContent = `You are on the waitlist, ${saved.id}. The house has your size: ${sizes}.`;
  } catch {
    note.textContent = "The list could not be saved. Please try again.";
  }
});

function openProduct(card) {
  current = {
    design: card.closest(".family").querySelector("h3").textContent.trim(),
    color: card.querySelector("span").textContent.trim(),
    image: card.querySelector("img").getAttribute("src"),
    alt: card.querySelector("img").alt,
  };
  selectedSize = "";
  productImage.src = current.image;
  productImage.alt = current.alt;
  productDesign.textContent = current.design;
  productColor.textContent = current.color;
  productNote.textContent = "";
  sizeGroup.querySelectorAll(".size-btn").forEach((item) => {
    item.classList.remove("is-selected");
  });
  productSheet.showModal();
}

function renderBag() {
  const count = bag.reduce((sum, item) => sum + item.qty, 0);
  bagCount.textContent = String(count);
  bagLines.replaceChildren();
  bagEmpty.hidden = bag.length > 0;
  bagCheckout.hidden = bag.length === 0;

  bag.forEach((item, index) => {
    const row = document.createElement("article");
    row.className = "bag-line";

    const image = document.createElement("img");
    image.src = item.image;
    image.alt = "";

    const copy = document.createElement("div");
    const title = document.createElement("p");
    title.textContent = item.design;
    const detail = document.createElement("p");
    detail.textContent = `${item.color} · Size ${item.size}`;

    const qty = document.createElement("div");
    qty.className = "qty";
    const less = document.createElement("button");
    less.type = "button";
    less.textContent = "−";
    less.setAttribute("aria-label", "Fewer");
    const amount = document.createElement("span");
    amount.textContent = String(item.qty);
    const more = document.createElement("button");
    more.type = "button";
    more.textContent = "+";
    more.setAttribute("aria-label", "More");
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    remove.textContent = "Remove";

    less.addEventListener("click", () => changeQty(index, -1));
    more.addEventListener("click", () => changeQty(index, 1));
    remove.addEventListener("click", () => {
      bag.splice(index, 1);
      saveBag();
      renderBag();
    });

    qty.append(less, amount, more);
    copy.append(title, detail, qty, remove);
    row.append(image, copy);
    bagLines.append(row);
  });

  renderSummary();
}

function changeQty(index, delta) {
  bag[index].qty += delta;
  if (bag[index].qty < 1) bag.splice(index, 1);
  saveBag();
  renderBag();
}

function renderSummary() {
  orderSummary.replaceChildren();
  if (bag.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No size yet.";
    orderSummary.append(empty);
    return;
  }

  bag.forEach((item) => {
    const line = document.createElement("li");
    line.textContent = `${item.qty} × ${item.design} — ${item.color}, size ${item.size}`;
    orderSummary.append(line);
  });
}

function loadBag() {
  try {
    const saved = JSON.parse(localStorage.getItem(BAG_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveBag() {
  localStorage.setItem(BAG_KEY, JSON.stringify(bag));
}

renderBag();
