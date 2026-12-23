/* =========================================================
   RECIPEBOX — JAVASCRIPT (WDLab04 · FR01–FR12 & TheMealDB)
   ========================================================= */

/* ---------- 1. Hằng số & trạng thái ứng dụng ---------- */
const DATA_URL = "data/recipes.json";
const STORAGE_KEY = "recipebox.recipes";
const API_URL = "https://www.themealdb.com/api/json/v1/1/search.php?s=";
const COVER_COLORS = ["#a84444", "#c85a32", "#4f7d4a", "#c98a1d", "#6e4c36", "#3d6bb3"];
const CATEGORY_EMOJIS = {
  "Món chính": "🍲",
  "Món phụ": "🥗",
  "Tráng miệng": "🍮",
  "Đồ uống": "🧋",
};

let recipes = [];
let exploreResults = [];

const filters = {
  keyword: "",
  category: "all",
  difficulty: "all",
  favoriteOnly: false,
  sort: "newest",
};

/* ---------- 2. Hàm tiện ích ---------- */
function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatTime(minutes) {
  const total = Number(minutes) || 0;
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours > 0 && mins > 0) return `${hours} giờ ${mins} phút`;
  if (hours > 0) return `${hours} giờ`;
  return `${mins} phút`;
}

function getDifficultyClass(difficulty) {
  if (difficulty === "Dễ") return "diff-easy";
  if (difficulty === "Vừa") return "diff-medium";
  return "diff-hard";
}

function mapAreaToCuisine(area) {
  const a = String(area || "").toLowerCase();
  if (a === "vietnamese") return "Việt Nam";
  if (["japanese", "chinese", "thai", "korean", "indian", "malaysian", "filipino"].includes(a)) {
    return "Châu Á";
  }
  if (["italian", "french", "british", "spanish", "greek", "polish", "portuguese", "irish", "russian"].includes(a)) {
    return "Châu Âu";
  }
  return "Khác";
}

/* ---------- 3. Chọn phần tử DOM ---------- */
const grid = document.querySelector("#recipe-grid");
const stateBox = document.querySelector("#state-box");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const categoryFilter = document.querySelector("#category-filter");
const difficultyFilter = document.querySelector("#difficulty-filter");
const favoriteOnlyInput = document.querySelector("#favorite-only");
const sortSelect = document.querySelector("#sort-select");
const resetDataBtn = document.querySelector("#reset-data-btn");

const form = document.querySelector("#recipe-form");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const servingsInput = document.querySelector("#servings");
const servingsOutput = document.querySelector("#servings-output");
const notesInput = document.querySelector("#notes");
const notesCount = document.querySelector("#notes-count");

const dialog = document.querySelector("#recipe-dialog");
const dialogBody = document.querySelector("#dialog-body");
const toastBox = document.querySelector("#toast");

const exploreForm = document.querySelector("#explore-form");
const exploreInput = document.querySelector("#explore-input");
const exploreState = document.querySelector("#explore-state");
const exploreList = document.querySelector("#explore-list");

