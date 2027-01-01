# Graph Input Lab — Lộ trình dự án

Web app để **nhập đồ thị theo nhiều cách**, **chạy 3 thuật toán đồ thị** và **trực quan hóa kết quả bằng hoạt ảnh từng bước** thay vì chỉ in ra chữ. Có frontend (React) và backend (Node + SQLite) để lưu đồ thị, chia sẻ bằng link ngắn và lưu cache kết quả thuật toán.

- **Mục tiêu hiện tại:** một sản phẩm nhỏ dùng được ngay. Phần nghiên cứu người dùng (so sánh các cách nhập bằng số liệu đo) đã bỏ khỏi phạm vi sau góp ý ngày 24/12/2026.
- **Sản phẩm cuối:** web app (frontend + backend) chạy được bằng một lệnh, bản frontend trên GitHub Pages, mã nguồn trên GitHub, báo cáo và video demo.

---

## Tổng quan các chặng

| Chặng | Nội dung | Thời lượng gợi ý | Kết quả bàn giao |
|---|---|---|---|
| 0 | Khởi tạo & khảo sát | 1 tuần | Repo, khung dự án, bảng so sánh công cụ có sẵn |
| 1 | Lõi dữ liệu đồ thị | 1 tuần | Model `Graph`, parser/serializer, unit test |
| 2 | Các phương thức nhập liệu | 2–3 tuần | 6 cách nhập, đồng bộ hai chiều |
| 3 | Engine thuật toán & trace | 1–2 tuần | 3 thuật toán xuất ra chuỗi sự kiện |
| 4 | Backend & cơ sở dữ liệu | 1 tuần | API, SQLite, cache kết quả, link chia sẻ ngắn |
| 5 | Giao diện sản phẩm | 1 tuần | Giao diện theo kiểu sản phẩm thật, trạng thái kết nối server |
| 6 | Tài khoản và các trang | 1 tuần | Đăng nhập, lưu nhiều đồ thị thành các trang, tự lưu |
| 7 | Trực quan hóa & trình phát | 2–3 tuần | Player từng bước, 3 kiểu hiển thị riêng |
| 8 | Kiểm thử, hoàn thiện, triển khai | 1 tuần | E2E test, a11y, deploy |
| 9 | Báo cáo & demo | 1 tuần | Báo cáo, slide, video |

Chặng "Nghiên cứu người dùng" trước đây đã bỏ (xem phần mở đầu).

---

## Công nghệ

| Phần | Lựa chọn | Lý do |
|---|---|---|
| Khung | **React 19 + TypeScript + Vite** | Build tĩnh; vẫn chạy được trên GitHub Pages khi không có server |
| Backend | **Node 24** (`node:http`, chạy thẳng file `.ts`) | Không thêm thư viện; dùng lại code thuật toán và parser của frontend |
| Cơ sở dữ liệu | **SQLite** qua `node:sqlite` | Có sẵn trong Node, dữ liệu là một file, không cần cài máy chủ CSDL |
| State | **Zustand** (hoặc Context + reducer) | Một store đồ thị dùng chung cho mọi cách nhập |
| Bố cục đồ thị | **d3-force** (chỉ phần tính toán layout) | Tự sắp đỉnh, còn phần vẽ do mình kiểm soát |
| Vẽ | **SVG tự viết**, chuyển sang Canvas nếu > 300 đỉnh | Hoạt ảnh tùy biến hoàn toàn |
| Hoạt ảnh | CSS transition + `requestAnimationFrame` | Nhẹ, không phụ thuộc thư viện nặng |
| Soạn văn bản | **CodeMirror 6** | Tô màu cú pháp, báo lỗi theo dòng |
| Lint / format | **oxlint + Prettier** | oxlint đi kèm template Vite mới, chạy rất nhanh |
| Unit test | **Vitest** | Chạy chung cấu hình với Vite |
| E2E test | **Playwright (Python)** | Theo skill `webapp-testing` |
| CI/CD | **GitHub Actions** → GitHub Pages | Mỗi lần push lên `main` tự deploy bản frontend |

### Skill tham khảo (trong `../.agents/skills/`)

