import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import db, { saveDB } from './db.js';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express(); // ✅ 先定义 app！

// 🔧 静态托管前端文件（让 index.html 能被访问）
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(__dirname)); // ✅ 现在 app 已经定义，可以安全使用

app.use(cors());
app.use(bodyParser.json());

// ==============================
// 获取所有电影
// ==============================
app.get('/api/movies', (req, res) => {
  const result = db.exec('SELECT * FROM movies');
  const rows = result[0]?.values || [];
  const columns = result[0]?.columns || [];
  const movies = rows.map(r => Object.fromEntries(r.map((v, i) => [columns[i], v])));
  res.json(movies);
});

// ==============================
// 添加电影
// ==============================
app.post('/api/movies', (req, res) => {
  const { title, year, genres, desc, poster } = req.body;
  const genresStr = Array.isArray(genres) ? genres.join(',') : genres;

  db.run(
    'INSERT INTO movies (title, year, rating, genres, desc, poster) VALUES (?, ?, ?, ?, ?, ?)',
    [title, year, 0, genresStr, desc, poster]
  );

  saveDB();
  res.json({ message: '添加成功' });
});

// ==============================
// 删除电影
// ==============================
app.delete('/api/movies/:id', (req, res) => {
  const id = req.params.id;
  db.run('DELETE FROM movies WHERE id = ?', [id]);
  saveDB();
  res.json({ message: `ID 为 ${id} 的电影已删除 ✅` });
});

// ==============================
// 修改电影
// ==============================
app.put('/api/movies/:id', (req, res) => {
  const { id } = req.params;
  const { title, year, rating, genres, desc, poster } = req.body;
  const genreStr = Array.isArray(genres) ? genres.join(',') : genres;

  db.run(
    'UPDATE movies SET title=?, year=?, rating=?, genres=?, desc=?, poster=? WHERE id=?',
    [title, year, rating, genreStr, desc, poster, id]
  );

  saveDB();
  res.json({ message: '更新成功' });
});

// ==============================
// 启动服务器
// ==============================
app.listen(3000, () => console.log('✅ 服务器已启动：http://localhost:3000'));
