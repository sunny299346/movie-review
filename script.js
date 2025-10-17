// === 电影数据 ===
let movies = [];

async function fetchMovies() {
  const res = await fetch('http://localhost:3000/api/movies');
  movies = await res.json();

  // ✅ 转换 genres 为数组，防止 .map 报错
  movies = movies.map(m => ({
    ...m,
    genres: typeof m.genres === 'string'
      ? m.genres.split(',').map(g => g.trim()) // “科幻,冒险” → ["科幻","冒险"]
      : Array.isArray(m.genres)
        ? m.genres
        : []
  }));

  renderMovies();

}


// === 获取页面中的 DOM 元素 ===
const moviesGrid = document.getElementById('moviesGrid'); // 电影卡片容器
const searchInput = document.getElementById('searchInput'); // 搜索框
const typeFilter = document.getElementById('typeFilter'); // 类型筛选按钮区
const yearFilter = document.getElementById('yearFilter'); // 年份筛选
const sortSelect = document.getElementById('sortSelect'); // 排序选项
const noResults = document.getElementById('noResults'); // “无结果”提示

// === 弹窗（模态框）相关元素 ===
const modal = document.getElementById('movieModal');
const modalClose = document.getElementById('modalClose');
const modalPoster = document.getElementById('modalPoster');
const modalTitle = document.getElementById('modalTitle');
const modalYear = document.getElementById('modalYear');
const modalGenres = document.getElementById('modalGenres');
const modalDesc = document.getElementById('modalDesc');
const reviewsList = document.getElementById('reviewsList');
const reviewForm = document.getElementById('reviewForm');
const reviewerName = document.getElementById('reviewerName');
const reviewText = document.getElementById('reviewText');
const reviewRating = document.getElementById('reviewRating');

let activeMovieId = null; // 当前选中的电影 ID
let activeGenres = new Set(); // 当前选中的类型集合（支持多选）

// === 从 localStorage 中加载或保存影评 ===
function loadReviews() {
  try {
    const raw = localStorage.getItem('movie_reviews'); // 读取本地存储
    return raw ? JSON.parse(raw) : {}; // 转成对象返回
  } catch(e) {
    return {}; // 出错时返回空对象
  }
}
function saveReviews(obj){
  localStorage.setItem('movie_reviews', JSON.stringify(obj)); // 保存为字符串
}
const storedReviews = loadReviews(); // 初始化时加载评论数据

// === 获取所有电影中的类型（去重）===
function getAllGenres(){
  const set = new Set();
  movies.forEach(m => m.genres.forEach(g => set.add(g))); // 提取所有类型
  return Array.from(set);
}

// === 渲染顶部类型筛选按钮（chips）===
function renderTypeChips(){
  const genres = getAllGenres();
  typeFilter.innerHTML = '';
  genres.forEach(g=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.textContent = g;
    // 点击时切换选中状态
    btn.addEventListener('click', ()=>{
      if (activeGenres.has(g)) {
        activeGenres.delete(g);
        btn.classList.remove('active');
      } else {
        activeGenres.add(g);
        btn.classList.add('active');
      }
      renderMovies(); // 重新渲染电影列表
    });
    typeFilter.appendChild(btn);
  });
}