| Skill | Áp dụng ở chặng | Dùng để |
|---|---|---|
| `frontend-design` | 0, 2, 5, 6, 7 | Chọn hướng thẩm mỹ riêng, tránh giao diện "mẫu AI": lập bảng màu 4–6 mã hex, font, wireframe ASCII trước khi code |
| `vercel-composition-patterns` | 2, 7 | Compound component cho editor và player, tránh prop boolean lan tràn |
| `vercel-react-best-practices` | 2, 7, 8 | Tránh re-render khi kéo đỉnh (`rerender-use-ref-transient-values`), `useDeferredValue` cho ô nhập văn bản, lazy load từng thuật toán (`bundle-dynamic-imports`), giảm độ chính xác tọa độ SVG |
| `webapp-testing` | 5, 6, 8 | Script Playwright kiểm thử luồng nhập và chụp ảnh màn hình |
| `ponytail` | 4, 5, 6 | Thay đổi nhỏ nhất mà đủ: không thêm thư viện hay lớp trừu tượng khi chưa cần |
| `avoid-ai-writing` | 9 | Rà lại báo cáo và README cho văn phong tự nhiên |

---

## Chặng 0 — Khởi tạo & khảo sát

**Mục tiêu:** có repo chạy được và hiểu các công cụ hiện có làm gì tốt, làm gì dở.

- [x] Tạo repo GitHub, đẩy thư mục `graph-input-lab/` lên.
- [x] Khởi tạo Vite (React + TS), thêm oxlint, Prettier, Vitest + Testing Library.
- [x] GitHub Actions: lint → format → test → build → deploy GitHub Pages.
- [x] Khung giao diện 3 vùng + chế độ sáng/tối theo design plan.
- [ ] Bật GitHub Pages: Settings → Pages → Source: **GitHub Actions**.
- [ ] Cài Playwright cho Python (`pip install playwright && playwright install chromium`) để chụp ảnh kiểm tra giao diện.
- [ ] Tạo GitHub Project (bảng Kanban) với milestone ứng với từng chặng; mỗi checkbox trong file này thành một issue.
- [ ] *(bản nháp: `docs/survey.md`, cần tự dùng thử để xác nhận)* Khảo sát 4–5 công cụ: VisuAlgo, Graph Online, CS Academy Graph Editor, Graphviz Online, draw.io. Ghi lại họ hỗ trợ những cách nhập nào, xuất ra định dạng gì, điểm khó chịu khi dùng.
- [x] Viết `docs/design-plan.md` theo skill `frontend-design`: chủ đề, bảng màu, font, wireframe ASCII cho 3 vùng chính (vùng nhập, canvas, bảng điều khiển thuật toán).

**Xong khi:** `npm run dev` chạy, CI build xanh, có file khảo sát và design plan.

---

## Chặng 1 — Lõi dữ liệu đồ thị

**Mục tiêu:** một model duy nhất mà mọi cách nhập đều đọc/ghi vào. Đây là nền để đồng bộ hai chiều ở chặng 2.

```ts
type NodeId = string;
interface GraphNode { id: NodeId; label: string; x?: number; y?: number }
interface GraphEdge { id: string; from: NodeId; to: NodeId; weight?: number; capacity?: number }
interface Graph { directed: boolean; weighted: boolean; nodes: GraphNode[]; edges: GraphEdge[] }
```

- [x] Các thao tác thuần (pure function): thêm/xóa/sửa đỉnh, cạnh, đổi hướng, đổi trọng số. *(`src/core/operations.ts`)*
- [x] Undo/redo. *(`src/core/history.ts`: lưu ảnh chụp trạng thái thay vì command pattern, vì đồ thị bất biến nên mỗi ảnh chụp dùng chung phần không đổi và rất rẻ)*
- [x] Parser và serializer cho từng định dạng *(`src/core/formats/`)*:
  - Danh sách cạnh: `A B 5`
  - Định dạng thi lập trình: dòng đầu `n m`, sau đó `m` dòng `u v w`
  - Ma trận kề
  - Danh sách kề: `A: B(5), C(2)`
  - JSON của chính app
  - DOT (Graphviz) ở mức cơ bản
- [x] Tự nhận diện định dạng khi dán/import *(`formats/registry.ts`)*; chỉ thị `# directed` / `# undirected` dùng chung cho các định dạng văn bản.
- [x] Parser trả về **lỗi có số dòng, số cột và gợi ý sửa**, không chỉ báo "sai định dạng".
- [x] Hàm kiểm tra tính hợp lệ cho từng thuật toán *(`src/core/validation.ts`)* (ví dụ Dijkstra không chấp nhận trọng số âm, max-flow cần đồ thị có hướng với capacity).
- [x] Unit test: parse → serialize → parse phải ra cùng đồ thị (round-trip) cho mọi định dạng.
- [x] So sánh hai đồ thị theo tên đỉnh *(`src/core/canonical.ts`)*, dùng cho test round-trip.

> Kết quả: 138 test, độ phủ `src/core` 99,7% dòng / 95,5% nhánh. CI chạy `npm run test:coverage` với ngưỡng 90%.

**Xong khi:** độ phủ test của thư mục `core/` ≥ 90%, round-trip đúng cho mọi định dạng.

