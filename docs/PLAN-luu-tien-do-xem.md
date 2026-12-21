# PLAN · Lưu video đã xem đến đoạn nào (theo tài khoản)

Cập nhật: 21/12/2026 · Backend: `social-media` (phần `/v1/public`) · Frontend: `kho-tai-lieu-static` · Nối tiếp [PLAN-dang-tai-file-video.md](PLAN-dang-tai-file-video.md)

## Cách dùng file này

1. Mở AI (Claude Code) ở thư mục chứa cả `social-media/` và `kho-tai-lieu-static/` (máy Windows: `D:\INFORMATION\Projects\test`).
2. Làm lần lượt theo bảng **Tiến độ**. Mỗi bước: copy nguyên khối prompt, dán cho AI. AI làm xong thì tự chạy phần **Tự kiểm tra**, ghi kết quả vào dòng tiến độ, commit và push. Bạn chỉ cần mở trình duyệt xem thử ở các bước giao diện.
3. Mỗi bước nên mở một cuộc trò chuyện mới. Prompt nào cũng bảo AI đọc mục 1–3 của file này.
4. Muốn đổi thiết kế thì sửa mục 3 trước rồi mới prompt tiếp.
5. Máy Mac công ty bị chặn mạng tới MongoDB Atlas, Vercel và B2. Bước backend (TD-1, TD-2) và bước kiểm tra bản thật (TD-6) phải chạy trên máy Windows. Bước giao diện chạy thử được trên Mac bằng API giả lập + Chrome như FE-5, FE-6 của plan cũ.
6. Lệnh **Tự kiểm tra** viết cho Git Bash (xem mục 0.5 của plan cũ). Lấy code từ máy khác về thì chạy `npm install` trong `social-media` trước, không thì hook pre-commit lỗi.

## Tiến độ