/* ---------- 4. Tạo HTML card & render danh sách (FR02) ---------- */
function createRecipeCard(recipe) {
  const emoji = CATEGORY_EMOJIS[recipe.category] || "🍽";
  const coverStyle = recipe.image
    ? `background-image:url('${escapeHTML(recipe.image)}')`
    : `background:${recipe.color || "#c85a32"}`;
  const favLabel = recipe.favorite ? "Bỏ yêu thích" : "Thêm vào yêu thích";

  return `
    <article class="recipe-card" data-id="${recipe.id}">
      <div class="cover" style="${coverStyle}">
        <span class="cover-overlay" aria-hidden="true"></span>
        <span class="badge-cat">${escapeHTML(recipe.category)}</span>
        <button
          type="button"
          class="fav-btn ${recipe.favorite ? "is-fav" : ""}"
          data-action="toggle-fav"
          aria-label="${favLabel}"
          title="${favLabel}"
        >${recipe.favorite ? "♥" : "♡"}</button>
        <span class="cover-emoji" aria-hidden="true">${recipe.image ? "" : emoji}</span>
      </div>
      <div class="recipe-body">
        <h3>${escapeHTML(recipe.name)}</h3>
        <p class="cuisine">${escapeHTML(recipe.cuisine)} · ${recipe.servings} khẩu phần</p>
        <div class="meta-row">
          <span class="meta-tag">⏱ ${formatTime(recipe.time)}</span>
          <span class="meta-tag ${getDifficultyClass(recipe.difficulty)}">${escapeHTML(recipe.difficulty)}</span>
          <span class="meta-tag">🧂 ${recipe.ingredients.length} nguyên liệu</span>
        </div>
      </div>
      <div class="card-actions">
        <button type="button" data-action="detail">Chi tiết</button>
        <button type="button" data-action="edit">Sửa</button>
        <button type="button" data-action="delete">Xóa</button>
      </div>
    </article>`;
}

function renderList() {
  const visible = getVisibleRecipes();
  resultCount.textContent = `${visible.length}/${recipes.length} món`;

  if (visible.length === 0) {
    grid.innerHTML = "";
    showState("empty", "Không tìm thấy công thức phù hợp. Hãy thử đổi từ khóa hoặc bộ lọc!");
    return;
  }

  hideState();
  grid.innerHTML = visible.map(createRecipeCard).join("");
}

/* ---------- 5. Thống kê (FR03) ---------- */
function renderStats() {
  const total = recipes.length;
  const favCount = recipes.filter((r) => r.favorite).length;
  const quickCount = recipes.filter((r) => r.time <= 30).length;
  const avgTime = total > 0
    ? Math.round(recipes.reduce((sum, r) => sum + r.time, 0) / total)
    : 0;

  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-favorite").textContent = favCount;
  document.querySelector("#stat-quick").textContent = quickCount;
  document.querySelector("#stat-avg-time").textContent = formatTime(avgTime);
}

function refresh() {
  saveRecipes();
  renderStats();
  renderList();
}

/* ---------- 6. Trạng thái loading / lỗi / rỗng (FR01) ---------- */
function showState(type, message) {
  stateBox.hidden = false;
  stateBox.className = `state ${type}`;
  if (type === "loading") {
    stateBox.innerHTML = `<div class="spinner"></div><p>${escapeHTML(message)}</p>`;
  } else if (type === "error") {
    stateBox.innerHTML = `<p>⚠ ${escapeHTML(message)}</p><button class="btn btn-primary" id="retry-btn" type="button">Thử lại</button>`;
    document.querySelector("#retry-btn").addEventListener("click", loadRecipes);
  } else {
    stateBox.innerHTML = `<p>${escapeHTML(message)}</p>`;
  }
}

function hideState() {
  stateBox.hidden = true;
}

/* ---------- 7. Fetch recipes.json & localStorage (FR01, FR11) ---------- */
async function loadRecipes() {
  showState("loading", "Đang tải công thức nấu ăn…");
  grid.innerHTML = "";
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    recipes = await res.json();
    refresh();
    toast(`Đã tải ${recipes.length} công thức từ ${DATA_URL}`);
  } catch (error) {
    console.error("Lỗi tải dữ liệu:", error);
    resultCount.textContent = "0 món";
    showState("error", `Không tải được ${DATA_URL} (${error.message}). Hãy kiểm tra đường dẫn hoặc chạy qua Live Server.`);
  }
}

function saveRecipes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
}

function loadFromStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return false;
  try {
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed)) {
      recipes = parsed;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

resetDataBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  loadRecipes();
});

