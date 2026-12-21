# API public

Nhóm API dành cho frontend bên ngoài gọi vào để dùng 5 chức năng: **trò chuyện với AI**, **đăng nhập bằng Google**, **đăng tài liệu & video**, **lưu tiến độ xem video theo tài khoản** và **hỏi đáp theo bài đăng**.

- Trò chuyện với AI và đăng nhập Google không dùng MongoDB, nên vẫn chạy khi database đang tạm dừng.
- Tài liệu & video cần MongoDB (lưu bài đăng) và kho lưu file Backblaze B2 (lưu tệp). Khi một trong hai chưa sẵn sàng, chỉ các endpoint này trả 503; hai chức năng kia vẫn chạy.
- Tiến độ xem video cần MongoDB (không cần kho lưu file).
- Hỏi đáp theo bài đăng cần MongoDB; tin mới đến ngay khi có Ably (`ABLY_API_KEY`), không có thì frontend hỏi lại server.
- Gọi được từ mọi domain (CORS mở), trả về JSON dạng `{ status, message, data }`.
- Địa chỉ gốc: `https://social-media-taupe-pi.vercel.app/v1/public`
- Mở địa chỉ gốc bằng trình duyệt để xem danh sách endpoint.

| Method | Đường dẫn | Chức năng |
|---|---|---|
| `POST` | `/v1/public/ai/chat` | Gửi câu hỏi, nhận câu trả lời từ AI (Gemini) |
| `GET` | `/v1/public/auth/google?redirect=<URL>` | Mở trang đăng nhập Google, xong quay về `<URL>` kèm token |
| `GET` | `/v1/public/auth/me` | Lấy thông tin người dùng từ token |
| | `/v1/public/uploads/...`, `/v1/public/posts/...` | Đăng, xem, sửa, xóa, tải tài liệu & video (mục 3) |
| | `/v1/public/progress/...` | Lưu, đọc, xóa phút đã xem của từng video theo tài khoản (mục 4) |
| | `/v1/public/chat/...` | Hỏi đáp theo bài đăng: tin, cảm xúc, ghim, hộp tin, token realtime (mục 5) |

---

## 1. Trò chuyện với AI

`POST /v1/public/ai/chat`

API không lưu lịch sử. Muốn AI nhớ các câu trước, frontend gửi kèm `history`.

**Body (JSON)**

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| `message` | string | có | Câu hỏi mới, tối đa 4000 ký tự |
| `history` | mảng `{ role, content }` | không | Các lượt trước, cũ nhất trước. `role` là `"user"` hoặc `"model"` (`"assistant"` cũng được). Tối đa 50 phần tử, server chỉ dùng 20 lượt cuối |
| `system` | string | không | Hướng dẫn cho AI (vai trò, giọng văn, ngôn ngữ), tối đa 2000 ký tự |

**Ví dụ**

```js
const res = await fetch("https://social-media-taupe-pi.vercel.app/v1/public/ai/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    message: "Chu kì con lắc lò xo phụ thuộc vào gì?",
    history: [
      { role: "user", content: "Chào bạn" },
      { role: "model", content: "Chào bạn, mình giúp gì được?" },
    ],
    system: "Bạn là trợ lý ôn thi THPTQG, trả lời bằng tiếng Việt.",
  }),
});
const json = await res.json();
// json = { status: true, message: "OK", data: { reply: "...", model: "gemini-2.5-flash" } }
```

**Lỗi thường gặp**

| HTTP | Khi nào |
|---|---|
| 400 | Thiếu `message`, sai kiểu dữ liệu hoặc quá dài |
| 429 | Gửi quá nhiều (mặc định 20 lần/phút mỗi IP) hoặc hết quota Gemini. Xem header `Retry-After` |
| 502 | Gemini đang lỗi, thử lại sau |

---

## 2. Đăng nhập bằng Google

Luồng chuyển trang (redirect), không cần thư viện gì ở frontend.

**Bước 1.** Chuyển người dùng tới:

```
https://social-media-taupe-pi.vercel.app/v1/public/auth/google?redirect=<URL trang của bạn>
```

```js
const back = location.origin + "/dang-nhap.html";
location.href = "https://social-media-taupe-pi.vercel.app/v1/public/auth/google?redirect=" + encodeURIComponent(back);
```

**Bước 2.** Sau khi chọn tài khoản Google, trình duyệt quay về `<URL trang của bạn>` với kết quả nằm sau dấu `#`:

- Thành công: `...#token=<JWT>`
- Thất bại: `...#error=<mã lỗi>` (`access_denied` khi người dùng bấm hủy, `token_exchange_failed`, `user_info_failed`, `email_not_verified`, `unknown_error`)

```js
const params = new URLSearchParams(location.hash.slice(1));
const token = params.get("token");
if (token) {
  localStorage.setItem("token", token);
  history.replaceState(null, "", location.pathname); // xóa token khỏi thanh địa chỉ
}
```

**Bước 3.** Lấy thông tin người dùng:

```js
const res = await fetch("https://social-media-taupe-pi.vercel.app/v1/public/auth/me", {
  headers: { Authorization: "Bearer " + localStorage.getItem("token") },
});
// { status: true, data: { id, email, name, picture, provider: "google" } }
```

Token có hạn 7 ngày. Hết hạn thì `/auth/me` trả 401, cho người dùng đăng nhập lại. Đăng xuất chỉ cần xóa token ở frontend.

**Trang nào được nhận token?** Để tránh trang lạ lấy token, `redirect` chỉ chấp nhận:

- `https://kho-tai-lieu-static.vercel.app`
- `http://localhost:<cổng bất kỳ>` và `http://127.0.0.1:<cổng bất kỳ>` (để chạy thử trên máy)
- Các domain thêm vào biến môi trường `PUBLIC_REDIRECT_ORIGINS` trên Vercel, cách nhau bằng dấu phẩy, ví dụ `https://nhom-2.vercel.app,https://nhom-3.netlify.app`. Đặt `*` để cho phép mọi domain.