- [x] **TD-0** · Tạo nhánh `feature/watch-progress` ở cả hai repo *(21/12, AI làm trên máy Mac: nhánh tạo từ `main` ở cả 2 repo, file plan này ở commit đầu nhánh)*
- [x] **TD-1** · Backend: lưu, đọc, xóa tiến độ (`/v1/public/progress`) *(21/12, máy Mac không tới được Atlas nên chạy backend local với **MongoDB 7 trong Docker** (`docker run -d --name kho-mongo-test -p 127.0.0.1:27018:27017 mongo:7`, chạy server với `DATABASE_URL=mongodb://127.0.0.1:27018/kho-test PORT=3100`, không sửa `.env`) và bài mẫu nạp thẳng vào `publicPosts`. Phần Tự kiểm tra: đủ 10 lệnh đúng kết quả mong đợi. Kiểm tra thêm 49 mục đạt: bài riêng tư của người khác / tài liệu / đã xóa / app khác → `skipped`; mục sai không làm hỏng mục khác; trùng `postId` giữ bản mới nhất; `watchedAt` tương lai hạ về giờ server; `position` lố ≤ 5 giây kẹp về `duration`; `done` không tắt; 400 / 401; người khác và app khác không đọc / xóa được; lọc, phân trang, `summary`, bài bị xóa hoặc chuyển riêng tư sau thì ẩn và đếm lại; 8 request cùng lúc tạo mới không lỗi, giữ bản mới nhất; PUT thứ 31 / phút → 429, tài khoản khác cùng IP vẫn gửi được; đủ 3 index; MongoDB tắt → 503, bật lại tự chạy. Ghi bằng `collection.bulkWrite` cập nhật dạng pipeline (không qua Mongoose), trùng khóa khi 2 request cùng tạo mới thì chạy lại 1 lần. Ký `thumbnailUrl` viết lại trong `progress.service.ts` (cùng thời hạn xem) thay vì import `post.service.ts`, vì TD-2 cho `post.service` gọi `progress.service`: tránh vòng import. Rate limit: thêm `keyBy` vào `rateLimit.middleware.ts`, khóa `user:<app>:<id>`; route cũ vẫn đếm theo IP)*
- [x] **TD-2** · Backend: `myProgress` trong danh sách và chi tiết video, xóa bài thì xóa tiến độ, tài liệu API *(21/12, cũng chạy với MongoDB 7 trong Docker như TD-1. Phần Tự kiểm tra: đủ 5 lệnh đúng kết quả (có token → `position` 200, không token → `null`, danh sách có tiến độ, `GET /v1/public` có 4 endpoint `/progress`); mục "đăng video thử rồi xóa" thay bằng video mẫu của chính tài khoản thử (đăng thật cần B2). Kiểm tra thêm 19 mục đạt: bài tài liệu không có trường `myProgress`; không token → mọi video `null`; người khác chỉ thấy tiến độ của họ; `mine=1`, `PATCH` cũng kèm `myProgress`; danh sách tốn đúng 1 truy vấn `publicWatchProgress` và dùng index (profiler MongoDB); xóa video → tiến độ của mọi người với video đó bị xóa, video khác giữ nguyên, kho lỗi chỉ ghi log; preflight CORS cho `PUT /progress` có `Authorization`, `X-App-Name`. Chạy lại 49 mục của TD-1: đạt. Rà soát mục 4 của prompt: không thấy lỗi cần sửa thêm. `myProgress` gắn ở `toDetail`, nên `POST /posts`, `PATCH` cũng trả trường này (bài mới thì `null`). Hàm đọc / xóa tiến độ nằm ở `progress.service.ts` (`findMine`, `removeForPost`); `post.service.ts` gọi sang, không có chiều ngược lại. Tài liệu: mục 4 "Tiến độ xem video" trong `docs/public-api.md`)*
- [x] **TD-3** · `api.js`: tiến độ theo tài khoản, hàng chờ gửi, gộp tiến độ khi đăng nhập, dọn khi đăng xuất *(21/12, chạy Chrome thật với **backend thật chạy local** (MongoDB 7 trong Docker như TD-1; token sinh bằng `publicTokenUtil` dùng được cho `/auth/me` nên luồng `dang-nhap.html#token=...` chạy thật): 44 mục đạt, gồm đủ 3 nhóm Tự kiểm tra (khách lưu → đăng nhập → khóa khách mất, server có `position` 50; đã đăng nhập `save` + `flush` → hàng chờ trống; offline giữ hàng chờ, có mạng tải lại trang tự gửi; bấm Đăng xuất → không còn khóa `ktl.progress*`, bản chưa gửi được gửi nốt). Thêm: gộp 152 mục khách thành 2 lần PUT, mục bịa / hỏng được dọn; lưu 20 lần trong 2 giây không gửi thêm; bản mới ghi vào trong lúc đang gửi được giữ lại; 401 giữ hàng chờ theo `userId`, đăng nhập lại đúng tài khoản thì gửi, tài khoản khác thì xóa; `fetchList` gửi hàng chờ trước rồi đọc server. Chạy lại FE-5 (102), FE-7 (13), FE-6 với người xem là khách (100): đạt. Khác prompt: `list()` tạm thời **đọc đồng bộ** dữ liệu trong máy (khách: localStorage; đã đăng nhập: hàng chờ + bộ nhớ tạm) chứ không gọi `fetchList` (bất đồng bộ), vì `bai-giang.js` gọi `list()` đồng bộ. Thêm `KTL.signOut()` cho đăng xuất do người dùng bấm (gửi keepalive rồi dọn); hết phiên vẫn chỉ `logout()`. `save` / `remember` giữ bản `updatedAt` mới hơn. `flush()` luôn resolve `{ sent, left, error? }`; lỗi 4xx không thể khỏi (trừ 401, 408, 429) thì bỏ mục để không gửi lặp mãi; keepalive được gửi cả khi đang có request khác. **Việc cho TD-4:** từ bước này, người đã đăng nhập chỉ xem tiếp đúng chỗ khi trang gọi `remember(post.id, post.myProgress)`, và "Tiếp tục xem" của họ trống cho tới khi `bai-giang.js` dùng `fetchList`; `KTL.progress.remove()` giờ trả Promise (đã đăng nhập gọi DELETE), chỗ gọi trong `xem-bai-giang.js` lúc xóa bài cần `.catch` để không lỗi Promise không bắt)*
- [x] **TD-4** · Trang xem bài giảng và danh sách bài giảng dùng tiến độ trên tài khoản *(21/12, Chrome thật + **backend thật chạy local** (MongoDB 7 trong Docker) + kho giả trên máy phát video thử 20 giây có `Range` (backend chạy với `PUBLIC_STORAGE_ENDPOINT=http://127.0.0.1:9311`, không sửa `.env`); "hai trình duyệt" = hai browser context cùng đăng nhập 1 tài khoản. 31 mục đạt, gồm đủ 4 mục Tự kiểm tra (video thử ngắn nên 1:00 → 0:08, 2:00 → 0:14): trình duyệt 1 xem rồi tạm dừng → trình duyệt 2 "Đang xem tiếp từ 0:08"; trình duyệt 2 xem tiếp rồi đóng tab → mở lại ở trình duyệt 1 xem tiếp từ 0:14; `bai-giang.html` cả hai bên có thanh đã xem và "Tiếp tục xem"; khách vẫn lưu trong trình duyệt, không gọi `/progress`. Thêm: xem liên tục 13 giây chỉ 1 lần PUT; chuyển tab khi đang xem → gửi ngay; xem hết → gửi ngay, `done`; link video 403 → lấy link mới, vẫn tua tới phút trên tài khoản; danh sách cùng môn đánh dấu theo tiến độ trên tài khoản ở máy mới; xóa video không lỗi Promise; `GET /progress` lỗi → ẩn "Tiếp tục xem", danh sách vẫn hiện. Chạy lại FE-6 (người xem là khách, 100), FE-5 (102), FE-7 (13), TD-3 (44): đạt. **Sửa thêm ngoài prompt:** tab đang dừng mà tải lại / chuyển tab từng ghi lại vị trí cũ với giờ mới, đè mất bản vừa xem tiếp ở máy khác (sai đúng bước "mở lại ở trình duyệt 1"); giờ `xem-bai-giang.js` chỉ ghi khi vị trí đổi quá 0,2 giây so với lần ghi trước (hoặc chỗ vừa tua tới khi mở trang). "Tiếp tục xem" lấy 8 mục từ `fetchList({ status: "watching" })` và có ảnh bìa nếu server trả `thumbnailUrl`. Đã bỏ `list()` tạm thời trong `api.js`)*
- [x] **TD-5** · Trang chủ "Tiếp tục học", trang cá nhân "Lịch sử xem bài giảng" *(21/12, Chrome thật + backend thật chạy local (MongoDB 7 trong Docker) + kho giả như TD-4, thêm 10 video mẫu để thử "Xem thêm"; máy tính và cỡ điện thoại 390 px: 42 mục đạt, gồm đủ 3 nhóm Tự kiểm tra (trang chủ: "Tiếp tục học" có video xem dở, bấm vào xem tiếp đúng chỗ, xem hết thì không còn trong khối; trang cá nhân: đúng thứ tự xem gần nhất, "Xóa khỏi lịch sử" một dòng thì tải lại và máy khác cùng tài khoản đều không thấy, "Xóa toàn bộ lịch sử" xong thì trống; khách: hiện lịch sử trong trình duyệt và lời mời đăng nhập, bấm vào thì đăng nhập xong quay lại `ca-nhan.html#lich-su-xem`). Thêm: ô "Bài giảng đã xem" = `summary.done`, giảm khi xóa video đã xem hết; "Xem thêm" ra đủ 13 dòng rồi ẩn; xóa vài dòng rồi "Xem thêm" không sót, không trùng; lỗi mạng: trang chủ ẩn khối, trang cá nhân báo lỗi + "Thử lại" trong khối, phần còn lại vẫn dùng được; điện thoại không tràn ngang. Cách làm: "Tiếp tục học" lấy 2 mục (bằng số ô mẫu), có ảnh bìa nếu có `thumbnailUrl`; ô "Mục tiêu tuần" trong khối là thời gian học (mục 7, chưa làm) nên ẩn bằng `hidden`. "Xem thêm" tính trang kế tiếp theo số dòng đang hiện và bỏ dòng trùng, một lần bấm lấy tối đa 3 trang để thêm đủ 10 dòng (sau khi xóa vài dòng). Khách: nhãn môn lấy từ bảng có sẵn trong `ca-nhan.js` (trình duyệt chỉ lưu mã môn). Nhãn khối: "Lưu trên tài khoản" / "Lưu trên trình duyệt này". Chạy lại TD-4 (31), TD-3 (44; mục "mở trang không gửi gì" nay chỉ đếm PUT vì trang chủ có thêm `GET /progress`), FE-6 với khách (100), FE-5 (102), FE-7 (13): đạt. Một lượt FE-5 và một lượt TD-5 từng lỗi chập chờn khi máy tải nặng (load average 6–8; một lần `api.js` không tải được nên `KTL is not defined`); chạy lại đều đạt, có ghi log request hỏng)*
- [ ] **TD-6** · Hoàn thiện: README, cập nhật plan cũ, rà soát, merge, kiểm tra bản thật *(21/12, đã xong: README của kho-tai-lieu-static (mục "Nhớ phút đã xem", bảng trang, bảng API, những phần còn giả); MR-3 / MR-4 trong PLAN-dang-tai-file-video.md bỏ phần "Tiếp tục học" / "Lịch sử xem" (đã làm ở TD-5, theo tài khoản). Rà soát: lộ tiến độ người khác / app khác (TD-1, TD-2 kiểm tách người, tách app; TD-3 đổi tài khoản xóa hàng chờ cũ, đăng xuất dọn sạch): không thấy lỗi; hàng chờ không gửi lặp mãi (lỗi không thể khỏi thì bỏ, lỗi tạm thời thì đợi lần ghi / mở trang / rời trang sau) và không mất khi mất mạng (TD-3); đăng xuất không còn khóa `ktl.progress*` (TD-3); **giả lập 1 giờ xem** bằng đồng hồ giả của Playwright (ghi mỗi 5 giây, tạm dừng mỗi 10 phút): **66 lần `PUT /progress`**, hàng chờ trống cuối buổi (mục tiêu ≤ ~70); không có `innerHTML` với dữ liệu từ API (chỉ `tro-ly-ai.js`, đã escape); điện thoại: TD-5 (390 px), FE-6 với khách. Lưu ý: `fetch` keepalive kèm preflight CORS lúc đóng tab tùy trình duyệt có gửi được hay không; không gửi được thì hàng chờ giữ lại, gửi lần sau mở web trên máy đó (đã ghi ở mục 8). **Đã merge** `feature/watch-progress` vào `main` (21/12, fast-forward): social-media `0ceea9e..b98445c` trước, Vercel deploy xong (success) rồi mới tới kho-tai-lieu-static `e02631b..3d6a957`, Vercel deploy xong (success). **Còn lại:** chạy Tự kiểm tra trên bản thật ở máy Windows (máy Mac không tới được Vercel / Atlas), tích ô này khi xong. Tính năng mới mới chỉ chạy thử với MongoDB 7 local, chưa với Atlas)*

