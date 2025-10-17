// db.js —— 使用 sql.js（纯 JS sqlite，不依赖 Python/VS）
import initSqlJs from 'sql.js';
import fs from 'fs';

const file = 'movies.db';
const SQL = await initSqlJs({ locateFile: file => `node_modules/sql.js/dist/${file}` });

// 如果数据库文件不存在，就新建一个
let db;
if (fs.existsSync(file)) {
  const fileBuffer = fs.readFileSync(file);
  db = new SQL.Database(fileBuffer);
} else {
  db = new SQL.Database();
  db.run(`
    CREATE TABLE IF NOT EXISTS movies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      year INTEGER,
      rating REAL,
      genres TEXT,
      desc TEXT,
      poster TEXT
    )
  `);
}

// 保存数据库到磁盘
export function saveDB() {
  const data = db.export();
  fs.writeFileSync(file, Buffer.from(data));
}

export default db;