// === 渲染电影卡片列表（支持搜索、筛选、排序）===
function renderMovies(){
  const q = (searchInput.value || '').trim().toLowerCase(); // 搜索关键字
  const yearVal = yearFilter.value; // 年份筛选值
  const sortVal = sortSelect.value; // 排序规则

  let filtered = movies.filter(m=>{
    // ① 搜索匹配：标题或描述中包含关键字
    const matchesQuery = !q || m.title.toLowerCase().includes(q) || (m.desc && m.desc.toLowerCase().includes(q));
    if (!matchesQuery) return false;

    // ② 类型筛选：必须包含所有已选类型
    if (activeGenres.size > 0) {
      const hasAll = Array.from(activeGenres).every(g => m.genres.includes(g));
      if (!hasAll) return false;
    }

    // ③ 年份筛选
    if (yearVal !== 'all') {
      if (yearVal === 'older') {
        if (m.year >= 2021) return false; // “更早”代表2021以前
      } else {
        if (String(m.year) !== yearVal) return false;
      }
    }
    return true;
  });

  // ④ 排序逻辑
  if (sortVal === 'rating_desc') {
    filtered.sort((a,b)=>b.rating - a.rating); // 按评分降序
  } else if (sortVal === 'rating_asc') {
    filtered.sort((a,b)=>a.rating - b.rating); // 按评分升序
  }

  // 清空旧内容并渲染
  moviesGrid.innerHTML = '';
  if (filtered.length === 0) {
    noResults.hidden = false; // 无结果提示
    return;
  } else {
    noResults.hidden = true;
  }

  // 创建卡片元素
  filtered.forEach(m=>{
    const card = document.createElement('article');
    card.className = 'movie-card';
    card.tabIndex = 0;
    card.setAttribute('role','button');
    // 卡片内容 HTML
    card.innerHTML = `
      <img class="movie-poster" src="${m.poster}" alt="${escapeHtml(m.title)} 海报">
      <div class="movie-body">
        <h3 class="movie-title">${escapeHtml(m.title)}</h3>
        <div class="movie-meta">评分：${m.rating.toFixed(1)} · ${m.year}</div>
        <div class="genre-tags">
          ${m.genres.map(g=>`<span class="genre">${escapeHtml(g)}</span>`).join('')}
        </div>
      </div>
    `;
    // 点击或按下 Enter 打开详情弹窗
    card.addEventListener('click', ()=>openModal(m.id));
    card.addEventListener('keypress', (e)=>{ if (e.key === 'Enter') openModal(m.id) });
    moviesGrid.appendChild(card);
  });
}