---

## 1. Những điều đã chốt

| Vấn đề | Cách làm |
|---|---|
| Hiện trạng | FE-6 đã nhớ phút đã xem, nhưng chỉ trong trình duyệt đang dùng (`KTL.progress`, khóa `ktl.progress.<id>`). Đổi máy, đổi trình duyệt hoặc xóa dữ liệu duyệt web là mất. |
| Lưu ở đâu | **Đã đăng nhập Google:** lưu vào MongoDB (collection mới `publicWatchProgress`), theo app + tài khoản + video. Mở ở máy khác vẫn xem tiếp. **Chưa đăng nhập:** vẫn lưu trong trình duyệt như hiện nay. |
| Khi đăng nhập | Tiến độ đang lưu trong trình duyệt (lúc còn là khách) được gộp lên tài khoản, rồi xóa khỏi trình duyệt. |
| Khi đăng xuất | Gửi nốt phần chưa gửi, rồi xóa tiến độ khỏi trình duyệt, để máy dùng chung không lộ lịch sử của người trước. |
| Hai máy cùng xem một video | Bản có thời điểm xem (`watchedAt`) mới hơn thắng. "Đã xem hết" một khi đã có thì giữ nguyên. |
| Ai thấy tiến độ | Chỉ chính người xem. Người đăng video và người khác không xem được. |
| Làm thêm | Khối "Tiếp tục học" ở trang chủ; khối "Lịch sử xem bài giảng" và ô "Bài giảng đã xem" ở trang cá nhân. |
| Chưa làm | Thời gian học (số phút thực xem), bảng vinh danh, người đăng xem tiến độ học sinh (xem mục 7). |
| Vị trí code | Như plan cũ: backend chỉ thêm file trong các thư mục `public`; file ở thư mục dùng chung đặt tên có tiền tố `public`. Không sửa admin, client. |

## 2. Luồng lưu và đọc

```
Đang xem (xem-bai-giang.html)
  mỗi 5 giây            → ghi vào trình duyệt
                           khách: ktl.progress.<id> (như hiện nay)
                           đã đăng nhập: hàng chờ ktl.progressOutbox.<userId>
  tối đa 1 lần/60 giây,
  khi tạm dừng, xem hết,
  chuyển tab, rời trang  → PUT /v1/public/progress gửi hàng chờ; thành công thì bỏ khỏi hàng chờ
Mở trang bất kỳ (đã đăng nhập)
                        → còn hàng chờ thì gửi; còn tiến độ của khách thì gộp lên tài khoản
Mở video                → GET /posts/:id trả myProgress → tua tới chỗ cũ
Danh sách video         → GET /posts trả myProgress cho từng video → thanh đã xem
Tiếp tục xem / Lịch sử  → GET /v1/public/progress
```

