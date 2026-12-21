# PLAN · Đăng tải tài liệu & video cho khách hàng (API public)

Cập nhật: 19/12/2026 · Backend: `social-media` (phần `/v1/public`) · Khách hàng đầu tiên: `kho-tai-lieu-static` · Kho file: Backblaze B2

## Cách dùng file này

1. Mở AI (Claude Code) ở thư mục `D:\INFORMATION\Projects\test`, nơi chứa cả `social-media/` và `kho-tai-lieu-static/`.
2. Làm lần lượt theo bảng **Tiến độ**. Mỗi bước: copy nguyên khối prompt → dán cho AI. AI làm xong thì tự chạy phần **Tự kiểm tra**, tích ô tiến độ, commit và push. Bạn chỉ cần mở trình duyệt xem thử ở các bước giao diện (FE).
3. Nên mở cuộc trò chuyện mới cho mỗi bước. Prompt nào cũng bảo AI đọc mục 1 và 3 của file này, nên AI vẫn đủ bối cảnh.
4. Muốn đổi thiết kế (tên trường, giới hạn, endpoint...), sửa mục 3 trước rồi mới prompt tiếp, để các bước sau làm theo bản mới.
5. Commit trong `social-media` sẽ chạy hook pre-commit (kiểm tra kiểu, build `dist/`) nên hơi lâu, đó là bình thường.
6. Muốn tự chạy lại các lệnh **Tự kiểm tra** trên Windows thì dùng terminal **Git Bash**, không dùng PowerShell (xem 0.5). Không bắt buộc.

## Tiến độ

- [x] **Bước 0** · Chuẩn bị *(xem mục 4)*. Xong ngày 19/12:
  - [x] Bucket B2 `kho-tai-lieu-static` và application key; 5 biến `PUBLIC_STORAGE_*` trong `.env` máy này và trong `.env.example`
  - [x] Nhánh `feature/public-upload` trên GitHub ở cả 2 repo (máy này: `social-media` đã chuyển sang nhánh)
  - [x] Bucket đang Private (BE-1 kiểm tra 19/12: đọc không kèm key → 401); CORS đã đặt bằng key trong `.env`
  - [x] Caps & Alerts: cap $0 cho cả 4 mục, bật email cảnh báo (19/12). Lifecycle trên web B2: tùy chọn (0.1 bước 4)
  - [x] MongoDB chạy, thấy `Connect success.` (0.2, thấy lúc chạy thử BE-1 ngày 19/12)
  - [x] 5 biến `PUBLIC_STORAGE_*` trên Vercel (0.3; kiểu Config vì Vercel không cho Secret với tiền tố `PUBLIC_`)
  - `kho-tai-lieu-static` chuyển sang nhánh (0.4): AI làm ở FE-1. Không cần cài `jq` hay chuẩn bị `test.pdf`, `test.mp4`: AI tự chạy phần Tự kiểm tra
- [x] **BE-1** · Nền móng: cấu hình, nhận diện app, chờ DB, kết nối kho B2, đặt CORS, kiểm chứng B2
- [x] **BE-2** · Xin URL tải lên, hủy tệp, xem dung lượng đã dùng
- [x] **BE-3** · Tạo bài đăng *(19/12, chạy thử thật trên B2 + Atlas: đạt hết. `toListItem(post)` không cần viewer; BE-5 dùng lại `postValidate.parsePostInfo(body, kind, partial)` để sửa bài)*
- [x] **BE-4** · Danh sách và chi tiết *(19/12, chạy thử thật: đạt hết. `grade`, `docType` cũng nhận nhiều giá trị; BE-5 dùng lại `postService.findVisible(app, id, viewer)` cho luật 404)*
- [x] **BE-5** · Sửa, xóa, đếm lượt xem và lượt tải *(19/12, chạy thử thật: đạt hết. `attachment` đếm từ 0. Tệp xóa lỗi trên kho: từ BE-6 được xóa lại sau, xem `cleanAfter` ở 3.3)*
- [x] **BE-6** · Viết tài liệu API, rà soát backend, deploy *(19/12: tài liệu, danh sách endpoint, rà soát + sửa 2 lỗi (hạn mức khi gửi cùng lúc, tệp xuất hiện lại khi PUT bằng URL cũ); chạy lại thử BE-3 → BE-5 đạt hết. Đã merge vào `main`, Vercel deploy bản thật. Sửa thêm: request đầu tiên sau khi Vercel khởi động lại bị 503 vì chưa kịp kết nối MongoDB → `requireDatabase` chờ tới 8 giây và chờ cả lần kết nối lại)*
- [x] **FE-1** · `api.js`: gửi tên app, hàm tải tệp có %, quay lại trang cũ sau đăng nhập *(20/12, chạy thử bằng Chrome thật: đạt hết, tải xuống ra đúng tên "Đề thi thử.pdf". `abort()` và lỗi tải lên tự gọi `cancelUpload`; `KTL.fileIcon(ext)` trả thẻ `<span class="file-icon ...">`)*
- [x] **FE-2** · Trang đăng: chọn loại, kéo thả, thanh %, hủy tệp *(20/12, chạy thử bằng Chrome thật: 62 mục đạt, gồm mạng chậm, mất mạng rồi bấm Thử lại, bấm X giữa chừng, đọc thời lượng video. `KTL.uploadState` = `{ kind, main, attachments, durationSec, config }`, mỗi tệp `{ file, purpose, status, key }`; `KTL.uploadIsBusy()`; form phát sự kiện `upload-change` mỗi khi tệp đổi trạng thái, FE-3 dùng để khóa / mở nút Đăng)*
- [x] **FE-3** · Trang đăng: thông tin, quyền xem, nút Đăng, "Bài đăng của tôi" *(20/12, chạy thử bằng Chrome thật: 58 mục đạt. Đã đăng tài liệu công khai, video kèm 2 PDF, bản nháp; thử mất mạng, tệp hết hạn (400), hết phiên (401). FE-2 chạy lại vẫn đạt 62 mục. Môn là bắt buộc nên ô Môn có dòng "Chọn môn"; dòng chữ cạnh nút Đăng cho biết còn thiếu gì. Chân trang dùng chung vẫn ghi "quản trị viên kiểm duyệt", để FE-7 sửa cùng các trang khác)*
- [x] **FE-4** · Kho tài liệu: lọc, tìm, sắp xếp, phân trang *(20/12, chạy thử bằng Chrome thật với 23 bài mẫu tạm, đã xóa sau khi thử: 53 mục đạt. Lọc môn + lớp, "song co" ra "Sóng cơ", tìm theo tên người đăng, 3 kiểu sắp xếp, F5 giữ bộ lọc, chip X / "Xóa tất cả", trang trống, lỗi mạng + "Thử lại", `?mine=1` có bài "Chỉ mình tôi" và video. Thêm ô Định dạng "Ảnh". Cột bộ lọc dài hơn màn hình nên cuộn bên trong, nút "Áp dụng bộ lọc" luôn ở đáy; bấm xong tự cuộn tới kết quả. Đầu trang vẫn hiện người dùng mẫu khi chưa đăng nhập (có sẵn ở mọi trang), để FE-7 xem cùng)*
- [x] **FE-5** · Chi tiết tài liệu: xem trước, tải xuống, sửa và xóa *(21/12, làm trên máy bị chặn mạng tới B2 / Atlas / Vercel nên chạy thử bằng Chrome thật với API giả lập đúng định dạng `/v1/public`: 102 mục đạt, gồm 404 / bài riêng tư của người khác / 503 + "Thử lại", PDF / DOCX / XLSX / PNG / định dạng lạ, tải xuống đúng tên "Đề thi thử.pdf", đếm lượt xem 1 lần mỗi phiên, không cho tải, chủ bài sửa (PATCH chỉ gửi trường đã đổi) và xóa, sao chép liên kết, điện thoại. **Còn phải thử trên bản thật:** PDF từ B2 hiện trong iframe, Office viewer mở DOCX thật. Bài video mở nhầm trang này thì tự chuyển sang `xem-bai-giang.html`. Trình duyệt không hiện PDF trong trang (`navigator.pdfViewerEnabled === false`, vd Chrome Android) thì mời "Mở trong tab mới" / tải xuống; Office: "Mở trong tab mới" dùng `view.aspx`. Hộp Sửa là popover `manual` (bấm ra ngoài không mất chữ, Esc / Hủy để đóng). Luật xem trước nằm trong `renderViewer()` của `assets/js/chi-tiet-tai-lieu.js`, FE-6 chép lại cho tài liệu kèm video)*
- [x] **FE-6** · Bài giảng video: danh sách, trình phát, nhớ phút đã xem *(21/12, cũng trên máy bị chặn mạng: Chrome thật + API giả lập phục vụ video WebM 20 giây có `Range`: 100 mục đạt, gồm lọc môn / tìm / sắp xếp / trang 2 / URL giữ bộ lọc / 503 + "Thử lại", "Tiếp tục xem", lưu mỗi 5 giây + khi tạm dừng, mở lại tua về chỗ cũ, xem quá 95% = xem xong, tua giữa video, link hết hạn (403) → lấy link mới 1 lần rồi tua về, cửa sổ tài liệu kèm (PDF / DOCX, chọn tệp, chỉ nạp khi mở), tải video và tài liệu kèm đúng tên, chủ bài sửa / xóa, điện thoại. FE-5 chạy lại vẫn đạt 102 mục. **Còn phải thử trên bản thật:** phát MP4 từ B2 và tua giữa video, PDF kèm trong cửa sổ nhỏ. Hộp Sửa / nút Xóa tách ra `assets/js/sua-bai.js` (`KTL.postEditor.setup`), dùng chung cho 2 trang. Tiến độ xem: `KTL.progress` trong `api.js` (get, save, remove, list, ratio, isWatched), thêm cờ `done` = từng xem quá 95%; MR-3 / MR-4 dùng lại. Xóa video thì xóa luôn tiến độ xem)*
- [x] **FE-7** · Hoàn thiện: README, rà soát, deploy *(21/12: đã merge `feature/public-upload` vào `main` của cả 2 repo (Vercel tự deploy). Phần code: README, menu "Đăng tài liệu mới" / "Bài đăng của tôi" ở 14 trang, nút "Đăng nhập" thay người dùng mẫu khi chưa đăng nhập hoặc vừa hết phiên (401), lỗi mạng luôn ra câu tiếng Việt (Safari báo "Load failed"), ô chọn tệp khai thêm MIME cho điện thoại, bỏ chữ "kiểm duyệt" ở chân trang / trang chủ / đăng nhập / giới thiệu, sửa trang chủ tràn ngang 27px trên điện thoại. Chạy lại bằng Chrome thật + API giả lập: FE-7 13 mục, FE-5 102 mục, FE-6 100 mục đều đạt. **Chưa làm (máy merge bị chặn mạng):** chạy toàn luồng trên `https://kho-tai-lieu-static.vercel.app`, gồm các mục "còn phải thử" của FE-5, FE-6 và chọn video trên iPhone (tệp `.mov` HEVC bị từ chối vì chỉ nhận mp4 / webm). Bản preview Vercel của nhánh không dùng được để thử: CORS của bucket và `PUBLIC_REDIRECT_ORIGINS` chỉ có tên miền chính và localhost)*
- Mở rộng, tùy chọn (làm sau FE-7, thứ tự nào cũng được):
  - [ ] **MR-1** · Ảnh bìa video tự động
  - [ ] **MR-2** · Video bằng link YouTube
  - [ ] **MR-3** · Trang chủ và bộ lọc dùng số liệu thật *(khối "Tiếp tục học" đã làm ở TD-5 của [PLAN-luu-tien-do-xem.md](PLAN-luu-tien-do-xem.md), theo tài khoản)*
  - [ ] **MR-4** · Trang cá nhân: quản lý bài đăng *(lịch sử xem đã làm ở TD-5 của [PLAN-luu-tien-do-xem.md](PLAN-luu-tien-do-xem.md), theo tài khoản)*
  - [x] **MR-5** · Bình luận, hỏi đáp *(đã thay bằng [PLAN-hoi-dap-theo-bai.md](PLAN-hoi-dap-theo-bai.md) — không làm riêng nữa)*
  - [ ] **MR-6** · Đánh giá sao
  - [ ] **MR-7** · Tự dọn tệp đã tải lên nhưng không đăng
  - [ ] **MR-8** · Tải video rất lớn theo từng phần