/* ---------- 8. Lọc & sắp xếp tập trung (FR04, FR05, FR06) ---------- */
function getVisibleRecipes() {
  const keyword = filters.keyword.trim().toLowerCase();

  const filtered = recipes.filter((recipe) => {
    const haystack = `${recipe.name} ${recipe.ingredients.join(" ")}`.toLowerCase();
    const matchKeyword = haystack.includes(keyword);
    const matchCategory = filters.category === "all" || recipe.category === filters.category;
    const matchDifficulty = filters.difficulty === "all" || recipe.difficulty === filters.difficulty;
    const matchFavorite = !filters.favoriteOnly || recipe.favorite === true;
    return matchKeyword && matchCategory && matchDifficulty && matchFavorite;
  });

  switch (filters.sort) {
    case "name":
      filtered.sort((a, b) => a.name.localeCompare(b.name, "vi"));
      break;
    case "fastest":
      filtered.sort((a, b) => a.time - b.time);
      break;
    default:
      filtered.sort((a, b) => b.id - a.id);
  }
  return filtered;
}

searchInput.addEventListener("input", () => {
  filters.keyword = searchInput.value;
  renderList();
});

/* Event delegation #1: nhóm nút lọc loại món */
categoryFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  categoryFilter.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  filters.category = chip.dataset.category;
  renderList();
});

difficultyFilter.addEventListener("change", () => {
  filters.difficulty = difficultyFilter.value;
  renderList();
});

favoriteOnlyInput.addEventListener("change", () => {
  filters.favoriteOnly = favoriteOnlyInput.checked;
  renderList();
});

sortSelect.addEventListener("change", () => {
  filters.sort = sortSelect.value;
  renderList();
});

/* Phím tắt toàn cục: nhấn Esc để xóa nhanh ô tìm kiếm */
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && (document.activeElement === searchInput || filters.keyword)) {
    searchInput.value = "";
    filters.keyword = "";
    renderList();
  }
});

/* ---------- 9. Event delegation #2: hành động trên card (FR07, FR08, FR11) ---------- */
grid.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-action]");
  if (!btn) return;
  const card = btn.closest(".recipe-card");
  const id = Number(card.dataset.id);
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) return;

  const action = btn.dataset.action;
  if (action === "toggle-fav") {
    recipe.favorite = !recipe.favorite;
    refresh();
    toast(recipe.favorite ? `Đã yêu thích “${recipe.name}”` : `Đã bỏ yêu thích “${recipe.name}”`);
  } else if (action === "detail") {
    openDetail(recipe);
  } else if (action === "edit") {
    startEdit(recipe);
  } else if (action === "delete") {
    deleteRecipe(recipe);
  }
});

function deleteRecipe(recipe) {
  if (!confirm(`Bạn có chắc muốn xóa công thức “${recipe.name}”?`)) return;
  recipes = recipes.filter((r) => r.id !== recipe.id);
  refresh();
  toast(`Đã xóa “${recipe.name}”`);
}

function openDetail(recipe) {
  const ingredientsHTML = recipe.ingredients
    .map((item) => `<li>${escapeHTML(item)}</li>`)
    .join("");
  const coverStyle = recipe.image
    ? `background-image:url('${escapeHTML(recipe.image)}'); border-radius:18px 18px 0 0;`
    : `background:${recipe.color || "#c85a32"}; border-radius:18px 18px 0 0;`;

  dialogBody.innerHTML = `
    <div class="cover" style="${coverStyle}">
      <span class="cover-overlay" aria-hidden="true"></span>
      <span class="badge-cat">${escapeHTML(recipe.category)}</span>
    </div>
    <div class="modal-content">
      <h2>${escapeHTML(recipe.name)} ${recipe.favorite ? "♥" : ""}</h2>
      <dl>
        <dt>Ẩm thực</dt><dd>${escapeHTML(recipe.cuisine)}</dd>
        <dt>Thời gian nấu</dt><dd>${formatTime(recipe.time)}</dd>
        <dt>Độ khó</dt><dd>${escapeHTML(recipe.difficulty)}</dd>
        <dt>Khẩu phần</dt><dd>${recipe.servings} người</dd>
      </dl>
      <h3>Nguyên liệu (${recipe.ingredients.length})</h3>
      <ul>${ingredientsHTML}</ul>
      ${recipe.notes ? `<h3>Ghi chú</h3><p>${escapeHTML(recipe.notes)}</p>` : ""}
    </div>`;
  dialog.showModal();
}

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

