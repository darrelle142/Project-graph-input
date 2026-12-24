# Design plan

## Chủ đề, người dùng, nhiệm vụ chính

- **Chủ đề:** phòng thí nghiệm đồ thị cho sinh viên học cấu trúc dữ liệu và giải thuật.
- **Người dùng:** sinh viên năm 1–3, người tham gia buổi thử nghiệm của chặng 5, giảng viên chấm đồ án.
- **Nhiệm vụ chính:** nhập một đồ thị thật nhanh, rồi xem thuật toán chạy trên đó và hiểu nó làm gì.

## Hướng thẩm mỹ: "Vở ô ly và bút dạ quang"

Sinh viên học đồ thị bằng cách vẽ lên giấy ô ly rồi dùng bút dạ quang tô các đỉnh đã duyệt. App mượn đúng hình ảnh đó:

- Canvas là **giấy kẻ ô xanh nhạt**, đỉnh và cạnh vẽ bằng **nét chì than**.
- Trạng thái thuật toán là **màu bút dạ quang**: vàng (đang xét), hồng (phần tử hiện tại), xanh bạc hà (đã chốt). Bốn màu bút cũng đủ để phân biệt các SCC của Tarjan.
- Chế độ tối là **bảng đen phấn trắng**: cùng ẩn dụ "lớp học", không phải nền đen chung chung.

Điểm nhấn duy nhất là **canvas**. Các panel xung quanh giữ yên lặng: nền phẳng, chữ rõ, không đổ bóng, không gradient.

## Màu

| Tên | Sáng (giấy) | Tối (bảng đen) | Dùng cho |
|---|---|---|---|
| `paper` | `#F6F8FA` | `#1F2A26` | Nền canvas |
| `grid` | `#D9E4EE` | `#2C3B35` | Đường kẻ ô |
| `graphite` | `#2A2E35` | `#E9EDE6` | Chữ, đỉnh, cạnh |
| `ink` | `#2453C9` | `#8DB4FF` | Nút chính, link, focus |
| `hl-yellow` | `#FFD43B` | `#F5D547` | Đang xét / frontier |
| `hl-pink` | `#F0457A` | `#FF7AA2` | Phần tử hiện tại |
| `hl-mint` | `#1FAE8C` | `#4FD8B4` | Đã chốt / kết quả |

Màu không bao giờ là tín hiệu duy nhất: trạng thái luôn đi kèm ký hiệu (viền đứt, dấu ✓, số thứ tự).

## Chữ

- **Be Vietnam Pro**: toàn bộ giao diện. Được thiết kế cho tiếng Việt nên dấu không bị dính hay lệch dòng. Tiêu đề 600, chữ thường 400.
- **JetBrains Mono**: chỉ dùng trong ô nhập văn bản và ma trận kề, nơi các cột cần thẳng hàng. Không dùng cho nhãn trang trí.
- Thang chữ tỉ lệ 1.25: 13 / 16 / 20 / 25 px. Viết hoa kiểu câu, không viết hoa toàn bộ.

## Bố cục

```
┌───────────────────────────────────────────────────────────────┐
│ Graph Input Lab        6 đỉnh · 8 cạnh · có hướng     [☾]     │
├──────────────┬──────────────────────────────┬─────────────────┤
│ Nhập đồ thị  │                              │ Thuật toán      │
│ [Vẽ][Văn bản]│        giấy ô ly             │ ○ Dijkstra      │
│ [Ma trận]... │        (canvas)              │ ○ Luồng cực đại │
│              │                              │ ○ Tarjan        │
│ nội dung     │                              │ tham số         │
│ của tab      │                              │ [Chạy]          │
├──────────────┴──────────────────────────────┴─────────────────┤
│ ◀ ▶ ▮▮  ━━━━━━━●━━━━━━━━━━━  bước 12/40   "Đỉnh C được chốt"  │
└───────────────────────────────────────────────────────────────┘
```

- Căn trái mọi nội dung chữ. Panel trái 320px, panel phải 300px, canvas chiếm phần còn lại.
- Dưới 900px: canvas lên trên, hai panel thành hai tab bên dưới.
- Thanh timeline chỉ hiện khi đã chạy thuật toán.

## Nguyên tắc

1. Canvas là nhân vật chính; chỗ khác không tranh sự chú ý.
2. Chuyển động chỉ xuất hiện khi thuật toán chạy hoặc khi người dùng thao tác. Không có hiệu ứng lúc tải trang.
3. Lời trong app nói người dùng cần làm gì: "Bấm đúp vào giấy để thêm đỉnh", không phải "Chưa có dữ liệu".
4. Tôn trọng `prefers-reduced-motion` và `prefers-color-scheme`.

## Rà lại so với các lối mòn

