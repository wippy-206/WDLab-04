/* =========================================================
   READNEST — JAVASCRIPT (WDLab04 Instruction + 6 Mở rộng)
   Tính năng mở rộng: F1 Dark Mode, F2 +10 trang, F3 Phím tắt,
   F4 Debounce 300ms, F6 Phân trang, F7 Hoàn tác xóa (Undo)
   ========================================================= */

/* ---------- BƯỚC 05 · Hằng số và trạng thái ứng dụng ---------- */
const DATA_URL = "data/books.json";
const STORAGE_KEY = "readnest.books";
const THEME_KEY = "readnest.theme";
const PAGE_SIZE = 8; // F6: 8 cuốn / trang
const STATUS_LABELS = { want: "Muốn đọc", reading: "Đang đọc", done: "Đã đọc" };
const STATUS_ORDER = ["want", "reading", "done"];
const COVER_COLORS = ["#b5562f", "#3d6bb3", "#4f7d4a", "#c98a1d", "#7a4f9a", "#2f7d78"];

let books = [];
let exploreResults = [];
let currentPage = 1; // F6: trang hiện tại
let lastDeleted = null; // F7: lưu bản sao cuốn sách vừa xóa

const filters = {
  keyword: "",
  status: "all",
  category: "all",
  sort: "newest",
};

/* ---------- BƯỚC 06 · Hàm tiện ích ---------- */
function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getInitials(title) {
  return title
    .split(" ")
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

function renderStars(rating) {
  if (rating === 0) return "Chưa chấm";
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

function getProgress(book) {
  if (book.status === "done") return 100;
  if (!book.pages) return 0;
  return Math.min(100, Math.round((book.pagesRead / book.pages) * 100));
}

/* ---------- BƯỚC 08 · Chọn phần tử DOM ---------- */
const grid = document.querySelector("#book-grid");
const stateBox = document.querySelector("#state-box");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const searchStatus = document.querySelector("#search-status");
const statusFilter = document.querySelector("#status-filter");
const categoryFilter = document.querySelector("#category-filter");
const sortSelect = document.querySelector("#sort-select");
const paginationBox = document.querySelector("#pagination");
const form = document.querySelector("#book-form");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const ratingInput = document.querySelector("#rating");
const ratingOutput = document.querySelector("#rating-output");
const descInput = document.querySelector("#description");
const descCount = document.querySelector("#desc-count");
const dialog = document.querySelector("#book-dialog");
const dialogBody = document.querySelector("#dialog-body");
const toastBox = document.querySelector("#toast");
const resetDataBtn = document.querySelector("#reset-data-btn");
const themeToggle = document.querySelector("#theme-toggle");
const exploreForm = document.querySelector("#explore-form");
const exploreInput = document.querySelector("#explore-input");
const exploreState = document.querySelector("#explore-state");
const exploreList = document.querySelector("#explore-list");

/* ---------- F1 · Chế độ tối (Dark Mode + localStorage) ---------- */
function applyTheme(isDark) {
  document.body.classList.toggle("dark", isDark);
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.textContent = isDark ? "☀ Chế độ sáng" : "🌙 Chế độ tối";
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  applyTheme(savedTheme === "dark");
}

themeToggle.addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark");
  applyTheme(isDark);
  localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
});

/* ---------- BƯỚC 09 · Tạo HTML cho 1 card sách (có F2 +10 trang) ---------- */
function createBookCard(book) {
  const progress = getProgress(book);
  const progressAction =
    book.status === "reading"
      ? `<button type="button" class="btn-progress" data-action="plus10">+10 trang</button>`
      : "";

  return `
    <article class="book-card" data-id="${book.id}">
      <div class="cover" style="background:${book.color}">
        <span class="badge status-${book.status}">${STATUS_LABELS[book.status]}</span>
        <span class="cover-initials">${escapeHTML(getInitials(book.title))}</span>
      </div>
      <div class="book-body">
        <h3>${escapeHTML(book.title)}</h3>
        <p class="author">${escapeHTML(book.author)} · ${book.year || "—"}</p>
        <div class="meta">
          <span>${escapeHTML(book.category)}</span>
          <span class="stars" title="${book.rating}/5">${renderStars(book.rating)}</span>
        </div>
        <div class="progress" title="Tiến độ ${progress}%"><span style="width:${progress}%"></span></div>
        <div class="progress-row">
          <span>${book.pagesRead}/${book.pages} tr (${progress}%)</span>
          ${progressAction}
        </div>
      </div>
      <div class="card-actions">
        <button type="button" data-action="detail">Chi tiết</button>
        <button type="button" data-action="status">Đổi trạng thái</button>
        <button type="button" data-action="edit">Sửa</button>
        <button type="button" data-action="delete">Xóa</button>
      </div>
    </article>`;
}