/* ---------- 10. Form thêm / sửa & validation (FR09, FR10, FR11) ---------- */
servingsInput.addEventListener("input", () => {
  servingsOutput.textContent = servingsInput.value;
});

notesInput.addEventListener("input", () => {
  notesCount.textContent = notesInput.value.length;
});

form.addEventListener("input", (event) => {
  const field = event.target.name;
  const errorEl = form.querySelector(`[data-error-for="${field}"]`);
  if (errorEl) {
    errorEl.textContent = "";
    event.target.classList.remove("invalid");
  }
});

form.addEventListener("reset", () => {
  setTimeout(() => {
    form.elements.id.value = "";
    formTitle.textContent = "Thêm công thức mới";
    submitBtn.textContent = "＋ Thêm công thức";
    servingsOutput.textContent = "2";
    notesCount.textContent = "0";
    showErrors({});
  }, 0);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const fd = new FormData(form);
  const rawIngredients = String(fd.get("ingredients") || "");
  const data = {
    name: String(fd.get("name") || "").trim(),
    category: String(fd.get("category") || ""),
    cuisine: String(fd.get("cuisine") || ""),
    time: Number(fd.get("time")),
    difficulty: String(fd.get("difficulty") || ""),
    servings: Number(fd.get("servings")),
    favorite: fd.get("favorite") === "on",
    ingredients: rawIngredients
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    notes: String(fd.get("notes") || "").trim(),
  };

  const errors = validateRecipe(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    const firstInvalid = form.querySelector(".invalid");
    if (firstInvalid) firstInvalid.focus();
    return;
  }

  const editingId = Number(fd.get("id"));
  if (editingId) {
    const existing = recipes.find((r) => r.id === editingId);
    if (existing) {
      Object.assign(existing, data);
      toast(`Đã cập nhật “${existing.name}”`);
    }
  } else {
    const newRecipe = {
      id: Date.now(),
      ...data,
      color: COVER_COLORS[recipes.length % COVER_COLORS.length],
    };
    recipes.push(newRecipe);
    toast(`Đã thêm “${newRecipe.name}” vào sổ tay`);
  }

  form.reset();
  refresh();
  document.querySelector("#recipes-section").scrollIntoView({ behavior: "smooth" });
});

function validateRecipe(data) {
  const errors = {};
  if (data.name.length < 2) errors.name = "Tên món cần ít nhất 2 ký tự.";
  if (data.category === "") errors.category = "Vui lòng chọn loại món.";
  if (data.cuisine === "") errors.cuisine = "Vui lòng chọn nền ẩm thực.";
  if (!Number.isInteger(data.time) || data.time < 1 || data.time > 1440) {
    errors.time = "Thời gian phải từ 1 đến 1440 phút.";
  }
  if (data.difficulty === "") errors.difficulty = "Vui lòng chọn độ khó.";
  if (data.ingredients.length === 0) {
    errors.ingredients = "Nhập ít nhất 1 nguyên liệu (mỗi dòng một mục).";
  }
  return errors;
}

function showErrors(errors) {
  form.querySelectorAll(".error").forEach((el) => {
    const field = el.dataset.errorFor;
    el.textContent = errors[field] || "";
    form.elements[field].classList.toggle("invalid", Boolean(errors[field]));
  });
}