---

## Chặng 2 — Các phương thức nhập liệu

**Mục tiêu:** xây 6 cách nhập, cùng ghi vào một store. Sửa ở chỗ nào thì các chỗ khác cập nhật ngay, nên người dùng có thể phối hợp nhiều cách.

| # | Phương thức | Cách hoạt động | Giả thuyết |
|---|---|---|---|
| 2.1 | **Vẽ trực tiếp** | Double-click tạo đỉnh, kéo từ đỉnh này sang đỉnh khác để tạo cạnh, double-click cạnh để sửa trọng số | Nhanh nhất với đồ thị nhỏ (< 10 đỉnh), người mới dễ dùng |
| 2.2 | **Văn bản danh sách cạnh** | Ô CodeMirror, gõ `A B 5`, đồ thị hiện ngay bên cạnh, dòng lỗi gạch đỏ | Nhanh nhất với đồ thị vừa/lớn, hợp với người quen lập trình |
| 2.3 | **Ma trận kề** | Bảng ô nhập; nhập ô `[i][j]` thì ô `[j][i]` tự điền nếu vô hướng; dùng phím mũi tên để di chuyển | Dễ sai với đồ thị lớn, hợp với đồ thị dày |
| 2.4 | **Danh sách kề dạng form** | Mỗi đỉnh một dòng, thêm đỉnh kề bằng ô có gợi ý tự hoàn thành (autocomplete) | Ít lỗi cú pháp nhất |
| 2.5 | **Import file / dán** | Kéo thả file `.txt` `.json` `.csv` `.dot`, hoặc dán thẳng, tự nhận diện định dạng | Phục vụ người đã có sẵn dữ liệu |
| 2.6 | **Sinh mẫu** | Chọn loại (lưới, cây, đồ thị đầy đủ, hai phía, DAG, ngẫu nhiên kèm mật độ) và tham số | Tạo nhanh dữ liệu để thử thuật toán |

Chi tiết cần làm:

- [x] Store dùng chung, mỗi editor là một "view" của store *(`src/store/`, zustand)*. Store tạo theo `<GraphStoreProvider>`, nên chặng 7 có thể đặt hai đồ thị cạnh nhau để so sánh.
- [x] ~~Compound component `<GraphEditor.*>`~~ → mỗi cách nhập là một component độc lập chỉ đọc/ghi store (`src/input/*`), `InputPanel` nhận các panel qua props. Cách này đạt cùng mục tiêu "ghép bố cục tùy ý" mà gọn hơn.
- [x] Ô văn bản: CodeMirror 6, parse sau 250 ms ngừng gõ (thay cho `useDeferredValue`, vì CodeMirror tự quản lý nội dung). Các lần gõ liên tiếp gộp thành một bước hoàn tác. CodeMirror được tải lười.
- [x] Khi kéo đỉnh, tọa độ tạm nằm trong state cục bộ của canvas, chỉ commit vào store khi thả chuột.
- [x] Thanh trạng thái (số đỉnh, số cạnh, có hướng, có trọng số) và cảnh báo (cạnh trùng, khuyên, đỉnh cô lập) ở chân canvas.
- [x] Phím tắt: `Ctrl+Z`/`Ctrl+Y`, `Delete`, `N` (đỉnh mới), `E` (chế độ nối cạnh), `V`, `Esc`.
- [x] **Ghi log tương tác** (chỉ lưu cục bộ, bật/tắt trong menu "Nhật ký", xuất CSV): mỗi lần sửa kèm nguồn, undo/redo, lỗi parser kèm dòng/cột, mở tab cách nhập.
- [x] Lưu đồ thị vào `localStorage` (khóa `gil:graph:v1`) và chia sẻ qua URL (`#g=...`, nén deflate-raw).
- [x] Tự bố trí đỉnh mới bằng d3-force; nút "Sắp xếp lại" và "Vừa khung".

> Kết quả: 201 test, trong đó `src/input/sync.test.tsx` kiểm tra đồng bộ giữa ma trận, danh sách kề, văn bản, import và sinh mẫu.

**Xong khi:** cả 6 cách cùng sửa một đồ thị mà không lệch nhau; có test kiểm tra đồng bộ (sửa ở ma trận → văn bản đổi theo).

---

## Chặng 3 — Engine thuật toán & trace

**Mục tiêu:** thuật toán không vẽ gì cả. Nó chỉ sinh ra một **chuỗi sự kiện (trace)**, và lớp hiển thị phát lại chuỗi đó. Nhờ vậy dễ test, tua tới/lui được, và có thể đổi kiểu hiển thị mà không động vào thuật toán.

