# 🚀 FUNLEARN - Học vui mỗi ngày

> **Nền tảng học liệu tương tác liên môn Toán – Tiếng Việt – Tiếng Anh dành cho học sinh Tiểu học Lớp 3, 4, 5 (Bám sát Chương trình GDPT 2018 - Bộ SGK Kết nối tri thức với cuộc sống).**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Grade](https://img.shields.io/badge/Ti%E1%BB%83u%20H%E1%BB%8Dc-L%E1%BB%9Bp%203%20%7C%204%20%7C%205-blue)](#)
[![Subjects](https://img.shields.io/badge/M%C3%B4n%20H%E1%BB%8Dc-To%C3%A1n%20%E2%80%A2%20Ti%E1%BA%BFng%20Vi%E1%BB%87t%20%E2%80%A2%20Ti%E1%BA%BFng%20Anh-emerald)](#)
[![Architecture](https://img.shields.io/badge/Ki%E1%BA%BFn%20Tr%C3%BAc-Pure%20ES6%20Modules%20%2B%20Static%20JSON-orange)](#)


---

## 🌟 1. Giới thiệu tổng quan & Chuẩn Sư Phạm

**FUNLEARN** là nền tảng học liệu số tương tác cao, được thiết kế tối ưu cho tâm lý học tập và nhận thức trực quan của học sinh Tiểu học Việt Nam. Nền tảng tuân thủ nghiêm ngặt các nguyên lý EdTech hiện đại:

1. **Nguyên lý Mayer & Fiorella (Giảm tải nhận thức ngoại lai):**
   - Không chứa bất kỳ hiệu ứng chuyển động lặp vô hạn hay nhấp nháy nào xung quanh vùng đề bài trong lúc học sinh đang đọc.
   - Nhân vật đại diện Chú cú SVG (`mascot-owl`) tự động dừng mọi chuyển động (`animation: none !important`) khi học sinh bước vào **Phòng Luyện Tập**.
2. **Nguyên lý Nielsen Heuristics (Phản hồi & Không Soft-lock):**
   - Trạng thái hệ thống luôn hiển thị rõ ràng (khối lớp đang chọn, thanh tiến độ `Câu X / Y`, số sao tích lũy và chuỗi ngày chuyên cần).
   - Cơ chế thoát an toàn về trang chủ ở mọi màn hình.
   - **Quy trình phản hồi 3 tầng chống kẹt bài:**
     - *Sai lần 1:* Làm mờ đáp án sai, động viên nhẹ nhàng để học sinh tự chọn lại.
     - *Sai lần 2:* Mở khung **💡 Gợi ý & Định hướng phương pháp**, mascot nghiêng đầu bật đèn.
     - *Sai từ lần 3:* Mở hướng dẫn giải từng bước và tự động mở khóa nút **CÂU TIẾP THEO** để học sinh không bao giờ bị kẹt vĩnh viễn ở câu khó.
3. **Tùy chọn trợ năng:**
   - Thanh công cụ trợ năng:
     - 🔊 **Text-to-Speech (TTS):** Đọc to đề bài với giọng đọc tự nhiên (tự chuyển `vi-VN` cho Toán/Tiếng Việt và `en-US` cho Tiếng Anh).
     - 🔍 **Cỡ chữ lớn (+15%):** Hỗ trợ học sinh khiếm thị nhẹ hoặc học trên màn hình nhỏ.
     - ⚡ **Giảm chuyển động (Reduced Motion):** Vô hiệu hóa hiệu ứng chuyển động cho học sinh nhạy cảm với tiền đình hoặc tôn trọng thiết lập của hệ điều hành.

---

## 💻 2. Cấu trúc thư mục mã nguồn

Dự án được tái cấu trúc sạch sẽ theo mô hình **Pure Static Web** (ES6 Modules, không cần cài đặt React, Vue, Next.js hay Webpack; chạy ngay lập tức trên GitHub Pages hoặc bất kỳ máy chủ tĩnh nào):

```text
FUNLEARN/
├── index.html                     # Khung ứng dụng SPA chuẩn ngữ nghĩa HTML5
├── assets/
│   └── css/
│       └── clay-motion.css        # Hệ thống nút 3D Claymorphism, 60fps GPU animation, dây nối Bezier
├── data/
│   ├── grade3.json                # Dữ liệu 14 bài học Lớp 3 (Toán, Tiếng Việt, Tiếng Anh)
│   ├── grade4.json                # Dữ liệu 15 bài học Lớp 4
│   └── grade5.json                # Dữ liệu 15 bài học Lớp 5
├── js/
│   ├── store.js                   # Quản lý trạng thái tập trung (Single Source of Truth), localStorage & cache JSON
│   ├── quizEngine.js              # Chấm điểm 4 dạng bài, chuẩn hóa input & cơ chế phản hồi sư phạm 3 tầng
│   ├── renderer.js                # Render DOM an toàn (không innerHTML thô), Mascot SVG 3 mood, Canvas Confetti & Tiến trình
│   └── main.js                    # Khởi tạo ứng dụng, điều hướng và khôi phục bài học
└── README.md                      # Hướng dẫn kỹ thuật và hướng dẫn biên dịch Tailwind tĩnh
```

---

## 3. Bản dành cho học sinh

Bản FL-20261213.5 sử dụng `index.html`. Đường dẫn cũ `prototype_math_and_learn.html` chuyển đến đây. Hai tệp cũ `app.js` và `style.css` không được tải. Bản học sinh không mở cổng phụ huynh, nhập đề, đặt lại dữ liệu hoặc báo cáo nâng cao.

- Mỗi lần mở hoặc tải lại trang, học sinh nhập họ và tên ở trang Start, chọn khối và bắt đầu với 0 sao. Nút Đổi người học đưa về Start. Chỉ trả lời đúng mới cộng sao. Mở lại bài dở giữ các câu đã làm nhưng không cộng lại sao.
- Tiến trình lưu theo họ tên trong trình duyệt bằng khóa SHA-256 trên HTTPS hoặc localhost. Hai học sinh nhập cùng họ tên sẽ dùng chung tiến trình trên cùng trình duyệt. Đây không phải cơ chế xác thực. Bản cũ có họ tên trùng sẽ được đọc khi chưa có hồ sơ mới. Dữ liệu cũ không có tên vẫn được giữ riêng.
- Mỗi môn ở từng khối mở từ bài đầu tiên. Hoàn thành câu cuối và xác nhận kết thúc bài để mở thêm đúng một bài. Luyện lại không khóa các bài đã mở. Luyện tập gợi ý bài chưa hoàn thành đầu tiên. Khi đã hoàn thành cả môn, em có thể ôn lại từ đầu.
- Chỉ các bài hoàn thành liên tiếp từ đầu được tính vào thứ tự mở khóa. Bài từng làm vượt thứ tự cần hoàn thành lại khi đến lượt.
- Mỗi bài giữ lượt gần nhất trong trình duyệt. Đổi khối trong phòng bài tập hoặc phần ghi nhớ sẽ tìm bài cùng môn theo `topicId` và `relatedTopics`. Nếu có nhiều bài phù hợp đã mở, ưu tiên lượt dở gần nhất. Khi không có bài phù hợp đã mở, trang mở danh sách của đúng môn. Nếu tải lỗi, giữ lớp hiện tại để em thử lại.
- Phần bài tập Tiếng Anh dùng tiếng Anh từ đề bài đến phản hồi và lời giải. Thanh điều hướng chung dùng tiếng Việt.
- Đúng ngay lần đầu nhận 10 sao, đúng sau khi thử lại nhận 5 sao, xem lời giải sau ba lần sai nhận 0 sao. Dữ liệu trống hoặc sai định dạng không tính lượt.
- Luyện lại sau khi hoàn thành bắt đầu lượt mới từ 0 sao. Tổng sao trong lần truy cập hiện tại vẫn giữ. Huy hiệu Ngôi Sao tính theo lần truy cập, các huy hiệu về tiến trình vẫn theo hồ sơ.
- Dữ liệu chỉ có trên cùng trình duyệt, thiết bị và địa chỉ trang. Không có đồng bộ tài khoản. Nên dùng một thẻ trình duyệt cho mỗi phiên.

## 4. Chạy và kiểm thử

Dùng Node.js 22 trở lên, chạy `node preview.cjs` rồi mở [FUNLEARN trên máy](http://127.0.0.1:4173/). CSS đã biên dịch sẵn. Xem [báo cáo kiểm thử](qa/NGHIEM_THU.md).

```bash
node check_lessons.js
node verify_subjects.js
```

Để tái tạo CSS, cài các gói trong package.json rồi chạy `node build_css.js`. Để chạy kiểm thử giao diện, cài Playwright vào môi trường kiểm thử cùng Chrome hoặc Edge rồi chạy `node tests/browser.cjs`. Đặt biến môi trường `BROWSER_CHANNEL=msedge` để dùng Edge và `EVIDENCE` là thư mục nhận ảnh nếu cần.

### Kiểm tra trước khi xuất bản

1. Kiểm tra khối, môn, tiêu đề, thẻ ghi nhớ và mục tiêu từng câu. Học liệu chỉ lấy từ `questionBank[lesson.id]`. Mỗi câu dùng đúng `skillTag` của bài.
2. Tự giải từng câu, kiểm tra phương án, cặp ghép, đơn vị và lời giải. Ví dụ minh họa dùng dữ kiện khác. Trường `hint` hướng dẫn phương pháp, `solution` giải thích kết quả. Đặt `caseSensitive` khi mục tiêu là viết hoa.
3. Tăng `version` của tệp khối nếu thay đổi thứ tự, đáp án hoặc nội dung làm mất tính tương thích của lượt đang lưu. Khi đó cần bắt đầu lại các bài của khối, tổng sao vẫn giữ.
4. Chạy các lệnh kiểm tra, gồm cả `node tests/layout.cjs` cho bố cục trên bốn kích thước màn hình. Kiểm tra tự động bắt lỗi cấu trúc và một số trường hợp lộ đáp án. Người biên tập vẫn cần duyệt ngữ nghĩa.

---

## 🚀 5. Triển khai lên GitHub Pages

Kho này xuất bản [FUNLEARN](https://namnguyen2107n.github.io/FUNLEARN/) từ thư mục gốc của nhánh `master`. Đẩy riêng `main` sẽ không cập nhật trang học.

1. Trên `main`, cập nhật mã phiên bản ở chân trang, các đường dẫn CSS, JS trong `index.html` và kiểm tra phiên bản trong `tests/browser.cjs`. Chạy kiểm thử rồi commit.
2. Chạy `push_to_github.bat` trên Windows hoặc `git push --atomic origin main:main main:master`. Git sẽ dừng nếu một nhánh có thay đổi chưa tích hợp.
3. Chờ đợt triển khai GitHub Pages hoàn tất. Chạy `node tests/browser.cjs --pages` để kiểm tra đường dẫn công khai và các luồng học trên phiên trình duyệt riêng.

---

## 📄 Bản quyền & Đóng góp

- **Dự án:** FUNLEARN - Học vui mỗi ngày
- **Chương trình giáo dục:** Bám sát SGK Kết nối tri thức với cuộc sống (Bộ Giáo Dục & Đào Tạo Việt Nam)
- **Bản quyền:** Mã nguồn mở theo giấy phép MIT.
