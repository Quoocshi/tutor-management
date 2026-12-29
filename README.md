# Quản lý gia sư: bản demo web mobile

Ứng dụng cho hai vai trò, Phụ huynh và Giáo viên, chạy hoàn toàn trên trình duyệt. Không có backend, dữ liệu lưu ở `localStorage`.

Công nghệ: React, Vite, TypeScript, Tailwind CSS, React Router (HashRouter), Vitest.

## Chạy trên máy

Cần Node.js 22 trở lên.

```bash
npm install
npm run dev        # mở http://localhost:5173
npm test           # unit test quy tắc nghiệp vụ
npm run build      # kiểm tra kiểu và đóng gói vào dist/
npm run preview    # xem thử bản đóng gói
```

Mở bằng điện thoại cùng mạng Wi-Fi: chạy `npm run dev -- --host` rồi vào địa chỉ "Network" hiện ra.

## Đưa lên Vercel

Cách 1, dòng lệnh (chạy trong thư mục dự án, đăng nhập khi được hỏi):

```bash
npx vercel          # bản xem thử
npx vercel --prod   # bản chính thức
```

Cách 2, qua GitHub: đẩy mã nguồn lên một repository, vào vercel.com chọn **Add New > Project**, chọn repository rồi **Deploy**.

Vercel tự nhận ra Vite (build `npm run build`, thư mục `dist`). Ứng dụng dùng HashRouter nên không cần cấu hình chuyển hướng.

## Đưa lên Render

Render lấy mã nguồn từ GitHub, GitLab hoặc Bitbucket. File `render.yaml` đã khai báo sẵn trang tĩnh.

1. Đẩy mã nguồn lên một repository.
2. Vào dashboard.render.com, chọn **New > Blueprint**, chọn repository đó rồi xác nhận tạo.

Từ đó mỗi lần đẩy mã mới lên nhánh chính, Render tự build và cập nhật trang.

## Mã đăng nhập demo

| Vai trò | Mã |
|---|---|
| Giáo viên (Cô Nguyễn Thu Hà) | PIN `2468` |
| Phụ huynh của Nguyễn Minh Anh, Lớp 8, Toán | `111111` |
| Phụ huynh của Trần Gia Bảo, Lớp 5, Tiếng Việt | `222222` |
| Phụ huynh của Lê Khánh Linh, Lớp 9, Tiếng Anh | `333333` |
| Phụ huynh của Phạm Tuấn Kiệt, Lớp 11, Vật lý | `444444` |

Mã cũng hiện sẵn trên màn hình đăng nhập. Nút **Khôi phục dữ liệu demo** nằm cuối màn hình đó. Mọi tên và thông tin đều hư cấu.

## Cần biết trước khi demo

- **Hai điện thoại khác nhau không thấy dữ liệu của nhau**, vì chưa có máy chủ. Để thấy hai vai trò đồng bộ, mở hai tab trong **cùng một trình duyệt**: một tab giáo viên, một tab phụ huynh. Hoặc đăng xuất rồi đổi vai trong cùng một tab.
- Không dùng tab ẩn danh cho một trong hai vai, vì tab ẩn danh có kho dữ liệu riêng.
- Việc chặn quyền chạy ở trình duyệt, đủ cho demo nhưng không phải bảo mật thật. Người rành kỹ thuật vẫn đọc được `localStorage`. Bản vận hành phải kiểm tra quyền ở máy chủ. Vì vậy đừng nhập thông tin thật của học sinh vào bản demo.

## Cấu trúc mã nguồn

```
src/domain/   Quy tắc nghiệp vụ, hàm thuần, không phụ thuộc giao diện
  types.ts      mô hình dữ liệu
  fees.ts       tính học phí, trạng thái kỳ
  schedule.ts   chống trùng giờ, sinh buổi học, giờ trống
  requests.ts   đổi lịch và học bù
  actions.ts    các thao tác còn lại, có kiểm tra quyền
  seed.ts       dữ liệu mẫu theo ngày hiện tại
src/data/     Lớp truy cập dữ liệu
  repository.ts nơi duy nhất chạm vào localStorage
  store.ts      trạng thái, phiên đăng nhập, chạy thao tác
  parentView.ts phần dữ liệu phụ huynh được phép thấy
src/pages/    Màn hình: parent, teacher, shared
src/ui/       Thành phần giao diện dùng chung
```