Gửi hỏng (mất mạng, server lỗi, trình duyệt bỏ request lúc đóng tab) thì dữ liệu vẫn nằm trong hàng chờ và được gửi lần sau. Vì vậy chỉ cần gửi lên server mỗi 60 giây mà không mất tiến độ.

---

## 3. Thiết kế chung (AI đọc mục này trước mỗi bước)

### 3.1 Dữ liệu MongoDB: `publicWatchProgress`

Model `models/publicWatchProgress.model.ts`, interface `interfaces/publicWatchProgress.interface.ts`.

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `app` | string | lấy từ header `X-App-Name` |
| `userId` | string | `id` Google trong token public |
| `postId` | ObjectId | bài đăng loại `video` |
| `position` | number (giây) | vị trí đang xem, 0 ≤ `position` ≤ `duration` |
| `duration` | number (giây) | thời lượng video, trình duyệt đọc từ thẻ `<video>`, 1 – 86400 |
| `ratio` | number 0–1 | `position / duration`, lưu sẵn để lọc |
| `done` | boolean | đã từng xem quá 95%; đã `true` thì không về `false` |
| `watchedAt` | Date | thời điểm xem tới `position` (trình duyệt gửi); lớn hơn giờ server thì hạ về giờ server |
| `createdAt`, `updatedAt` | Date | `timestamps: true` |

Index: unique `{ app, userId, postId }`; `{ app, userId, watchedAt: -1 }`; `{ app, postId }` (để xóa theo bài).

**Luật ghi** cho mỗi mục gửi lên:

1. Bài phải tồn tại, chưa xóa, là `video`, cùng app, người gửi xem được (bài `public`, hoặc bài riêng tư của chính họ). Không thì bỏ qua (`skipped`).
2. Chưa có bản ghi thì tạo mới.
3. Có rồi: `watchedAt` gửi lên mới hơn bản đang lưu thì ghi đè `position`, `duration`, `ratio`, `watchedAt`. Cũ hơn thì giữ nguyên (`stale`).
4. `done` = `done` cũ HOẶC `done` gửi lên HOẶC `ratio ≥ 0.95` (áp dụng cả khi `stale`).
5. Làm bằng một lệnh cập nhật có điều kiện, để hai request gửi cùng lúc không ghi đè nhau sai thứ tự.

Không giới hạn số mục mỗi người. Xóa bài đăng thì xóa luôn tiến độ của mọi người với bài đó.

### 3.2 API mới và thay đổi

Gốc `/v1/public`, header `X-App-Name` bắt buộc như các API khác. Mọi endpoint `/progress` cần `Authorization: Bearer <token>`.

| Method | Đường dẫn | Chức năng |
|---|---|---|
| PUT | `/progress` | Body `{ items: [{ postId, position, duration, done, watchedAt }] }` (1–100 mục; `watchedAt` là số mili giây). Trùng `postId` trong cùng request thì giữ mục `watchedAt` mới nhất. Trả `{ items: [{ postId, status }] }` với `status` = `saved` \| `stale` \| `skipped` |
| GET | `/progress` | Query `status` = `watching` \| `done` \| `all` (mặc định `all`), `page` (mặc định 1), `limit` (1–50, mặc định 12). Sắp theo `watchedAt` mới nhất trước. Trả `{ items, pagination: { page, limit, total, totalPages }, summary: { total, watching, done } }` |
| DELETE | `/progress/:postId` | Xóa một mục khỏi lịch sử. Không có thì vẫn trả 200 |
| DELETE | `/progress` | Xóa toàn bộ lịch sử xem của tôi trong app |
| GET | `/posts`, `/posts/:id` (đã có) | Có token hợp lệ: mỗi video thêm `myProgress` = `{ position, duration, done, watchedAt }` hoặc `null`. Không có token: `myProgress` = `null`. Bài tài liệu không có trường này |

- `watching` = `0.05 < ratio < 0.95` (giống luật "Tiếp tục xem" của FE-6). `done` = `done: true`. Một video xem lại từ đầu có thể nằm trong cả hai.
- Mỗi phần tử của `GET /progress`: `{ postId, position, duration, ratio, done, watchedAt, post: { id, title, subject, subjectLabel, grade, durationSec, thumbnailUrl, owner: { name, picture } } }`. Chỉ trả mục có bài còn xem được; `total` và phân trang cũng chỉ đếm những mục này (dùng aggregate `$lookup`).
- `watchedAt` trả ra dạng số mili giây, giống lúc gửi lên.
- Giới hạn số lần gọi **theo tài khoản**, không theo IP (cả lớp học dùng chung một IP): `PUT /progress` 30 lần/phút, các endpoint còn lại 60 lần/phút. Thêm tùy chọn khóa đếm vào `middlewares/public/rateLimit.middleware.ts`, mặc định vẫn đếm theo IP như cũ.
- Lỗi: 400 dữ liệu sai cả request (không phải mảng, quá 100 mục, `postId` không phải chuỗi...) · 401 chưa đăng nhập · 429 · 503 DB chưa sẵn sàng. Một mục sai (số âm, `position > duration` quá 5 giây...) thì mục đó `skipped`, các mục khác vẫn lưu.

### 3.3 Trình duyệt: `KTL.progress` trong `assets/js/api.js`

Dạng dữ liệu dùng trong trang **giữ nguyên** như FE-6: `{ t, d, title, subject, updatedAt, done }` (`t` = `position`, `d` = `duration`, `updatedAt` = `watchedAt`). Server trả `myProgress` thì `api.js` tự đổi sang dạng này.

| Chế độ | Nơi lưu |
|---|---|
| Khách | `localStorage` `ktl.progress.<id>` (như hiện nay) |
| Đã đăng nhập | Bộ nhớ tạm của trang (nạp từ server) + hàng chờ `localStorage` `ktl.progressOutbox.<userId>` = `{ <postId>: value }` cho phần chưa gửi |

Các hàm (giữ tên cũ nếu có):