Không mở được trang từ `file://`: hãy chạy một web server nhỏ, ví dụ `npx serve .` hoặc `python3 -m http.server`.

---

## 3. Tài liệu & video

Người dùng đăng nhập Google (mục 2) rồi đăng tài liệu (PDF, Word, PowerPoint, Excel, ảnh) hoặc video bài giảng. Trình duyệt gửi tệp **thẳng lên kho B2** bằng URL đã ký sẵn; tệp không đi qua server (Vercel chỉ nhận request tối đa 4,5 MB).

**Quy ước chung**

- Mọi request gửi header `X-App-Name: <tên app>`. App có sẵn: `kho-tai-lieu-static`; thêm app khác ở mục 3.8. Mỗi app chỉ thấy dữ liệu của mình. Thiếu hoặc sai tên app → 400.
- Endpoint cần đăng nhập thì gửi `Authorization: Bearer <token>` (token lấy ở mục 2).
- Kết quả không bao giờ chứa email người đăng.

### 3.1 Đăng một tài liệu: 3 bước

1. `POST /uploads/sign`: xin URL tải lên.
2. `PUT` tệp lên URL đó: gửi thẳng tới kho, có thanh %.
3. `POST /posts`: tạo bài đăng từ `key` của tệp.

```js
const API = "https://social-media-taupe-pi.vercel.app/v1/public";
const APP = "kho-tai-lieu-static";

async function api(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: {
      "X-App-Name": APP,
      "Content-Type": "application/json",
      Authorization: "Bearer " + localStorage.getItem("token"),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json();
  if (!json.status) throw new Error(json.message);
  return json.data;
}

// Bước 2: gửi tệp lên kho, báo % qua onProgress. fetch không báo được % tải lên nên dùng XMLHttpRequest.
function putFile(sign, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(sign.method, sign.uploadUrl);
    for (const [name, value] of Object.entries(sign.headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status === 200 ? resolve() : reject(new Error("Upload failed: " + xhr.status)));
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(file);
  });
}

const file = document.querySelector("#file").files[0]; // <input type="file" id="file">

// Bước 1
const sign = await api("POST", "/uploads/sign", { purpose: "document", fileName: file.name, size: file.size });
// Bước 2
await putFile(sign, file, (percent) => console.log(percent + "%"));
// Bước 3
const post = await api("POST", "/posts", {
  kind: "document",
  title: "Sóng cơ – Giao thoa sóng",
  subject: "ly",
  grade: 12,
  docType: "chuyen-de",
  hasAnswer: true,
  tags: ["sóng cơ", "thptqg"],
  file: { key: sign.key, name: file.name },
});
location.href = "chi-tiet-tai-lieu.html?id=" + post.id;
```

- Bước 2 phải gửi **đúng** các header trong `sign.headers` (server tự chọn `Content-Type` theo đuôi tệp) và **đúng tệp** có dung lượng đã khai ở bước 1; sai thì kho trả 403. Không cần thanh % thì dùng `await fetch(sign.uploadUrl, { method: "PUT", headers: sign.headers, body: file })`.
- URL tải lên có hạn 2 giờ. Người dùng bỏ dở (bấm X, Hủy) thì gọi `DELETE /uploads` với `{ key }` để xóa tệp và trả lại dung lượng.
- **Video:** bước 1 dùng `purpose: "video"`, bước 3 dùng `kind: "video"`. Video có thể kèm tối đa 3 tài liệu (`purpose: "attachment"`) và 1 ảnh bìa (`purpose: "thumbnail"`); mỗi tệp đi đủ bước 1 và 2, rồi bước 3 gửi một lần:

```js
// Thời lượng video, đọc trước khi tải lên
const durationSec = await new Promise((resolve) => {
  const video = document.createElement("video");
  video.preload = "metadata";
  video.onloadedmetadata = () => resolve(Math.round(video.duration));
  video.onerror = () => resolve(null);
  video.src = URL.createObjectURL(videoFile);
});

await api("POST", "/posts", {
  kind: "video",
  title: "Bài giảng giao thoa sóng",
  subject: "ly",
  durationSec,
  file: { key: videoSign.key, name: videoFile.name },
  attachments: [{ key: pdfSign.key, name: pdfFile.name }],
  thumbnail: { key: imageSign.key },
});
```

### 3.2 Danh sách endpoint

Cột "Đăng nhập": `có` = bắt buộc token; `tùy` = không bắt buộc, có token thì server biết người xem có phải chủ bài không.

| Method | Đường dẫn | Đăng nhập | Chức năng |
|---|---|---|---|
| `GET` | `/uploads/config` | không | Giới hạn, định dạng, danh sách môn, loại tài liệu, lớp (để dựng form) |
| `GET` | `/uploads/usage` | có | Dung lượng đã dùng `{ usedBytes, quotaBytes }` |
| `POST` | `/uploads/sign` | có | Xin URL tải lên |
| `DELETE` | `/uploads` | có | Xóa tệp đã tải lên nhưng chưa đăng |
| `POST` | `/posts` | có | Tạo bài đăng |
| `GET` | `/posts` | tùy | Danh sách: lọc, tìm, sắp xếp, phân trang. `mine=1` = bài của tôi. Có token: video kèm `myProgress` (mục 4.6) |
| `GET` | `/posts/:id` | tùy | Chi tiết, kèm URL xem tệp. Có token: video kèm `myProgress` |
| `PATCH` | `/posts/:id` | có (chủ bài) | Sửa thông tin, không đổi tệp |
| `DELETE` | `/posts/:id` | có (chủ bài) | Xóa bài và xóa hẳn tệp trong kho |
| `POST` | `/posts/:id/view` | không | +1 lượt xem |
| `POST` | `/posts/:id/download` | tùy | +1 lượt tải, trả link tải xuống |

Mọi đường dẫn bắt đầu bằng `/v1/public`.

### 3.3 Body, query và kết quả

**`GET /uploads/config`**