function startEdit(recipe) {
  form.elements.id.value = recipe.id;
  form.elements.name.value = recipe.name;
  form.elements.category.value = recipe.category;
  form.elements.cuisine.value = recipe.cuisine;
  form.elements.time.value = recipe.time;
  form.elements.difficulty.value = recipe.difficulty;
  form.elements.servings.value = recipe.servings;
  form.elements.favorite.checked = recipe.favorite;
  form.elements.ingredients.value = recipe.ingredients.join("\n");
  form.elements.notes.value = recipe.notes || "";

  servingsOutput.textContent = recipe.servings;
  notesCount.textContent = notesInput.value.length;
  formTitle.textContent = `Sửa công thức: ${recipe.name}`;
  submitBtn.textContent = "✓ Lưu thay đổi";
  showErrors({});
  document.querySelector("#recipe-form-section").scrollIntoView({ behavior: "smooth" });
  form.elements.name.focus();
}

/* ---------- 11. Public API TheMealDB (FR12) ---------- */
exploreForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const keyword = exploreInput.value.trim();
  if (!keyword) return;

  const url = `${API_URL}${encodeURIComponent(keyword)}`;
  exploreList.innerHTML = "";
  exploreState.hidden = false;
  exploreState.className = "state loading";
  exploreState.innerHTML = `<div class="spinner"></div><p>Đang tìm món trên TheMealDB…</p>`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();

    if (!json.meals) {
      exploreResults = [];
      exploreState.className = "state";
      exploreState.innerHTML = `<p>Không tìm thấy món nào cho “${escapeHTML(keyword)}”.</p>`;
      return;
    }

    exploreResults = json.meals.slice(0, 8).map((meal) => {
      const ingredients = Array.from({ length: 20 }, (_, i) => meal[`strIngredient${i + 1}`])
        .filter((x) => x && x.trim())
        .map((x) => x.trim());
      return {
        name: meal.strMeal,
        area: meal.strArea || "Khác",
        cuisine: mapAreaToCuisine(meal.strArea),
        category: meal.strCategory === "Dessert" ? "Tráng miệng" : "Món chính",
        image: meal.strMealThumb ? `${meal.strMealThumb}/preview` : "",
        ingredients: ingredients.length ? ingredients : ["Đang cập nhật"],
      };
    });

    exploreState.hidden = true;
    exploreList.innerHTML = exploreResults
      .map(
        (item, index) => `
      <li>
        <img src="${escapeHTML(item.image)}" alt="Ảnh ${escapeHTML(item.name)}" loading="lazy" />
        <div class="info">
          <strong>${escapeHTML(item.name)}</strong>
          <span>${escapeHTML(item.area)} · ${item.ingredients.length} nguyên liệu</span>
        </div>
        <button class="btn btn-ghost btn-small" type="button" data-index="${index}">＋ Thêm</button>
      </li>`
      )
      .join("");
  } catch (error) {
    exploreState.className = "state error";
    exploreState.innerHTML = `<p>⚠ Không gọi được TheMealDB (${escapeHTML(error.message)}). Kiểm tra kết nối Internet rồi thử lại.</p>`;
  }
});

exploreList.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-index]");
  if (!btn) return;
  const item = exploreResults[Number(btn.dataset.index)];

  recipes.push({
    id: Date.now(),
    name: item.name,
    category: item.category,
    cuisine: item.cuisine,
    time: 40,
    difficulty: "Vừa",
    servings: 2,
    favorite: false,
    ingredients: item.ingredients,
    image: item.image,
    color: COVER_COLORS[recipes.length % COVER_COLORS.length],
    notes: `Thêm từ TheMealDB (${item.area}).`,
  });

  btn.disabled = true;
  btn.textContent = "✓ Đã thêm";
  refresh();
  toast(`Đã thêm “${item.name}” vào sổ tay`);
});

/* ---------- 12. Toast ---------- */
let toastTimer;
function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2600);
}

/* ---------- 13. Khởi động ứng dụng ---------- */
if (loadFromStorage()) {
  refresh();
} else {
  loadRecipes();
}
