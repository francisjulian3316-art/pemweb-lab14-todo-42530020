// TaskFlow Frontend - Fetch API CRUD, 5 UI State & Anti-XSS DOM
const API_BASE = '/api/tasks';
const $ = (s) => document.querySelector(s);

const connBadgeEl = $('#conn-badge');
const statTotalEl = $('#stat-total');
const statActiveEl = $('#stat-active');
const statDoneEl = $('#stat-done');
const statProgressEl = $('#stat-progress');
const formHeadingEl = $('#form-heading');
const taskFormEl = $('#task-form');
const taskIdInput = $('#task-id');
const titleInput = $('#task-title');
const categoryInput = $('#task-category');
const priorityInput = $('#task-priority');
const dueInput = $('#task-due');
const titleErrorEl = $('#title-error');
const btnSubmitEl = $('#btn-submit');
const btnCancelEditEl = $('#btn-cancel-edit');
const searchInputEl = $('#search-input');
const filterGroupEl = $('#filter-group');
const statePanelEl = $('#state-panel');
const taskListEl = $('#task-list');
const deleteModalEl = $('#delete-modal');
const deleteModalText = $('#delete-modal-text');
const btnCancelDelEl = $('#btn-cancel-delete');
const btnConfirmDelEl = $('#btn-confirm-delete');
const toastEl = $('#toast');

// State lokal
let currentFilter = 'all';
let currentTasks = [];
let pendingDeleteId = null;
let latestRequestId = 0; // mencegah respons lama menimpa respons terbaru
let searchTimer = null;
let toastTimer = null;

const showToast = (pesan, isError = false) => {
  toastEl.textContent = pesan;
  toastEl.classList.toggle('error', isError);
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
};

// Helper Fetch: selalu cek res.ok
const apiRequest = async (url, options = {}) => {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const payload = await res.json().catch(() => ({}));
  // fetch() tidak otomatis reject pada status 400/404/500
  if (!res.ok) {
    throw new Error(payload.pesan || `Permintaan gagal (HTTP ${res.status})`);
  }
  return payload;
};

// Status UI: loading / empty / error / success
const setViewState = (mode, message = '') => {
  statePanelEl.classList.remove('error', 'hidden');

  if (mode === 'success') {
    statePanelEl.classList.add('hidden');
    statePanelEl.replaceChildren();
    return;
  }

  taskListEl.replaceChildren();

  if (mode === 'loading') {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 3; i++) {
      const bar = document.createElement('div');
      bar.className = 'skeleton-bar';
      frag.appendChild(bar);
    }
    const caption = document.createElement('div');
    caption.textContent = 'Memuat daftar tugas dari server...';
    frag.appendChild(caption);
    statePanelEl.replaceChildren(frag);
    return;
  }

  if (mode === 'empty') {
    statePanelEl.textContent = message || 'Belum ada tugas yang cocok. Tambahkan tugas baru di atas!';
    return;
  }

  if (mode === 'error') {
    statePanelEl.classList.add('error');
    const p = document.createElement('p');
    p.style.marginBottom = '10px';
    p.textContent = message || 'Gagal terhubung ke server API.';
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn-danger btn-sm';
    retryBtn.textContent = 'Coba Lagi (Retry)';
    retryBtn.addEventListener('click', loadTasks);
    statePanelEl.replaceChildren(p, retryBtn);
  }
};

const updateSummaryCards = ({ total = 0, active = 0, done = 0 } = {}) => {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  statTotalEl.textContent = total;
  statActiveEl.textContent = active;
  statDoneEl.textContent = done;
  statProgressEl.textContent = `${percent}%`;
};

const getPriorityClass = (priority) => {
  if (priority === 'Tinggi') return 'pill pill-high';
  if (priority === 'Rendah') return 'pill pill-low';
  return 'pill pill-medium';
};

const createEl = (tag, className, text) => {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text; // aman dari XSS
  return el;
};

const createActionButton = (action, label, className) => {
  const btn = createEl('button', className, label);
  btn.type = 'button';
  btn.dataset.action = action;
  return btn;
};

// Render JSON menjadi elemen DOM
const renderTasks = (tasks) => {
  if (tasks.length === 0) {
    setViewState('empty', 'Tidak ada tugas pada filter atau kata kunci ini.');
    return;
  }
  setViewState('success');

  const fragment = document.createDocumentFragment();

  tasks.forEach((task) => {
    const isDone = Boolean(task.is_done);
    const li = createEl('li', isDone ? 'task-item is-done' : 'task-item');
    li.dataset.id = task.id;

    const left = createEl('div', 'task-left');
    const checkbox = createEl('input', 'task-check');
    checkbox.type = 'checkbox';
    checkbox.checked = isDone;
    checkbox.dataset.action = 'toggle';
    checkbox.setAttribute('aria-label', `Tandai selesai: ${task.title}`);

    const info = createEl('div', '');
    const titleEl = createEl('div', 'task-title', task.title);
    const meta = createEl('div', 'task-meta');
    meta.append(
      createEl('span', 'pill', task.category),
      createEl('span', getPriorityClass(task.priority), task.priority)
    );
    if (task.due_date) {
      meta.appendChild(createEl('span', 'pill', `Tenggat: ${task.due_date}`));
    }
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    if (!isDone && task.due_date && task.due_date < today) {
      meta.appendChild(createEl('span', 'pill pill-high', 'Terlambat'));
      li.classList.add('is-overdue');
    }
    info.append(titleEl, meta);
    left.append(checkbox, info);

    const actions = createEl('div', 'task-actions');
    actions.append(
      createActionButton('edit', 'Edit', 'btn btn-secondary btn-sm'),
      createActionButton('delete', 'Hapus', 'btn btn-danger btn-sm')
    );

    li.append(left, actions);
    fragment.appendChild(li);
  });

  taskListEl.replaceChildren(fragment);
};