- `get(id)` (đồng bộ): khách → `localStorage`; đã đăng nhập → bản `updatedAt` mới hơn giữa hàng chờ và bộ nhớ tạm.
- `remember(id, myProgress)`: nạp bản từ server vào bộ nhớ tạm. Trang gọi hàm này với `myProgress` của từng bài trước khi vẽ.
- `save(id, value)`: khách → `localStorage`; đã đăng nhập → hàng chờ + bộ nhớ tạm, rồi hẹn gửi (tối đa 1 lần mỗi 60 giây).
- `flush({ keepalive })`: gửi ngay toàn bộ hàng chờ bằng `PUT /progress`. Mỗi lần chỉ một request đang chạy. Mục nhận `saved` / `stale` / `skipped` thì bỏ khỏi hàng chờ, **trừ khi** trong lúc gửi mục đó đã có bản mới hơn. Lỗi mạng, 5xx, 429 thì giữ lại. `keepalive: true` dùng khi rời trang.
- `fetchList({ status, page, limit })` → Promise `{ items, pagination, summary }`, mỗi item = value + `id`, `thumbnailUrl`, `ownerName`, `subjectLabel`, `grade`. Khách → đọc `localStorage`, lọc và chia trang tại chỗ. Thay cho `list()` cũ (sửa các chỗ đang gọi `list()`).
- `remove(id)`, `clear()`: khách → `localStorage`; đã đăng nhập → `DELETE /progress/:postId`, `DELETE /progress`, và bỏ khỏi hàng chờ, bộ nhớ tạm.
- `mergeGuest()`: gửi mọi `ktl.progress.*` của khách lên tài khoản (chia mỗi lần 100 mục); mục nào nhận `saved` / `stale` / `skipped` thì xóa khỏi `localStorage`.
- `ratio`, `isWatched`, `WATCHED_RATIO` giữ nguyên.

Tự động:

- Mỗi trang có `api.js`, nếu đã đăng nhập: còn hàng chờ thì `flush()`, còn tiến độ khách thì `mergeGuest()`. Mỗi lần mở trang làm một lần.
- `dang-nhap.js`: lưu phiên xong gọi `mergeGuest()`, chờ tối đa 3 giây rồi mới chuyển trang.
- Người dùng bấm **Đăng xuất**: `flush({ keepalive: true })` khi token còn dùng được, rồi xóa token, hàng chờ của tài khoản đó và tiến độ khách.
- Phiên hết hạn (401) thì không gửi được: giữ hàng chờ theo `userId`. Lần sau đăng nhập đúng tài khoản đó thì gửi; đăng nhập tài khoản khác thì xóa hàng chờ của tài khoản cũ.
- `request()` nhận thêm `options.keepalive` (truyền cho `fetch`).

### 3.4 Quy ước code

Giống mục 3.6 của [PLAN-dang-tai-file-video.md](PLAN-dang-tai-file-video.md): JSON `{ status, message, data }`, comment backend tiếng Việt không dấu, kiểm tra kiểu bằng `npx tsc --noEmit -p tsconfig.json` (không dùng `npm run ts.check`, không sửa tay `dist/`), frontend JS thuần theo style `api.js`, dữ liệu đưa vào trang bằng `textContent`, phần chưa có backend thì ẩn bằng `hidden`.

File mới / sửa:

- Backend mới: `models/publicWatchProgress.model.ts`, `interfaces/publicWatchProgress.interface.ts`, `validates/public/progress.validate.ts`, `services/public/progress.service.ts`, `controllers/public/progress.controller.ts`, `routes/public/progress.route.ts` (đăng ký `/v1/public/progress` trong `routes/public/index.route.ts`).
- Backend sửa: `middlewares/public/rateLimit.middleware.ts`, `services/public/post.service.ts` (+ controller nếu cần), `controllers/public/info.controller.ts`, `docs/public-api.md`.
- Frontend sửa: `assets/js/api.js`, `dang-nhap.js`, `xem-bai-giang.js`, `bai-giang.js`, `index.html`, `ca-nhan.html`, `README.md`.
- Frontend mới: `assets/js/index.js` (trang chủ), `assets/js/ca-nhan.js` (trang cá nhân), nạp sau `api.js`.

Không cần biến môi trường mới.

---

## 4. TD-0 · Chuẩn bị (bạn tự làm)

Plan cũ đã merge vào `main` ở cả hai repo. Tạo nhánh mới từ `main` và commit file plan này:

```bash
cd social-media && git checkout main && git pull \
  && git checkout -b feature/watch-progress \
  && git add docs/PLAN-luu-tien-do-xem.md && git commit -m "docs: plan lưu tiến độ xem theo tài khoản" \
  && git push -u origin feature/watch-progress
cd ../kho-tai-lieu-static && git checkout main && git pull \
  && git checkout -b feature/watch-progress && git push -u origin feature/watch-progress
```

Để tự kiểm tra cần ít nhất 1 video **công khai** trên hệ thống. Chưa có thì đăng 1 video ngắn ở `dang-tai.html`.

---

## 5. Backend (repo `social-media`)

### TD-1 · Lưu, đọc, xóa tiến độ