```ts
type TraceEvent =
  | { type: 'visit'; node: NodeId }
  | { type: 'relax'; edge: string; oldDist: number; newDist: number }
  | { type: 'push-stack'; node: NodeId } | { type: 'pop-stack'; node: NodeId }
  | { type: 'augment'; path: string[]; amount: number }
  | { type: 'found-scc'; nodes: NodeId[] }
  | { type: 'line'; pseudocodeLine: number }   // dòng mã giả đang chạy
  | { type: 'note'; text: string };            // lời giải thích bằng tiếng Việt

function* dijkstra(g: Graph, params: { source: NodeId; target?: NodeId }): Generator<TraceEvent, Result>
```

### 3 thuật toán đề xuất

| Thuật toán | Tham số người dùng nhập | Điều kiện đầu vào | Kết quả |
|---|---|---|---|
| **Dijkstra** (tìm đường ngắn nhất) | Đỉnh nguồn, đỉnh đích (tùy chọn) | Trọng số không âm | Khoảng cách tới mọi đỉnh, cây đường đi ngắn nhất |
| **Edmonds-Karp** (luồng cực đại) | Đỉnh phát `s`, đỉnh thu `t`, capacity mỗi cạnh | Có hướng, capacity ≥ 0 | Giá trị luồng cực đại, luồng trên từng cạnh, lát cắt hẹp nhất |
| **Tarjan** (thành phần liên thông mạnh) | Đỉnh bắt đầu DFS (tùy chọn), bật/tắt chế độ tìm cầu & khớp cho đồ thị vô hướng | Có hướng (SCC) hoặc vô hướng (cầu/khớp) | Các SCC, đồ thị nén (condensation) |

Phương án thay thế nếu muốn đổi: A* (thêm tham số heuristic), Bellman-Ford (cho trọng số âm, phát hiện chu trình âm), Kruskal/Prim (cây khung nhỏ nhất), Hopcroft-Karp (ghép cặp).

- [x] Viết 3 thuật toán dưới dạng generator *(`src/algorithms/`)*: Dijkstra (hàng đợi ưu tiên, dừng sớm khi có đích), Edmonds-Karp (bỏ Dinic cho gọn, kèm lát cắt hẹp nhất), Tarjan (SCC cho đồ thị có hướng, cầu và khớp cho vô hướng). Tarjan dùng ngăn xếp tường minh nên chuỗi 200 đỉnh không tràn call stack. Mỗi thuật toán có mã giả tiếng Việt, trace ghi số dòng đang chạy.
- [x] Form tham số sinh tự động từ schema trong `registry.ts`; chọn đỉnh bằng dropdown **hoặc bấm thẳng lên canvas** (Esc để hủy). Đỉnh đang làm tham số có nhãn nhỏ trên canvas ("nguồn", "s", "t").
- [x] Kiểm tra điều kiện trước khi chạy bằng `validateForAlgorithm` của chặng 1; nút chạy bị khóa khi còn lỗi. Kết quả cũ được đánh dấu khi đồ thị hoặc tham số đổi.
- [x] Unit test đối chiếu kết quả với lời giải đúng trên 25 đồ thị sinh ngẫu nhiên cho mỗi thuật toán (Bellman-Ford, lát cắt vét cạn, bao đóng bắc cầu, thử bỏ từng cạnh/đỉnh), cùng các trường hợp biên: đồ thị rỗng, một đỉnh, không liên thông, `s = t`, cạnh song song, khuyên.
- [x] Lazy load từng thuật toán (`bundle-dynamic-imports`): build ra 3 chunk riêng `dijkstra`, `maxFlow`, `tarjan`, chỉ tải khi bấm chạy.

> Kết quả: 328 test. `replay.ts` dựng lại trạng thái từ trace; test kiểm tra phát lại hết trace cho đúng kết quả cuối. Kết quả hiện dạng bảng ở cột phải; hoạt ảnh từng bước để chặng 7.

**Xong khi:** cả 3 thuật toán qua toàn bộ test, trace phát lại cho ra đúng kết quả cuối cùng.

---

## Chặng 4 — Backend & cơ sở dữ liệu

**Mục tiêu:** có backend thật để học cách nối server với cơ sở dữ liệu và cách làm cache, theo góp ý của thầy. Frontend vẫn chạy một mình được khi không có server.

| API | Làm gì |
|---|---|
| `GET /api/health` | Server còn sống không, số đồ thị đã lưu, số kết quả trong cache |
| `POST /api/run` | Gửi đồ thị, thuật toán, tham số; server lấy từ cache nếu đã có, chưa có thì chạy rồi lưu lại |
| `POST /api/graphs` | Lưu đồ thị, trả về mã ngắn để chia sẻ (`?id=k3x9TqPz`) |
| `GET /api/graphs/:id` | Lấy lại đồ thị theo mã |