/* ---------- BƯỚC 10 + F6 · Render danh sách & Phân trang ---------- */
function renderBooks() {
  const visible = getVisibleBooks();
  resultCount.textContent = `${visible.length}/${books.length} cuốn`;

  if (visible.length === 0) {
    grid.innerHTML = "";
    paginationBox.innerHTML = "";
    showState("empty", "Không có cuốn sách nào khớp điều kiện lọc. Thử từ khóa khác nhé!");
    return;
  }

  hideState();
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = visible.slice(start, start + PAGE_SIZE);
  grid.innerHTML = pageItems.map(createBookCard).join("");

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  if (totalPages <= 1) {
    paginationBox.innerHTML = "";
    return;
  }
  paginationBox.innerHTML = `
    <button type="button" class="btn btn-ghost btn-small" data-page="prev" ${currentPage === 1 ? "disabled" : ""}>← Trước</button>
    <span class="page-info">Trang ${currentPage} / ${totalPages}</span>
    <button type="button" class="btn btn-ghost btn-small" data-page="next" ${currentPage === totalPages ? "disabled" : ""}>Sau →</button>
  `;
}

paginationBox.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-page]");
  if (!btn || btn.disabled) return;
  if (btn.dataset.page === "prev") currentPage -= 1;
  else if (btn.dataset.page === "next") currentPage += 1;
  renderBooks();
  document.querySelector("#shelf").scrollIntoView({ behavior: "smooth" });
});

/* ---------- BƯỚC 11 · Thống kê & thể loại động ---------- */
function renderStats() {
  const total = books.length;
  const reading = books.filter((b) => b.status === "reading").length;
  const done = books.filter((b) => b.status === "done").length;
  const rated = books.filter((b) => b.rating > 0);
  const avg = rated.length ? rated.reduce((sum, b) => sum + b.rating, 0) / rated.length : 0;

  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-reading").textContent = reading;
  document.querySelector("#stat-done").textContent = done;
  document.querySelector("#stat-rating").textContent = avg.toFixed(1);
}

function renderCategoryOptions() {
  const categories = [...new Set(books.map((b) => b.category))].sort();
  categoryFilter.innerHTML =
    `<option value="all">Mọi thể loại</option>` +
    categories.map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
  categoryFilter.value = categories.includes(filters.category) ? filters.category : "all";
}

function refresh() {
  saveBooks();
  renderCategoryOptions();
  renderStats();
  renderBooks();
}

/* ---------- BƯỚC 12 · Trạng thái đang tải / lỗi / rỗng ---------- */
function showState(type, message) {
  stateBox.hidden = false;
  stateBox.className = `state ${type}`;
  if (type === "loading") {
    stateBox.innerHTML = `<div class="spinner"></div><p>${message}</p>`;
  } else if (type === "error") {
    stateBox.innerHTML = `<p>⚠ ${message}</p><button class="btn btn-primary" id="retry-btn" type="button">Thử tải lại</button>`;
    document.querySelector("#retry-btn").addEventListener("click", loadBooks);
  } else {
    stateBox.innerHTML = `<p>${message}</p>`;
  }
}

function hideState() {
  stateBox.hidden = true;
}