```json
{
  "app": "kho-tai-lieu-static",
  "storageConfigured": true,
  "limits": { "document": 50, "video": 500, "attachment": 50, "thumbnail": 2 },
  "formats": { "document": ["pdf", "doc", "docx", "..."], "video": ["mp4", "webm"], "...": [] },
  "subjects": [{ "value": "toan", "label": "Toán" }, { "value": "ly", "label": "Vật lí" }, "..."],
  "docTypes": [{ "value": "de-thi", "label": "Đề thi thử" }, "..."],
  "grades": [{ "value": 10, "label": "Lớp 10" }, "..."],
  "quotaMb": 1024,
  "maxAttachments": 3,
  "maxTags": 10
}
```

`limits` tính bằng MB. `quotaMb` = `null` nghĩa là không giới hạn.

**`POST /uploads/sign`**

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `purpose` | `"document"` \| `"video"` \| `"attachment"` \| `"thumbnail"` | `attachment` = tài liệu kèm video, `thumbnail` = ảnh bìa video |
| `fileName` | string, 1–255 ký tự | Tên tệp gốc, server lấy đuôi tệp từ đây |
| `size` | số nguyên (byte) | `file.size` |

```json
{
  "key": "kho-tai-lieu-static/document/20261219-a1b2c3d4e5/de-thi-thu.pdf",
  "uploadUrl": "https://s3.us-west-004.backblazeb2.com/kho-tai-lieu-static/...?X-Amz-Signature=...",
  "method": "PUT",
  "headers": { "Content-Type": "application/pdf" },
  "expiresIn": 7200,
  "maxBytes": 52428800
}
```

**`DELETE /uploads`**: body `{ "key": "..." }` → `{ key }`. Tệp đã gắn vào bài thì trả 409 (muốn xóa thì xóa bài).

**`POST /posts`**

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| `kind` | `"document"` \| `"video"` | có | |
| `title` | string, 1–200 ký tự | có | |
| `description` | string, ≤ 5000 ký tự | không | |
| `subject` | `toan` `ly` `hoa` `sinh` `van` `anh` `su` `dia` `gdcd` `tin` `khac` | có | Nhãn tiếng Việt: xem `/uploads/config` |
| `grade` | `10` \| `11` \| `12` \| `null` | không | |
| `docType` | `de-thi` `chuyen-de` `ly-thuyet` `so-do-tu-duy` `khac` \| `null` | không | Chỉ tài liệu |
| `hasAnswer` | boolean | không | "Có đáp án / lời giải", chỉ tài liệu |
| `tags` | string[] | không | Tối đa 10 thẻ, mỗi thẻ ≤ 30 ký tự. Server viết thường, bỏ trùng |
| `visibility` | `"public"` \| `"private"` | không | Mặc định `public`; `private` = chỉ mình tôi |
| `allowDownload` | boolean | không | Mặc định `true`. `false` thì chỉ chủ bài tải được |
| `file` | `{ key, name }` | có | `key` từ bước 1; `name` là tên hiển thị và tên khi tải xuống |
| `attachments` | `[{ key, name }]` | không | Chỉ video, tối đa 3 |
| `thumbnail` | `{ key }` | không | Chỉ video |
| `durationSec` | số ≥ 0 | không | Chỉ video |

Thành công trả **201** với chi tiết bài (như `GET /posts/:id`). Mỗi tệp chỉ dùng được cho một bài.

**`GET /posts`**: query, mọi tham số đều không bắt buộc. Giá trị không hợp lệ thì bị bỏ qua, không báo lỗi.

| Tham số | Ví dụ | Ghi chú |
|---|---|---|
| `kind` | `document` | `document` hoặc `video` |
| `subject`, `grade`, `docType` | `subject=ly,hoa` `grade=11,12` | Nhiều giá trị cách nhau dấu phẩy |
| `ext` | `ext=doc,docx` | Đuôi tệp chính |
| `hasAnswer` | `1` | Chỉ bài có đáp án |
| `q` | `song co` | Tìm theo tiêu đề, thẻ, tên người đăng. Không phân biệt dấu, hoa thường; mọi từ đều phải khớp (tối đa 5 từ) |
| `sort` | `views` | `newest` (mặc định), `views`, `downloads` |
| `page`, `limit` | `page=2&limit=12` | Mặc định trang 1, 12 bài; `limit` tối đa 50 |
| `mine` | `1` | Bài của tôi, gồm cả bài riêng tư. Cần đăng nhập, thiếu token → 401 |
| `exclude` | `<id>` | Bỏ một bài (dùng cho "tài liệu tương tự") |