### Thay bằng API thật

1. `parentView.ts` đang là hình dạng dữ liệu mà API phụ huynh cần trả về. Máy chủ phải tự lọc theo tài khoản.
2. Các hàm trong `src/domain` không phụ thuộc trình duyệt nên có thể chuyển sang máy chủ Node.js và chạy trong transaction.
3. `repository.ts` và `mutate()` trong `store.ts` đang chạy đồng bộ. Khi gọi API cần chuyển sang bất đồng bộ và thêm trạng thái đang tải ở các biểu mẫu.

## Giả định đã chọn khi tài liệu chưa nói rõ

**Học phí**
- Chỉ thanh toán được kỳ đã kết thúc. Tháng hiện tại hiện số tạm tính, vì xác nhận sớm sẽ khóa các buổi còn lại trong tháng.
- Kỳ đã qua mà không có ca nào hiện "Không phát sinh".
- Giáo viên có thể xác nhận nhận tiền dù phụ huynh chưa bấm báo (ví dụ đưa tiền mặt), và có thể bấm "Chưa nhận được" kèm lời nhắn. Khi đó kỳ trở về "Đến hạn" hoặc "Quá hạn".
- Số tiền nhận khác học phí thì bắt buộc ghi chú, và kỳ vẫn tính là đã thanh toán. Chưa có thu nhiều lần cho một kỳ.
- Đã xác nhận nhận tiền thì không hoàn tác được trong bản demo.
- Đơn giá mới không được áp dụng lùi vào kỳ đã thanh toán.

**Lịch**
- Giờ dạy từ 07:00 đến 22:00. Hai ca sát giờ nhau không tính là trùng.
- Buổi ở ngày tương lai chưa thể đánh dấu "Đã dạy", nhưng có thể báo "Nghỉ" trước.
- Buổi "Nghỉ" trả lại khung giờ. Nếu giờ đó đã xếp ca khác thì không chuyển ngược buổi nghỉ về "Chưa dạy" hoặc "Đã dạy" được.
- Giáo viên sửa trực tiếp lịch cố định ở trang học sinh, không cần phụ huynh đồng ý, và phụ huynh nhận thông báo. Quy trình thống nhất hai bên áp dụng cho yêu cầu đổi lịch của phụ huynh và cho học bù.
- Lịch cố định mới áp dụng sớm nhất từ ngày mai. Yêu cầu của phụ huynh mặc định từ Thứ 2 tuần sau.
- Mỗi học sinh chỉ có một yêu cầu đổi lịch đang chờ. Lịch đang có yêu cầu chờ thì chưa sửa hay xóa được.
- Yêu cầu bị từ chối vẫn mở lại được: bên bị từ chối bấm "Đề xuất giờ khác".
- Buổi học được sinh sẵn 12 tuần tới và tự nối dài mỗi ngày.

**Khác**
- Không xóa hẳn học sinh mà chuyển "Ngừng học" để giữ lịch sử và học phí.
- Mỗi tab một phiên đăng nhập, tải lại trang vẫn còn, đóng tab thì phải nhập lại mã. Giáo viên đổi mã xác minh thì phiên cũ của phụ huynh hết hiệu lực ngay.
- Nếu chưa ai thao tác, dữ liệu mẫu tự làm mới khi sang ngày khác. Đã thao tác thì giữ nguyên cho đến khi bấm khôi phục.
- Dữ liệu mẫu có thêm một tháng cũ hơn (đã thanh toán) để phần "Các kỳ khác" có nội dung.

Kịch bản trình bày: xem [KICH_BAN_DEMO.md](KICH_BAN_DEMO.md).
