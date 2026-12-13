# FUNLEARN · Nghiệm thu bản FL-20261213.1

Ngày 13/12/2026. Mã nguồn nền `87bb868`. Bản sửa chạy trên máy, chưa triển khai công khai. Kết quả dưới đây từ Chrome 158.0.8127.108 và Edge 159.0.4402.55 trên Windows, dùng Playwright chạy không giao diện, máy chủ HTTP tại đường dẫn con /Learnchill/, hồ sơ thử nghiệm riêng. Khung hình 1280 × 960 và 360 × 800 CSS px. Không dùng dữ liệu học sinh thật.

## Đối chiếu trước khi sửa

Trên Chrome với mã gốc ở máy, chọn Toán lớp 3 bài đầu, chọn A rồi C thì gợi ý hiện 773. Sang câu thứ hai nhập abc thì nhận phản hồi sai. Tải lại làm mất vị trí và giữ sao. Bài phân số lớp 5 có câu tính vận tốc. Phép nhân mở được báo cáo và công cụ quản trị. Khối chưa làm vẫn có danh sách kỹ năng được đánh dấu đạt.

Ba hiện tượng chưa tái hiện trên index.html của bản nền. Khi đổi 5 → 4, trang đã về danh sách lớp 4. Khi lần lượt nhận 0, 5, 10, 10 sao, tổng kết là +25. Khi mở báo cáo lớp 4 sau khi chỉ học lớp 3, số lượt là 0. Chưa xác định bản triển khai mà chuyên gia đã dùng. Đường dẫn nguyên mẫu trước đây dùng mã và dữ liệu độc lập. Bản này dùng chung một trang cho cả hai đường dẫn.

## Kết quả nghiệm thu

| Mã | Thao tác | Mong đợi | Kết quả thực tế trên cả hai trình duyệt | Trạng thái |
|---|---|---|---|---|
| TC01 | Đang làm Toán 5, bấm Khối 4 rồi mở bài đầu | Chỉ thấy học liệu lớp 4 | Phòng cũ đóng, danh sách lớp 4 hiện ra, bài mới có biểu thức 70 549, 0 lần thử | Đạt |
| TC02 | Đổi 3 → 4 → 5 | Không lẫn khối, môn, lượt | Nhãn và tiêu đề bài đúng lớp, lớp 5 mở câu về phân số | Đạt |
| TC03 | Xem bài phân số lớp 5 | Không có vận tốc | Câu 2 hỏi tử số, cả bài không có ô tô. Câu vận tốc nằm ở tuần 5 | Đạt |
| TC04 | Xem ghi nhớ Toán 3 tuần 1 | Không dùng lại phép tính | Ví dụ 256 + 317 = 573 | Đạt |
| TC05 | Để trống, nhập abc, 1 23, 0x7b, 1e2, 1,2,3 | Báo riêng trống và sai định dạng | Yêu cầu điền hoặc nhập số, vẫn 0 lần thử | Đạt |
| TC06 | Nhập 120 khi cần 123 | Ghi một lần sai | Lưu 1 lần thử, sau đó đúng nhận 5 sao | Đạt |
| TC07 | Chọn A rồi C ở câu trang trại | Chỉ gợi ý cách tính | Nhắc từ khóa và số nhớ, chưa hiện 773, tải lại vẫn ở tầng 2 | Đạt |
| TC08 | Chọn tiếp D | Mở lời giải và nút chuyển | Hiện B, 773 con gà và phép cộng từng hàng, nút tiếp theo hoạt động | Đạt |
| TC09 | Xem lời giải câu 1, đúng sau khi thử lại câu 2, đúng ngay câu 3 và 4 | 0 + 5 + 10 + 10 | Đúng 3/4, +25 sao, tổng 25. Luyện lại về 0, tổng vẫn 25 | Đạt |
| TC10 | Tải lại sau khi nhận sao, về trang chủ rồi mở cùng bài | Không thưởng trùng | Ô đã khóa, tổng vẫn 5. Tải lại tổng kết giữ +25 | Đạt |
| TC11 | Tải lại ở câu 2 sau một lần sai | Khôi phục đủ bài, câu, lượt, sao | Câu 2/4, 1 lần thử, giữ ô nhập. Lượt mới còn 10 sao, tổng 35 | Đạt |
| TC12 | Mở đường dẫn cũ, kiểm tra cổng và thử #modal-parent-portal | Không có quản trị | Mở trang học, không có hộp thoại quản trị, nhập tệp hay đặt lại | Đạt |
| TC13 | Mở Tiến trình khối 4 khi chỉ xem câu, chưa trả lời | Không có số liệu khối khác | Cả 15 bài ghi “Chưa có dữ liệu” | Đạt |
| TC14 | Chuyển về khối 3, xem bài đã làm và các môn chưa học | Chỉ thống kê mô tả | Bài đang học ghi đã làm 2/4, đúng 1. Không có kết luận thành thạo | Đạt |
| TC15 | Làm đủ bốn dạng, thử bỏ trống và ghép thiếu | Cảnh báo, chấm và chuyển đúng | Ghép thiếu có nhắc, giữ cặp qua tải lại, bốn dạng hoàn tất | Đạt |