```text
Đọc social-media/docs/PLAN-luu-tien-do-xem.md (mục 1, 2, 3) rồi làm bước TD-1 trong repo social-media, nhánh feature/watch-progress. Quy ước code ở mục 3.4; xem code public hiện có (post.route.ts, post.service.ts, post.validate.ts, publicError.helper.ts) để viết cùng kiểu.

1. models/publicWatchProgress.model.ts và interfaces/publicWatchProgress.interface.ts theo bảng mục 3.1 (kèm 3 index).
2. middlewares/public/rateLimit.middleware.ts: thêm tùy chọn khóa đếm (vd keyBy: (req, res) => string). Không truyền thì đếm theo IP như cũ; các route đang dùng không đổi hành vi.
3. PUT /v1/public/progress: requireApp, requireUser, rateLimit 30 lần/phút theo tài khoản, validate (validates/public/progress.validate.ts), requireDatabase. Áp dụng đúng "Luật ghi" ở mục 3.1 và cách trả kết quả ở mục 3.2. Kiểm tra bài bằng một truy vấn cho cả request (không truy vấn từng mục). Ghi bằng cập nhật có điều kiện theo watchedAt (bulkWrite / upsert), "done" chỉ bật lên, không tắt.
4. GET /v1/public/progress: requireApp, requireUser, rateLimit 60 lần/phút theo tài khoản, requireDatabase. Lọc status, phân trang, summary như mục 3.2; aggregate $lookup sang publicPosts để bỏ mục có bài đã xóa / không còn xem được, và đếm total đúng trên các mục còn lại. thumbnailUrl ký như danh sách bài đăng (dùng lại hàm có sẵn trong post.service.ts).
5. DELETE /v1/public/progress/:postId và DELETE /v1/public/progress: requireApp, requireUser, rateLimit 60 lần/phút theo tài khoản, requireDatabase. Chỉ xóa dữ liệu của chính người đó trong app.
Logic đặt trong services/public/progress.service.ts, controller chỉ gọi service; lỗi đi qua publicErrorHelper như các controller public khác.

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Rồi chạy phần "Tự kiểm tra" của TD-1 trong PLAN (cần backend chạy với MongoDB thật; máy không tới được Atlas thì ghi rõ chưa chạy được, không tích ô). Ghi kết quả vào dòng TD-1 ở mục Tiến độ, commit và push nhánh feature/watch-progress. Báo lại file đã đổi.
```

**Tự kiểm tra** (Git Bash, đã có `$API`, `$APP`, `$TOKEN` như mục 0.5 plan cũ):

```bash
VID=$(curl -s "$API/posts?kind=video&limit=1" -H "X-App-Name: $APP" | jq -r '.data.items[0].id')
NOW=$(( $(date +%s) * 1000 ))
save() {  # save <postId> <position> <watchedAt>
  curl -s -X PUT "$API/progress" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"items\":[{\"postId\":\"$1\",\"position\":$2,\"duration\":600,\"done\":false,\"watchedAt\":$3}]}" | jq -c .data.items
}
show() { curl -s "$API/progress?status=${1:-all}" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" \
  | jq -c '.data.summary, [.data.items[] | {position, done, title: .post.title}]'; }

save "$VID" 90 "$NOW"                        # saved
save "$VID" 30 "$((NOW - 60000))"            # stale (bản cũ hơn)
show watching                                # position vẫn 90
save "$VID" 590 "$((NOW + 1000))"            # saved, 98% → done
save "$VID" 100 "$((NOW + 2000))"            # saved
show all                                     # position 100, done vẫn true
save 000000000000000000000000 10 "$NOW"      # skipped (bài không có)
curl -s "$API/progress" -H "X-App-Name: $APP" | jq .message     # 401
curl -s -X DELETE "$API/progress/$VID" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" | jq .status   # true
show all                                     # không còn video đó
```

### TD-2 · `myProgress` trong bài đăng, xóa bài thì xóa tiến độ, tài liệu API

```text
Đọc social-media/docs/PLAN-luu-tien-do-xem.md (mục 1, 2, 3) rồi làm bước TD-2 trong repo social-media, nhánh feature/watch-progress. TD-1 đã xong (publicWatchProgress, /v1/public/progress).

1. GET /v1/public/posts và GET /v1/public/posts/:id: khi có người xem đăng nhập (optionalUser), mỗi bài video thêm myProgress = { position, duration, done, watchedAt } hoặc null (mục 3.2). Danh sách lấy tiến độ bằng 1 truy vấn cho cả trang ($in postId). Không token → null. Bài tài liệu không có trường này.
2. Xóa bài (DELETE /v1/public/posts/:id) thì xóa luôn mọi publicWatchProgress của bài đó trong app (lỗi thì chỉ log, không làm hỏng việc xóa bài).
3. docs/public-api.md: thêm mục "Tiến độ xem" (luồng ở mục 2 của PLAN, bảng endpoint, body, kết quả mẫu, luật ghi, giới hạn theo tài khoản, lỗi) và ghi chú myProgress ở phần danh sách / chi tiết bài. controllers/public/info.controller.ts: thêm các endpoint /progress.
4. Rà soát code TD-1 + TD-2 và sửa nếu thấy: đọc / xóa được tiến độ của người khác hoặc app khác; lưu được tiến độ cho bài riêng tư của người khác hay bài tài liệu; watchedAt ở tương lai không bị hạ về giờ server; done bị tắt; route tĩnh bị /:id chặn; thiếu index.

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Rồi chạy phần "Tự kiểm tra" của TD-2 (máy không tới được Atlas thì ghi rõ chưa chạy được, không tích ô). Ghi kết quả vào dòng TD-2, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra** (dùng lại `save` ở TD-1):

```bash
save "$VID" 200 "$(( $(date +%s) * 1000 ))"
curl -s "$API/posts/$VID" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" | jq .data.myProgress   # position 200
curl -s "$API/posts/$VID" -H "X-App-Name: $APP" | jq .data.myProgress                                      # null
curl -s "$API/posts?kind=video" -H "X-App-Name: $APP" -H "Authorization: Bearer $TOKEN" \
  | jq -c '[.data.items[] | {title, at: .myProgress.position}]'
curl -s "$API" | jq -c '[.data.endpoints[].url | select(test("progress"))]'                               # có /progress
```

- Đăng một video thử ở `dang-tai.html`, xem vài giây (hoặc `save` với id của nó), rồi xóa bài → `GET /progress` không còn mục đó.

---

## 6. Frontend (repo `kho-tai-lieu-static`)

### TD-3 · `api.js`: tiến độ theo tài khoản

```text
Đọc social-media/docs/PLAN-luu-tien-do-xem.md (mục 1, 2, 3) rồi làm bước TD-3 trong repo kho-tai-lieu-static, nhánh feature/watch-progress. Backend TD-1, TD-2 đã xong; API ở mục 3.2 và social-media/docs/public-api.md.