Cache hai tầng: (1) bộ nhớ trình duyệt, (2) bảng `results` trên server. Khóa cache là SHA-256 của đồ thị (bỏ tọa độ) + thuật toán + tham số, nên kéo đỉnh không làm mất cache.

- [x] `server/`: `node:http` + `node:sqlite`, không thêm thư viện. Server dùng lại `src/algorithms/` và parser JSON của `src/core/formats/`.
- [x] Kiểm tra mọi dữ liệu gửi lên: giới hạn 2 MB, đồ thị đi qua `parseJson`, tham số đi qua `validate` của từng thuật toán.
- [x] Frontend: chạy thuật toán qua server khi có, tự quay về chạy trong trình duyệt khi server tắt; nhãn cho biết kết quả lấy từ đâu và mất bao lâu.
- [x] Link chia sẻ ngắn khi có server, link nén `#g=...` khi không có.
- [x] Server phục vụ luôn bản build của frontend: `npm run build && npm start` là có cả app ở một địa chỉ.
- [x] Test cho từng API (chạy chung `npm test`).
- [x] Bỏ menu "Nhật ký" và `src/study/` (chỉ phục vụ nghiên cứu người dùng).
- [x] Dọn tiếp sau chặng 6: gỡ phần ghi sự kiện còn sót trong store (`report`, `onEvent`), hàm `diffGraphs` để chấm bài, `parseAuto` và `reverseEdge` không nơi nào dùng.

> Kết quả: 342 test (9 test API chạy server thật trên cổng ngẫu nhiên, 6 test cho cache và chế độ không có server). Thử trên Chromium: lần chạy đầu "Server vừa chạy, đã lưu cache · 22 ms", lần hai "Lấy từ cache trình duyệt · 1 ms"; link `?id=...` mở lại đúng đồ thị.

**Xong khi:** chạy cùng một thuật toán hai lần thì lần hai lấy từ cache; tắt server thì app vẫn chạy.

---

## Chặng 5 — Giao diện sản phẩm

**Mục tiêu:** giao diện trông như một sản phẩm thật, không còn giống đồ chơi. Dựa trên 10 nguyên tắc dễ dùng của Nielsen và skill `frontend-design`.

- [x] Giao diện sáng mặc định: nền trơn, một màu nhấn, chữ và khoảng cách theo thang đều. Lưới ô ly chỉ còn trên canvas, nơi nó giúp căn đỉnh.
- [x] Thanh trên cùng có logo, tên đồ thị đang mở, trạng thái server, các nút chính.
- [x] Trạng thái hệ thống luôn hiện rõ (nguyên tắc 1 của Nielsen): đang kết nối, server tắt, đang lưu, đã sao chép link.
- [x] Thông báo ngắn (toast) cho các thao tác lưu, chia sẻ, lỗi mạng.

- [x] Màn hình điện thoại (390px): không còn tràn ngang; huy hiệu server chỉ còn chấm màu, chữ vẫn đọc được bằng trình đọc màn hình.

> Kết quả: 343 test. Kế hoạch thiết kế bản 2 ghi trong `docs/design-plan.md`. Đã chụp kiểm tra trên Chromium ở 1440px (sáng, tối) và 390px, cả khi có và không có server; không có lỗi trong console.

**Xong khi:** mọi thao tác chính có phản hồi trên màn hình; ảnh chụp màn hình sáng/tối đều gọn gàng.

---

## Chặng 6 — Tài khoản và các trang

**Mục tiêu:** người dùng có tài khoản, lưu nhiều đồ thị thành các trang (giống Microsoft Whiteboard), bấm vào trang nào thì đồ thị của trang đó hiện ra, sửa xong tự lưu. Khách vẫn dùng như trước: một đồ thị lưu trên máy.

| API | Làm gì |
|---|---|
| `POST /api/auth/register`, `/login`, `/logout` | Tạo tài khoản, đăng nhập, đăng xuất (cookie phiên `HttpOnly; SameSite=Lax`) |
| `GET /api/auth/me` | Đang đăng nhập bằng tài khoản nào |
| `GET`, `POST /api/pages` | Danh sách trang của tôi, tạo trang mới |
| `GET`, `PUT`, `DELETE /api/pages/:id` | Mở, lưu (đồ thị và/hoặc tên), xóa; chỉ chủ trang làm được |