// [READ]
const loadTasks = async () => {
  const requestId = ++latestRequestId;
  const params = new URLSearchParams({
    q: searchInputEl.value.trim(),
    status: currentFilter
  });

  setViewState('loading');

  try {
    const result = await apiRequest(`${API_BASE}?${params.toString()}`);
    if (requestId !== latestRequestId) return;

    currentTasks = result.data || [];
    connBadgeEl.textContent = 'API: Terhubung';
    connBadgeEl.classList.remove('offline');
    updateSummaryCards(result.summary);
    renderTasks(currentTasks);
  } catch (err) {
    if (requestId !== latestRequestId) return;
    connBadgeEl.textContent = 'API: Terputus';
    connBadgeEl.classList.add('offline');
    setViewState('error', `Gagal memuat tugas: ${err.message}`);
  }
};

const resetFormMode = () => {
  taskFormEl.reset();
  taskIdInput.value = '';
  priorityInput.value = 'Sedang';
  titleInput.classList.remove('is-invalid');
  titleErrorEl.textContent = '';
  formHeadingEl.textContent = 'Tambah Tugas Baru';
  btnSubmitEl.textContent = 'Simpan Tugas';
  btnCancelEditEl.classList.add('hidden');
};

titleInput.addEventListener('input', () => {
  const len = titleInput.value.trim().length;
  const invalid = len > 0 && len < 3;
  titleInput.classList.toggle('is-invalid', invalid);
  titleErrorEl.textContent = invalid ? 'Minimal 3 karakter.' : '';
});

// [CREATE / UPDATE]
taskFormEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();

  if (title.length < 3) {
    titleInput.classList.add('is-invalid');
    titleErrorEl.textContent = 'Judul tugas minimal 3 karakter.';
    titleInput.focus();
    return;
  }

  const payload = {
    title,
    category: categoryInput.value,
    priority: priorityInput.value,
    due_date: dueInput.value || null
  };

  const editId = taskIdInput.value;
  const isEditMode = Boolean(editId);

  btnSubmitEl.disabled = true; // cegah double-submit
  btnSubmitEl.textContent = isEditMode ? 'Menyimpan...' : 'Menambahkan...';

  try {
    const result = await apiRequest(isEditMode ? `${API_BASE}/${editId}` : API_BASE, {
      method: isEditMode ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    showToast(result.pesan || 'Tugas berhasil disimpan!');
    resetFormMode();
    await loadTasks();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btnSubmitEl.disabled = false;
    btnSubmitEl.textContent = taskIdInput.value ? 'Simpan Perubahan' : 'Simpan Tugas';
  }
});

btnCancelEditEl.addEventListener('click', resetFormMode);

// Event Delegation: toggle, edit, hapus
taskListEl.addEventListener('click', async (e) => {
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;

  const li = actionEl.closest('.task-item');
  if (!li) return;
  const id = Number(li.dataset.id);
  const task = currentTasks.find((item) => item.id === id);
  if (!task) return;

  const action = actionEl.dataset.action;

  if (action === 'toggle') {
    actionEl.disabled = true;
    try {
      await apiRequest(`${API_BASE}/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_done: actionEl.checked })
      });
      showToast(actionEl.checked ? 'Tugas ditandai selesai!' : 'Tugas diaktifkan kembali.');
      await loadTasks();
    } catch (err) {
      actionEl.checked = !actionEl.checked; // rollback jika API gagal
      showToast(err.message, true);
    } finally {
      actionEl.disabled = false;
    }
  } else if (action === 'edit') {
    taskIdInput.value = task.id;
    titleInput.value = task.title;
    categoryInput.value = task.category;
    priorityInput.value = task.priority;
    dueInput.value = task.due_date || '';
    formHeadingEl.textContent = `Edit Tugas #${task.id}`;
    btnSubmitEl.textContent = 'Simpan Perubahan';
    btnCancelEditEl.classList.remove('hidden');
    titleInput.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (action === 'delete') {
    pendingDeleteId = id;
    deleteModalText.textContent = `Hapus tugas "${task.title}" secara permanen dari database?`;
    deleteModalEl.classList.remove('hidden');
  }
});

// [DELETE] lewat Custom Modal
const closeDeleteModal = () => {
  pendingDeleteId = null;
  deleteModalEl.classList.add('hidden');
};

btnCancelDelEl.addEventListener('click', closeDeleteModal);
deleteModalEl.addEventListener('click', (e) => {
  if (e.target === deleteModalEl) closeDeleteModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !deleteModalEl.classList.contains('hidden')) closeDeleteModal();
});

btnConfirmDelEl.addEventListener('click', async () => {
  if (!pendingDeleteId) return;
  const deletedId = pendingDeleteId; // simpan sebelum modal ditutup
  btnConfirmDelEl.disabled = true;
  try {
    const result = await apiRequest(`${API_BASE}/${deletedId}`, { method: 'DELETE' });
    closeDeleteModal();
    showToast(result.pesan || 'Tugas berhasil dihapus.');
    if (String(taskIdInput.value) === String(deletedId)) resetFormMode();
    await loadTasks();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btnConfirmDelEl.disabled = false;
  }
});

// Pencarian dengan debounce 300ms
searchInputEl.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadTasks, 300);
});

filterGroupEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  currentFilter = btn.dataset.status;
  filterGroupEl.querySelectorAll('.filter-btn').forEach((b) => {
    b.classList.toggle('active', b === btn);
  });
  loadTasks();
});

loadTasks();