1. assets/js/api.js: viết lại KTL.progress theo mục 3.3 (hai chế độ khách / đã đăng nhập, bộ nhớ tạm, hàng chờ ktl.progressOutbox.<userId>, get / remember / save / flush / fetchList / remove / clear / mergeGuest, giữ ratio / isWatched / WATCHED_RATIO). Dạng value giữ nguyên như FE-6 để các trang đang dùng không phải đổi cách vẽ.
2. request() nhận thêm options.keepalive.
3. Phần "Tự động" ở mục 3.3: mở trang thì flush / mergeGuest; Đăng xuất do người dùng bấm thì flush keepalive rồi dọn; hết phiên (401) thì giữ hàng chờ theo userId; đăng nhập tài khoản khác thì xóa hàng chờ của tài khoản cũ.
4. assets/js/dang-nhap.js: lưu phiên xong gọi KTL.progress.mergeGuest(), chờ tối đa 3 giây rồi chuyển trang như cũ.
5. Tạm thời để list() cũ gọi sang fetchList cho các trang chưa sửa không bị lỗi (TD-4 sẽ bỏ).

Chạy thử bằng Chrome thật: với backend thật nếu máy tới được, không thì dùng API giả lập đúng định dạng mục 3.2 như FE-5, FE-6 của plan cũ. Kiểm tra các mục ở phần "Tự kiểm tra" của TD-3, ghi kết quả vào dòng TD-3, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra**: mở `http://localhost:8080` (đã trỏ `ktl.apiBase` về backend local), Console:

- Khách: `KTL.progress.save("<id video>", { t: 50, d: 600, title: "Thử", subject: "ly", updatedAt: Date.now(), done: false })` → có khóa `ktl.progress.<id>`. Đăng nhập → khóa đó biến mất, `GET /progress` có video với `position` 50.
- Đã đăng nhập: `save` rồi `KTL.progress.flush()` → hàng chờ trống, server có bản mới. DevTools → Network → Offline, `save` + `flush` → hàng chờ còn nguyên; bật mạng, tải lại trang → hàng chờ tự gửi.
- Bấm Đăng xuất → không còn khóa `ktl.progress*` nào trong `localStorage`.

### TD-4 · Trang xem và danh sách bài giảng

```text
Đọc social-media/docs/PLAN-luu-tien-do-xem.md (mục 1, 2, 3) rồi làm bước TD-4 trong repo kho-tai-lieu-static, nhánh feature/watch-progress. TD-3 đã xong (KTL.progress theo tài khoản).

1. assets/js/xem-bai-giang.js:
   - Có chi tiết bài thì KTL.progress.remember(post.id, post.myProgress) trước khi dựng trình phát, để tua tới chỗ cũ theo bản mới nhất (hàng chờ hoặc server).
   - Giữ lưu mỗi 5 giây như cũ (KTL.progress.save). Thêm KTL.progress.flush() khi tạm dừng, xem hết, chuyển tab (visibilitychange hidden); flush({ keepalive: true }) khi pagehide.
   - Khi lấy lại link video (lỗi 403) cũng remember myProgress mới.
   - Danh sách video bên phải: remember myProgress của từng bài trước khi vẽ dấu đang xem / đã xem.
   - Xóa video: dùng KTL.progress.remove như cũ (đã đăng nhập thì gọi DELETE).
2. assets/js/bai-giang.js: remember myProgress của từng bài trước khi vẽ thẻ (thanh đã xem). "Tiếp tục xem" lấy từ KTL.progress.fetchList({ status: "watching", limit: 8 }) thay cho list(); lỗi mạng thì ẩn khối, không làm hỏng danh sách.
3. Bỏ đường tắt list() tạm thời ở api.js nếu không còn chỗ nào dùng.
4. Khách (chưa đăng nhập) phải chạy y như trước TD-3.

Chạy thử bằng Chrome thật (backend thật hoặc API giả lập như TD-3), kiểm tra các mục ở phần "Tự kiểm tra" của TD-4, và chạy lại bộ kiểm tra FE-6 của plan cũ để chắc không hỏng gì. Ghi kết quả vào dòng TD-4, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra**:

- Hai trình duyệt khác nhau (vd Chrome và Edge) đăng nhập cùng một tài khoản Google. Ở trình duyệt 1 xem video tới phút 1:00 rồi tạm dừng. Mở video đó ở trình duyệt 2 → hiện "Đang xem tiếp từ 1:00".
- Trình duyệt 2 xem tiếp tới 2:00, đóng tab. Mở lại ở trình duyệt 1 → xem tiếp từ 2:00.
- `bai-giang.html` ở cả hai trình duyệt: thẻ video có thanh đã xem, khối "Tiếp tục xem" có video đó.
- Chưa đăng nhập: xem, đóng tab, mở lại vẫn xem tiếp được như trước.

### TD-5 · Trang chủ và trang cá nhân

```text
Đọc social-media/docs/PLAN-luu-tien-do-xem.md (mục 1, 2, 3) rồi làm bước TD-5 trong repo kho-tai-lieu-static, nhánh feature/watch-progress. TD-3, TD-4 đã xong. Đọc kỹ HTML và CSS của index.html, ca-nhan.html; dùng lại class và markup mẫu có sẵn.

Chỉ làm 2 khối dưới đây; các khối khác của hai trang giữ nguyên (thuộc MR-3 / MR-4 của plan cũ).

