# Graph Input Lab

Web app để nhập đồ thị theo nhiều cách (vẽ tay, văn bản, ma trận kề, danh sách kề, import file, sinh mẫu), rồi chạy 3 thuật toán: Dijkstra, luồng cực đại, Tarjan, và xem lại từng bước bằng trình phát (mã giả, lời giải thích, hình động riêng cho từng thuật toán). Backend lưu đồ thị để chia sẻ bằng link ngắn, lưu cache kết quả thuật toán, và cho người dùng đăng nhập để lưu nhiều đồ thị thành các trang (tự lưu khi sửa).

Lộ trình chi tiết: [ROADMAP.md](ROADMAP.md)

## Chạy local

Cần Node.js 24 trở lên (backend dùng `node:sqlite` và chạy thẳng file `.ts`).

```bash
npm install

# Cả app ở một địa chỉ: frontend đã build + backend
npm run build && npm start     # mở http://localhost:8787

# Khi đang code: hai terminal
npm run dev:server             # backend ở cổng 8787, tự khởi động lại khi sửa
npm run dev                    # frontend ở http://localhost:5173, chuyển /api sang backend

npm test                       # unit test (Vitest), gồm cả test API
npm run lint                   # oxlint
npm run format                 # Prettier
```

Không chạy backend thì app vẫn dùng được: thuật toán chạy trong trình duyệt, link chia sẻ nén cả đồ thị vào URL. Bản trên GitHub Pages chạy theo cách này.

## Kiến trúc

| Phần | Thư mục | Làm gì |
|---|---|---|
| Frontend | `src/` | React 19 + TypeScript + Vite, 6 cách nhập, cửa sổ thuật toán |
| Backend | `server/` | `node:http`: API thuật toán, link chia sẻ, tài khoản và trang; phục vụ luôn bản build trong `dist/` |
| Cơ sở dữ liệu | `server/data/app.db` | SQLite: `graphs` (link chia sẻ), `results` (cache kết quả), `users`, `sessions`, `pages` |
| Dùng chung | `src/algorithms/`, `src/core/`, `src/api/wire.ts` | Thuật toán, parser, khóa cache: backend import thẳng từ frontend |

| API | Làm gì |
|---|---|
| `GET /api/health` | Trạng thái server, số đồ thị đã lưu, số kết quả trong cache, số lần trúng cache |
| `POST /api/run` | `{ graph, algorithm, params }` → `{ cached, execution }` |
| `POST /api/graphs` | `{ graph }` → `{ id }` |
| `GET /api/graphs/:id` | → `{ graph }` |
| `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me` | Tài khoản, cookie phiên `HttpOnly` |
| `GET`, `POST /api/pages`; `GET`, `PUT`, `DELETE /api/pages/:id` | Các trang của người đang đăng nhập |

Cache hai tầng khi bấm "Chạy": (1) bộ nhớ trình duyệt, (2) bảng `results` trên server, (3) chưa có thì chạy rồi lưu vào cả hai. Khóa cache là SHA-256 của đồ thị (bỏ tọa độ đỉnh), thuật toán và tham số.

Biến môi trường của backend: `PORT` (mặc định 8787), `DB_PATH` (mặc định `server/data/app.db`). Frontend đọc `VITE_API_URL` nếu backend ở địa chỉ khác (mặc định `api`, cùng địa chỉ với trang).

Thiết kế giao diện: [docs/design-plan.md](docs/design-plan.md). Khảo sát công cụ có sẵn: [docs/survey.md](docs/survey.md).