// === 简单防止 XSS 的文本转义函数 ===
function escapeHtml(text){
  return String(text).replace(/[&<>"']/g, s => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[s]));
}

// === 打开电影详情模态框 ===
function openModal(movieId){
  const m = movies.find(x=>x.id === movieId);
  if (!m) return;
  activeMovieId = movieId;
  // 填充电影信息
  modalPoster.src = m.poster;
  modalPoster.alt = `${m.title} 海报`;
  modalTitle.textContent = m.title;
  modalYear.textContent = m.year;
  modalGenres.textContent = m.genres.join(' / ');
  modalDesc.textContent = m.desc || '暂无简介';
  renderReviews(movieId); // 渲染影评
  modal.setAttribute('aria-hidden','false');
  modal.style.display = 'flex';
  // 打开后自动聚焦输入框（无障碍支持）
  setTimeout(()=> reviewerName.focus(), 120);
}

// === 关闭模态框 ===
function closeModal(){
  activeMovieId = null;
  modal.setAttribute('aria-hidden','true');
  modal.style.display = 'none';
  reviewForm.reset(); // 清空表单
}

// === 渲染某部电影的影评 ===
function renderReviews(movieId) {
  const all = loadReviews();
  const list = all[movieId] || [];
  reviewsList.innerHTML = '';

  if (list.length === 0) {
    reviewsList.innerHTML = `<div class="review">暂无影评，成为第一个评论的人吧！</div>`;
  } else {
    // 逆序显示最新评论
    list.slice().reverse().forEach(r => {
      const el = document.createElement('div');
      el.className = 'review';
      el.innerHTML = `
        <div class="r-meta">
          <strong>${escapeHtml(r.name)}</strong> · ${r.rating} ★ · 
          <span class="muted">${new Date(r.time).toLocaleString()}</span>
        </div>
        <div class="r-body">${escapeHtml(r.text)}</div>
      `;
      reviewsList.appendChild(el);
    });
  }

  // ✅ 计算平均分
  const movie = movies.find(m => m.id === movieId);
  if (movie) {
    let avg = 0;
    if (list.length > 0) {
      avg = list.reduce((sum, r) => sum + r.rating, 0) / list.length;
      avg = Number(avg.toFixed(1));
    }
    movie.rating = avg;

    // ✅ 立即更新到数据库
    fetch(`http://localhost:3000/api/movies/${movieId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...movie,
        genres: Array.isArray(movie.genres) ? movie.genres : [movie.genres]
      })
    }).catch(err => console.error('更新评分失败:', err));

    // ✅ 前端立刻刷新显示
    renderMovies();
  }
}


// === 提交影评表单事件 ===
reviewForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  if (!activeMovieId) return;
  const name = reviewerName.value.trim() || '匿名';
  const text = reviewText.value.trim();
  const rating = Number(reviewRatingNumber.value) || 5;

  if (!text) return; // 空评论不提交

  const all = loadReviews();
  if (!all[activeMovieId]) all[activeMovieId] = [];
  all[activeMovieId].push({ name, text, rating, time: Date.now() });
  saveReviews(all);
  reviewForm.reset();
  renderReviews(activeMovieId);
});

// === 模态框关闭相关事件 ===
modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', (e)=>{
  if (e.target === modal) closeModal(); // 点击遮罩层关闭
});
document.addEventListener('keydown', (e)=>{
  if (e.key === 'Escape' && modal.getAttribute('aria-hidden') === 'false') closeModal(); // ESC 键关闭
});

// === 搜索与筛选控件事件绑定 ===
searchInput.addEventListener('input', debounce(renderMovies, 220)); // 输入时延迟触发
yearFilter.addEventListener('change', renderMovies);
sortSelect.addEventListener('change', renderMovies);

// === 防抖函数（避免频繁触发搜索）===
function debounce(fn, wait=200){
  let t;
  return function(...args){
    clearTimeout(t);
    t = setTimeout(()=>fn.apply(this,args), wait);
  }
}

// =====================
// 添加电影功能（新增部分）
// =====================

// 选择相关DOM元素
const addMovieBtn = document.getElementById('addMovieBtn');
const addMovieModal = document.getElementById('addMovieModal');
const addMovieClose = document.getElementById('addMovieClose');
const addMovieForm = document.getElementById('addMovieForm');

// 模拟原电影数据数组（如果已有movies数组，请合并使用）
window.movies = window.movies || [];

// 打开添加电影模态框
addMovieBtn.addEventListener('click', () => {
  addMovieModal.setAttribute('aria-hidden', 'false');
  addMovieModal.style.display = 'flex';
});

// 关闭添加电影模态框
addMovieClose.addEventListener('click', () => {
  addMovieModal.setAttribute('aria-hidden', 'true');
  addMovieModal.style.display = 'none';
});

// 表单提交：添加新电影（连接后端数据库）
addMovieForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const title = document.getElementById('movieTitleInput').value.trim();
  const year = document.getElementById('movieYearInput').value.trim();
  const genres = document.getElementById('movieGenresInput').value.split(',').map(g => g.trim());
  const desc = document.getElementById('movieDescInput').value.trim();
  const poster = document.getElementById('moviePosterInput').value.trim() || 'https://via.placeholder.com/300x450?text=No+Image';

  if (!title || !year) {
    alert('请输入电影标题和年份');
    return;
  }

  const newMovie = {
    title,
    year: Number(year),
    genres,
    desc,
    rating: 0,
    poster,
  };

  // ✅ 向后端发送请求保存到数据库
  await fetch('http://localhost:3000/api/movies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newMovie)
  });

  // ✅ 添加后重新加载数据库中的电影
  await fetchMovies();

  addMovieForm.reset();
  addMovieModal.style.display = 'none';
  addMovieModal.setAttribute('aria-hidden', 'true');
});


// =====================
// 删除与修改电影功能（新增部分）
// =====================

// 1️⃣ 渲染每张卡片时添加“编辑”和“删除”按钮
function renderMovies() {
  const q = (searchInput.value || '').trim().toLowerCase();
  const yearVal = yearFilter.value;
  const sortVal = sortSelect.value;

  let filtered = movies.filter(m => {
    const matchesQuery = !q || m.title.toLowerCase().includes(q) || (m.desc && m.desc.toLowerCase().includes(q));
    if (!matchesQuery) return false;

    if (activeGenres.size > 0) {
      const hasAll = Array.from(activeGenres).every(g => m.genres.includes(g));
      if (!hasAll) return false;
    }

    if (yearVal !== 'all') {
      if (yearVal === 'older') {
        if (m.year >= 2021) return false;
      } else {
        if (String(m.year) !== yearVal) return false;
      }
    }
    return true;
  });

  if (sortVal === 'rating_desc') filtered.sort((a,b)=>b.rating - a.rating);
  else if (sortVal === 'rating_asc') filtered.sort((a,b)=>a.rating - b.rating);

  moviesGrid.innerHTML = '';
  if (filtered.length === 0) {
    noResults.hidden = false;
    return;
  } else {
    noResults.hidden = true;
  }

  filtered.forEach(m => {
    const card = document.createElement('article');
    card.className = 'movie-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');

card.innerHTML = `
  <img class="movie-poster" src="${m.poster}" alt="${escapeHtml(m.title)} 海报">
  <div class="movie-body">
    <h3 class="movie-title">
      ${escapeHtml(m.title)}
      <span class="movie-rating">${m.rating.toFixed(1)} 分</span>
    </h3>
    <div class="movie-meta">${m.year}</div>
    <div class="genre-tags">
      ${m.genres.map(g => `<span class="genre">${escapeHtml(g)}</span>`).join('')}
    </div>
  </div>
`;


    card.addEventListener('click', e => {
      if (!e.target.classList.contains('edit-btn') && !e.target.classList.contains('delete-btn'))
        openModal(m.id);
    });
    moviesGrid.appendChild(card);
  });

  // 绑定删除按钮事件
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      const id = e.target.dataset.id;
      if (confirm('确定要删除这部电影吗？')) {
        await fetch(`http://localhost:3000/api/movies/${id}`, { method: 'DELETE' });
        await fetchMovies();
      }
    });
  });

  // 绑定编辑按钮事件
 // 绑定编辑按钮事件（打开模态框）