```json
{
  "items": [
    {
      "id": "6b26a3146beb64dafd0c5e55",
      "kind": "document",
      "title": "Sóng cơ – Giao thoa sóng",
      "subject": "ly",
      "subjectLabel": "Vật lí",
      "grade": 12,
      "docType": "chuyen-de",
      "docTypeLabel": "Chuyên đề",
      "hasAnswer": true,
      "tags": ["sóng cơ", "thptqg"],
      "visibility": "public",
      "file": { "name": "Đề thi thử.pdf", "size": 1048576, "ext": "pdf" },
      "durationSec": null,
      "thumbnailUrl": null,
      "owner": { "name": "Nguyễn Văn A", "picture": "https://lh3.googleusercontent.com/..." },
      "stats": { "views": 12, "downloads": 3 },
      "createdAt": "2026-12-19T08:00:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

Bài **video** có thêm trường `myProgress`: gửi kèm token thì là tiến độ xem của chính người đó (`{ position, duration, done, watchedAt }`, mục 4.6), chưa xem hoặc không gửi token thì `null`. Bài tài liệu không có trường này.

**`GET /posts/:id`**: các trường như một phần tử danh sách, thêm:

```json
{
  "description": "Tổng hợp lý thuyết và bài tập...",
  "allowDownload": true,
  "fileUrl": "https://s3.us-west-004.backblazeb2.com/kho-tai-lieu-static/...?X-Amz-Signature=...",
  "attachments": [{ "name": "Đáp án.pdf", "size": 20480, "ext": "pdf", "url": "https://..." }],
  "isOwner": false,
  "canDownload": true,
  "updatedAt": "2026-12-19T08:00:00.000Z"
}
```

Bài video có thêm `myProgress` như ở danh sách. Bài không có, đã xóa, hoặc là bài riêng tư của người khác → 404 `Post not found`.

**`PATCH /posts/:id`**: gửi trường nào thì sửa trường đó, cùng luật với `POST /posts`: `title`, `description`, `subject`, `grade`, `docType`, `hasAnswer`, `tags`, `visibility`, `allowDownload`. Không sửa được tệp, `kind`, `durationSec`. Với video, `docType` và `hasAnswer` bị bỏ qua. Trả chi tiết bài.

**`DELETE /posts/:id`** → `{ id }`. Tệp chính, tài liệu kèm, ảnh bìa bị xóa hẳn khỏi kho. Video thì tiến độ xem của mọi người với video đó cũng bị xóa.

**`POST /posts/:id/view`** → `{ views }`. Chỉ tính bài công khai. Nên gọi một lần mỗi phiên (đánh dấu trong `sessionStorage`).

**`POST /posts/:id/download`** → `{ url, fileName, size }`. Thêm `?attachment=0` để tải tài liệu kèm thứ nhất (đếm từ 0). Mở `url` là trình duyệt tải tệp về với đúng tên gốc tiếng Việt:

```js
const { url } = await api("POST", `/posts/${id}/download`);
location.href = url;
```

### 3.4 Hiển thị tệp

- `fileUrl`, `attachments[].url`, `thumbnailUrl` là link xem có hạn 6 giờ, dùng thẳng cho `<iframe>` (PDF), `<img>`, `<video src>` (tua được). Hết hạn thì gọi lại `GET /posts/:id` để lấy link mới.
- Word, PowerPoint, Excel: dùng Office viewer `https://view.officeapps.live.com/op/embed.aspx?src=` + `encodeURIComponent(fileUrl)`. Link tệp khi đó được gửi cho Microsoft, kể cả bài riêng tư.
- Link tải xuống có hạn 10 phút: lấy ngay khi người dùng bấm "Tải xuống", không lưu lại.
- Muốn chia sẻ thì gửi link trang chi tiết, không gửi link tệp.

### 3.5 Lỗi thường gặp

| HTTP | Khi nào |
|---|---|
| 400 | Thiếu hoặc sai `X-App-Name`; dữ liệu sai (`message` ghi rõ trường nào); sai định dạng tệp; tệp chưa tải lên hoặc đã dùng cho bài khác (`File not found or already used, please upload again`) |
| 401 | Chưa đăng nhập, token sai hoặc hết hạn |
| 403 | Không phải chủ bài; email không được phép đăng; chủ bài không cho tải. Kho trả 403 khi bước 2 gửi sai header hoặc sai tệp |
| 404 | Không có bài, bài đã xóa hoặc là bài riêng tư của người khác |
| 409 | Hủy (`DELETE /uploads`) một tệp đã gắn vào bài |
| 413 | Tệp quá lớn, vượt hạn mức của người dùng, hoặc kho đã đầy |
| 429 | Gửi quá nhiều, xem header `Retry-After` |
| 503 | Database đang tạm dừng, hoặc kho lưu file chưa cấu hình hay đang lỗi. Thử lại sau |

### 3.6 Giới hạn

| `purpose` | Đuôi tệp | Tối đa |
|---|---|---|
| `document`, `attachment` | pdf, doc, docx, ppt, pptx, xls, xlsx, jpg, jpeg, png, webp | 50 MB |
| `video` | mp4, webm | 500 MB |
| `thumbnail` | jpg, jpeg, png, webp | 2 MB |

- Mỗi người được dùng 1 GB trong mỗi app; cả kho tối đa 9 GB (dùng chung cho mọi app). Tệp đã tải lên nhưng chưa đăng vẫn tính dung lượng cho tới khi gọi `DELETE /uploads`.
- Số lần gọi mỗi phút cho mỗi IP: `/uploads/sign` 30, `POST /posts` 20, `/view` 60, `/download` 30.
- Kho đang dùng gói miễn phí: cả kho chỉ được khoảng **1 GB tải xuống mỗi ngày** (xem, phát video, tải xuống đều tính). Vượt thì tệp không mở được tới hết ngày. Video dài, nhiều người xem nên đăng lên YouTube.
- Video nên là MP4 (H.264) để phát được trên mọi máy. Kho không nén hay đổi độ phân giải video.

### 3.7 Đặt CORS cho bucket

Trình duyệt gửi tệp thẳng lên B2 nên bucket phải cho phép domain của frontend. Chạy trong thư mục `social-media` (dùng key trong `.env`):

```bash
npx ts-node scripts/publicStorageCors.ts          # đặt quy tắc CORS rồi in quy tắc hiện tại
npx ts-node scripts/publicStorageCors.ts --show   # chỉ xem
```

- Domain được phép: `https://kho-tai-lieu-static.vercel.app`, `http://localhost:8080`, `http://localhost:5500` (và `127.0.0.1` cùng cổng), cộng các domain trong `PUBLIC_REDIRECT_ORIGINS` của `.env`. Khác với đăng nhập Google, localhost chỉ chạy ở cổng 8080 và 5500.
- Script báo `AccessDenied` (key không có quyền sửa cài đặt bucket): nhập tạm key quản trị B2 vào biến `B2_ADMIN_KEY_ID`, `B2_ADMIN_KEY` ngay trong terminal rồi chạy lại. Không ghi key này vào `.env` hay Vercel.

### 3.8 Thêm một khách hàng (frontend) mới

1. Đặt tên app: chữ thường, số, gạch ngang, 3–50 ký tự, ví dụ `nhom-2`. Thêm vào `PUBLIC_APPS` trên Vercel (cách nhau dấu phẩy), rồi Redeploy.
2. Thêm domain của frontend vào `PUBLIC_REDIRECT_ORIGINS` cả trên Vercel lẫn `.env` máy chạy script, rồi chạy lại `npx ts-node scripts/publicStorageCors.ts` (mục 3.7).
3. Frontend gửi header `X-App-Name: nhom-2`. Dữ liệu tự tách riêng, không cần sửa backend.