/* ---------- BƯỚC 13 · Fetch API đọc books.json ---------- */
async function loadBooks() {
  showState("loading", "Đang tải tủ sách…");
  grid.innerHTML = "";
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Máy chủ trả về mã ${res.status}`);
    books = await res.json();
    currentPage = 1;
    refresh();
    toast(`Đã tải ${books.length} cuốn sách từ ${DATA_URL}`);
  } catch (error) {
    console.error("Lỗi tải dữ liệu:", error);
    resultCount.textContent = "0 cuốn";
    showState("error", `Không tải được dữ liệu (${error.message}). Hãy chạy qua Live Server hoặc localhost.`);
  }
}

/* ---------- BƯỚC 14 · localStorage ---------- */
function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
}

function loadFromStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return false;
  try {
    books = JSON.parse(saved);
    return Array.isArray(books);
  } catch {
    return false;
  }
}

resetDataBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  loadBooks();
});

/* ---------- BƯỚC 15 + F4 · Tìm kiếm có debounce 300ms ---------- */
let debounceTimer;
searchInput.addEventListener("input", (event) => {
  const value = event.target.value;
  searchStatus.hidden = false;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    filters.keyword = value;
    currentPage = 1;
    searchStatus.hidden = true;
    renderBooks();
  }, 300);
});

/* ---------- F3 · Phím tắt toàn cục (/ để tìm kiếm, Esc để xóa) ---------- */
document.addEventListener("keydown", (event) => {
  const tag = document.activeElement?.tagName;
  const isTypingField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

  if (event.key === "/" && !isTypingField) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape" && (document.activeElement === searchInput || filters.keyword)) {
    searchInput.value = "";
    filters.keyword = "";
    currentPage = 1;
    searchStatus.hidden = true;
    renderBooks();
  }
});

/* ---------- BƯỚC 16 · Lọc trạng thái (event delegation) ---------- */
statusFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  statusFilter.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  filters.status = chip.dataset.status;
  currentPage = 1;
  renderBooks();
});

/* ---------- BƯỚC 17 · Lọc thể loại & sắp xếp ---------- */
categoryFilter.addEventListener("change", () => {
  filters.category = categoryFilter.value;
  currentPage = 1;
  renderBooks();
});

sortSelect.addEventListener("change", () => {
  filters.sort = sortSelect.value;
  currentPage = 1;
  renderBooks();
});

/* ---------- BƯỚC 18 · Hàm lọc & sắp xếp tập trung ---------- */
function getVisibleBooks() {
  const keyword = filters.keyword.trim().toLowerCase();
  const result = books.filter((book) => {
    const matchKeyword =
      book.title.toLowerCase().includes(keyword) ||
      book.author.toLowerCase().includes(keyword);
    const matchStatus = filters.status === "all" || book.status === filters.status;
    const matchCategory = filters.category === "all" || book.category === filters.category;
    return matchKeyword && matchStatus && matchCategory;
  });

  switch (filters.sort) {
    case "title":
      result.sort((a, b) => a.title.localeCompare(b.title, "vi"));
      break;
    case "rating":
      result.sort((a, b) => b.rating - a.rating);
      break;
    case "year":
      result.sort((a, b) => (b.year || 0) - (a.year || 0));
      break;
    default:
      result.sort((a, b) => b.id - a.id);
  }
  return result;
}

/* ---------- BƯỚC 19 · Event delegation trên lưới card ---------- */
grid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".book-card");
  const id = Number(card.dataset.id);
  const book = books.find((b) => b.id === id);
  if (!book) return;

  const action = button.dataset.action;
  if (action === "detail") openDetail(book);
  else if (action === "status") cycleStatus(book);
  else if (action === "plus10") addPages(book, 10); // F2
  else if (action === "edit") startEdit(book);
  else if (action === "delete") deleteBook(book);
});

/* ---------- F2 · Cập nhật tiến độ đọc (+10 trang) ---------- */
function addPages(book, amount) {
  book.pagesRead = Math.min(book.pages, book.pagesRead + amount);
  if (book.pagesRead >= book.pages) {
    book.status = "done";
    toast(`Chúc mừng! Đã hoàn thành “${book.title}”`);
  } else {
    toast(`Đã đọc ${book.pagesRead}/${book.pages} trang “${book.title}”`);
  }
  refresh();
}

/* ---------- BƯỚC 20 + F7 · Đổi trạng thái & Xóa có Hoàn tác ---------- */
function cycleStatus(book) {
  const next = STATUS_ORDER[(STATUS_ORDER.indexOf(book.status) + 1) % STATUS_ORDER.length];
  book.status = next;
  if (next === "done") book.pagesRead = book.pages;
  if (next === "want") book.pagesRead = 0;
  refresh();
  toast(`“${book.title}” → ${STATUS_LABELS[next]}`);
}

function deleteBook(book) {
  const index = books.findIndex((b) => b.id === book.id);
  if (index === -1) return;
  lastDeleted = { item: { ...book }, index };
  books = books.filter((b) => b.id !== book.id);
  refresh();
  toastWithUndo(`Đã xóa “${book.title}”`);
}

function undoDelete() {
  if (!lastDeleted) return;
  books.splice(lastDeleted.index, 0, lastDeleted.item);
  const restoredTitle = lastDeleted.item.title;
  lastDeleted = null;
  refresh();
  toast(`Đã khôi phục “${restoredTitle}”`);
}

/* ---------- BƯỚC 21 · Hộp thoại chi tiết <dialog> ---------- */
function openDetail(book) {
  dialogBody.innerHTML = `
    <div class="cover" style="background:${book.color}; border-radius: 18px 18px 0 0;">
      <span class="badge status-${book.status}">${STATUS_LABELS[book.status]}</span>
      <span class="cover-initials">${escapeHTML(getInitials(book.title))}</span>
    </div>
    <div class="modal-content">
      <h2>${escapeHTML(book.title)}</h2>
      <dl>
        <dt>Tác giả</dt><dd>${escapeHTML(book.author)}</dd>
        <dt>Thể loại</dt><dd>${escapeHTML(book.category)}</dd>
        <dt>Năm xuất bản</dt><dd>${book.year || "—"}</dd>
        <dt>Tiến độ</dt><dd>${book.pagesRead}/${book.pages} trang (${getProgress(book)}%)</dd>
        <dt>Đánh giá</dt><dd class="stars">${renderStars(book.rating)}</dd>
      </dl>
      <p>${escapeHTML(book.description || "Chưa có ghi chú.")}</p>
    </div>`;
  dialog.showModal();
}

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

/* ---------- BƯỚC 23–26 · Form thêm / sửa & validation ---------- */
ratingInput.addEventListener("input", () => {
  ratingOutput.textContent = ratingInput.value;
});

descInput.addEventListener("input", () => {
  descCount.textContent = descInput.value.length;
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
    formTitle.textContent = "Thêm sách mới";
    submitBtn.textContent = "＋ Thêm vào tủ sách";
    ratingOutput.textContent = "0";
    descCount.textContent = "0";
    showErrors({});
  }, 0);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const fd = new FormData(form);
  const data = {
    title: fd.get("title").trim(),
    author: fd.get("author").trim(),
    category: fd.get("category"),
    year: fd.get("year") === "" ? null : Number(fd.get("year")),
    pages: Number(fd.get("pages")),
    rating: Number(fd.get("rating")),
    status: fd.get("status"),
    description: fd.get("description").trim(),
  };

  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    form.querySelector(".invalid").focus();
    return;
  }

  const editingId = Number(fd.get("id"));
  if (editingId) {
    const book = books.find((b) => b.id === editingId);
    Object.assign(book, data);
    if (book.status === "done") book.pagesRead = book.pages;
    toast(`Đã cập nhật “${book.title}”`);
  } else {
    const newBook = {
      id: Date.now(),
      ...data,
      pagesRead: data.status === "done" ? data.pages : 0,
      color: COVER_COLORS[books.length % COVER_COLORS.length],
    };
    books.push(newBook);
    currentPage = 1;
    toast(`Đã thêm “${newBook.title}” vào tủ sách`);
  }

  form.reset();
  refresh();
  document.querySelector("#shelf").scrollIntoView({ behavior: "smooth" });
});

function validate(data) {
  const errors = {};
  const currentYear = new Date().getFullYear();
  if (data.title.length < 2) errors.title = "Tên sách cần ít nhất 2 ký tự.";
  if (data.author === "") errors.author = "Vui lòng nhập tác giả.";
  if (data.category === "") errors.category = "Hãy chọn một thể loại.";
  if (data.year !== null && (data.year < 1000 || data.year > currentYear)) {
    errors.year = `Năm phải từ 1000 đến ${currentYear}.`;
  }
  if (!Number.isInteger(data.pages) || data.pages <= 0) {
    errors.pages = "Số trang phải là số nguyên dương.";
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

function startEdit(book) {
  form.elements.id.value = book.id;
  form.elements.title.value = book.title;
  form.elements.author.value = book.author;
  form.elements.category.value = book.category;
  form.elements.year.value = book.year ?? "";
  form.elements.pages.value = book.pages;
  form.elements.rating.value = book.rating;
  form.elements.status.value = book.status;
  form.elements.description.value = book.description || "";
  ratingOutput.textContent = book.rating;
  descCount.textContent = descInput.value.length;

  formTitle.textContent = `Sửa sách: ${book.title}`;
  submitBtn.textContent = "✓ Lưu thay đổi";
  showErrors({});
  document.querySelector("#book-form-section").scrollIntoView({ behavior: "smooth" });
  form.elements.title.focus();
}

/* ---------- BƯỚC 27 + F7 · Toast thường & Toast Hoàn tác 5 giây ---------- */
let toastTimer;
function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2500);
}

function toastWithUndo(message) {
  toastBox.innerHTML = `<span>${escapeHTML(message)}</span><button type="button" class="toast-undo" id="undo-btn">Hoàn tác</button>`;
  toastBox.hidden = false;
  document.querySelector("#undo-btn").addEventListener("click", undoDelete);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastBox.hidden = true;
    lastDeleted = null;
  }, 5000);
}

/* ---------- BƯỚC 28–29 · Public API Open Library ---------- */
exploreForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const keyword = exploreInput.value.trim();
  if (!keyword) return;

  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(keyword)}&limit=8&fields=key,title,author_name,first_publish_year,number_of_pages_median,cover_i`;
  exploreList.innerHTML = "";
  exploreState.hidden = false;
  exploreState.className = "state loading";
  exploreState.innerHTML = `<div class="spinner"></div><p>Đang gọi Open Library…</p>`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();

    exploreResults = json.docs.map((doc) => ({
      title: doc.title,
      author: doc.author_name ? doc.author_name[0] : "Không rõ",
      year: doc.first_publish_year ?? null,
      pages: doc.number_of_pages_median ?? 200,
      coverId: doc.cover_i,
    }));

    if (exploreResults.length === 0) {
      exploreState.className = "state";
      exploreState.innerHTML = `<p>Không tìm thấy sách nào cho “${escapeHTML(keyword)}”.</p>`;
      return;
    }

    exploreState.hidden = true;
    exploreList.innerHTML = exploreResults
      .map(
        (item, index) => `
      <li>
        ${
          item.coverId
            ? `<img src="https://covers.openlibrary.org/b/id/${item.coverId}-S.jpg" alt="Bìa ${escapeHTML(item.title)}" loading="lazy">`
            : `<span class="no-cover">📖</span>`
        }
        <div class="info">
          <strong>${escapeHTML(item.title)}</strong>
          <span>${escapeHTML(item.author)} · ${item.year ?? "—"}</span>
        </div>
        <button class="btn btn-ghost btn-small" type="button" data-index="${index}">＋ Thêm</button>
      </li>`
      )
      .join("");
  } catch (error) {
    exploreState.className = "state error";
    exploreState.innerHTML = `<p>⚠ Không gọi được API (${error.message}). Kiểm tra kết nối Internet rồi thử lại.</p>`;
  }
});

exploreList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button) return;
  const item = exploreResults[Number(button.dataset.index)];

  books.push({
    id: Date.now(),
    title: item.title,
    author: item.author,
    category: "Công nghệ",
    year: item.year,
    pages: item.pages,
    pagesRead: 0,
    status: "want",
    rating: 0,
    color: COVER_COLORS[books.length % COVER_COLORS.length],
    description: "Thêm từ Open Library.",
  });
  button.disabled = true;
  button.textContent = "✓ Đã thêm";
  currentPage = 1;
  refresh();
  toast(`Đã thêm “${item.title}” vào tủ sách`);
});

/* ---------- Khởi động ứng dụng ---------- */
initTheme();
if (loadFromStorage()) {
  refresh();
} else {
  loadBooks();
}