---

## 1. Những điều đã chốt

| Vấn đề | Cách làm |
|---|---|
| Dùng chung cơ sở dữ liệu | API public ghi vào **cùng MongoDB với social-media** (`DATABASE_URL`), trong 2 collection mới: `publicPosts` (bài đăng) và `publicUploads` (tệp đã tải lên). Không đọc, không ghi collection cũ của social-media. |
| Tách dữ liệu giữa các khách hàng | Mỗi frontend có một **tên app** dễ đọc, gửi trong header `X-App-Name`. Frontend hiện tại: `kho-tai-lieu-static`. Mỗi app chỉ thấy dữ liệu của mình. |
| Người đăng | Tài khoản Google đăng nhập qua API public (token đã có sẵn). Không dùng bảng `users` của social-media. |
| Nơi lưu file | Social-media **giữ Cloudinary**. File của khách hàng lưu ở **Backblaze B2**: bucket private `kho-tai-lieu-static`, gọi qua API chuẩn S3 (xem mục 2). Tài khoản B2 chưa thêm thẻ nên giới hạn dung lượng giữ trong mức miễn phí. |
| Cách tải lên | Trình duyệt **đẩy file thẳng lên kho** bằng URL đã ký sẵn (presigned URL). File không đi qua Vercel, vì Vercel mặc định chỉ nhận tối đa 4,5 MB mỗi request. |
| Duyệt bài | **Không có.** Bấm "Đăng" là hiện ngay; "Lưu nháp" = chỉ mình tôi thấy. |
| Ai được đăng | Mọi tài khoản Google đã đăng nhập. Muốn giới hạn thì khai `PUBLIC_UPLOAD_ALLOWED_EMAILS`. |
| Vị trí code backend | Chỉ thêm file trong các thư mục `public` (`routes/`, `controllers/`, `services/`, `validates/`, `middlewares/`). File buộc phải nằm ở thư mục dùng chung (`models/`, `interfaces/`, `enums/`, `helpers/`, `configs/`) thì đặt tên có tiền tố `public`, giống `utils/publicToken.util.ts` và `helpers/publicRedirect.helper.ts` hiện có. Không sửa code admin, client. |
| Giao diện | Nối `kho-tai-lieu-static` với API thật, giữ nguyên HTML/CSS đang có. Phần nào chưa có backend thì ẩn đi, không xóa. |

## 2. Nơi lưu file: Backblaze B2

Đã chọn **Backblaze B2** (đăng ký không cần thẻ). Bucket `kho-tai-lieu-static`, vùng `us-west-004`, private, dùng chung cho mọi app (key luôn bắt đầu bằng `<app>/`). Backend gọi B2 qua **API chuẩn S3** (`@aws-sdk/client-s3`).

| Backblaze B2 (số liệu tháng 12/2026) | |
|---|---|
| Lưu trữ | 10 GB đầu miễn phí, sau đó 6,95 USD/TB/tháng |
| Tải xuống, xem video | Miễn phí tới **3 lần dung lượng lưu trung bình trong tháng**, vượt thì 0,01 USD/GB. **Tài khoản này đặt cap $0 nên tối đa 1 GB mỗi ngày** |
| Lời gọi API | Tải lên, xóa: miễn phí. GET, HEAD (Class B) và liệt kê (Class C): mỗi loại 2.500 lượt/ngày với cap $0 |
| Cap $0 (đặt ngày 19/12) | Vượt mức nào thì B2 chặn thao tác đó tới hết ngày, không trừ tiền, có email cảnh báo ở 75% và 100% |
| Cỡ tối đa 1 lần PUT | 5 GB (tải theo từng phần thì tới 10 TB) |
| Không hỗ trợ | Tải lên bằng `POST` có policy (presigned POST), ACL, tag. Vì vậy dùng presigned **PUT** |
| CORS | Đặt được qua S3 API (`PutBucketCors`). Giao diện web chỉ có vài lựa chọn chia sẻ sẵn, không đủ cho trình duyệt tải lên |

Hệ quả cho thiết kế:

- Giới hạn mặc định ở mục 3.4 giữ **cả kho dưới 10 GB**.
- Với cap $0, cả kho chỉ được **1 GB tải xuống mỗi ngày**: cỡ 2 lượt xem trọn một video 500 MB, hoặc vài trăm lượt tải một PDF vài MB. Bài giảng dài, nhiều người xem nên dùng link YouTube (bước MR-2). Thêm thẻ và nâng cap thì mức tải xuống miễn phí tăng lên 3 lần dung lượng đang lưu mỗi tháng.
- Tài liệu GetObject của B2 **không liệt kê** tham số `response-content-disposition` (dùng để tải xuống đúng tên tệp gốc), nên BE-1 phải thử trên bucket thật; có phương án dự phòng ở mục 3.4.
- Code viết theo chuẩn S3: sau này đổi sang Cloudflare R2 (tải xuống miễn phí không giới hạn), AWS S3... chỉ cần đổi 5 biến `PUBLIC_STORAGE_*` và đặt lại CORS.