## 4. Tiến độ xem video

Người xem **đã đăng nhập** được lưu phút đã xem của từng video lên server, nên đổi máy, đổi trình duyệt vẫn xem tiếp đúng chỗ. Dữ liệu tách theo app + tài khoản + video; chỉ chính người xem đọc được (người đăng video cũng không xem được). Người xem chưa đăng nhập thì frontend tự lưu trong trình duyệt, server không nhận.

**Quy ước chung**: header `X-App-Name` như mục 3, mọi endpoint `/progress` cần `Authorization: Bearer <token>`. Thời lượng, vị trí tính bằng **giây**; `watchedAt` là **mili giây** (`Date.now()`), cả khi gửi lên lẫn khi trả về.

### 4.1 Luồng lưu và đọc

```
Đang xem              mỗi 5 giây: ghi vào trình duyệt (hàng chờ)
                      tối đa 1 lần / 60 giây, và khi tạm dừng, xem hết, chuyển tab, rời trang:
                      PUT /progress gửi cả hàng chờ; thành công thì bỏ khỏi hàng chờ
Mở video              GET /posts/:id trả myProgress → tua tới position
Danh sách video       GET /posts trả myProgress cho từng video → thanh đã xem
Tiếp tục xem, lịch sử GET /progress?status=watching | all
```

Gửi hỏng (mất mạng, server lỗi, trình duyệt bỏ request lúc đóng tab) thì giữ lại trong hàng chờ, gửi lần sau. Vì vậy gửi mỗi 60 giây là đủ, không mất tiến độ.

### 4.2 Danh sách endpoint

| Method | Đường dẫn | Chức năng |
|---|---|---|
| `PUT` | `/progress` | Lưu tiến độ của 1–100 video một lần |
| `GET` | `/progress` | Lịch sử xem của tôi: lọc, phân trang, đếm |
| `DELETE` | `/progress/:postId` | Xóa một video khỏi lịch sử. Không có thì vẫn trả 200 |
| `DELETE` | `/progress` | Xóa toàn bộ lịch sử xem của tôi trong app |

### 4.3 `PUT /progress`

```json
{
  "items": [
    { "postId": "6b26a3146beb64dafd0c5e56", "position": 754.2, "duration": 2710, "done": false, "watchedAt": 1797825000000 }
  ]
}
```

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `postId` | string | id bài video |
| `position` | số ≥ 0 (giây) | Vị trí đang xem. Lớn hơn `duration` tối đa 5 giây thì được kẹp về `duration` |
| `duration` | số 1 – 86400 (giây) | Thời lượng đọc từ thẻ `<video>` |
| `done` | boolean | Không bắt buộc (mặc định `false`). `true` = đã xem quá 95% |
| `watchedAt` | số (mili giây) | Thời điểm xem tới `position`. Lớn hơn giờ server thì bị hạ về giờ server |

Kết quả, mỗi `postId` một dòng (gửi trùng `postId` thì chỉ giữ mục `watchedAt` mới nhất):

```json
{ "items": [{ "postId": "6b26a3146beb64dafd0c5e56", "status": "saved" }] }
```

| `status` | Ý nghĩa | Frontend nên |
|---|---|---|
| `saved` | Đã lưu | Bỏ khỏi hàng chờ |
| `stale` | Server đang có bản `watchedAt` mới hơn (xem ở máy khác), giữ bản đó. `done` vẫn được bật nếu bản gửi lên đã xem quá 95% | Bỏ khỏi hàng chờ |
| `skipped` | Mục sai (số âm, `position` lố quá 5 giây...), hoặc bài không có, đã xóa, không phải video, khác app, là bài riêng tư của người khác | Bỏ khỏi hàng chờ, không gửi lại |

Luật ghi: chưa có thì tạo mới; có rồi thì `watchedAt` mới hơn mới được ghi đè vị trí; "đã xem hết" (`done`) một khi đã có thì không mất, kể cả khi xem lại từ đầu. Server ghi mỗi mục bằng một lệnh cập nhật có điều kiện, nên hai máy gửi cùng lúc không ghi đè nhau sai thứ tự.

Rời trang thì gửi bằng `fetch(..., { keepalive: true })` để request không bị hủy khi tab đóng:

```js
fetch(API + "/progress", {
  method: "PUT",
  keepalive: true,
  headers: { "Content-Type": "application/json", "X-App-Name": "kho-tai-lieu-static", Authorization: "Bearer " + token },
  body: JSON.stringify({ items }),
});
```

### 4.4 `GET /progress`

| Tham số | Ví dụ | Ghi chú |
|---|---|---|
| `status` | `watching` | `watching` = đang xem dở (5% < `ratio` < 95%), `done` = đã xem hết, `all` (mặc định). Một video xem lại từ đầu có thể nằm trong cả `watching` và `done` |
| `page`, `limit` | `page=2&limit=10` | Mặc định trang 1, 12 mục; `limit` tối đa 50 |

Sắp theo `watchedAt` mới nhất trước. Mục có bài đã xóa, không còn xem được (chuyển thành riêng tư của người khác) bị bỏ qua và không được đếm.

```json
{
  "items": [
    {
      "postId": "6b26a3146beb64dafd0c5e56",
      "position": 754.2,
      "duration": 2710,
      "ratio": 0.278,
      "done": false,
      "watchedAt": 1797825000000,
      "post": {
        "id": "6b26a3146beb64dafd0c5e56",
        "title": "Con lắc lò xo – Dao động điều hòa",
        "subject": "ly",
        "subjectLabel": "Vật lí",
        "grade": 12,
        "durationSec": 2710,
        "thumbnailUrl": "https://s3.us-west-004.backblazeb2.com/...",
        "owner": { "name": "Trần Thu Hà", "picture": "https://lh3.googleusercontent.com/..." }
      }
    }
  ],
  "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 },
  "summary": { "total": 5, "watching": 1, "done": 4 }
}
```

