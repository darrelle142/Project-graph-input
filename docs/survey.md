# Khảo sát công cụ có sẵn

> Bản nháp từ hiểu biết ban đầu. Mỗi dòng cần **tự dùng thử để xác nhận** và bổ sung ảnh chụp màn hình trước khi đưa vào báo cáo. Đánh dấu ✅ khi đã kiểm tra.

| Công cụ | Cách nhập hỗ trợ | Thuật toán / hiển thị | Điểm mạnh | Điểm khó chịu | Đã kiểm tra |
|---|---|---|---|---|---|
| VisuAlgo (visualgo.net) | Vẽ trên canvas, chọn đồ thị mẫu | Hoạt ảnh từng bước kèm mã giả cho nhiều thuật toán | Giải thích từng bước rất rõ, có mã giả | Nhập đồ thị lớn bằng tay chậm | ☐ |
| Graph Online (graphonline.top) | Vẽ trên canvas, ma trận kề, ma trận liên thuộc | Tìm đường, luồng, và nhiều thuật toán khác; tô kết quả | Nhiều thuật toán, có nhập bằng ma trận | Ít hoạt ảnh từng bước | ☐ |
| CS Academy Graph Editor | Ô văn bản danh sách cạnh, hình vẽ cập nhật ngay; kéo đỉnh | Chỉ vẽ, không chạy thuật toán | Nhập văn bản cực nhanh, hợp định dạng thi lập trình | Không có thuật toán | ☐ |
| Graphviz Online | Ngôn ngữ DOT | Tự bố trí đồ thị | Bố cục tự động đẹp, DOT phổ biến | Phải học cú pháp, không sửa trực tiếp trên hình | ☐ |
| draw.io | Kéo thả hình | Không | Tự do trình bày | Không hiểu khái niệm đồ thị, không xuất được dữ liệu cạnh | ☐ |

## Câu hỏi khi dùng thử mỗi công cụ

1. Nhập đồ thị mẫu 6 đỉnh, 8 cạnh hết bao lâu?
2. Sửa trọng số một cạnh mất mấy thao tác?
3. Gõ sai thì công cụ báo lỗi thế nào?
4. Có xuất/nhập được dữ liệu sang công cụ khác không?
5. Có undo không?

## Rút ra cho Graph Input Lab

- Ghép điểm mạnh của CS Academy (văn bản cập nhật hình ngay) với VisuAlgo (hoạt ảnh từng bước có mã giả).
- Cho phép sửa ở bất kỳ cách nhập nào, các cách khác đồng bộ theo: chưa thấy công cụ nào trong bảng làm đủ.
- Báo lỗi nhập theo dòng và có gợi ý sửa.