Nguồn: [B2 pricing](https://www.backblaze.com/cloud-storage/pricing), [B2 transaction pricing](https://www.backblaze.com/cloud-storage/transaction-pricing), [B2 caps & alerts](https://www.backblaze.com/docs/cloud-storage-data-caps-and-alerts), [B2 S3-compatible API](https://www.backblaze.com/docs/cloud-storage-s3-compatible-api), [B2 CORS rules](https://www.backblaze.com/docs/cloud-storage-cross-origin-resource-sharing-rules), [B2 S3 GetObject](https://www.backblaze.com/apidocs/s3-get-object), [Vercel payload limit](https://vercel.com/docs/errors/FUNCTION_PAYLOAD_TOO_LARGE).

---

## 3. Thiết kế chung (AI đọc mục này trước mỗi bước)

### 3.1 Luồng đăng một tệp

```
1. Trình duyệt → POST /v1/public/uploads/sign { purpose, fileName, size }
   Backend     → kiểm tra đăng nhập, định dạng, dung lượng, hạn mức; ghi publicUploads (pending)
               ← { key, uploadUrl, headers }
2. Trình duyệt → PUT uploadUrl: gửi thẳng tới kho B2, có thanh %
3. Trình duyệt → POST /v1/public/posts { title, ..., file: { key, name } }
   Backend     → HEAD key trên kho (có thật không, đúng cỡ không) → lưu publicPosts, đánh dấu tệp "used"
4. Trình duyệt → GET /v1/public/posts, GET /v1/public/posts/:id
   Backend     ← dữ liệu + URL xem / URL tải đã ký (có hạn)
5. Trình duyệt → <video src>, <iframe src>: lấy file thẳng từ kho
```

### 3.2 Nhận diện khách hàng (app)

- Mọi request tới `/v1/public/uploads/*` và `/v1/public/posts/*` gửi header `X-App-Name: kho-tai-lieu-static`.
- App hợp lệ: mặc định `kho-tai-lieu-static`; thêm app khác bằng biến `PUBLIC_APPS` (cách nhau dấu phẩy). Tên app chỉ gồm chữ thường, số, dấu gạch ngang, dài 3–50 ký tự.
- Thiếu hoặc sai → `400 Header 'X-App-Name' is missing or not allowed (see PUBLIC_APPS)`.
- Mọi bản ghi có trường `app`, mọi truy vấn lọc theo `app`, mọi key file bắt đầu bằng `<app>/`.

### 3.3 Dữ liệu MongoDB

**`publicUploads`**: mỗi tệp đã xin URL tải lên (model `models/publicUpload.model.ts`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `app` | string | |
| `ownerId` | string | `id` Google trong token public |
| `purpose` | `document` \| `video` \| `attachment` \| `thumbnail` | |
| `key` | string, unique | đường dẫn file trong kho |
| `name` | string | tên tệp gốc |
| `size` | number (byte) | lúc xin URL là số người dùng khai; lúc đăng bài cập nhật số thật |
| `mimeType`, `ext` | string | server tự quyết theo đuôi file |
| `status` | `pending` \| `used` \| `deleted` | `pending` = đã xin URL, chưa đăng bài |
| `postId` | string \| `null` | bài đăng đang dùng tệp |
| `cleanAfter` | date \| `null` | chỉ tệp `deleted`: mốc xóa lại tệp trên kho một lần nữa (xem "Xóa tệp" ở 3.4) |
| `createdAt`, `updatedAt` | date | `timestamps: true` |

Dung lượng đã dùng của một người = tổng `size` các tệp `pending` + `used` của người đó trong app.
Dung lượng đã dùng của cả kho = tổng `size` các tệp `pending` + `used` của **mọi app** (mọi app dùng chung một bucket). Thêm index `{ status: 1 }` cho phép cộng này.

**`publicPosts`**: bài đăng tài liệu hoặc video (model `models/publicPost.model.ts`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `app` | string | |
| `kind` | `document` \| `video` | |
| `title` | string, 1–200 ký tự | |
| `description` | string, ≤ 5000, mặc định `""` | |
| `subject` | `toan` `ly` `hoa` `sinh` `van` `anh` `su` `dia` `gdcd` `tin` `khac` | trùng tên class CSS `sub-*` của frontend |
| `grade` | `10` \| `11` \| `12` \| `null` | |
| `docType` | `de-thi` `chuyen-de` `ly-thuyet` `so-do-tu-duy` `khac` \| `null` | chỉ tài liệu |
| `hasAnswer` | boolean, mặc định `false` | "Có đáp án / lời giải" |
| `tags` | string[], ≤ 10 thẻ, mỗi thẻ ≤ 30 ký tự | viết thường, không trùng |
| `visibility` | `public` \| `private` | "Tất cả học sinh" / "Chỉ mình tôi" |
| `allowDownload` | boolean, mặc định `true` | |
| `file` | `{ key, name, size, mimeType, ext }` | tệp chính |
| `attachments` | mảng `{ key, name, size, mimeType, ext }`, ≤ 3 | tài liệu kèm video |
| `thumbnail` | `{ key, size, mimeType }` \| `null` | ảnh bìa video |
| `durationSec` | number \| `null` | thời lượng video, frontend đọc trước khi tải lên |
| `owner` | `{ id, email, name, picture }` | lấy từ token |
| `stats` | `{ views, downloads }`, mặc định 0 | |
| `searchText` | string | tiêu đề + thẻ + tên người đăng, viết thường, bỏ dấu |
| `deleted`, `deletedAt` | boolean, date | xóa mềm như các model cũ |
| `createdAt`, `updatedAt` | date | `timestamps: true` |

Index: `{ app: 1, deleted: 1, visibility: 1, kind: 1, createdAt: -1 }` và `{ app: 1, "owner.id": 1, createdAt: -1 }`.

Nhãn tiếng Việt (đặt trong `configs/publicUpload.config.ts`, trả cho frontend qua `GET /uploads/config`):

- Môn: `toan` Toán · `ly` Vật lí · `hoa` Hóa học · `sinh` Sinh học · `van` Ngữ văn · `anh` Tiếng Anh · `su` Lịch sử · `dia` Địa lí · `gdcd` GDCD · `tin` Tin học · `khac` Khác
- Loại tài liệu: `de-thi` Đề thi thử · `chuyen-de` Chuyên đề · `ly-thuyet` Tóm tắt lý thuyết · `so-do-tu-duy` Sơ đồ tư duy · `khac` Khác
- Lớp: 10, 11, 12

### 3.4 Lưu file (Backblaze B2)

- Key: `<app>/<purpose>/<yyyyMMdd>-<10 ký tự ngẫu nhiên>/<tên-tệp-bỏ-dấu>.<đuôi>`
  Ví dụ: `kho-tai-lieu-static/video/20261219-a1b2c3d4e5/song-co-giao-thoa-song.mp4`
  - Không đưa `owner.id` vào key: key nằm trong URL đã ký mà người xem thấy được. Quyền với tệp luôn kiểm tra qua `publicUploads` (app + `ownerId` + `status`), không dựa vào việc giấu key.
  - Tên tệp đứng cuối key: khi B2 không gửi `Content-Disposition`, trình duyệt vẫn lưu tệp với tên dễ đọc (không dấu).
  - Bỏ dấu bằng `storageService.toAsciiFileName` (BE-1, `services/public/storage.service.ts`): **tách đuôi trước rồi mới slug phần tên**, vì slug xóa luôn dấu chấm (`"Đề thi thử – Sóng cơ (bản 2).pdf"` → `"de-thi-thu-song-co-ban-2.pdf"`); cắt tên còn tối đa 60 ký tự; tên không còn chữ nào thì dùng `tep`. Hàm gọi thư viện `slug` với `fallback: false`, vì `utils/slug.util.ts` đổi tên không có chữ cái (`"!!!"`, `"日本語"`) thành chuỗi base64 khó đọc.
- Định dạng và dung lượng (mặc định theo gói miễn phí của B2):

| purpose | Đuôi cho phép | Tối đa mặc định | Đổi bằng biến |
|---|---|---|---|
| `document`, `attachment` | pdf, doc, docx, ppt, pptx, xls, xlsx, jpg, jpeg, png, webp | 50 MB | `PUBLIC_UPLOAD_MAX_DOCUMENT_MB` |
| `video` | mp4, webm | 500 MB | `PUBLIC_UPLOAD_MAX_VIDEO_MB` |
| `thumbnail` | jpg, jpeg, png, webp | 2 MB | – |

- **Content-Type do server quyết** theo đuôi tệp (không tin trình duyệt) và được ký vào URL. Trình duyệt phải gửi đúng header `Content-Type` server trả về, sai thì kho trả 403. Ký thêm `Content-Length` để kho từ chối tệp khác dung lượng đã khai (B2 có chặn thật không: xem bảng kiểm chứng cuối mục này).
- Hạn mức mỗi người mỗi app: `PUBLIC_UPLOAD_QUOTA_MB` (mặc định 1024; `0` = không giới hạn).
- Hạn mức tổng của cả kho: `PUBLIC_UPLOAD_TOTAL_QUOTA_MB` (mặc định 9216 = 9 GB, chừa 1 GB dưới mức miễn phí 10 GB; `0` = không giới hạn). Vượt → `413 Storage is full, please contact the administrator`.
- Chỉ cho một số email đăng (nếu khai): `PUBLIC_UPLOAD_ALLOWED_EMAILS`, ví dụ `a@gmail.com,@truong.edu.vn` (mục bắt đầu bằng `@` = cả tên miền). Để trống = ai đăng nhập cũng được.
- Thời hạn URL ký: tải lên (PUT) 2 giờ; xem / phát (GET, `inline`) 6 giờ; tải xuống (GET, `attachment` kèm tên tệp gốc) 10 phút.
- Khi tạo bài, server gọi HEAD cho từng key: tệp phải tồn tại, thuộc đúng app và đúng người (`publicUploads` đang `pending`), dung lượng thật không vượt giới hạn. Sai thì xóa tệp và trả 400.
- Kho chưa khai biến môi trường → các endpoint cần kho trả `503 File storage is not configured` (`storage.service` ném `PublicStorageNotConfiguredError`).
- **Xóa tệp:** B2 giữ mọi phiên bản của một key. `DeleteObject` không kèm `VersionId` chỉ "ẩn" tệp, dữ liệu vẫn tính vào dung lượng; PUT lại cùng URL ký (trong 2 giờ) cũng tạo thêm phiên bản. Vì vậy luôn xóa bằng `storageService.deleteObjects(keys)`: hàm này xóa hẳn mọi phiên bản của từng key, không ném lỗi mà trả `{ deleted, failed }`. Đặt Lifecycle "Keep only the last version of the file" (0.1) để B2 tự xóa bản cũ bị ghi đè.
  - URL tải lên dùng lại được tới khi hết hạn: hủy tệp hay xóa bài xong, ai PUT lại bằng URL cũ thì tệp xuất hiện lại mà không bản ghi nào tính dung lượng. Vì vậy khi chuyển tệp sang `deleted` (`uploadService.markDeleted`), server đặt `cleanAfter` = lúc đó + 2 giờ 5 phút; mỗi lần có người xin URL tải lên, `uploadService.purgeDeleted` xóa lại tối đa 10 tệp đã tới mốc rồi đặt `cleanAfter` về `null`. Lần xóa trước bị lỗi (kho trục trặc lúc xóa bài) cũng được thử lại theo cách này.
  - Xin URL tải lên: ghi bản ghi `pending` trước rồi mới cộng dung lượng (đã gồm tệp này), vượt hạn mức thì xóa bản ghi và trả 413. Nhờ vậy nhiều yêu cầu gửi cùng lúc không cùng lọt qua hạn mức.
- Đặc thù B2: không gửi `x-amz-acl`, `x-amz-tagging` (B2 không hỗ trợ). Bản SDK mới tự thêm checksum CRC32 vào request và URL ký, làm trình duyệt tải lên thất bại: tạo `S3Client` với `requestChecksumCalculation` và `responseChecksumValidation` = `"WHEN_REQUIRED"`; URL ký ra không được chứa `x-amz-checksum-*` hay `x-amz-sdk-checksum-algorithm`.

**Tải xuống đúng tên tệp gốc.** URL tải xuống ký kèm `response-content-disposition` = `attachment; filename="<tên không dấu>"; filename*=UTF-8''<tên gốc đã mã hóa>`. Tài liệu B2 không liệt kê tham số này, nên làm theo kết quả kiểm chứng ở BE-1:

- B2 trả đúng header `Content-Disposition` → frontend chỉ cần mở `url`. **Kết quả BE-1: B2 trả đúng, dùng cách này.**
- B2 bỏ qua → dự phòng ở frontend: tệp ≤ 50 MB thì `fetch(url)` lấy blob rồi lưu bằng `<a download="<tên gốc>">` (cần CORS cho GET, đã có); tệp lớn hơn (video) thì mở `url`, tên lấy từ cuối key (không dấu).

`POST /posts/:id/download` luôn trả `{ url, fileName, size }` để frontend làm được cả hai cách. Hàm dùng chung ở frontend: `KTL.download` (FE-1).

**Kết quả kiểm chứng B2** (AI điền sau BE-1 từ kết quả `scripts/publicStorageCheck.ts`; các bước sau đọc bảng này):

| Kiểm tra | Kết quả |
|---|---|
| Preflight CORS cho PUT từ `http://localhost:8080` được chấp nhận | ✓ 200, `access-control-allow-origin: http://localhost:8080`, cho phép `PUT` và header `content-type` |
| URL ký không chứa tham số checksum | ✓ chỉ có các tham số `X-Amz-*` và `x-id` |
| PUT sai dung lượng đã ký bị từ chối (403) | ✓ đúng dung lượng: 200; thừa 1 byte: 403 `SignatureDoesNotMatch`. Tệp không thể lớn hơn số đã khai lúc xin URL |
| `response-content-disposition` có tác dụng | ✓ B2 trả nguyên giá trị đã ký: `attachment; filename="de-thi-thu.pdf"; filename*=UTF-8''%C4%90%E1%BB%81%20thi%20th%E1%BB%AD.pdf` |
| GET có header `Range` trả 206 (tua video) | ✓ 206, `Content-Range: bytes 0-9/57` |

Thử ngày 19/12/2026 trên bucket thật. Kèm theo: GET và PUT từ `http://localhost:8080` đều có `access-control-allow-origin`, PUT đọc được `ETag` (`access-control-expose-headers: etag, content-length, content-range`); tệp thử xóa xong không còn phiên bản nào.

### 3.5 Danh sách API

Gốc `/v1/public`. Mọi endpoint dưới đây cần header `X-App-Name`. Cột "Đăng nhập": `có` = bắt buộc `Authorization: Bearer <token>`; `tùy` = không bắt buộc, có token thì server biết người xem có phải chủ bài không.

| Method | Đường dẫn | Đăng nhập | Chức năng |
|---|---|---|---|
| GET | `/uploads/config` | không | Giới hạn, định dạng, danh sách môn, loại tài liệu, lớp |
| GET | `/uploads/usage` | có | `{ usedBytes, quotaBytes }` (`quotaBytes` = `null` nếu không giới hạn) |
| POST | `/uploads/sign` | có | Body `{ purpose, fileName, size }` → `{ key, uploadUrl, method: "PUT", headers, expiresIn, maxBytes }` |
| DELETE | `/uploads` | có | Body `{ key }`: xóa tệp đã tải lên nhưng chưa đăng (nút X, Hủy) |
| POST | `/posts` | có | Tạo bài đăng từ các key đã tải lên |
| GET | `/posts` | tùy | Danh sách: lọc, tìm, sắp xếp, phân trang. `mine=1` = bài của tôi (cần đăng nhập, gồm cả bài riêng tư) |
| GET | `/posts/:id` | tùy | Chi tiết, kèm `fileUrl`, `attachments[].url`, `thumbnailUrl`, `isOwner`, `canDownload` |
| PATCH | `/posts/:id` | có (chủ bài) | Sửa thông tin, không đổi tệp |
| DELETE | `/posts/:id` | có (chủ bài) | Xóa mềm bài, xóa hẳn tệp trong kho |
| POST | `/posts/:id/view` | không | +1 lượt xem (frontend gọi 1 lần mỗi phiên) |
| POST | `/posts/:id/download` | tùy | Kiểm tra quyền tải, +1 lượt tải, trả `{ url, fileName, size }` (cách tải: mục 3.4). `?attachment=0` = tài liệu kèm thứ nhất |

Query của `GET /posts`: `kind`, `subject`, `grade`, `docType`, `ext` (4 tham số này nhận nhiều giá trị cách nhau dấu phẩy, ví dụ `grade=11,12`; giá trị sai thì bỏ qua), `hasAnswer=1`, `q` (tìm không dấu, mọi từ đều phải khớp), `sort` = `newest` | `views` | `downloads` (mặc định `newest`), `page` (mặc định 1), `limit` (mặc định 12, tối đa 50), `mine=1`, `exclude=<id>`.

- Mỗi phần tử danh sách: `id, kind, title, subject, subjectLabel, grade, docType, docTypeLabel, hasAnswer, tags, visibility, file { name, size, ext }, durationSec, thumbnailUrl, owner { name, picture }, stats, createdAt`.
- Danh sách trả `{ items, pagination: { page, limit, total, totalPages } }`.
- Chi tiết = phần tử danh sách + `description, allowDownload, fileUrl, attachments [{ name, size, ext, url }], isOwner, canDownload, updatedAt`.
- **Không bao giờ trả ra ngoài:** email người đăng, `owner.id`, `searchText`, khóa bí mật. JSON bài đăng không có trường `key` (key vẫn nằm trong đường dẫn của URL đã ký, chuyện đó bình thường, xem mục 3.4).

Mã lỗi: 400 dữ liệu sai · 401 chưa đăng nhập hoặc token hết hạn · 403 không phải chủ bài, email không được phép, không cho tải · 404 không có, hoặc là bài riêng tư của người khác · 409 tệp đã được dùng · 413 vượt dung lượng, hạn mức của người dùng hoặc kho đầy · 429 gửi quá nhiều · 503 DB hoặc kho chưa sẵn sàng.

### 3.6 Quy ước code

**Backend `social-media`**

- File mới:
  - `configs/publicUpload.config.ts`: đọc biến môi trường, định dạng, MIME, giới hạn, nhãn môn / loại / lớp
  - `helpers/publicApp.helper.ts`: danh sách app hợp lệ (viết giống `helpers/publicRedirect.helper.ts`)
  - `helpers/publicText.helper.ts`: bỏ dấu tiếng Việt (cả `đ` → `d`), escape regex
  - `helpers/publicError.helper.ts` (BE-2): service ném `new PublicHttpError(status, message)`; controller đổi lỗi thành `{ status, message }` bằng `publicErrorHelper.toHttpError(error)` (lỗi MongoDB, kho → 503; lỗi khác → 500) và chỉ log lỗi 5xx
  - `models/publicUpload.model.ts`, `models/publicPost.model.ts`, `interfaces/publicPost.interface.ts`, `enums/publicPost.enum.ts`
  - `middlewares/public/app.middleware.ts` (`requireApp`), `middlewares/public/database.middleware.ts` (`requireDatabase`); thêm `optionalUser` vào `middlewares/public/auth.middleware.ts`
  - `services/public/storage.service.ts` (kho S3), `services/public/upload.service.ts`, `services/public/post.service.ts`
  - `validates/public/upload.validate.ts`, `validates/public/post.validate.ts`
  - `controllers/public/upload.controller.ts`, `controllers/public/post.controller.ts`
  - `routes/public/upload.route.ts`, `routes/public/post.route.ts`, đăng ký trong `routes/public/index.route.ts`
  - `scripts/publicStorageCors.ts` (đặt CORS cho bucket) và `scripts/publicStorageCheck.ts` (kiểm chứng B2 trên bucket thật): chạy tay bằng `npx ts-node`, không được `index.ts` import
- Trả JSON `{ status: true, message: "OK", data }` hoặc `{ status: false, message }`. `message` viết tiếng Anh như API public hiện có.
- Comment tiếng Việt không dấu, giống code hiện tại. Controller có `try/catch`, log `console.error("Public ... error:", error)`. Đọc biến môi trường lúc gọi hàm (như `utils/publicToken.util.ts`), không đọc lúc import.
- Kiểm tra kiểu bằng `npx tsc --noEmit -p tsconfig.json`. Không dùng `npm run ts.check`, vì lệnh đó ghi đè thư mục `dist/`. Không sửa tay `dist/` (hook pre-commit tự build khi commit).
- Không đổi luồng AI chat và đăng nhập Google: hai phần đó vẫn phải chạy khi MongoDB tắt.
- Thư viện thêm: `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`.

**Frontend `kho-tai-lieu-static`**

- JS thuần, không thư viện, không build; viết theo style `assets/js/api.js` (IIFE, `"use strict"`), comment tiếng Việt có dấu.
- Mỗi trang một file `assets/js/<tên-trang>.js`, nạp sau `api.js`.
- Giữ nguyên markup và class CSS. Danh sách render bằng `<template>` dựng từ thẻ mẫu sẵn có. Phần chưa có backend thì ẩn bằng thuộc tính `hidden`, không xóa.
- Dữ liệu từ API đưa vào trang bằng `textContent` hoặc thuộc tính, không dùng `innerHTML` (tránh XSS).
- Chạy thử qua web server (`py -m http.server 8080` trên Windows, hoặc `npx serve . -l 8080`), không mở bằng `file://`.

### 3.7 Biến môi trường mới (backend)

| Biến | Bắt buộc | Giá trị / mặc định |
|---|---|---|
| `PUBLIC_STORAGE_ENDPOINT` | có | `https://s3.us-west-004.backblazeb2.com` *(đã khai trong `.env` máy này)* |
| `PUBLIC_STORAGE_REGION` | có | `us-west-004` *(đã khai)* |
| `PUBLIC_STORAGE_BUCKET` | có | `kho-tai-lieu-static` *(đã khai)* |
| `PUBLIC_STORAGE_ACCESS_KEY_ID` | có | keyID của application key B2 *(đã khai)* |
| `PUBLIC_STORAGE_SECRET_ACCESS_KEY` | có | applicationKey của B2 *(đã khai)* |
| `PUBLIC_APPS` | không | thêm app ngoài `kho-tai-lieu-static`, ví dụ `nhom-2,nhom-3` |
| `PUBLIC_UPLOAD_MAX_DOCUMENT_MB` | không | `50` |
| `PUBLIC_UPLOAD_MAX_VIDEO_MB` | không | `500` |
| `PUBLIC_UPLOAD_QUOTA_MB` | không | `1024` (`0` = không giới hạn) |
| `PUBLIC_UPLOAD_TOTAL_QUOTA_MB` | không | `9216` (`0` = không giới hạn). Khi B2 đã thêm thẻ thì có thể nâng |
| `PUBLIC_UPLOAD_ALLOWED_EMAILS` | không | để trống = ai đăng nhập cũng được |

Dùng lại `DATABASE_URL`, `TOKEN_SECRET` / `PUBLIC_TOKEN_SECRET` đang có.
`B2_ADMIN_KEY_ID`, `B2_ADMIN_KEY`: chỉ dùng khi chạy `scripts/publicStorageCors.ts`, nhập tạm trong terminal, **không** ghi vào `.env` hay Vercel (xem 0.1).

---

## 4. Bước 0 · Chuẩn bị (bạn tự làm, không cần AI)

### 0.1 Kho Backblaze B2 (đã tạo)

Đã có: bucket `kho-tai-lieu-static` (vùng `us-west-004`), application key, 5 biến `PUBLIC_STORAGE_*` trong `social-media/.env` của máy này. Còn lại:

1. **Bucket phải là Private** (B2 → Buckets → `kho-tai-lieu-static` → Bucket Settings → Files in Bucket are: Private). *BE-1 đã kiểm tra ngày 19/12: trả 401, đúng.* Kiểm tra nhanh trong Git Bash:

   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://s3.us-west-004.backblazeb2.com/kho-tai-lieu-static/khong-co.txt
   # 401 hoặc 403: private, đúng. 404: bucket đang public, hãy đổi sang Private.
   ```

2. **CORS:** *đã đặt ngày 19/12 ở BE-1, bằng key trong `.env` (không cần key quản trị). Chỉ chạy lại `npx ts-node scripts/publicStorageCors.ts` khi thêm domain frontend (mục 9).* Script `scripts/publicStorageCors.ts` đặt CORS qua S3 API (không cần B2 CLI), thử bằng key trong `.env` trước. Nếu sau này đổi sang key không có quyền sửa cài đặt bucket, script báo AccessDenied: khi đó dùng tạm một key loại "All buckets", quyền "Read and Write" (dùng xong thì xóa), hoặc **Master Application Key**. Key này chỉ nhập tạm trong terminal lúc chạy script, không ghi vào `.env` hay Vercel.
   Nếu trước đây đã bật CORS ở giao diện web (Bucket Settings → CORS Rules) và script báo lỗi, chọn "Do not share" rồi chạy lại script.

3. **Caps & Alerts** (tùy chọn; tài khoản chưa thêm thẻ thì B2 không trừ tiền được): B2 → Caps & Alerts → đặt cap 0 USD mỗi ngày cho lưu trữ và tải xuống (nếu B2 cho đặt), bật email cảnh báo. Backend đã giữ cả kho dưới 9 GB; cap chủ yếu để chặn phí khi lượng tải xuống vượt mức miễn phí (mục 2).

4. **Lifecycle** (tùy chọn, thêm sau BE-1): B2 → Buckets → `kho-tai-lieu-static` → Lifecycle Settings → chọn "Keep only the last version of the file". B2 mặc định giữ mọi phiên bản: ai PUT lại nhiều lần vào cùng một URL ký (URL có hạn 2 giờ) sẽ tạo nhiều bản cũ, các bản này vẫn tính dung lượng nhưng backend không thấy. Với lựa chọn này, B2 tự xóa bản cũ sau 1 ngày. Việc xóa tệp của backend không phụ thuộc cài đặt này (xem "Xóa tệp" ở mục 3.4).

### 0.2 Kiểm tra MongoDB

`docs/public-api.md` có ghi database có lúc bị tạm dừng. Mở MongoDB Atlas, bảo đảm cluster đang chạy. Chạy `cd social-media && npm start`, thấy dòng `Connect success.` là được.

### 0.3 Khai báo biến môi trường (mục 3.7)

- Máy này: 5 biến `PUBLIC_STORAGE_*` đã có trong `social-media/.env`. Các biến còn lại ở mục 3.7 đều có mặc định, chỉ khai khi muốn đổi.
- Bản thật: Vercel → Project `social-media` → Settings → Environment Variables → thêm 5 biến `PUBLIC_STORAGE_*` (copy từ `.env`), xong thì Redeploy. Chọn kiểu **Config**: Vercel không cho kiểu Secret với tên bắt đầu bằng `PUBLIC_` (tiền tố "công khai" của SvelteKit, Astro). Với backend Express này biến không lộ ra trình duyệt, Config chỉ khác ở chỗ thành viên project Vercel đọc được giá trị. Chọn cả môi trường Preview để bản deploy của nhánh `feature/public-upload` cũng có biến.

### 0.4 Nhánh làm việc

Nhánh `feature/public-upload` đã có trên GitHub ở cả hai repo. Trên máy này chỉ cần chuyển sang (repo `social-media` đã chuyển ngày 19/12):

```bash
cd /d/INFORMATION/Projects/test/kho-tai-lieu-static && git checkout feature/public-upload
```

### 0.5 Chuẩn bị để tự kiểm tra (Windows)

- Mở terminal **Git Bash** (VS Code: Terminal → New Terminal → mũi tên cạnh dấu `+` → Git Bash). Các lệnh bên dưới viết cho bash; PowerShell xử lý dấu ngoặc kép khác nên sẽ lỗi.
- Cài `jq` một lần: `winget install jqlang.jq`, rồi mở lại terminal. Trong Git Bash chạy `echo "alias jq='jq -b'" >> ~/.bashrc && source ~/.bashrc`, vì thiếu `-b` thì jq trên Windows in xuống dòng kiểu CRLF, làm hỏng URL lấy ra bằng `$(...)`.
- Để sẵn `test.pdf` (PDF nhỏ bất kỳ) và `test.mp4` (video ngắn, dưới 500 MB) trong thư mục `D:\INFORMATION\Projects\test`.
- Chữ tiếng Việt trong JSON của lệnh curl viết bằng mã `\uXXXX` (vd `\u0110\u1ec1 thi th\u1eed` = "Đề thi thử") để Windows không làm hỏng dấu khi truyền tham số.

```bash
# Terminal 1: backend
cd /d/INFORMATION/Projects/test/social-media && npm start

# Terminal 2: frontend
cd /d/INFORMATION/Projects/test/kho-tai-lieu-static && py -m http.server 8080
# Mở http://localhost:8080, Console của trình duyệt gõ:
#   localStorage.setItem("ktl.apiBase", "http://localhost:3000/v1/public")

# Terminal 3: biến dùng cho curl
cd /d/INFORMATION/Projects/test
export API=http://localhost:3000/v1/public
export APP=kho-tai-lieu-static
# Token cách 1: đăng nhập Google ở http://localhost:8080, rồi Console gõ localStorage.getItem("ktl.token")
# Token cách 2: tạo token thử bằng secret trong social-media/.env
export TOKEN=$(cd social-media && npx ts-node -e 'require("dotenv").config(); const t=require("./utils/publicToken.util").default; console.log(t.generateAccessToken({id:"test-user-1",email:"test@example.com",name:"Ng\u01b0\u1eddi th\u1eed",provider:"google"}))')
```

---

## 5. Backend (repo `social-media`)

### BE-1 · Nền móng

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước BE-1 trong repo social-media.
Tuân thủ mục 3.6: chỉ thêm file đúng chỗ, không sửa admin/client, không sửa dist/.

Việc cần làm:
1. Cài @aws-sdk/client-s3 và @aws-sdk/s3-request-presigner (vào dependencies).
2. configs/publicUpload.config.ts: đọc các biến ở mục 3.7 (có giá trị mặc định); bảng đuôi tệp → MIME theo từng purpose và giới hạn dung lượng ở mục 3.4; danh sách môn, loại tài liệu, lớp kèm nhãn tiếng Việt ở mục 3.3.
3. helpers/publicApp.helper.ts và middlewares/public/app.middleware.ts (requireApp): đọc header X-App-Name, kiểm tra theo mục 3.2, đặt res.locals.publicApp.
4. middlewares/public/database.middleware.ts (requireDatabase): mongoose đã kết nối thì cho qua; đang kết nối thì chờ tối đa 5 giây; đang ngắt kết nối thì gọi lại database.connect() trong configs/database.config.ts (tối đa 1 lần mỗi 30 giây) và trả 503 "Database is unavailable, please try again later".
5. Thêm optionalUser vào middlewares/public/auth.middleware.ts: token hợp lệ thì đặt res.locals.publicUser; không có hoặc sai thì bỏ qua, không trả lỗi.
6. services/public/storage.service.ts: tạo S3Client từ PUBLIC_STORAGE_*, đặt requestChecksumCalculation và responseChecksumValidation = "WHEN_REQUIRED" (bản SDK mới tự thêm checksum CRC32, B2 hay báo lỗi với URL ký dùng trên trình duyệt). Không gửi x-amz-acl, x-amz-tagging (B2 không hỗ trợ). Các hàm:
   - isConfigured()
   - createUploadUrl({ key, contentType, contentLength?, expiresIn })
   - createViewUrl({ key, fileName, expiresIn }): response-content-disposition inline
   - createDownloadUrl({ key, fileName, expiresIn }): response-content-disposition attachment theo mục 3.4, tên tiếng Việt dùng filename*=UTF-8'' kèm tên không dấu dự phòng
   - headObject(key): trả { size, contentType }, hoặc null nếu không có
   - deleteObjects(keys)
7. GET /v1/public/uploads/config (routes/public/upload.route.ts, controllers/public/upload.controller.ts, đăng ký trong routes/public/index.route.ts): middleware requireApp, không cần database. Trả { app, storageConfigured, limits (MB), formats theo purpose, subjects, docTypes, grades, quotaMb, maxAttachments, maxTags }.
8. Thêm các biến mới vào .env.example kèm comment ngắn (không ghi giá trị bí mật).
9. scripts/publicStorageCors.ts (chạy: npx ts-node scripts/publicStorageCors.ts; thêm --show thì chỉ in quy tắc hiện tại): nạp dotenv, dùng PutBucketCors của @aws-sdk/client-s3 đặt 1 quy tắc cho bucket PUBLIC_STORAGE_BUCKET:
   - AllowedOrigins: https://kho-tai-lieu-static.vercel.app, http://localhost:8080, http://127.0.0.1:8080, http://localhost:5500, http://127.0.0.1:5500 và các origin trong PUBLIC_REDIRECT_ORIGINS (có "*" thì chỉ dùng "*").
   - AllowedMethods GET, PUT, HEAD; AllowedHeaders content-type, range; ExposeHeaders ETag, Content-Length, Content-Range; MaxAgeSeconds 3600.
   - Có B2_ADMIN_KEY_ID và B2_ADMIN_KEY thì dùng cặp key đó, không thì dùng PUBLIC_STORAGE_*. Bị AccessDenied thì in hướng dẫn ở mục 0.1 của PLAN. Đặt xong thì gọi GetBucketCors và in kết quả.
10. scripts/publicStorageCheck.ts (chạy: npx ts-node scripts/publicStorageCheck.ts): dùng chính storage.service, tạo tệp thử dưới prefix _healthcheck/, in bảng ✓/✗ cho đúng 5 dòng của bảng "Kết quả kiểm chứng B2" ở mục 3.4:
   - OPTIONS tới URL ký PUT với Origin http://localhost:8080, Access-Control-Request-Method PUT, Access-Control-Request-Headers content-type → có Access-Control-Allow-Origin không;
   - uploadUrl có chứa x-amz-checksum hay x-amz-sdk-checksum-algorithm không;
   - PUT đúng dung lượng → 200; URL ký cho N byte nhưng gửi N+1 byte → 403 hay 200;
   - GET bằng createDownloadUrl với tên "Đề thi thử.pdf" → in header Content-Disposition nhận được;
   - GET kèm Range: bytes=0-9 → 206 không.
   Luôn xóa tệp thử ở cuối, kể cả khi có bước lỗi. Không in khóa bí mật.

Xong thì chạy npx tsc --noEmit -p tsconfig.json cho tới khi hết lỗi. Thử chạy 2 script; nếu không gọi được mạng thì đưa lệnh để tôi tự chạy rồi dán kết quả. Điền bảng "Kết quả kiểm chứng B2" ở mục 3.4 của PLAN theo kết quả thật. Báo lại danh sách file đã đổi. Không commit.
```

**Tự kiểm tra**

```bash
curl -s "$API" | jq .message                                      # "Public API is running"
curl -s "$API/uploads/config" -H "X-App-Name: $APP" | jq .data   # storageConfigured: true
curl -s "$API/uploads/config" -H "X-App-Name: app-la" | jq        # 400

cd social-media
# Đặt CORS bằng key trong .env
npx ts-node scripts/publicStorageCors.ts
# Chỉ khi lệnh trên báo AccessDenied: nhập key quản trị (mục 0.1), key không lưu vào lịch sử lệnh
read -rp "B2 keyID: " B2_ADMIN_KEY_ID; read -rsp "B2 applicationKey: " B2_ADMIN_KEY; echo
B2_ADMIN_KEY_ID="$B2_ADMIN_KEY_ID" B2_ADMIN_KEY="$B2_ADMIN_KEY" npx ts-node scripts/publicStorageCors.ts
unset B2_ADMIN_KEY_ID B2_ADMIN_KEY

# Kiểm chứng B2, dán kết quả cho AI để điền bảng ở mục 3.4
npx ts-node scripts/publicStorageCheck.ts

# Preflight giống trình duyệt: phải thấy dòng access-control-allow-origin
curl -s -i -X OPTIONS "https://s3.us-west-004.backblazeb2.com/kho-tai-lieu-static/_healthcheck/x" \
  -H "Origin: http://localhost:8080" -H "Access-Control-Request-Method: PUT" \
  -H "Access-Control-Request-Headers: content-type" | head -n 12
cd ..
```

### BE-2 · Xin URL tải lên, hủy tệp, dung lượng đã dùng

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước BE-2 trong repo social-media. BE-1 đã xong (config, requireApp, requireDatabase, optionalUser, storage.service).

1. Thêm vào enums/publicPost.enum.ts (BE-1 đã tạo EPublicUploadPurpose) các enum trạng thái tệp, kind, visibility; tạo models/publicUpload.model.ts theo bảng publicUploads ở mục 3.3 (key unique, index { app, ownerId, status } và { status }).
2. POST /v1/public/uploads/sign: requireApp, requireUser, requireDatabase, rateLimit 30 lần/phút. Validate trong validates/public/upload.validate.ts: body { purpose, fileName (1–255 ký tự), size (số nguyên > 0) }.
   Kiểm tra theo thứ tự:
   - kho chưa cấu hình → 503
   - email không thuộc PUBLIC_UPLOAD_ALLOWED_EMAILS (nếu có khai) → 403
   - đuôi tệp không hợp lệ với purpose → 400, nêu các đuôi cho phép
   - size vượt giới hạn của purpose → 413
   - dung lượng đã dùng + size vượt PUBLIC_UPLOAD_QUOTA_MB → 413, nêu số đã dùng và hạn mức
   - tổng dung lượng cả kho (mọi app) + size vượt PUBLIC_UPLOAD_TOTAL_QUOTA_MB → 413 "Storage is full, please contact the administrator"
   Tạo key theo mục 3.4 (không chứa ownerId; tên tệp cuối key lấy từ storageService.toAsciiFileName, hàm này đã tách đuôi, bỏ dấu, cắt 60 ký tự, rỗng thì "tep"), MIME lấy từ config theo đuôi. Ghi publicUploads (status pending, size = số khai). Ký URL PUT 2 giờ, ký kèm Content-Length (B2 có chặn thật không: xem bảng kiểm chứng ở mục 3.4).
   Trả { key, uploadUrl, method: "PUT", headers: { "Content-Type": ... }, expiresIn, maxBytes }.
3. DELETE /v1/public/uploads: requireApp, requireUser, requireDatabase. Body { key }. Chỉ xử lý tệp của chính người đó trong app (không thấy → 404; tệp đã dùng cho bài đăng → 409). Xóa trong kho bằng storageService.deleteObjects (xóa hẳn mọi phiên bản), đặt status deleted.
4. GET /v1/public/uploads/usage: requireApp, requireUser, requireDatabase. Trả { usedBytes, quotaBytes } (quotaBytes = null nếu không giới hạn).
Logic đặt trong services/public/upload.service.ts, controller chỉ gọi service.

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**

```bash
# Ký URL cho test.pdf, khai tên "Đề thi thử.pdf"
SIZE=$(stat -c%s test.pdf)
curl -s -X POST "$API/uploads/sign" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"purpose\":\"document\",\"fileName\":\"\u0110\u1ec1 thi th\u1eed.pdf\",\"size\":$SIZE}" | tee /tmp/sign.json | jq

# Đẩy tệp lên kho → in ra 200
curl -s -o /dev/null -w "%{http_code}\n" -X PUT -H "Content-Type: application/pdf" \
  --data-binary @test.pdf "$(jq -r .data.uploadUrl /tmp/sign.json)"

# Dung lượng đã dùng tăng lên
curl -s "$API/uploads/usage" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" | jq
```

- Lặp lại 2 lệnh đầu nhưng ghi ra `/tmp/sign2.json`, rồi hủy tệp thứ hai. Tệp thứ hai biến mất khỏi bucket, tệp thứ nhất còn nguyên (dùng cho BE-3):

```bash
curl -s -X DELETE "$API/uploads" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d "{\"key\":\"$(jq -r .data.key /tmp/sign2.json)\"}" | jq
```

- `fileName` là `virus.exe` → 400; `size` là `99999999999` → 413; bỏ header Authorization → 401.
- Nếu bảng kiểm chứng ở mục 3.4 ghi B2 chặn PUT sai dung lượng: PUT một tệp khác dung lượng đã khai → 403.

### BE-3 · Tạo bài đăng

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước BE-3 trong repo social-media. BE-1, BE-2 đã xong.

1. interfaces/publicPost.interface.ts và models/publicPost.model.ts theo bảng publicPosts ở mục 3.3 (kèm 2 index).
2. helpers/publicText.helper.ts: normalize(text) (NFD bỏ dấu, đ/Đ → d, viết thường, gộp khoảng trắng) và escapeRegex(text).
3. POST /v1/public/posts: requireApp, requireUser, requireDatabase, rateLimit 20 lần/phút. Validate trong validates/public/post.validate.ts:
   - kind document | video; title 1–200 ký tự sau khi trim; description ≤ 5000.
   - subject, docType, grade thuộc danh sách trong config; docType và hasAnswer chỉ cho document (video thì lưu null / false).
   - tags ≤ 10 thẻ, mỗi thẻ ≤ 30 ký tự, trim, viết thường, bỏ trùng.
   - visibility public | private (mặc định public); allowDownload boolean (mặc định true); durationSec ≥ 0 hoặc null (chỉ video).
   - file { key, name } bắt buộc; attachments (tối đa 3 { key, name }) và thumbnail ({ key }) chỉ cho video.
4. services/public/post.service.ts, kiểm tra từng key:
   - Phải có publicUploads cùng app, cùng ownerId, status pending, đúng purpose (document → document, video → video, attachments → attachment, thumbnail → thumbnail). Không có → 400 "File not found or already used, please upload again".
   - Gọi headObject: không thấy tệp → 400; dung lượng thật vượt giới hạn → xóa tệp, 400. Cập nhật size thật vào publicUploads.
   - Chuyển sang used bằng cập nhật có điều kiện (status đang pending), để một tệp không bị dùng cho 2 bài khi gửi trùng. Lỗi giữa chừng thì trả các tệp về pending.
5. Lưu bài: owner lấy từ res.locals.publicUser; stats = { views: 0, downloads: 0 }; searchText = normalize(title + tags + tên người đăng). Gán postId cho các publicUploads liên quan.
6. Viết sẵn toListItem(post, viewer) và toDetail(post, viewer) theo mục 3.5 (ký thumbnailUrl, fileUrl, attachments[].url; tính isOwner, canDownload; không trả email, owner.id, searchText, key) để BE-4 dùng lại. Trả 201 với toDetail.

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**

```bash
KEY=$(jq -r .data.key /tmp/sign.json)
curl -s -X POST "$API/posts" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"kind\":\"document\",\"title\":\"S\u00f3ng c\u01a1 \u2013 Giao thoa s\u00f3ng\",\"subject\":\"ly\",\"grade\":12,\"docType\":\"chuyen-de\",\"tags\":[\"S\u00f3ng c\u01a1\",\"THPTQG\"],\"file\":{\"key\":\"$KEY\",\"name\":\"\u0110\u1ec1 thi th\u1eed.pdf\"}}" \
  | tee /tmp/post.json | jq
```

- Chạy lại đúng lệnh trên → 400 (tệp đã dùng). Đổi key thành chuỗi bịa → 400. Bỏ `title` → 400.
- Mở `fileUrl` trong kết quả bằng trình duyệt → xem được PDF.
- Kết quả không có email, key, searchText.

### BE-4 · Danh sách và chi tiết

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước BE-4 trong repo social-media. BE-1 → BE-3 đã xong (có toListItem / toDetail trong services/public/post.service.ts).

1. GET /v1/public/posts: requireApp, optionalUser, requireDatabase.
   - Mặc định chỉ lấy bài cùng app, deleted false, visibility public.
   - mine=1: bắt buộc đăng nhập (không có → 401), lấy bài của chính người đó, gồm cả private.
   - Lọc: kind, subject (nhiều giá trị cách dấu phẩy), grade, docType, ext (nhiều giá trị, so với file.ext), hasAnswer=1, exclude=<id>. Giá trị không hợp lệ thì bỏ qua, không báo lỗi.
   - q: normalize bằng publicText.helper, tách từ (tối đa 5 từ), từ nào cũng phải khớp searchText (regex đã escape).
   - sort: newest (createdAt giảm dần) | views (stats.views) | downloads (stats.downloads), mặc định newest; sắp phụ theo _id để phân trang ổn định.
   - page ≥ 1, limit 1–50 (mặc định 12). Trả { items, pagination: { page, limit, total, totalPages } }.
2. GET /v1/public/posts/:id: requireApp, optionalUser, requireDatabase. id không phải ObjectId, khác app, đã xóa, hoặc private mà người xem không phải chủ → 404 "Post not found". Trả toDetail.
3. Ký URL là phép tính cục bộ, không gọi kho qua mạng; danh sách chỉ ký thumbnailUrl, không gọi HEAD.

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**

```bash
curl -s "$API/posts?kind=document&subject=ly&q=song%20co" -H "X-App-Name: $APP" | jq '.data.pagination, [.data.items[].title]'
curl -s "$API/posts/$(jq -r .data.id /tmp/post.json)" -H "X-App-Name: $APP" | jq
curl -s "$API/posts?mine=1" -H "X-App-Name: $APP" | jq .message     # 401
curl -s "$API/posts" -H "X-App-Name: nhom-2" | jq .message          # 400: app chưa khai trong PUBLIC_APPS
```

### BE-5 · Sửa, xóa, lượt xem, lượt tải

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước BE-5 trong repo social-media. BE-1 → BE-4 đã xong.

1. PATCH /v1/public/posts/:id: requireApp, requireUser, requireDatabase. Không thấy (theo luật 404 của BE-4) → 404; không phải chủ bài → 403. Cho sửa title, description, subject, grade, docType, hasAnswer, tags, visibility, allowDownload; trường nào cũng tùy chọn, validate giống POST (dùng lại code). Tính lại searchText. Trả toDetail.
2. DELETE /v1/public/posts/:id: chỉ chủ bài. Đặt deleted = true và deletedAt; xóa file, attachments, thumbnail trong kho; chuyển các publicUploads của bài sang deleted. Lỗi khi xóa trong kho thì chỉ log, vẫn trả 200.
3. POST /v1/public/posts/:id/view: requireApp, requireDatabase, rateLimit 60 lần/phút. Chỉ tăng với bài public chưa xóa ($inc stats.views). Trả { views }.
4. POST /v1/public/posts/:id/download: requireApp, optionalUser, requireDatabase, rateLimit 30 lần/phút. Bài không xem được → 404; allowDownload = false và không phải chủ → 403. Query tùy chọn attachment=<số thứ tự> để tải tài liệu kèm video. $inc stats.downloads rồi trả { url, fileName, size } (URL tải xuống 10 phút, tạo theo mục 3.4).

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**

```bash
ID=$(jq -r .data.id /tmp/post.json)

# Sửa tiêu đề và chuyển sang "Chỉ mình tôi"
curl -s -X PATCH "$API/posts/$ID" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"S\u00f3ng c\u01a1 (b\u1ea3n s\u1eeda)","visibility":"private"}' | jq .data.title

# Không có token → 404, vì bài đã riêng tư
curl -s "$API/posts/$ID" -H "X-App-Name: $APP" | jq .message

# Lấy link tải → mở link: tên "Đề thi thử.pdf" nếu bảng kiểm chứng ở mục 3.4 ghi response-content-disposition có tác dụng, ngược lại "de-thi-thu.pdf"
curl -s -X POST "$API/posts/$ID/download" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" | jq -r .data.url

# Xóa → true, tệp biến mất khỏi bucket
curl -s -X DELETE "$API/posts/$ID" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" | jq .status
```

### BE-6 · Tài liệu API, rà soát, deploy

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước BE-6 trong repo social-media. BE-1 → BE-5 đã xong.

1. docs/public-api.md: thêm mục "3. Tài liệu & video": luồng 3 bước có ví dụ fetch và XMLHttpRequest có thanh %, bảng endpoint, body / query, kết quả mẫu, lỗi thường gặp, giới hạn, cách đặt CORS cho bucket bằng scripts/publicStorageCors.ts, cách thêm một khách hàng mới. Sửa phần đầu tài liệu: AI chat và đăng nhập Google vẫn không cần MongoDB; tài liệu & video cần MongoDB và kho lưu file. Thêm biến mới vào bảng biến môi trường.
2. controllers/public/info.controller.ts: thêm các endpoint mới vào danh sách (ghi chú header X-App-Name). Sửa comment đầu routes/public/index.route.ts (hiện ghi "khong dung MongoDB").
3. Rà soát toàn bộ code BE-1 → BE-5 và sửa nếu thấy: đọc hoặc sửa được dữ liệu của app khác, người khác; dùng được key không phải của mình; regex injection ở q; trả ra email, owner.id, key, searchText; thiếu try/catch; kiểu any không cần thiết; route tĩnh bị route /:id chặn mất.

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Báo lại những gì đã sửa. Không commit.
```

**Tự kiểm tra**

- Mở `http://localhost:3000/v1/public` thấy các endpoint mới. Đọc lại `docs/public-api.md`.
- Commit, push, chờ Vercel deploy (đã khai biến môi trường ở Bước 0), rồi thử bản thật:

```bash
curl -s https://social-media-taupe-pi.vercel.app/v1/public/uploads/config -H "X-App-Name: kho-tai-lieu-static" | jq .data.storageConfigured   # true
```

---

## 6. Frontend (repo `kho-tai-lieu-static`)

### FE-1 · api.js: tên app, tải tệp có %, quay lại trang cũ

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước FE-1 trong repo kho-tai-lieu-static. Backend đã xong; API chi tiết ở social-media/docs/public-api.md.

1. assets/js/api.js:
   - Hằng APP_NAME = "kho-tai-lieu-static"; request() luôn gửi header X-App-Name.
   - request() nhận thêm options.query (object → query string, bỏ giá trị rỗng / null).
   - Lỗi 401 khi đang có token → KTL.logout() (token hết hạn hoặc sai).
   - KTL.uploadFile(file, purpose, onProgress): gọi POST /uploads/sign, rồi PUT tệp lên uploadUrl bằng XMLHttpRequest với đúng headers server trả về. Trả về { promise, abort }; promise trả { key, name, size }; onProgress nhận { loaded, total, percent, etaSeconds }.
   - KTL.cancelUpload(key) → DELETE /uploads.
   - KTL.getUploadConfig(): GET /uploads/config, cache trong sessionStorage.
   - KTL.download(postId, attachmentIndex?): POST /posts/:id/download (kèm ?attachment=<i> nếu có) rồi tải theo mục 3.4 "Tải xuống đúng tên tệp gốc"; đọc bảng "Kết quả kiểm chứng B2" để chọn cách.
   - Tiện ích: KTL.formatBytes (860 KB, 1,4 GB), KTL.formatDuration (giây → 45:10 hoặc 1:02:05), KTL.formatNumber (12400 → 12,4k), KTL.timeAgo ("5 phút trước", "Hôm qua"...), KTL.fileIcon(ext).
   - KTL.requireLogin(): chưa đăng nhập thì lưu location.href vào sessionStorage "ktl.returnTo" rồi chuyển sang dang-nhap.html; trả true/false.
2. assets/js/dang-nhap.js: đăng nhập xong chuyển về ktl.returnTo (chỉ khi cùng origin) rồi xóa khóa đó; không có thì về index.html như cũ.

Không thêm thư viện. Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**: mở `http://localhost:8080`, Console gõ:

```js
KTL.getUploadConfig().then(console.log)
KTL.formatBytes(1503238553)   // "1,4 GB"
```

### FE-2 · Trang đăng: tải tệp

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước FE-2 trong repo kho-tai-lieu-static: phần tải tệp của dang-tai.html. Tạo assets/js/dang-tai.js (nạp sau api.js). FE-1 đã xong (KTL.uploadFile, KTL.getUploadConfig...). Đọc kỹ dang-tai.html và assets/css/pages/documents.css, dùng lại class có sẵn.

1. Vào trang mà chưa đăng nhập → KTL.requireLogin().
2. Loại nội dung (Tài liệu / Video): đổi accept của input file, chữ gợi ý định dạng và dung lượng tối đa theo GET /uploads/config (bỏ chữ cứng "50 MB", "2 GB", "720p"). Đổi loại khi đã có tệp → hỏi xác nhận rồi hủy tệp cũ.
3. Ô kéo thả: bấm chọn và kéo thả đều được; kiểm tra đuôi + dung lượng trước khi tải, sai thì báo lỗi ngay dưới ô.
   - Tài liệu: 1 tệp chính. Video: 1 video và tối đa 3 tài liệu kèm (thêm một ô kéo thả nhỏ "Tài liệu kèm video", dùng lại style dropzone).
   - Chọn xong là tải lên ngay bằng KTL.uploadFile. Mỗi tệp một dòng trong .upload-list: icon theo đuôi, tên, dung lượng, "đang tải lên 64% · còn khoảng 2 phút", thanh .progress. Xong thì chuyển sang trạng thái "đã tải lên" (giống dòng PDF mẫu); lỗi thì hiện lỗi + nút Thử lại.
   - Nút X: đang tải → abort; đã tải xong → KTL.cancelUpload(key); rồi xóa dòng.
   - Xóa các dòng mẫu cứng trong .upload-list.
4. Với video: trước khi tải, đọc thời lượng bằng thẻ <video> ẩn (URL.createObjectURL + loadedmetadata) → durationSec; không đọc được thì để null.
5. Hiện "Đã dùng X / Y" dưới ô kéo thả (GET /uploads/usage).
6. Đang có tệp tải dở mà rời trang → cảnh báo beforeunload.
7. Giữ trạng thái trong một object state (loại, tệp chính, tài liệu kèm, durationSec) để FE-3 dùng khi bấm Đăng.

Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**: tải 1 PDF (thấy % chạy, xong thì tệp có trong bucket); tải video rồi bấm X giữa chừng; chọn tệp `.exe` hoặc tệp quá lớn → báo lỗi ngay, không gọi API.

### FE-3 · Trang đăng: thông tin và nút Đăng

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước FE-3 trong repo kho-tai-lieu-static, viết tiếp assets/js/dang-tai.js (FE-2 đã làm phần tải tệp và object state).

1. Bỏ quy trình duyệt khỏi giao diện: nút "Gửi duyệt" → "Đăng"; sửa câu mô tả trang; bỏ ô cảnh báo vàng "Chờ duyệt"; card "Quy trình duyệt" → "Cách đăng" (Tải tệp → Điền thông tin → Đăng); modal "Đã gửi duyệt!" → "Đã đăng!" kèm nút "Xem bài đăng" và "Đăng bài khác". Stepper 4 bước: Chọn loại → Tải tệp lên → Thông tin → Đăng, cập nhật class done / current theo tiến trình.
2. Thông tin: tiêu đề (tự điền từ tên tệp nếu đang trống), mô tả, môn (đủ danh sách từ config), lớp; loại tài liệu và ô "Có đáp án / lời giải" chỉ hiện khi là tài liệu (thêm ô này nếu HTML chưa có); thẻ (Enter hoặc dấu phẩy để thêm chip, X để xóa, tối đa 10, xóa chip mẫu cứng). Ô "Tài liệu hiển thị kèm video" liệt kê tài liệu kèm vừa tải lên, ẩn khi không có.
3. Phân quyền: giữ "Tất cả học sinh" (public), "Chỉ mình tôi" (private) và "Cho phép học sinh tải xuống". Ẩn bằng hidden: "Chỉ các lớp được chọn", "Người được cùng chỉnh sửa", "Cho phép hỏi đáp" (chưa có backend).
4. "Lưu nháp" = đăng với visibility private; "Đăng" = theo lựa chọn. Hai nút bị khóa khi còn tệp đang tải hoặc thiếu tệp / tiêu đề. Gọi POST /posts đúng mục 3.5; tài liệu được chọn ở ô "Tài liệu hiển thị kèm video" đứng đầu mảng attachments.
   Báo lỗi tiếng Việt dễ hiểu: 401 → mời đăng nhập lại; 413 → vượt dung lượng / hạn mức; 400 → nêu trường sai; 503 → máy chủ đang bận, thử lại sau.
5. Đăng xong: mở modal, reset form. "Xem bài đăng" → chi-tiet-tai-lieu.html?id=... (tài liệu) hoặc xem-bai-giang.html?id=... (video).
6. Card "Bài đăng của tôi": GET /posts?mine=1&limit=5. Mỗi dòng có badge "Công khai" / "Chỉ mình tôi", loại + lượt xem + thời gian đăng, link tới trang chi tiết; link "Tất cả" → tai-lieu.html?mine=1. Xóa các dòng mẫu cứng. Đăng xong thì tải lại card này.

Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**: đăng 1 tài liệu công khai, 1 video có PDF kèm, 1 bản nháp; cả 3 hiện trong "Bài đăng của tôi" với đúng badge; tải lại trang không lỗi.

### FE-4 · Kho tài liệu

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước FE-4 trong repo kho-tai-lieu-static: tai-lieu.html dùng dữ liệu thật. Tạo assets/js/tai-lieu.js. Đọc kỹ tai-lieu.html và CSS của trang, dùng lại class có sẵn.

1. Gọi GET /posts?kind=document với bộ lọc của trang: Môn, Lớp, Loại tài liệu, Định dạng (PDF → pdf; DOCX → doc,docx; PPTX → ppt,pptx; thêm "Ảnh" → jpg,jpeg,png,webp nếu hợp giao diện), "Có đáp án / lời giải"; nút "Áp dụng bộ lọc".
2. Ô tìm kiếm: ngừng gõ 400 ms thì tìm (q). Tab sắp xếp: Mới nhất → newest, Phổ biến nhất → views, Tải nhiều nhất → downloads. Ẩn tab "Đánh giá cao" và bộ lọc "Đang có người xem" (chưa có backend).
3. Ghi bộ lọc lên URL (?subject=ly&grade=12&q=...) bằng history.replaceState; mở trang có sẵn query thì tick đúng bộ lọc. ?mine=1 → tiêu đề "Bài đăng của tôi" (cần đăng nhập), lấy cả tài liệu lẫn video, bài riêng tư có badge "Chỉ mình tôi"; thẻ video link sang xem-bai-giang.html.
4. Render bằng <template> dựng từ thẻ .doc-card mẫu: doc-thumb sub-<subject>, nhãn đuôi viết hoa, môn + lớp, tiêu đề, avatar + tên người đăng (KTL.fillAvatar), lượt xem, lượt tải; link chi-tiet-tai-lieu.html?id=... Xóa thẻ mẫu cứng. Ẩn số sao và nhãn "đang xem" (chưa có dữ liệu).
5. "Tìm thấy N tài liệu", chip bộ lọc đang chọn (X để bỏ, "Xóa tất cả"), phân trang hoặc nút "Xem thêm" theo giao diện sẵn có.
6. Trạng thái đang tải; lỗi (nút Thử lại); rỗng ("Chưa có tài liệu nào phù hợp" + nút "Đăng tài liệu").

Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**: lọc theo môn và lớp; tìm "song co" ra "Sóng cơ"; đổi sắp xếp; F5 vẫn giữ bộ lọc; mở `tai-lieu.html?mine=1`.

### FE-5 · Chi tiết tài liệu

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước FE-5 trong repo kho-tai-lieu-static: chi-tiet-tai-lieu.html?id=<id> dùng dữ liệu thật. Tạo assets/js/chi-tiet-tai-lieu.js. Đọc kỹ HTML và CSS của trang, dùng lại class có sẵn.

1. GET /posts/:id → điền tiêu đề, môn, lớp, loại, "có đáp án", mô tả, thẻ, người đăng, thời gian đăng (KTL.timeAgo), lượt xem, lượt tải, định dạng, dung lượng. Không có id, id sai hoặc 404 → khối "Không tìm thấy tài liệu" + link về tai-lieu.html.
2. Xem trước trong khối .viewer: pdf → <iframe>; ảnh → <img>; doc, docx, ppt, pptx, xls, xlsx → <iframe> Office viewer https://view.officeapps.live.com/op/embed.aspx?src=<encodeURIComponent(fileUrl)>. Word / PowerPoint trên 10 MB hoặc Excel trên 5 MB thì thêm dòng "Tệp lớn có thể không xem trước được, hãy tải xuống". Luôn có link "Mở trong tab mới".
3. Nút "Tải xuống" (đầu trang và card Tải xuống): gọi KTL.download(id). canDownload = false → khóa nút, ghi "Người đăng không cho tải xuống".
4. Đếm lượt xem: POST /posts/:id/view một lần mỗi phiên (đánh dấu trong sessionStorage).
5. Chủ bài (isOwner): nút "Sửa" (popover form sửa thông tin + quyền xem + cho tải → PATCH, xong thì cập nhật trang) và "Xóa" (confirm → DELETE → về tai-lieu.html?mine=1).
6. Popover "Chia sẻ & phân quyền" → "Chia sẻ": nút "Sao chép liên kết" (navigator.clipboard) và trạng thái Công khai / Chỉ mình tôi. Ẩn phần cấp quyền theo từng người và khối "người đang xem cùng".
7. Khối "Tài liệu tương tự" (các thẻ .doc-card cuối trang): GET /posts?kind=document&subject=<môn>&exclude=<id>&limit=4&sort=views; không có thì ẩn khối. Card "Bài giảng liên quan": GET /posts?kind=video&subject=<môn>&limit=3, link sang xem-bai-giang.html?id=...; không có thì ẩn card.
8. Đổi document.title theo tiêu đề tài liệu.

Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**: xem trước được PDF, DOCX, ảnh; tải xuống ra đúng tên tệp tiếng Việt; tài khoản khác không thấy nút Sửa / Xóa; bài riêng tư mở bằng tài khoản khác → "Không tìm thấy".

### FE-6 · Bài giảng video

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước FE-6 trong repo kho-tai-lieu-static: bai-giang.html và xem-bai-giang.html?id=<id> dùng dữ liệu thật. Tạo assets/js/bai-giang.js và assets/js/xem-bai-giang.js. Đọc kỹ HTML và CSS hai trang, dùng lại class có sẵn.

Tiến độ xem lưu trong localStorage, khóa "ktl.progress.<id>" = { t: giây đã xem, d: thời lượng, title, subject, updatedAt }.

1. bai-giang.html: GET /posts?kind=video; lọc theo môn bằng tab / chip có sẵn, tìm kiếm, sắp xếp. Thẻ video: ảnh bìa thumbnailUrl (không có thì nền màu sub-<subject>), badge thời lượng, thanh đã xem (từ localStorage), tiêu đề, người đăng, lượt xem; link xem-bai-giang.html?id=... Khu "Tiếp tục xem" = các video xem dở (5% < t/d < 95%) trong localStorage, mới nhất trước; không có thì ẩn. Trạng thái đang tải / lỗi / rỗng như FE-4.
2. xem-bai-giang.html:
   - Thay trình phát giả bằng <video controls preload="metadata" playsinline>, src = fileUrl, poster = thumbnailUrl. Thanh điều khiển giả trong HTML: giữ nút "Tài liệu", ẩn phần còn lại.
   - Nhớ phút đã xem: lưu mỗi 5 giây, khi pause và khi rời trang. Mở lại thì tua tới chỗ cũ, hiện "Đang xem tiếp từ 12:34" kèm nút "Xem từ đầu". Xem quá 95% thì lưu là đã xem xong.
   - URL video có hạn 6 giờ: khi <video> báo lỗi, gọi lại GET /posts/:id lấy fileUrl mới rồi tua về chỗ cũ (thử 1 lần).
   - Tài liệu kèm: nút "Tài liệu" mở popover #pip-doc với <iframe> tài liệu kèm đầu tiên (nhiều tài liệu thì có chỗ chọn; xem trước theo luật của FE-5); không có tài liệu kèm thì ẩn nút. Có nút tải tài liệu kèm nếu canDownload (KTL.download(id, i)).
   - Thông tin bài: tiêu đề, mô tả, môn, người đăng, ngày đăng, lượt xem; đếm lượt xem 1 lần mỗi phiên; nút tải video nếu canDownload (KTL.download(id)); chủ bài có Sửa / Xóa như FE-5.
   - Danh sách bên phải: video cùng môn (exclude id hiện tại, limit 8), đánh dấu đang xem / đã xem từ localStorage.
   - Ẩn các khối dữ liệu giả chưa có backend (chương, ghi chú, hỏi đáp...).

Báo lại file đã đổi. Không commit.
```

**Tự kiểm tra**: xem video tới phút 1:00, đóng tab, mở lại → xem tiếp từ 1:00; "Tiếp tục xem" ở `bai-giang.html` có video đó; nút "Tài liệu" mở PDF kèm; tua tới giữa video vẫn phát được.

### FE-7 · Hoàn thiện và deploy

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước FE-7 trong repo kho-tai-lieu-static.

1. README.md: cập nhật mục "Kết nối backend" (bảng chức năng mới: đăng tài liệu / video, kho tài liệu, chi tiết, bài giảng, xem bài giảng; header X-App-Name; tệp lưu ở kho Backblaze B2 riêng; link docs/public-api.md của social-media). Bỏ câu "API này không cần database". Ở mục "Những gì cần JavaScript / backend khi làm thật", bỏ "tải tệp lên" khỏi danh sách dữ liệu giả và ghi rõ những phần vẫn còn giả.
2. Menu người dùng ở mọi trang: "Đăng tài liệu mới" → dang-tai.html, "Bài đăng của tôi" → tai-lieu.html?mine=1.
3. Rà toàn bộ JS mới (api.js, dang-tai.js, tai-lieu.js, chi-tiet-tai-lieu.js, bai-giang.js, xem-bai-giang.js): không dùng innerHTML với dữ liệu từ API; lỗi mạng nào cũng có thông báo; token hết hạn được xử lý; dùng được trên điện thoại (chọn tệp, phát video); không còn console.log thừa.

Báo lại danh sách vấn đề đã sửa. Không commit.
```

**Tự kiểm tra**: push cả 2 repo, chạy lại toàn bộ luồng trên bản thật `https://kho-tai-lieu-static.vercel.app`.

---

## 7. Mở rộng (tùy chọn)

Mỗi bước độc lập, làm sau FE-7, thứ tự nào cũng được. Bước nào thêm trường hoặc endpoint thì AI tự cập nhật mục 3 của file này và `docs/public-api.md`.

### MR-1 · Ảnh bìa video tự động

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-1 trong repo kho-tai-lieu-static (backend đã nhận thumbnail từ BE-3).
Ở dang-tai.html: khi chọn video, dùng <video> + <canvas> chụp một khung hình ở 10% thời lượng (tối đa giây thứ 30) từ tệp trong máy, xuất JPEG rộng tối đa 1280 px và dưới 2 MB, tải lên với purpose "thumbnail", gửi kèm khi đăng (thumbnail: { key }). Hiện ảnh xem trước với nút "Chụp khung khác" (thời điểm ngẫu nhiên) và "Tải ảnh bìa từ máy". Không chụp được (trình duyệt không đọc được định dạng video) thì bỏ qua, không báo lỗi.
Báo lại file đã đổi. Không commit.
```

### MR-2 · Video bằng link YouTube

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-2 ở backend social-media (phần public) và frontend kho-tai-lieu-static. Mục tiêu: bài giảng dài có thể dán link YouTube thay vì tải file, không tốn dung lượng kho.
Backend: thêm vào publicPosts trường source ("upload" | "youtube", mặc định "upload") và youtubeId. POST/PATCH /posts nhận youtubeUrl (chấp nhận youtu.be/<id>, youtube.com/watch?v=<id>, /shorts/<id>, /embed/<id>; id 11 ký tự), khi đó không cần file. thumbnailUrl mặc định https://i.ytimg.com/vi/<id>/hqdefault.jpg; chi tiết trả thêm embedUrl https://www.youtube-nocookie.com/embed/<id>. Tải xuống video YouTube → 400.
Frontend: dang-tai.html (loại Video) có lựa chọn "Tải file video" / "Dán link YouTube"; xem-bai-giang.html phát bằng <iframe> embedUrl khi source = youtube (không lưu tiến độ xem với video YouTube).
Cập nhật mục 3.3, 3.5 của PLAN và docs/public-api.md. Chạy npx tsc --noEmit -p tsconfig.json trong social-media. Báo lại file đã đổi. Không commit.
```

### MR-3 · Trang chủ và bộ lọc dùng số liệu thật

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-3 ở backend social-media (phần public) và frontend kho-tai-lieu-static.
Backend: GET /v1/public/posts/stats (requireApp, requireDatabase; khai báo trước route /:id) trả { totals: { documents, videos }, bySubject: { <môn>: số bài } }, chỉ tính bài public chưa xóa, dùng aggregate.
Frontend:
- tai-lieu.html: số cạnh từng môn ở bộ lọc lấy từ bySubject.
- index.html: "Tài liệu nổi bật" = GET /posts?kind=document&sort=views&limit=4; "Bài giảng mới" = GET /posts?kind=video&limit=4. Khối nào không có dữ liệu thì ẩn, giữ nguyên các khối khác. Không đụng khối "Tiếp tục học" (assets/js/index.js, đã làm theo tài khoản ở PLAN-luu-tien-do-xem.md TD-5).
Cập nhật mục 3.5 của PLAN và docs/public-api.md. Chạy npx tsc --noEmit -p tsconfig.json. Báo lại file đã đổi. Không commit.
```

### MR-4 · Trang cá nhân

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-4 trong repo kho-tai-lieu-static (không cần sửa backend).
ca-nhan.html dùng dữ liệu thật: thông tin tài khoản Google (KTL.getUser); dung lượng đã dùng / hạn mức (GET /uploads/usage, có thanh tiến độ); tab "Bài đăng của tôi" (GET /posts?mine=1, lọc tài liệu / video, nút đổi nhanh Công khai ↔ Chỉ mình tôi bằng PATCH, nút Xóa có xác nhận). Không làm lại khối "Lịch sử xem bài giảng" và ô "Bài giảng đã xem": đã làm theo tài khoản ở PLAN-luu-tien-do-xem.md TD-5 (KTL.progress.fetchList), giữ nguyên. Khách vẫn xem được lịch sử trong trình duyệt, nên chỉ các phần cần tài khoản mới yêu cầu đăng nhập. Ẩn các khối dữ liệu giả còn lại.
Viết tiếp assets/js/ca-nhan.js (đã có phần lịch sử xem). Báo lại file đã đổi. Không commit.
```

### MR-5 · Bình luận, hỏi đáp *(đã thay thế)*

> **Không làm mục này nữa.** Chức năng bình luận / hỏi đáp đã được thiết kế và làm đầy đủ hơn (chat realtime qua Ably, hộp hỏi đáp `tin-nhan.html`, trả lời, cảm xúc, ghim, chặn người, theo dõi) trong [PLAN-hoi-dap-theo-bai.md](PLAN-hoi-dap-theo-bai.md).

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-5 ở backend social-media (phần public) và frontend kho-tai-lieu-static.
Backend: collection publicComments (models/publicComment.model.ts): app, postId, parentId (null hoặc id bình luận gốc, chỉ 1 cấp trả lời), content 1–2000 ký tự, owner { id, email, name, picture }, deleted, timestamps. publicPosts thêm allowComments (mặc định true, sửa được qua POST/PATCH).
- GET /v1/public/posts/:id/comments?page= (optionalUser): 20 bình luận gốc mới nhất mỗi trang, kèm trả lời; không trả email, owner.id; có isMine, isPostOwner.
- POST /v1/public/posts/:id/comments (requireUser, rateLimit 10 lần/phút): bài phải xem được và allowComments = true.
- DELETE /v1/public/comments/:commentId (requireUser): người viết hoặc chủ bài được xóa (xóa mềm).
Frontend: khối hỏi đáp ở chi-tiet-tai-lieu.html và xem-bai-giang.html (thay dữ liệu giả); hiện lại ô "Cho phép hỏi đáp" ở dang-tai.html.
Cập nhật mục 3.3, 3.5 của PLAN và docs/public-api.md. Chạy npx tsc --noEmit -p tsconfig.json. Báo lại file đã đổi. Không commit.
```

### MR-6 · Đánh giá sao

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-6 ở backend social-media (phần public) và frontend kho-tai-lieu-static.
Backend: collection publicRatings (app, postId, userId, value 1–5; unique theo postId + userId). PUT /v1/public/posts/:id/rating (requireUser, body { value }): tạo hoặc sửa đánh giá của mình, rồi tính lại stats.ratingAvg (làm tròn 1 chữ số) và stats.ratingCount của bài. Chi tiết bài trả thêm myRating khi có token. GET /posts thêm sort=rating.
Frontend: chọn sao ở chi tiết tài liệu và trang xem bài giảng; hiện lại số sao trên thẻ ở tai-lieu.html và tab "Đánh giá cao".
Cập nhật mục 3.3, 3.5 của PLAN và docs/public-api.md. Chạy npx tsc --noEmit -p tsconfig.json. Báo lại file đã đổi. Không commit.
```

### MR-7 · Tự dọn tệp đã tải lên nhưng không đăng

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-7 trong repo social-media.
Tệp trong publicUploads ở trạng thái pending quá 24 giờ là tệp người dùng tải lên rồi bỏ (đóng tab, không bấm Đăng). Làm:
1. GET /v1/public/cron/cleanup: chỉ chạy khi header Authorization = "Bearer <CRON_SECRET>" (biến môi trường mới). Xóa tối đa 200 tệp pending quá 24 giờ trong kho, đặt status deleted, trả số tệp đã dọn.
2. Lịch chạy mỗi ngày bằng Vercel Cron trong vercel.json. Kiểm tra cron có chạy được với cấu hình "builds" hiện tại không; nếu không, ghi hướng dẫn dùng dịch vụ cron ngoài (vd cron-job.org) trong docs/public-api.md.
3. Khi một người xin URL tải lên, dọn luôn tệp pending quá 24 giờ của chính người đó (không chờ cron).
Cập nhật mục 3.5, 3.7 của PLAN và docs/public-api.md. Chạy npx tsc --noEmit -p tsconfig.json. Báo lại file đã đổi. Không commit.
```

### MR-8 · Tải video rất lớn theo từng phần

```text
Đọc social-media/docs/PLAN-dang-tai-file-video.md (mục 1 và 3) rồi làm bước MR-8 ở backend social-media (phần public) và frontend kho-tai-lieu-static. Chỉ làm khi hay gặp lỗi tải video lớn (mạng chập chờn làm hỏng cả lần tải).
Backend (S3 multipart, R2 và B2 đều hỗ trợ):
- POST /v1/public/uploads/multipart/start: kiểm tra như /sign nhưng tạo multipart upload, trả { key, uploadId, partSize } (partSize 10 MB).
- POST /v1/public/uploads/multipart/sign-part: { key, uploadId, partNumber } → URL PUT cho phần đó.
- POST /v1/public/uploads/multipart/complete: { key, uploadId, parts: [{ partNumber, etag }] }.
- POST /v1/public/uploads/multipart/abort: { key, uploadId }.
Bước nào cũng kiểm tra key thuộc đúng app và đúng người.
Frontend: KTL.uploadFile tự dùng multipart cho tệp trên 100 MB: tải tối đa 3 phần song song, mỗi phần thử lại tối đa 3 lần, % tiến độ cộng dồn, bấm X thì abort. Đọc ETag từ header phản hồi (CORS của bucket đã cho đọc ETag ở BE-1).
Cập nhật mục 3.4, 3.5 của PLAN và docs/public-api.md. Chạy npx tsc --noEmit -p tsconfig.json. Báo lại file đã đổi. Không commit.
```

---

## 8. Prompt dùng chung

**Khi một bước bị lỗi**

```text
Bước <mã bước, vd BE-3> trong social-media/docs/PLAN-dang-tai-file-video.md đang lỗi:
<dán thông báo lỗi / log / lệnh curl và kết quả>
Tìm nguyên nhân gốc rồi sửa trong phạm vi bước đó, không làm thêm việc khác. Sửa xong cho tôi lệnh để kiểm tra lại. Không commit.
```

**Rà soát toàn bộ trước khi bàn giao**

```text
Rà soát toàn bộ tính năng đăng tài liệu & video theo social-media/docs/PLAN-dang-tai-file-video.md, gồm phần public của social-media và kho-tai-lieu-static. Kiểm tra:
1. Dữ liệu của app này có lộ sang app khác không (đổi X-App-Name).
2. Có xem, sửa, xóa được bài riêng tư hoặc bài của người khác không.
3. Có đăng được bằng key giả, key của người khác, hoặc tệp vượt giới hạn không.
4. Có lộ email, owner.id, key tệp, khóa bí mật ra API hay frontend không.
5. XSS ở frontend (dữ liệu người dùng đưa vào trang).
6. Khi MongoDB tắt hoặc kho chưa cấu hình: API trả 503 rõ ràng; AI chat và đăng nhập Google vẫn chạy.
7. Code lệch với mục 3 của PLAN hoặc docs/public-api.md.
Liệt kê vấn đề theo mức độ nghiêm trọng, sửa các lỗi nghiêm trọng, phần còn lại hỏi tôi trước. Không commit.
```

## 9. Thêm một khách hàng (frontend) mới

1. Đặt tên app (chữ thường, gạch ngang, vd `nhom-2`), thêm vào `PUBLIC_APPS` trên Vercel.
2. Thêm domain của frontend vào `PUBLIC_REDIRECT_ORIGINS` (để đăng nhập Google), cả trên Vercel lẫn `.env` máy này, rồi chạy lại `npx ts-node scripts/publicStorageCors.ts` trong `social-media` để thêm domain đó vào CORS của bucket.
3. Frontend gửi header `X-App-Name: <tên-app>`. Có thể copy `assets/js/api.js` của kho-tai-lieu-static rồi đổi `APP_NAME`. Dữ liệu tự tách riêng, không cần sửa backend.

## 10. Lưu ý và rủi ro

- **Chi phí (B2 chưa thêm thẻ):** backend giữ cả kho dưới 9 GB (`PUBLIC_UPLOAD_TOTAL_QUOTA_MB`). Tải xuống miễn phí chỉ tới 3 lần dung lượng đang lưu mỗi tháng; đặt Caps & Alerts (Bước 0) để không phát sinh phí, khi đó B2 từ chối tải xuống vượt mức cho tới kỳ sau. Theo dõi trong dashboard B2; thêm thẻ rồi thì nâng các hạn mức.
- **`X-App-Name` không phải cơ chế bảo mật:** trang nào cũng gửi được tên app bất kỳ. Header này chỉ để tách dữ liệu giữa các khách hàng; quyền sửa, xóa vẫn dựa trên token Google và `publicUploads`.
- **Không có duyệt bài:** ai đăng nhập Google cũng đăng được. Khi mở cho nhiều người, nên khai `PUBLIC_UPLOAD_ALLOWED_EMAILS`.
- **Video:** nên xuất MP4 H.264; video HEVC quay từ iPhone có thể không phát được trên một số máy. Kho chỉ lưu và phát lại tệp gốc, không tự nén hay tạo nhiều độ phân giải; cần những việc đó thì cân nhắc dịch vụ video riêng (Cloudflare Stream, Bunny Stream).
- **Link tệp có hạn** (xem 6 giờ, tải 10 phút). Muốn chia sẻ thì gửi link trang chi tiết, không gửi link tệp.
- **Xem trước Word / PowerPoint** dùng Office viewer của Microsoft, nghĩa là link tệp (có hạn) được gửi cho Microsoft, kể cả tài liệu "Chỉ mình tôi".
- **Tệp bị bỏ dở:** người dùng tải tệp lên rồi đóng tab thì tệp vẫn nằm trong kho và vẫn tính vào hạn mức của họ lẫn hạn mức chung của kho, cho tới khi làm MR-7.
- **Giới hạn số lần gọi** đếm riêng trên từng instance Vercel như API hiện có, chỉ chặn được spam đơn giản.
- **MongoDB tạm dừng:** phần tài liệu & video trả 503; AI chat và đăng nhập Google vẫn chạy.