`pagination.total` đếm theo `status` đang lọc; `summary` luôn đếm trên toàn bộ lịch sử (dùng cho ô số liệu "Bài giảng đã xem" = `summary.done`). `thumbnailUrl` có hạn 6 giờ như mục 3.4.

### 4.5 Xóa

- `DELETE /progress/:postId` → `{ deleted: 0 | 1 }`. Không có (hoặc id sai định dạng) vẫn trả 200 với `deleted: 0`.
- `DELETE /progress` → `{ deleted: <số mục> }`, chỉ xóa lịch sử của chính người gọi trong app đang dùng.
- Người đăng xóa video (`DELETE /posts/:id`) thì tiến độ của mọi người với video đó cũng bị xóa.

### 4.6 `myProgress` trong bài đăng

`GET /posts` và `GET /posts/:id` gửi kèm token: mỗi bài video có `myProgress` = `{ position, duration, done, watchedAt }` của chính người xem, chưa xem thì `null`. Không gửi token: `myProgress` = `null`. Bài tài liệu không có trường này. Danh sách lấy tiến độ cho cả trang bằng một truy vấn.

```json
"myProgress": { "position": 754.2, "duration": 2710, "done": false, "watchedAt": 1797825000000 }
```

### 4.7 Giới hạn và lỗi

- Số lần gọi mỗi phút **cho mỗi tài khoản** (không theo IP, vì cả lớp học thường dùng chung một IP): `PUT /progress` 30, các endpoint `/progress` còn lại 60. Frontend gửi tối đa 1 lần / phút khi đang xem, nên xem 1 giờ tốn khoảng 60–70 lần `PUT`.
- Không giới hạn số video trong lịch sử của mỗi người.

| HTTP | Khi nào |
|---|---|
| 400 | Thiếu hoặc sai `X-App-Name`; `items` không phải mảng, rỗng hoặc quá 100 mục; một mục không phải object hoặc `postId` không phải chuỗi. Mục sai kiểu khác (số âm, thiếu `duration`...) thì chỉ mục đó `skipped` |
| 401 | Chưa đăng nhập, token sai hoặc hết hạn. Frontend giữ hàng chờ để gửi sau khi đăng nhập lại |
| 429 | Gửi quá nhiều, xem header `Retry-After`. Giữ hàng chờ, gửi lại sau |
| 503 | Database đang tạm dừng. Giữ hàng chờ, gửi lại sau |

---

## 5. Hỏi đáp theo bài đăng

Mỗi bài đăng (tài liệu hoặc video) có một phòng hỏi đáp riêng. Ai xem được bài thì **đọc** được hỏi đáp, kể cả khách; **gửi tin** cần đăng nhập Google. Người đăng bài là trưởng phòng: ghim tin, xóa tin bất kỳ, chặn một người gửi tin, tắt / bật hỏi đáp của bài (`allowQuestions` trong `PATCH /posts/:id`). Tin mới đến ngay nhờ **Ably**; Ably chưa cấu hình hoặc đang lỗi thì frontend hỏi lại server.

**Quy ước chung**: header `X-App-Name` như mục 3. Không bao giờ trả email hay id Google; mỗi người có một **mã ẩn danh `userKey`** (16 ký tự, cố định theo app + tài khoản) để biết "tin của tôi", ai thả cảm xúc, ai đang trực tuyến. `createdAt` là chuỗi ISO. Thiết kế đầy đủ: `docs/PLAN-hoi-dap-theo-bai.md`.

### 5.1 Luồng

```
Mở bài        GET  /chat/posts/:postId/messages   30 tin mới nhất + tin ghim + quyền của tôi
              POST /chat/realtime-token { postId } (đã đăng nhập) → token Ably chỉ cho kênh của bài
              trình duyệt nghe kênh qa:<app>:<postId>, vào presence (đang trực tuyến)
Gửi câu hỏi   POST /chat/posts/:postId/messages   lưu MongoDB → server đẩy "message.created" lên Ably
Đang soạn tin trình duyệt cập nhật presence { typing: true } (không qua server)
Mất kết nối   kết nối lại thì GET messages?after=<id tin cuối> lấy bù
Không có Ably GET messages?after=<id tin cuối> mỗi 10 giây (khách 30 giây) khi khối hỏi đáp đang hiện
```

### 5.2 Danh sách endpoint

"có" = cần `Authorization: Bearer <token>`; "tùy" = không bắt buộc.

| Method | Đường dẫn | Đăng nhập | Chức năng |
|---|---|---|---|
| `GET` | `/chat/posts/:postId/messages` | tùy | Tin của phòng + tin ghim + quyền của tôi |
| `POST` | `/chat/posts/:postId/messages` | có | Gửi tin / trả lời một tin (201) |
| `DELETE` | `/chat/messages/:id` | có | Xóa tin (tác giả hoặc chủ bài) |
| `PUT` | `/chat/messages/:id/reactions` | có | Thả / bỏ cảm xúc của mình |
| `PUT` | `/chat/messages/:id/pin` | có | Ghim / bỏ ghim (chủ bài) |
| `PUT` | `/chat/messages/:id/block-author` | có | Chặn / bỏ chặn người viết tin này (chủ bài) |
| `PUT` | `/chat/posts/:postId/membership` | có | Theo dõi phòng, tắt thông báo |
| `POST` | `/chat/posts/:postId/read` | có | Đánh dấu đã đọc tới bây giờ |
| `GET` | `/chat/inbox` | có | Hộp tin: các phòng tôi theo dõi |
| `GET` | `/chat/unread` | có | Số phòng có tin chưa đọc (cho biểu tượng "Tin nhắn") |
| `POST` | `/chat/realtime-token` | có | Token Ably cho kênh của một bài |

### 5.3 Dạng dữ liệu

**Tin**