- [x] Bảng `users`, `sessions`, `pages` trong SQLite (`server/accounts.ts`). Mật khẩu băm bằng `scrypt` có sẵn trong `node:crypto`; CSDL chỉ lưu mã băm của token phiên.
- [x] Bảo mật: tên đăng nhập không phân biệt hoa thường, mật khẩu ít nhất 8 ký tự, khóa 15 phút sau 10 lần đăng nhập sai, trang của người khác báo "không tìm thấy", mỗi tài khoản tối đa 200 trang.
- [x] Tự lưu: ngừng sửa 0,8 giây thì gửi `PUT`; chuyển trang, đăng xuất, đóng tab thì lưu nốt trước. Chuyển trang xóa lịch sử hoàn tác để Ctrl+Z không kéo đồ thị trang cũ sang trang mới.
- [x] Lần đầu đăng nhập, đồ thị đang vẽ trên máy trở thành trang đầu tiên. Mở link chia sẻ khi đã đăng nhập thì đồ thị thành một trang mới. Đăng xuất thì thay bằng đồ thị mẫu, không để lại đồ thị của tài khoản trên máy dùng chung.
- [x] Giao diện: cột "Trang" bên trái, tên trang sửa trực tiếp trên thanh trên kèm trạng thái "Đang lưu..." / "Đã lưu", hộp thoại đăng nhập và tạo tài khoản, menu tài khoản. Không có server (GitHub Pages) thì ẩn hết phần này.

Cố tình chưa làm: đăng nhập bằng Google, xác thực email, quên mật khẩu, nhiều người sửa cùng lúc.

> Kết quả: 356 test (6 test API tài khoản và trang chạy server thật, 6 test tự lưu và chuyển trang, 1 test dữ liệu gửi lên). Thử trên Chromium: tạo tài khoản, thêm trang, gõ đồ thị, đổi tên, chuyển trang, tải lại trang, đăng nhập từ trình duyệt thứ hai thấy đúng các trang, xóa trang, đăng xuất; không có lỗi trong console.

**Xong khi:** đăng nhập ở hai trình duyệt khác nhau thấy cùng các trang; tải lại trang không mất thay đổi.

---

## Chặng 7 — Trực quan hóa & trình phát

**Mục tiêu:** người xem hiểu thuật toán đang nghĩ gì ở từng bước. Mỗi thuật toán có một ẩn dụ hình ảnh riêng.

### Trình phát dùng chung

- [x] Thanh timeline: play/pause, bước tới, bước lùi, kéo để tua, chỉnh tốc độ 0.25×–4×.
- [x] Panel mã giả: dòng đang chạy được tô sáng, đồng bộ với sự kiện `line`.
- [x] Panel "đang xảy ra gì": một câu tiếng Việt cho mỗi bước, ví dụ "Cạnh B→E giảm khoảng cách của E từ 9 xuống 6".
- [x] Panel cấu trúc dữ liệu: hàng đợi ưu tiên, ngăn xếp, đồ thị dư (residual), tùy thuật toán.
- [x] Phím tắt: `Space` phát/dừng, `←` `→` lùi/tới một bước.
- [x] Tôn trọng `prefers-reduced-motion`: khi bật thì chuyển cảnh tức thì, không có hạt chuyển động.

### Hiển thị riêng cho từng thuật toán

**Dijkstra — "Sóng lan":**
- Từ đỉnh nguồn phát ra vòng sóng lan dần; đỉnh nào được chốt khoảng cách thì "đông cứng" lại và đổi màu theo một tông cam (gần nguồn thì đậm, xa thì nhạt).
- Mỗi lần relax cạnh, một chấm sáng chạy dọc cạnh; nếu khoảng cách giảm, nhãn số trên đỉnh lật như bảng giờ tàu.
- Kết thúc: đường ngắn nhất tới đích sáng lên và có hạt chạy dọc theo; các cạnh không thuộc cây đường đi mờ đi.
- Thêm: biểu đồ cột nhỏ so sánh khoảng cách các đỉnh.

**Max-flow — "Đường ống":**
- Mỗi cạnh vẽ như một ống, độ dày tỉ lệ với capacity, phần nước bên trong tỉ lệ với luồng hiện tại (ví dụ `3/5` thì đầy 60%).
- Mỗi đường tăng luồng (augmenting path) được tô sáng, rồi các hạt nước chảy từ `s` tới `t` dọc đường đó.
- Ống đầy (bão hòa) chuyển sang màu cảnh báo.
- Kết thúc: vẽ một đường cắt đi qua các cạnh của **lát cắt hẹp nhất**, chia đồ thị thành hai vùng S và T với hai màu nền, kèm chú thích "luồng cực đại = lát cắt hẹp nhất = X".
- Nút bật/tắt xem đồ thị dư (residual) với các cạnh ngược.

