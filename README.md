# TaskFlow - Full-Stack Todo List

Praktikum Pemrograman Web Pertemuan 14 - Julian Bernardi Francis (42530020).
Teknologi: Node.js, Express, MySQL, JavaScript (Fetch API).

## Instalasi
1. npm install
2. Jalankan database.sql di phpMyAdmin.
3. Salin .env.example menjadi .env, sesuaikan kredensial MySQL.
4. npm run dev, lalu buka http://localhost:3000

## Kontrak API
| Method | Endpoint | Status |
|---|---|---|
| GET | /api/tasks?q=&status= | 200, 500 |
| GET | /api/tasks/:id | 200, 400, 404, 500 |
| POST | /api/tasks | 201, 400, 500 |
| PUT | /api/tasks/:id | 200, 400, 404, 500 |
| DELETE | /api/tasks/:id | 200, 400, 404, 500 |

## Lab Challenge
Tugas yang belum selesai dan lewat tenggat diberi label "Terlambat".