- Ý đầu tiên là "bản vẽ kỹ thuật xanh dương" (blueprint). Bỏ vì quá quen với các web về kỹ thuật, và không gắn với trải nghiệm học tập.
- Nền giấy dùng trắng xanh lạnh `#F6F8FA`, không dùng màu kem ấm vốn là mặc định của nhiều trang do AI tạo.
- Không dùng thẻ bo góc có bóng cho panel; panel chỉ ngăn bằng một đường kẻ 1px màu `grid`, giống lề vở.
- Không dùng font mono cho nhãn nhỏ; mono chỉ có mặt ở nơi cần thẳng cột.

---

## Phiên bản 2 (chặng 5): giao diện sản phẩm

Góp ý ngày 24/12/2026: giao diện cũ trông như đồ chơi. Ẩn dụ "vở ô ly" phủ lên mọi thứ (nền kẻ ô, thẻ thuật toán tô dạ quang, nút "Bảng đen"), nên app giống bài tập hơn là công cụ. Bản 2 giữ bố cục 3 vùng và giữ màu dạ quang cho **trạng thái thuật toán trên canvas** (nơi màu có nghĩa), còn khung app thì chuyển sang kiểu trình soạn thảo chuyên nghiệp.

**Người dùng:** sinh viên và giảng viên dùng app như một công cụ: mở, nhập, chạy, gửi link cho người khác.

### Màu

| Tên | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `surface` | `#FFFFFF` | `#1B222C` | Thanh trên, hai panel |
| `paper` (canvas) | `#F3F5F8` | `#141A22` | Nền vùng vẽ |
| `canvas-grid` | `#DCE2EA` | `#26303C` | Chấm lưới trên canvas |
| `grid` (đường kẻ) | `#E1E6ED` | `#2B3441` | Viền, đường ngăn |
| `graphite` | `#1B2230` | `#E6EAF0` | Chữ chính, đỉnh, cạnh |
| `ink` | `#2453C9` | `#8DB4FF` | Màu nhấn duy nhất: nút chính, lựa chọn, focus |

Màu dạ quang (vàng, hồng, bạc hà) chỉ còn ở canvas và các chấm màu nhỏ đánh dấu thuật toán.

### Bố cục

```
┌──────────────────────────────────────────────────────────────────────┐
│ ◆ Graph Input Lab │ 5 đỉnh, 6 cạnh…      ● Server đang chạy [Chia sẻ] ☾ │
├────────────────┬───────────────────────────────────┬─────────────────┤
│ Nhập đồ thị    │ ┌ Chọn | Nối │ Sắp xếp  Vừa khung ┐ │ Thuật toán      │
│ [Có hướng ◯]   │ └────────────────────────────────┘ │ ● Dijkstra    ✓ │
│ ┌────┬────┬───┐│            canvas (lưới chấm)      │ ● Luồng cực đại │
│ │Vẽ  │Văn │Ma ││                                    │ ● Tarjan        │
│ ├────┼────┼───┤│                                    │ tham số         │
│ │DS  │Imp │Sinh││                                    │ [Chạy]          │
│ └────┴────┴───┘│                                    │ kết quả         │
└────────────────┴───────────────────────────────────┴─────────────────┘
                         [ thông báo ngắn (toast) ]
```

- Tab cách nhập: lưới 3 × 2 ô bằng nhau trong một khung nền xám (segmented control), không còn nút viên thuốc xuống dòng lộn xộn.
- Thanh công cụ canvas: một khối nổi duy nhất có bóng nhẹ, vì nó nằm đè lên canvas.
- Danh sách thuật toán: các dòng chọn một (radio) có chấm màu, không phải thẻ tô nền.

### Nguyên tắc (theo 10 nguyên tắc dễ dùng của Nielsen)

1. **Trạng thái hệ thống luôn hiện:** huy hiệu server, nhãn "lấy từ cache", toast khi lưu, chia sẻ, mở link.
2. **Nói ngôn ngữ người dùng:** "Chia sẻ", "Giao diện tối", không dùng ẩn dụ "Bảng đen", "Giấy trắng".
3. **Nhất quán:** một màu nhấn, hai mức bo góc (6px cho nút và ô nhập, 10px cho khối nổi), bóng chỉ dành cho thứ nổi trên canvas.
4. **Báo lỗi rõ và chỉ cách sửa:** link hỏng thì nói link hỏng; server tắt thì nói app vẫn chạy trên máy.

### Rà lại so với các lối mòn

- Ý đầu là kit thẻ SaaS (mọi thứ trong thẻ bo góc có bóng). Bỏ: panel vẫn chỉ ngăn bằng đường kẻ 1px, chỉ khối nổi trên canvas mới có bóng.
- Không dùng nền gần đen với một màu nhấn chói cho chế độ tối; chọn xanh đá phiến `#1B222C` với nhấn xanh dịu `#8DB4FF`, cùng họ với bản sáng.
- Không thêm nhãn viết hoa toàn bộ phía trên tiêu đề, không dùng font mono cho nhãn.
