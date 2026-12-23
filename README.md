# TaskFlow - Full-Stack Todo List

Praktikum Pemrograman Web Pertemuan 14 (NIM 42530020).
Teknologi: Node.js, Express, MySQL, Vanilla JavaScript (Fetch API).

## Instalasi
1. `npm install`
2. Jalankan `database.sql` di phpMyAdmin.
3. Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial MySQL.
4. `npm run dev`, lalu buka http://localhost:3000

## Kontrak API

| Method | Endpoint | Status | Keterangan |
|---|---|---|---|
| GET | /api/tasks?q=&status=all\|active\|done | 200, 500 | Daftar tugas dan ringkasan |
| GET | /api/tasks/:id | 200, 400, 404, 500 | Detail satu tugas |
| POST | /api/tasks | 201, 400, 500 | Tambah tugas |
| PUT | /api/tasks/:id | 200, 400, 404, 500 | Ubah isi atau status |
| DELETE | /api/tasks/:id | 200, 400, 404, 500 | Hapus tugas |

Format respons: `{ sukses, pesan, data }`

## Lab Challenge
Penanda tenggat waktu: tugas yang belum selesai dan sudah lewat tenggat diberi label "Terlambat".