document.querySelectorAll('.edit-btn').forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const id = e.target.dataset.id;
    const movie = movies.find(m => m.id == id);
    if (movie) openEditModal(movie);
  });
});

}





// =====================
// 编辑电影模态框逻辑（新增）
// =====================

// 选择元素
const editMovieModal = document.getElementById('editMovieModal');
const editMovieClose = document.getElementById('editMovieClose');
const editMovieForm = document.getElementById('editMovieForm');

let editingMovieId = null; // 当前编辑的电影 ID

// 关闭编辑模态框
editMovieClose.addEventListener('click', () => {
  editMovieModal.setAttribute('aria-hidden', 'true');
  editMovieModal.style.display = 'none';
});

// 打开编辑模态框并填充数据
function openEditModal(movie) {
  editingMovieId = movie.id;
  document.getElementById('editMovieTitleInput').value = movie.title;
  document.getElementById('editMovieYearInput').value = movie.year;
  document.getElementById('editMovieGenresInput').value = movie.genres.join(',');
  document.getElementById('editMovieDescInput').value = movie.desc;
  document.getElementById('editMoviePosterInput').value = movie.poster;

  editMovieModal.setAttribute('aria-hidden', 'false');
  editMovieModal.style.display = 'flex';
}

// 提交修改
editMovieForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const updated = {
    title: document.getElementById('editMovieTitleInput').value.trim(),
    year: Number(document.getElementById('editMovieYearInput').value.trim()),
    genres: document.getElementById('editMovieGenresInput').value.split(',').map(g => g.trim()),
    desc: document.getElementById('editMovieDescInput').value.trim(),
    poster: document.getElementById('editMoviePosterInput').value.trim(),
  };

  if (!updated.title || !updated.year) {
    alert('标题和年份不能为空');
    return;
  }

  await fetch(`http://localhost:3000/api/movies/${editingMovieId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updated)
  });

  editMovieModal.setAttribute('aria-hidden', 'true');
  editMovieModal.style.display = 'none';

  await fetchMovies();
});





// === 初始化页面 ===
renderTypeChips();
fetchMovies(); // ✅ 让前端从数据库获取数据



