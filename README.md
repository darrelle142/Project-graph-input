# Graph Input Lab

Web app để nhập đồ thị theo nhiều cách (vẽ tay, văn bản, ma trận kề, danh sách kề, import file, sinh mẫu), so sánh xem cách nào giúp người dùng nhất, rồi chạy và trực quan hóa từng bước 3 thuật toán: Dijkstra, luồng cực đại, Tarjan.

Lộ trình chi tiết: [ROADMAP.md](ROADMAP.md)

## Chạy local

Cần Node.js 24 trở lên.

```bash
npm install
npm run dev        # mở http://localhost:5173
npm test           # unit test (Vitest)
npm run lint       # oxlint
npm run format     # Prettier
npm run build      # build vào dist/
```

Thiết kế giao diện: [docs/design-plan.md](docs/design-plan.md). Khảo sát công cụ có sẵn: [docs/survey.md](docs/survey.md).
