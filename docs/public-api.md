# API public

Nhóm API dành cho frontend bên ngoài gọi vào để dùng 2 chức năng: **trò chuyện với AI** và **đăng nhập bằng Google**.

- Không dùng MongoDB, nên vẫn chạy khi database đang tạm dừng.
- Gọi được từ mọi domain (CORS mở), trả về JSON dạng `{ status, message, data }`.
- Địa chỉ gốc: `https://social-media-taupe-pi.vercel.app/v1/public`
- Mở địa chỉ gốc bằng trình duyệt để xem danh sách endpoint.

| Method | Đường dẫn | Chức năng |
|---|---|---|
| `POST` | `/v1/public/ai/chat` | Gửi câu hỏi, nhận câu trả lời từ AI (Gemini) |
| `GET` | `/v1/public/auth/google?redirect=<URL>` | Mở trang đăng nhập Google, xong quay về `<URL>` kèm token |
| `GET` | `/v1/public/auth/me` | Lấy thông tin người dùng từ token |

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

## Biến môi trường

Dùng lại các biến sẵn có: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `TOKEN_SECRET`. Các biến dưới đây đều không bắt buộc:

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PUBLIC_REDIRECT_ORIGINS` | (trống) | Thêm domain frontend được nhận token Google |
| `PUBLIC_AI_RATE_LIMIT` | `20` | Số lần gọi `/ai/chat` mỗi phút cho mỗi IP |
| `PUBLIC_TOKEN_SECRET` | tạo từ `TOKEN_SECRET` | Khóa ký token public. Token public không dùng được cho các API `/v1/...` khác |
| `PUBLIC_GOOGLE_REDIRECT_URI` | `GOOGLE_OAUTH_REDIRECT_URI` | Chỉ cần khi đăng ký riêng `.../v1/public/auth/google/callback` trên Google Cloud Console |

Mặc định, đăng nhập Google của API public dùng chung redirect URI đã đăng ký `/v1/auth/google/callback`. Server phân biệt hai luồng nhờ tham số `state`, nên luồng đăng nhập cũ không bị ảnh hưởng.

Giới hạn số lần gọi được đếm riêng trên từng instance của Vercel, nên chỉ chặn được spam đơn giản.