```json
{
  "id": "6b28e21b829d7576fe36dbee",
  "content": "Không em nhé, T = 2π√(m/k).",
  "author": { "name": "Cô Thu Hà", "picture": "https://...", "userKey": "6075ac9271be7037", "isPostOwner": true },
  "replyTo": { "id": "6b28e21b829d7576fe36dbe1", "authorName": "Lê Trịnh", "excerpt": "Chu kì có phụ thuộc biên độ không?", "deleted": false },
  "reactions": [{ "emoji": "👍", "count": 2, "userKeys": ["6075ac9271be7037", "2f7bf58244576488"] }],
  "pinned": false,
  "deleted": false,
  "deletedBy": null,
  "createdAt": "2026-12-21T08:23:55.369Z"
}
```

- Tin đã xóa vẫn trả (giữ chỗ trong hội thoại): `content` rỗng, `replyTo` `null`, không có cảm xúc, `deletedBy` = `"author"` hoặc `"owner"`.
- Tin trả lời một tin đã bị xóa: `replyTo.deleted` = `true`, `replyTo.excerpt` rỗng.
- `excerpt` tối đa 80 ký tự.

**`GET /chat/posts/:postId/messages`** — query `limit` (1–50, mặc định 30), `before=<id>` (tin cũ hơn tin này), `after=<id>` (tin mới hơn tin này). Tin luôn sắp **cũ → mới**.

```js
{
  "items": [ /* tin */ ],
  "hasMore": true,
  "pinned": [ /* tối đa 3 tin ghim, mới ghim trước */ ],
  "room": { "allowQuestions": true, "messageCount": 42, "isOwner": false, "canSend": true, "reason": null },
  "me": { "userKey": "2f7bf58244576488", "following": true, "muted": false }
}
```

- `hasMore`: không có `after` thì là "còn tin cũ hơn"; có `after` thì là "còn tin mới hơn" (gọi tiếp với `after` = id tin cuối).
- `room.reason` khi `canSend` = `false`: `"login"` (khách), `"closed"` (chủ bài tắt hỏi đáp), `"blocked"` (bị chủ bài chặn). Chủ bài luôn gửi được.
- `me` = `null` với khách.

**Mục hộp tin** (`GET /chat/inbox`)

```json
{
  "post": { "id": "...", "kind": "video", "title": "Sóng cơ – Giao thoa sóng", "subject": "ly", "subjectLabel": "Vật lí",
            "thumbnailUrl": "https://...", "owner": { "name": "Cô Thu Hà", "picture": "" } },
  "lastMessage": { "authorName": "Lê Trịnh", "excerpt": "Câu 32 đáp án B đúng không?", "userKey": "2f7bf58244576488" },
  "lastMessageAt": "2026-12-21T08:27:33.602Z",
  "messageCount": 12,
  "unread": 3,
  "muted": false,
  "isOwner": true
}
```

### 5.4 Body và query

| Endpoint | Body / query | Kết quả |
|---|---|---|
| `POST /chat/posts/:postId/messages` | `{ "content": "...", "replyToId": "<id tin>" }` (`replyToId` tùy chọn) | tin vừa tạo |
| `PUT /chat/messages/:id/reactions` | `{ "emoji": "👍", "on": true }`; emoji: 👍 ❤️ 😂 😮 😢 🙏 | `{ id, reactions }` |
| `PUT /chat/messages/:id/pin` | `{ "pinned": true }` | tin |
| `PUT /chat/messages/:id/block-author` | `{ "blocked": true }` | `{ userKey, authorName, blocked }` |
| `PUT /chat/posts/:postId/membership` | `{ "following": true, "muted": false }` (ít nhất 1 trường) | `{ following, muted }` |
| `POST /chat/posts/:postId/read` | – | `{ lastReadAt }` |
| `GET /chat/inbox` | `filter` = `all` \| `unread` \| `mine` (bài của tôi), `page`, `limit` (1–50, mặc định 20) | `{ items, pagination, summary: { unreadRooms } }` |
| `GET /chat/unread` | – | `{ unreadRooms }` |
| `POST /chat/realtime-token` | `{ "postId": "..." }` | `{ enabled: true, tokenRequest, channel, userKey }` hoặc `{ enabled: false }` |

- `content`: 1–2.000 ký tự sau khi bỏ khoảng trắng hai đầu; quá 2 dòng trống liền nhau được gộp lại.
- Gửi tin: người gửi tự **theo dõi** phòng và coi như đã đọc tới tin mình gửi. Tin đầu tiên của phòng: người đăng bài cũng tự theo dõi.
- Hộp tin: phòng tôi theo dõi (đã gửi tin, bài của tôi có người hỏi, hoặc bấm theo dõi), mới nhất trước. `unread` = số tin chưa xóa của người khác sau lần đọc cuối, tối đa 99. Bài đã xóa hoặc không còn xem được thì không hiện.
- `/chat/unread` và `summary.unreadRooms` không tính phòng đã tắt thông báo.

### 5.5 Quyền

| Việc | Ai được |
|---|---|
| Đọc tin | Ai xem được bài (bài công khai; bài "Chỉ mình tôi" thì chỉ chủ bài), kể cả khách |
| Gửi tin, trả lời | Đã đăng nhập, xem được bài, hỏi đáp đang bật, không bị chặn. Chủ bài gửi được cả khi đã tắt |
| Thả / bỏ cảm xúc | Đã đăng nhập, xem được bài, không bị chặn |
| Xóa tin | Tác giả, hoặc chủ bài |
| Ghim, chặn người | Chủ bài (tối đa 3 tin ghim; không tự chặn mình) |

Xóa bài đăng thì xóa luôn phòng, tin và người theo dõi của bài đó.

### 5.6 Realtime với Ably

- Kênh: `qa:<app>:<postId>`. Server đẩy sau khi đã lưu MongoDB:

| Sự kiện | Dữ liệu |
|---|---|
| `message.created` | tin (như mục 5.3) |
| `message.deleted` | `{ id, deletedBy }` |
| `message.reactions` | `{ id, reactions }` |
| `message.pinned` | `{ id, pinned }` |
| `room.updated` | `{ allowQuestions }` (chủ bài bật / tắt hỏi đáp) |