**Tarjan — "Ngăn xếp và tô màu thành phần":**
- Bên cạnh canvas có một cột ngăn xếp: đỉnh được đẩy vào thì trượt lên, lấy ra thì rơi xuống.
- Mỗi đỉnh hiển thị cặp `num / low`; khi `low` được cập nhật, có mũi tên cong chỉ về cạnh ngược gây ra cập nhật đó.
- Khi tìm thấy một SCC, các đỉnh của nó được tô cùng một màu, mỗi thành phần một màu (không dùng vùng bao vì vùng bao dễ trùm lên đỉnh của thành phần khác).
- Kết thúc: nút "Nén đồ thị" làm mỗi SCC co lại thành một đỉnh lớn, cho ra đồ thị nén dạng DAG.
- Chế độ vô hướng: cầu nhấp nháy rồi đứt đôi, khớp hiện viền đứt đoạn.

### Đã làm và chưa làm

- [x] Trình phát nằm ở `src/player/`: `steps.ts` chia trace thành bước (mỗi bước kết thúc ở một lời giải thích, kèm các sự kiện là hệ quả trực tiếp), `PlayerBar` dưới canvas. Mã giả và dữ liệu nằm trong các tab của cửa sổ thuật toán (`src/panel/AlgorithmTabs.tsx`). Cách tô canvas tính trong `src/viz/overlay.ts`, là hàm thuần nên test được.
- [x] Dijkstra: đỉnh chốt tô cam đậm tới cam nhạt theo khoảng cách, khoảng cách dưới đỉnh lật khi đổi, chấm sáng chạy dọc cạnh đang xét, cây đường đi tô cam, cuối cùng đường tới đích sáng lên và các cạnh khác mờ đi; biểu đồ cột khoảng cách trong tab "Mảng dist".
- [x] Luồng cực đại: ống dày theo khả năng, nước theo luồng, nhãn `luồng/khả năng`, ống đầy màu cam, hạt chạy dọc đường tăng luồng, cuối cùng tô vùng S/T và cạnh lát cắt đứt nét kèm chú thích.
- [x] Đồ thị dư: khung thứ hai cạnh canvas (xếp dưới khi màn hình hẹp), dùng chung vị trí đỉnh và mức phóng to, có nút ẩn/hiện. Mỗi lần tăng luồng gồm hai bước: BFS tìm được đường (chỉ tô đỉnh và cạnh trên đường đó), rồi tăng luồng.
- [x] Chú thích màu cho cả ba thuật toán, nằm trong thanh phát.
- [x] Tarjan: `num/low` dưới đỉnh, cột ngăn xếp có hiệu ứng trượt, mỗi thành phần một màu (tab "Thành phần" dùng cùng màu), cầu nhấp nháy đứt nét, khớp viền đứt.
- [x] Nút "Thuật toán" trên thanh trên mở bảng chọn; chọn xong thì cửa sổ của thuật toán hiện bên phải, kéo mép trái, mép dưới hoặc góc để đổi kích thước, đóng lại thì canvas rộng ra. Tab con theo thuật toán: Dijkstra có mảng dist, hàng đợi; luồng cực đại có luồng, đường tăng luồng; Tarjan có num và low, ngăn xếp, thành phần (hoặc cầu và khớp). Tab mã giả xem được trước khi chạy, mỗi dòng tối đa 40 ký tự nên không bị ngắt.
- [x] Nút "Nhập đồ thị" cạnh nút "Thuật toán" thay cho cột nhập cố định: chọn cách nhập thì cửa sổ mở bên trái canvas, cũng đổi được kích thước. Cột "Trang" thu gọn được bằng nút «.
- [x] Chuyển cảnh giao diện bằng CSS: bảng chọn trượt xuống và mờ dần, gạch chân trượt giữa các tab, cửa sổ và cột "Trang" trượt vào/ra (canvas giãn theo). Bật giảm chuyển động thì tắt hết.
- [x] Hoàn thiện giao diện: bộ icon riêng (`src/ui/Icon.tsx`), thanh công cụ chỉ còn icon kèm chú thích, cụm thu phóng ở góc trái dưới (canvas hẹp thì lên góc phải trên), màn hình chào với ba đồ thị mẫu khi canvas trống, hình minh họa trong hai bảng chọn, ảnh thu nhỏ và giờ sửa của từng trang (server tính từ đồ thị đã lưu), thanh trên chỉ hiện chữ trạng thái khi mất server.
- [x] Kéo đỉnh khi đang phát không làm đóng trình phát; sửa cấu trúc đồ thị, chạy lại hoặc đổi thuật toán thì đóng.
- [ ] Chưa làm: vòng sóng lan từ nguồn, mũi tên cong chỉ cạnh làm `low` giảm, nút "Nén đồ thị".