[Trước khi đổi khối](screenshots/lop-5.png) · [Sau khi đổi](screenshots/lop-4.png) · [Gợi ý lần hai](screenshots/goi-y.png) · [Lời giải lần ba](screenshots/loi-giai.png) · [Tổng kết](screenshots/tong-ket.png) · [Khôi phục](screenshots/khoi-phuc.png) · [Ghép nối ở 360 px](screenshots/mobile.png)

## Thay đổi và phạm vi kiểm tra

- Trước đây dữ liệu lặp trong bài và ngân hàng, trường gợi ý chứa lời giải. Nay 44 bài dùng một ngân hàng 177 câu và hai trường riêng. Câu vận tốc được chuyển sang bài hình học và chuyển động đều. Bài này có 5 câu. Các bài khác có 4 câu.
- Sửa khóa chấm Toán 3 tuần 5 từ B sang A vì 5 nghìn, 4 trăm, 3 đơn vị là 5 403. Điều chỉnh bài ôn tiếng Việt 3, thay ví dụ trùng đề, sửa các mục lệch nội dung ở Toán 3, 4, 5, chính tả 4, viết hoa 5, mạo từ 4, 5 và các thì lớp 5. Câu viết hoa Đà Nẵng phân biệt hoa thường. Nên để nhóm chuyên môn duyệt lại các điều chỉnh này trước khi dùng làm minh chứng.
- Trước đây kiểm tra điền chỉ chặn ô trống. Nay phân biệt số, phân số, chữ. Đã thử mẫu số 0, khoảng trắng trong 17 / 5, tên riêng và tiếng Anh. Với dạng đúng/sai, sau một lựa chọn sai chỉ còn một phương án hợp lệ như thiết kế ban đầu.
- Trước đây bộ đếm sao của bài và vị trí câu chỉ ở bộ nhớ. Nay ghi các khoản thưởng cùng trạng thái câu. Tải lại hoặc mở bài dở sẽ tiếp tục. Chọn luyện lại bài đã hoàn thành bắt đầu lượt mới. Đổi khối lưu bài cũ rồi mở danh sách mới. Đã thử nhận nhầm tệp khối, nội dung cũ được ẩn và nút thử lại tải đúng.
- Tắt cổng phép nhân, nhập đề, đặt lại, báo cáo nâng cao và in báo cáo vì chưa có xác thực. Không nạp đề tự nhập cũ và không xóa dữ liệu đó. Thay danh sách kỹ năng mẫu bằng tiến trình lượt gần nhất từng bài.
- Kiểm tra tự động toàn bộ câu với khóa hiện có, phản hồi, thử lại, thưởng và cấu trúc học liệu. Đã kiểm tra huy hiệu, cỡ chữ lớn và giảm chuyển động. Chưa kiểm tra chất lượng giọng đọc, Safari hoặc điện thoại vật lý. Kiểm thử chấm theo khóa không thay thế thẩm định sư phạm.
- Tiến trình gắn với bộ nhớ của trình duyệt theo địa chỉ trang. Dùng một thẻ, một hồ sơ tại một thời điểm. Không có đồng bộ thiết bị, phân tách người học theo tên hoặc khôi phục các lượt cũ vốn chưa được lưu. Tổng sao và huy hiệu cũ được giữ. Chưa kiểm thử trên môi trường công khai.