- Token: `POST /chat/realtime-token` trả `tokenRequest` sống 60 phút, `clientId` = `userKey`, quyền **chỉ** `subscribe` + `presence` trên kênh của bài đó. Trình duyệt không publish được, nên không giả mạo được tin.
- Presence: data `{ name, picture, typing }`; "đang soạn tin" = cập nhật `typing: true` (tối đa 1 lần / 3 giây, tự về `false` sau 5 giây).
- Khách không kết nối Ably, chỉ đọc qua `GET messages`.

```js
const realtime = new Ably.Realtime({
  authCallback: (_params, callback) => {
    KTL.request("/chat/realtime-token", { method: "POST", body: { postId } })
      .then((data) => (data.enabled ? callback(null, data.tokenRequest) : callback("disabled", null)))
      .catch((error) => callback(error.message, null));
  },
});
const channel = realtime.channels.get("qa:kho-tai-lieu-static:" + postId);
channel.subscribe("message.created", (message) => addMessage(message.data));
channel.presence.enter({ name: user.name, picture: user.picture, typing: false });
```

Ably lỗi khi server đẩy tin thì request gửi tin vẫn thành công (lỗi chỉ ghi log), server bỏ qua Ably 30 giây rồi thử lại; frontend lấy bù bằng `after`.

### 5.7 Giới hạn và lỗi

| | |
|---|---|
| Gửi tin | 10 lần / phút mỗi tài khoản |
| Thả cảm xúc | 30 lần / phút mỗi tài khoản |
| Token realtime | 20 lần / phút mỗi tài khoản |
| Còn lại | 60 lần / phút mỗi tài khoản (khách: mỗi IP) |

| HTTP | Khi nào |
|---|---|
| 400 | Dữ liệu sai (nội dung rỗng / quá dài, emoji lạ, trả lời tin không có trong phòng, tự chặn mình...) |
| 401 | Chưa đăng nhập hoặc token hết hạn |
| 403 | Không có quyền: chưa được gửi (`closed`, `blocked`), không phải tác giả / chủ bài |
| 404 | Bài hoặc tin không có, đã xóa, hoặc không xem được |
| 409 | Đã có 3 tin ghim |
| 429 | Gửi quá nhiều, xem header `Retry-After` |
| 503 | MongoDB chưa sẵn sàng |

---

## Biến môi trường

Dùng lại các biến sẵn có: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `TOKEN_SECRET`, và `DATABASE_URL` cho tài liệu & video, tiến độ xem, hỏi đáp. Tiến độ xem không cần biến mới.

Tài liệu & video bắt buộc có 5 biến của kho lưu file (thiếu thì các endpoint cần kho trả 503 `File storage is not configured`):

| Biến | Ví dụ |
|---|---|
| `PUBLIC_STORAGE_ENDPOINT` | `https://s3.us-west-004.backblazeb2.com` |
| `PUBLIC_STORAGE_REGION` | `us-west-004` |
| `PUBLIC_STORAGE_BUCKET` | `kho-tai-lieu-static` |
| `PUBLIC_STORAGE_ACCESS_KEY_ID` | keyID của application key B2 |
| `PUBLIC_STORAGE_SECRET_ACCESS_KEY` | applicationKey của B2 |

Các biến dưới đây đều không bắt buộc:

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PUBLIC_REDIRECT_ORIGINS` | (trống) | Thêm domain frontend được nhận token Google (và được tải tệp lên kho, sau khi chạy lại script CORS) |
| `PUBLIC_AI_RATE_LIMIT` | `20` | Số lần gọi `/ai/chat` mỗi phút cho mỗi IP |
| `PUBLIC_TOKEN_SECRET` | tạo từ `TOKEN_SECRET` | Khóa ký token public. Token public không dùng được cho các API `/v1/...` khác |
| `PUBLIC_GOOGLE_REDIRECT_URI` | `GOOGLE_OAUTH_REDIRECT_URI` | Chỉ cần khi đăng ký riêng `.../v1/public/auth/google/callback` trên Google Cloud Console |
| `PUBLIC_APPS` | (trống) | Thêm app ngoài `kho-tai-lieu-static`, ví dụ `nhom-2,nhom-3` |
| `PUBLIC_UPLOAD_MAX_DOCUMENT_MB` | `50` | Dung lượng tối đa một tài liệu (và tài liệu kèm) |
| `PUBLIC_UPLOAD_MAX_VIDEO_MB` | `500` | Dung lượng tối đa một video |
| `PUBLIC_UPLOAD_QUOTA_MB` | `1024` | Hạn mức mỗi người mỗi app; `0` = không giới hạn |
| `PUBLIC_UPLOAD_TOTAL_QUOTA_MB` | `9216` | Hạn mức cả kho (mọi app); `0` = không giới hạn |
| `PUBLIC_UPLOAD_ALLOWED_EMAILS` | (trống) | Chỉ cho các email này đăng, ví dụ `a@gmail.com,@truong.edu.vn` (`@...` = cả tên miền). Trống = ai đăng nhập cũng được |
| `ABLY_API_KEY` | (trống) | Khóa API của app Ably cho hỏi đáp realtime (cần quyền publish, subscribe, presence). Trên Vercel chọn kiểu **Sensitive**. Trống = không realtime, frontend hỏi lại server |
| `PUBLIC_REALTIME` | theo `ABLY_API_KEY` | `ably` hoặc `none`. `none` = tắt realtime dù có khóa (vd chạy thử trên máy không tới được Ably) |

Mặc định, đăng nhập Google của API public dùng chung redirect URI đã đăng ký `/v1/auth/google/callback`. Server phân biệt hai luồng nhờ tham số `state`, nên luồng đăng nhập cũ không bị ảnh hưởng.

Giới hạn số lần gọi được đếm riêng trên từng instance của Vercel, nên chỉ chặn được spam đơn giản.