> Kết quả: 373 test (10 test chia bước, lớp phủ, đồ thị dư và trạng thái trình phát; 9 test nội dung cửa sổ thuật toán và giao diện trình phát). Thử trên Chromium cả ba thuật toán: tự phát, tua, phím mũi tên, bật giảm chuyển động thì không còn hạt chạy; không có lỗi trong console.

### Tính năng bổ sung (nếu còn thời gian)

- [ ] So sánh song song: chạy cùng thuật toán trên 2 đồ thị, hoặc 2 cách nhập cùng một đồ thị, đếm số bước.
- [ ] Xuất kết quả: ảnh PNG/SVG, GIF hoạt ảnh, file JSON kết quả.
- [ ] Chế độ đố vui: dừng ở một bước và hỏi "đỉnh nào sẽ được chốt tiếp theo?".

**Xong khi:** người chưa học thuật toán xem demo và giải thích lại được ý chính (thử với 2–3 bạn).

---

## Chặng 8 — Kiểm thử, hoàn thiện, triển khai

- [ ] E2E bằng Playwright theo skill `webapp-testing`:
  - Nhập đồ thị bằng từng phương thức → kiểm tra số đỉnh/cạnh.
  - Chạy từng thuật toán → kiểm tra kết quả cuối hiện đúng.
  - Chụp ảnh màn hình các trạng thái chính để làm tư liệu báo cáo.
- [ ] Hiệu năng: đồ thị 300 đỉnh vẫn kéo mượt; đo bằng React Profiler và đối chiếu các quy tắc `rerender-*`.
- [ ] Khả năng truy cập: có focus bàn phím, nhãn ARIA cho nút điều khiển, đủ độ tương phản; không dùng màu làm tín hiệu duy nhất (thêm nét đứt, ký hiệu).
- [ ] Responsive: trên điện thoại ít nhất phải xem được và chạy được thuật toán.
- [ ] GitHub Actions: lint → test → build → deploy GitHub Pages.
- [ ] Đưa backend lên một dịch vụ có ổ đĩa lâu dài (SQLite cần file không bị xóa khi khởi động lại), hoặc chạy trên laptop khi demo.
- [ ] Rà lại giao diện theo phần "Restraint and self-critique" của `frontend-design`.

**Xong khi:** CI xanh, link GitHub Pages hoạt động, không có lỗi trong console.

---

## Chặng 9 — Báo cáo & demo

- [ ] Báo cáo: đặt vấn đề → khảo sát → thiết kế (frontend, backend, cơ sở dữ liệu) → cài đặt → kiểm thử → kết luận và hướng phát triển.
- [ ] README có ảnh GIF demo, link web, hướng dẫn chạy local.
- [ ] Video demo 3–5 phút: nhập đồ thị bằng 2–3 cách, chạy cả 3 thuật toán, đăng nhập, lưu thành các trang, mở lại bằng link.
- [ ] Slide thuyết trình.
- [ ] Rà văn phong bằng skill `avoid-ai-writing`.

---

## Cấu trúc thư mục dự kiến

```
graph-input-lab/
├── .github/workflows/deploy.yml
├── docs/
│   ├── survey.md            # khảo sát công cụ có sẵn (chặng 0)
│   └── design-plan.md       # bảng màu, font, wireframe (chặng 0, cập nhật ở chặng 5)
├── server/                  # backend: API, SQLite, cache (chặng 4), tài khoản và trang (chặng 6)
├── src/
│   ├── core/                # model Graph, thao tác, undo/redo, kiểm tra hợp lệ
│   │   └── formats/         # parser/serializer cho từng định dạng
│   ├── store/               # store dùng chung
│   ├── input/               # canvas, text, matrix, adjacency, import, generator
│   ├── algorithms/          # dijkstra, maxflow, tarjan (generator + schema tham số)
│   ├── player/              # timeline, mã giả, panel giải thích
│   ├── viz/                 # renderer SVG + hiệu ứng riêng cho từng thuật toán
│   ├── api/                 # gọi backend, cache trong trình duyệt (chặng 4)
│   └── app/                 # layout, routing, theme
├── tests/
│   └── e2e/                 # Playwright (Python); unit test (Vitest) đặt cạnh file nguồn: *.test.ts

├── README.md
└── ROADMAP.md
```

## Quy ước làm việc với GitHub

- Nhánh `main` luôn chạy được; mỗi tính năng làm trên nhánh `feat/<tên>` rồi mở pull request.
- Commit theo Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`.
- Mỗi chặng là một milestone, mỗi checkbox là một issue. Đóng milestone khi đạt tiêu chí "Xong khi".
- Gắn tag `v0.<chặng>` khi xong mỗi chặng để dễ quay lại khi viết báo cáo.