1. index.html → tạo assets/js/index.js (nạp sau api.js): khối "Tiếp tục học" lấy từ KTL.progress.fetchList({ status: "watching", limit: <số ô của khối mẫu> }). Mỗi mục: tiêu đề, "Đã xem tới 12:34 / 45:10", % (vòng / thanh có sẵn), ảnh bìa hoặc nền màu sub-<môn>, link xem-bai-giang.html?id=... Link "Tất cả" → ca-nhan.html#lich-su-xem. Không có mục nào thì ẩn khối. Xóa mục mẫu cứng.
2. ca-nhan.html → tạo assets/js/ca-nhan.js (nạp sau api.js):
   - Khối "Lịch sử xem bài giảng" (#lich-su-xem): KTL.progress.fetchList({ status: "all", page, limit: 10 }). Mỗi dòng giữ dạng .history-row mẫu: tiêu đề, "Môn Lớp · Người đăng · xem lần cuối <KTL.timeAgo>", "Dừng ở 12:34 / 45:10 (28%)" hoặc "Đã xem hết 41:05", nút "Xem tiếp từ 12:34" hoặc "Xem lại" (link xem-bai-giang.html?id=...), nút nhỏ "Xóa khỏi lịch sử". Cuối khối: "Xem thêm" (trang sau) và "Xóa toàn bộ lịch sử" (confirm → KTL.progress.clear()). Rỗng: "Bạn chưa xem bài giảng nào" + link bai-giang.html. Xóa các dòng mẫu cứng.
   - Ô số liệu "Bài giảng đã xem" = summary.done.
   - Khách (chưa đăng nhập): vẫn hiện lịch sử trong trình duyệt, kèm dòng "Đăng nhập để lưu lịch sử trên mọi thiết bị" (link đăng nhập, quay lại đúng trang).
   - Lỗi mạng: hiện lỗi + nút "Thử lại" trong khối, không làm hỏng phần còn lại của trang.

Chạy thử bằng Chrome thật (backend thật hoặc API giả lập), cả máy tính và cỡ màn hình điện thoại. Kiểm tra các mục ở phần "Tự kiểm tra" của TD-5, ghi kết quả vào dòng TD-5, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra**:

- Trang chủ: "Tiếp tục học" có video đang xem dở, bấm vào xem tiếp đúng chỗ; xem hết video đó thì nó không còn trong khối.
- Trang cá nhân: lịch sử đúng thứ tự xem gần nhất; "Xóa khỏi lịch sử" một dòng, tải lại trang không thấy dòng đó, máy khác cũng không thấy; "Xóa toàn bộ lịch sử" xong thì trống.
- Chưa đăng nhập: trang cá nhân hiện lịch sử trong trình duyệt và lời mời đăng nhập.

### TD-6 · Hoàn thiện, merge, kiểm tra bản thật

```text
Đọc social-media/docs/PLAN-luu-tien-do-xem.md (mục 1, 2, 3) rồi làm bước TD-6 ở cả hai repo, nhánh feature/watch-progress. TD-1 → TD-5 đã xong.

1. kho-tai-lieu-static/README.md: ghi tiến độ xem lưu theo tài khoản (khách thì lưu trong trình duyệt), trang chủ "Tiếp tục học" và trang cá nhân "Lịch sử xem bài giảng" đã dùng dữ liệu thật; liệt kê lại những phần vẫn còn là dữ liệu giả.
2. social-media/docs/PLAN-dang-tai-file-video.md: sửa MR-3 (bỏ phần "Tiếp tục học") và MR-4 (bỏ tab "Lịch sử xem"), ghi là đã làm trong PLAN-luu-tien-do-xem.md, để sau này không làm lại bằng localStorage.
3. Rà soát toàn bộ thay đổi của plan này: lộ tiến độ của người khác; hàng chờ gửi lặp vô hạn hoặc mất dữ liệu khi mất mạng; đăng xuất còn sót dữ liệu trong localStorage; số request lên server khi xem 1 giờ (mục tiêu ≤ ~70); innerHTML với dữ liệu từ API; chạy được trên điện thoại.
4. Merge feature/watch-progress vào main ở social-media trước (để Vercel deploy API mới), rồi tới kho-tai-lieu-static. Push.
5. Chạy phần "Tự kiểm tra" của TD-6 trên bản thật (chỉ máy tới được Vercel / Atlas; không thì ghi rõ chưa làm). Ghi kết quả vào dòng TD-6, commit và push.
```

**Tự kiểm tra** trên `https://kho-tai-lieu-static.vercel.app`:

- Máy tính và điện thoại cùng đăng nhập một tài khoản: xem ở máy này, xem tiếp ở máy kia đúng chỗ.
- Xem trên điện thoại rồi khóa màn hình giữa chừng → mở trên máy tính vẫn đúng chỗ (sai lệch không quá ~1 phút).
- Trang chủ và trang cá nhân hiện đúng lịch sử; đăng xuất rồi đăng nhập tài khoản khác không thấy lịch sử của người trước.

---

## 7. Để sau (chưa làm, chỉ ghi lại)

- **Thời gian học**: đếm số giây thực sự xem (không tính lúc tạm dừng, tua), thêm trường `watchedSeconds` theo ngày; dùng cho tổng thời gian, biểu đồ 7 ngày, mục tiêu tuần ở trang cá nhân.
- **Bảng vinh danh** và **người đăng xem tiến độ học sinh**: nếu làm, tên học sinh hiện bằng tên + ảnh Google, có ô "Không hiện tôi trên bảng vinh danh" ở trang cá nhân (đã chốt 21/12).
- **Video YouTube** (MR-2 của plan cũ): muốn lưu tiến độ thì cần YouTube IFrame Player API.

## 8. Lưu ý và rủi ro

- **Máy dùng chung:** khách xem trên máy dùng chung rồi người khác đăng nhập thì tiến độ của khách được gộp vào tài khoản người đó. Chấp nhận được vì chỉ là vị trí xem.
- **Đóng tab đột ngột:** một số trình duyệt bỏ request gửi lúc rời trang. Hàng chờ vẫn giữ và gửi lần sau mở web trên máy đó; máy khác có thể thấy vị trí cũ hơn tối đa ~1 phút cho tới lúc đó.
- **Đồng hồ máy sai:** `watchedAt` do trình duyệt gửi. Giờ ở tương lai đã bị server hạ xuống; máy chạy chậm giờ có thể bị máy khác ghi đè, chấp nhận được.
- **Số request:** mỗi người xem 1 giờ tốn khoảng 60–70 lần gọi `PUT /progress` (mỗi phút 1 lần + lúc tạm dừng / chuyển tab). Cần giảm thì tăng khoảng 60 giây trong `api.js`.
- **MongoDB tạm dừng:** `/progress` trả 503; trình duyệt vẫn giữ hàng chờ và xem tiếp được theo bản trong máy.
