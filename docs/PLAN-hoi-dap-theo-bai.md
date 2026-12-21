# PLAN · Nhóm hỏi đáp theo bài đăng (chat realtime)

Cập nhật: 21/12/2026 · Backend: `social-media` (phần `/v1/public`) · Frontend: `kho-tai-lieu-static` · Realtime: Ably · Nối tiếp [PLAN-dang-tai-file-video.md](PLAN-dang-tai-file-video.md) và [PLAN-luu-tien-do-xem.md](PLAN-luu-tien-do-xem.md)

## Cách dùng file này

1. Mở AI (Claude Code) ở thư mục chứa cả `social-media/` và `kho-tai-lieu-static/` (máy Windows: `D:\INFORMATION\Projects\test`).
2. Làm lần lượt theo bảng **Tiến độ**. Mỗi bước: copy nguyên khối prompt, dán cho AI. AI làm xong thì tự chạy phần **Tự kiểm tra**, ghi kết quả vào dòng tiến độ, commit và push. Bạn chỉ cần mở trình duyệt xem thử ở các bước giao diện.
3. Mỗi bước nên mở một cuộc trò chuyện mới. Prompt nào cũng bảo AI đọc mục 1–3 của file này.
4. Muốn đổi thiết kế thì sửa mục 3 trước rồi mới prompt tiếp.
5. Máy Mac công ty bị chặn mạng tới MongoDB Atlas, Vercel, và gần như chắc chắn cả Ably. Trên Mac: chạy MongoDB 7 trong Docker như TD-1 của plan tiến độ xem, backend để realtime ở chế độ `none`, trình duyệt dùng realtime giả (mục 3.5). Phần thử với Ably thật (HD-3) và bản thật (HD-7) làm trên máy Windows.
6. Lệnh **Tự kiểm tra** viết cho Git Bash. Lấy code từ máy khác về thì chạy `npm install` trong `social-media` trước.

## Tiến độ

- [ ] **HD-0** · Tạo nhánh, tạo app Ably, khai biến môi trường *(bạn tự làm)* *(21/12: đã tạo nhánh `feature/qa-chat` ở cả 2 repo, plan ở commit đầu nhánh. **Còn lại:** tạo app Ably và khai `ABLY_API_KEY` ở máy Windows (máy Mac không tới được `rest.ably.io`))*
- [x] **HD-1** · Backend: phòng hỏi đáp, gửi / đọc / xóa tin, `allowQuestions` của bài đăng *(21/12, máy Mac: MongoDB 7 trong Docker (`kho-mongo-test`, cổng 27018), backend chạy với `DATABASE_URL=mongodb://127.0.0.1:27018/kho-test PORT=3100`, không sửa `.env`; bài mẫu nạp thẳng vào `publicPosts`. Phần Tự kiểm tra: đủ 6 lệnh đúng kết quả và 2 nhóm mục thêm (quá 2.000 ký tự → 400, tin thứ 11 / phút → 429, bài riêng tư của A với B → 404, tắt hỏi đáp → B 403 `closed`, A vẫn gửi được). Lưu ý: hàm `chat` viết cho bash; trên Mac (zsh) phải chạy bằng `bash`. Kiểm tra thêm 25 mục đạt: nội dung toàn khoảng trắng / `replyToId` sai / trả lời tin ở bài khác → 400; bài app khác, id sai → 404; tác giả tự xóa (`deletedBy: author`), người khác xóa → 403, xóa lại tin đã xóa không đổi; `allowQuestions` không phải boolean → 400, chi tiết bài trả `allowQuestions`; tài khoản khác cùng IP vẫn gửi được khi 1 người bị 429; gộp dòng trống, giữ tiếng Việt; phân trang 70 tin (30 mới nhất, `before` 2 lần tới hết, `after` + `limit`, `limit` > 50 → 50); số tin và tin cuối của phòng đúng sau khi xóa; chủ bài tự theo dõi khi phòng có tin đầu tiên. Thêm ngoài plan: `replyTo` có thêm `deleted`; xóa một tin thì các tin trả lời nó bỏ đoạn trích (`excerpt` rỗng, `deleted: true`) để nội dung đã xóa không còn nằm ở đâu. `userKey` = `publicTokenUtil.userKey(app, userId)`. `chat.service.ts` tự kiểm tra quyền xem bài, không import `post.service.ts` (tránh vòng import khi HD-2 cho xóa bài thì xóa phòng). Chỗ đẩy realtime là hàm `notify` rỗng, HD-3 nối Ably)*
- [x] **HD-2** · Backend: trả lời, cảm xúc, ghim, chặn người, theo dõi, đã đọc, hộp tin, xóa bài thì xóa phòng *(21/12, máy Mac, MongoDB 7 trong Docker như HD-1; backend chạy thêm `PUBLIC_STORAGE_ENDPOINT=http://127.0.0.1:9` để lệnh xóa bài báo lỗi kho ngay thay vì chờ B2 (bị chặn mạng). Phần Tự kiểm tra: đủ 10 lệnh đúng kết quả (👍 đếm 1 rồi 2, B ghim → 403, A ghim có trong `pinned`, `/unread` 1 → đọc xong 0, chặn → B gửi 403 `blocked`) và 2 mục thêm (tắt thông báo: `/unread` không tính, `/inbox` vẫn có; xóa bài có hỏi đáp → mất khỏi hộp tin). Kiểm tra thêm 37 mục đạt: đếm chưa đọc (5 tin của 2 người; tin đã xóa và tin của chính mình không tính; gửi tin thì về 0), `filter=unread` / `mine`, phân trang hộp tin, `lastMessage`; theo dõi phòng chưa có tin vẫn hiện; bỏ theo dõi thì mất; bài chuyển riêng tư thì người khác mất phòng, chủ bài vẫn thấy; cảm xúc thả 2 lần vẫn 1, bỏ thì mất mục, emoji lạ → 400, khách → 401, **10 người thả cùng lúc → 1 mục, đếm 10**, người bị chặn → 403; chủ bài tự chặn → 400, người khác chặn → 403; ghim thứ 4 → 409, xóa tin đang ghim thì tự bỏ ghim, ghim tin đã xóa → 404; xóa bài → không còn tin / phòng / thành viên của bài trong DB, lỗi kho chỉ ghi log. Trả lời một tin đã làm ở HD-1. Cách đếm: phòng có tin chưa đọc khi tin cuối là của người khác và mới hơn `lastReadAt` (gửi tin thì `lastReadAt` = giờ gửi); số chính xác chỉ đếm cho các phòng trong trang (tối đa 99). `block-author` trả `{ userKey, authorName, blocked }`. `pinnedAt` giữ nguyên khi ghim lại tin đang ghim)*
- [ ] **HD-3** · Backend: Ably (đẩy tin, cấp token), tài liệu API, rà soát, thử với Ably thật *(21/12, máy Mac, đã làm phần code: gói `ably` 2.30.0; `services/public/realtime.service.ts` (chế độ `ably` / `none`, đẩy tin chờ tối đa 4 giây, **đẩy lỗi 1 lần thì bỏ qua Ably 30 giây** để người gửi không phải chờ mỗi lần khi Ably sự cố); `POST /chat/realtime-token`; `room.updated` khi PATCH đổi `allowQuestions`; `docs/public-api.md` mục 5; `GET /v1/public` có 11 endpoint `/chat`; `.env.example` có `ABLY_API_KEY`, `PUBLIC_REALTIME`. Đã thử được (MongoDB 7 trong Docker): chế độ `none` → token trả `{ enabled: false }`; chế độ `ably` với khóa giả (Ably bị chặn mạng): token ký được tại server, `capability` chỉ có kênh `qa:<app>:<id bài>` với `presence` + `subscribe`, `clientId` = `userKey`, `ttl` 60 phút; bài riêng tư của người khác / `postId` sai → 404, khách → 401; gửi tin khi không tới được Ably vẫn 201 (chờ đúng 4 giây, lỗi chỉ ghi log). Bắt sự kiện bằng cách thay `realtimeService.publish`: đủ `message.created`, `message.reactions`, `message.pinned`, `message.deleted`, `room.updated` (PATCH lặp lại cùng giá trị thì không đẩy), không lộ `userId` / email. Rà soát mục 5: không thấy lỗi phải sửa. API cũ (`/posts`, `/progress`) vẫn chạy. **Còn lại (máy Windows):** tạo app Ably, khai `ABLY_API_KEY`, chạy phần Tự kiểm tra của HD-3 với Ably thật (Dev console thấy sự kiện); tích ô này khi xong)*
- [x] **HD-4** · Frontend: realtime trong trình duyệt, `KTL.chat`, số tin chưa đọc trên thanh đầu trang *(21/12, máy Mac: Chrome thật điều khiển bằng `playwright-core`, frontend `python3 -m http.server 8080`, backend local (MongoDB 7 trong Docker) ở 2 chế độ: `PUBLIC_REALTIME=none` (cổng 3100) và khóa Ably giả (cổng 3101, Ably bị chặn mạng). 17 mục đạt, gồm đủ 3 mục Tự kiểm tra (số trên biểu tượng "Tin nhắn" đúng, khách không hiện số; `KTL.chat.messages` ra danh sách tin; chế độ giả: tab B gõ → tab A thấy B đang soạn tin). Thêm: đọc xong + `refreshBadge` thì ẩn số khi về 0; trang không cần realtime không nạp `realtime.js` / SDK; server không có Ably → `join` trả `null`, không tải SDK; khách → `null`; chế độ giả: thấy 2 người đang xem, 5 giây không gõ thì hết "đang soạn", `echo` ở tab này → tab kia nhận sự kiện (tab mình không nhận lại), rời kênh thì người kia thấy còn 1 người; server có Ably: tải SDK, handle `ably`, Ably không tới được → `onStatus("down")`. Mở cả 16 trang (khách và đã đăng nhập): không lỗi JS. Cách làm: SDK Ably 2.30.0 chép từ gói npm (`build/ably.min.js`, giữ dòng giấy phép, bỏ dòng sourcemap); `realtime.js` và SDK do `KTL.loadRealtime()` nạp khi trang cần, SDK chỉ tải khi server bật Ably. `join(postId, handlers, { userKey })`: handlers `onEvent`, `onPresence`, `onStatus` (`up` / `down`), `onReconnect`; handle `leave`, `setTyping`, `echo` (chỉ chế độ giả), `mode`. Mỗi lần `join` một kết nối Ably riêng (token chỉ cho 1 kênh), `leave` thì đóng. Bộ thử: BroadcastChannel chỉ nối các tab cùng hồ sơ trình duyệt (chung `localStorage` = chung tài khoản), nên bộ thử cho mỗi tab một danh tính riêng (`ktl.token` / `ktl.user` của tab đọc từ `sessionStorage`) để thử 2 người; code trang không đổi)*
- [x] **HD-5** · Frontend: khối hỏi đáp ở trang xem bài giảng và trang chi tiết tài liệu *(21/12, máy Mac: Chrome thật qua CDP (`ws`) + backend local `PUBLIC_REALTIME=none` (MongoDB 7 Docker cổng 27018) + realtime giả (2 cửa sổ riêng cùng profile để cả hai tab thật sự `visibilityState=visible` và dùng chung `BroadcastChannel`), máy tính 1280px và điện thoại 390px. **38/38 mục đạt**, không lỗi JS: xem bài giảng chỉ hiện tab "Hỏi đáp" (đã xóa `.qa-item` mẫu; tab Chương / Ghi chú vẫn ẩn); 2 người đang xem + "Lê Trịnh đang soạn tin..." khi B gõ (tự tắt sau khi gửi); B gửi câu hỏi kèm link + payload XSS → A nhận ngay không trùng, link `<a rel="noopener nofollow" target="_blank">`, không XSS; B không thấy Ghim / Chặn; A trả lời có nhãn "Người đăng" + trích dẫn; thả 👍 1 → 2 (`.mine`); A ghim → B thấy dải tin ghim + nháy khi bấm; B xóa tin → "Tin nhắn đã bị xóa" + giảm đếm; A chặn B (có Hoàn tác) → B gửi bị 403 → đổi sang câu bị chặn → bỏ chặn xong soạn lại được; hộp Sửa bài có `#edit-allow-questions`, PATCH chỉ gửi `{ allowQuestions: false }` → B thấy "Người đăng đã tắt hỏi đáp", A vẫn gửi được kèm ghi chú → bật lại xong B soạn lại được; Theo dõi / Tắt thông báo; khách đọc được tin + tin ghim, thấy "Đăng nhập để hỏi" (lưu `returnTo`), không realtime / badge / nút theo dõi; mất mạng 30 giây không crash + chế độ polling (`PUBLIC_REALTIME=none`) tự lấy bù 2 tin lỡ không trùng khi có mạng lại; phân trang 30 tin mới nhất, cuộn lên tải tin cũ giữ nguyên vị trí cuộn, nút "Có tin mới"; `chi-tiet-tai-lieu.html` mount `#qa-card` + đồng bộ realtime + có `#edit-allow-questions`; `dang-tai.html` hiện ô `#allow-questions` (bật sẵn, nhãn "Cho phép hỏi đáp dưới bài đăng"); cỡ 390px không tràn ngang, textarea `16px`, menu tin không bị cắt. Kiểm tra hồi quy `bai-giang.html`, `chi-tiet-tai-lieu.html`, `xem-bai-giang.html` (FE-5, FE-6, TD-4): đạt. Chụp ảnh kiểm tra trực quan: đã sửa 2 lỗi nhỏ (căn lề phải cho menu `...` của tin mình khi mở trên màn hình hẹp trong `hoi-dap.css`; ẩn thanh cuộn thừa ở ô soạn 1 dòng trong `hoi-dap.css` / `hoi-dap.js`) và xóa comment cũ ở `dang-tai.html`. Lưu ý nhỏ: ở cỡ 390px khi cuộn đúng chỗ cuối khung hỏi đáp, nút nổi "Hỏi trợ lý AI" hơi đè lên nút gửi (nút nổi dùng chung của trang, chưa đụng). **Chưa thử Ably thật** (máy Mac bị chặn mạng → kiểm tra lại trên máy Windows ở HD-7))*
- [x] **HD-6** · Frontend: trang `tin-nhan.html` thành hộp hỏi đáp *(21/12, máy Mac: Chrome thật qua CDP (`ws`) + backend local `PUBLIC_REALTIME=none` (MongoDB 7 Docker cổng 27018) + realtime giả, máy tính 1360px và điện thoại 390px. **19/19 mục đạt**, 0 lỗi JS: khách mở `tin-nhan.html` → chuyển sang `dang-nhap.html` kèm `returnTo`; hộp tin rỗng hiện "Chưa có hỏi đáp nào" + link `bai-giang.html` / `tai-lieu.html`; đủ 3 tab "Tất cả / Chưa đọc / Bài của tôi" (`all` / `unread` / `mine`), badge trên thanh đầu trang khớp (`2` → đọc 1 phòng còn `1` → đọc hết thì ẩn), không còn dữ liệu mẫu; A trả lời ngay trong `tin-nhan.html` → B thấy ngay ở `xem-bai-giang.html`, phòng đang mở lên đầu danh sách kèm trích dẫn mới; cột phải hiện thông tin bài, link "Mở bài" đúng trang video / tài liệu, số tin, người đang xem (presence), công tắc Tắt thông báo (hiện chuông gạch ở dòng danh sách) và nút Bỏ theo dõi (rời khỏi danh sách); F5 với `?post=<id>` mở đúng phòng; điện thoại 390px không có `?post` chỉ hiện danh sách, bấm phòng thì mở khung chat có nút quay lại (không tràn ngang); kiểm tra hồi quy `tro-ly-ai.html` (dùng chung `chat.css`) đạt. Qua ảnh chụp màn hình đã phát hiện và sửa 2 lỗi CSS: thêm `.qa [hidden]` (`hoi-dap.css`) và `.inbox-app [hidden]` (`chat.css`) để `display: flex/grid` không đè lên thuộc tính `hidden`, và thêm `min-width: 0` cho cột danh sách / khung chat trên mobile để không cắt chữ bên phải. Thêm các callback tùy chọn `onPresence`, `onMute`, `onLastMessage` và hàm `setMembership` vào `hoi-dap.js` để đồng bộ với cột trái / cột phải. **Chưa thử Ably thật** (máy Mac bị chặn mạng → kiểm tra lại trên máy Windows ở HD-7))*
- [ ] **HD-7** · Hoàn thiện: README, cập nhật plan cũ, rà soát, merge, kiểm tra bản thật *(21/12, máy Mac: đã cập nhật `kho-tai-lieu-static/README.md` (mục Hỏi đáp theo bài đăng, bảng API `/chat/*`, bỏ "tin nhắn" / "hỏi đáp" khỏi phần còn giả) và `social-media/docs/PLAN-dang-tai-file-video.md` (ghi MR-5 đã thay bằng plan này). Rà soát toàn bộ đạt: `npx tsc --noEmit -p tsconfig.json` không lỗi; không còn `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `document.write` / `eval(` trong `hoi-dap.js`, `tin-nhan.js`, `realtime.js`, `api.js`; kiểm tra 3 tài khoản (A chủ bài, B người khác, C người bị chặn) + khách **31/31 đạt** (khách 401 mọi API ghi/inbox/unread/token; người bị chặn không gửi/thả cảm xúc được, đọc vẫn thấy `reason: blocked`; B không ghim/chặn/xóa tin người khác; chủ bài không tự chặn; bài riêng tư trả 404 với B và khách; không lộ `userId` / `email` trong messages/inbox; token Ably chỉ có `subscribe` + `presence` cho đúng 1 kênh bài, không có `publish`). Đã xác nhận code: khách không kết nối Ably (`hoi-dap.js`, `realtime.js`), tab ẩn quá 2 phút ngắt realtime (`HIDDEN_LEAVE_MS`), polling chỉ chạy khi `isActive()`. Đã merge `feature/qa-chat` → `main` và push ở `social-media` rồi `kho-tai-lieu-static`. **Chưa làm (máy Mac bị chặn mạng tới Vercel / Atlas / Ably):** đợi Vercel deploy kiểm tra trạng thái, chạy phần Tự kiểm tra của HD-3 (Ably thật) và HD-7 trên `https://kho-tai-lieu-static.vercel.app` (máy Windows + điện thoại, xem Ably Stats); tích ô này khi xong)*
- Mở rộng, tùy chọn (mục 7): **MR-A** gắn phút video vào câu hỏi · **MR-B** hỏi Trợ lý AI trong phòng · **MR-C** gửi ảnh, tệp · **MR-D** báo cáo tin vi phạm

---

## 1. Những điều đã chốt

| Vấn đề | Cách làm |
|---|---|
| Loại phòng | **Mỗi bài đăng (tài liệu hoặc video) có một phòng hỏi đáp riêng.** Không có nhóm tự tạo, phòng theo môn hay nhắn riêng 1-1. |
| Ai vào được | Có link bài đăng (xem được bài) là đọc được hỏi đáp, kể cả khách. **Gửi tin cần đăng nhập Google.** Bài "Chỉ mình tôi" thì chỉ chủ bài thấy. |
| Ai quản lý | **Người đăng bài là trưởng phòng**: ghim tin, xóa tin bất kỳ, chặn một người gửi tin trong phòng, tắt / bật hỏi đáp của bài. Tin của người đăng bài có nhãn "Người đăng". |
| Gửi được gì | Chữ (tối đa 2.000 ký tự), **trả lời một tin**, **thả cảm xúc** (👍 ❤️ 😂 😮 😢 🙏), **ghim** (tối đa 3 tin mỗi phòng, chỉ chủ bài). Tác giả xóa được tin của mình. Chưa có ảnh, tệp, AI (mục 7). |
| Tin mới hiện ngay | Backend lưu tin vào MongoDB rồi **đẩy qua Ably** (Vercel không giữ được kết nối WebSocket nên không dùng socket.io). Có "đang soạn tin…" và "đang trực tuyến". Ably lỗi hoặc chưa cấu hình thì trình duyệt tự hỏi lại server mỗi 10 giây. |
| Hộp tin | `tin-nhan.html` liệt kê các phòng tôi theo dõi (bài của tôi có người hỏi, phòng tôi đã gửi tin, phòng tôi bấm "Theo dõi"), số tin chưa đọc, tắt thông báo. Biểu tượng "Tin nhắn" trên thanh đầu trang hiện số phòng có tin chưa đọc. |
| Bật / tắt hỏi đáp | Trường mới `allowQuestions` của bài đăng (mặc định bật). Dùng ô "Cho phép hỏi đáp" đang ẩn ở `dang-tai.html` và thêm vào hộp Sửa bài. |
| Quyền riêng tư | Không trả email hay `id` Google ra ngoài. Mỗi người có một **mã ẩn danh** `userKey` (băm từ app + id) để phân biệt "tin của tôi", người thả cảm xúc, người đang trực tuyến. |
| Không đụng | Chat socket.io và `roomChats` / `messages` của social-media giữ nguyên. Dữ liệu hỏi đáp nằm ở collection mới. |
| Vị trí code | Như các plan trước: backend chỉ thêm file trong thư mục `public`, file ở thư mục dùng chung có tiền tố `public`. |

## 2. Luồng

```
Mở bài (xem-bai-giang.html / chi-tiet-tai-lieu.html)
  → GET  /v1/public/chat/posts/:postId/messages   30 tin mới nhất + tin ghim + quyền của tôi
  → POST /v1/public/chat/realtime-token { postId } (đã đăng nhập) → token Ably chỉ cho kênh của bài này
  → trình duyệt nghe kênh qa:<app>:<postId>, vào presence (đang trực tuyến)

Gửi câu hỏi
  → POST /v1/public/chat/posts/:postId/messages    lưu MongoDB, cập nhật phòng, tự theo dõi
  → backend đẩy "message.created" lên Ably        → mọi người đang mở bài thấy ngay

Đang soạn tin  → trình duyệt cập nhật presence { typing: true } (không qua backend)
Mất kết nối    → kết nối lại thì GET messages?after=<id tin cuối> lấy bù
Không có Ably  → GET messages?after=<id tin cuối> mỗi 10 giây khi khối hỏi đáp đang hiện
```

---

## 3. Thiết kế chung (AI đọc mục này trước mỗi bước)

### 3.1 Dữ liệu MongoDB

**`publicChatRooms`**: mỗi bài một phòng, tạo khi có tin đầu tiên (model `models/publicChatRoom.model.ts`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `app`, `postId` | string, ObjectId | unique `{ app, postId }` |
| `ownerId` | string | id Google của người đăng bài |
| `messageCount` | number | tin chưa xóa |
| `lastMessageAt` | Date | để sắp hộp tin |
| `lastMessage` | `{ authorName, excerpt, userKey }` | `excerpt` ≤ 80 ký tự |

**`publicChatMessages`** (model `models/publicChatMessage.model.ts`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `app`, `postId` | string, ObjectId | |
| `userId`, `userKey` | string | `userId` không bao giờ trả ra ngoài |
| `author` | `{ name, picture }` | chụp từ token lúc gửi |
| `content` | string 1–2000 | chữ thuần; gộp quá 2 dòng trống liền nhau |
| `replyTo` | `{ id, authorName, excerpt }` \| null | tin được trả lời (cùng phòng) |
| `reactions` | `[{ emoji, userKeys: [] }]` | emoji chỉ trong 6 loại ở mục 1 |
| `pinned`, `pinnedAt` | boolean, Date | |
| `deleted`, `deletedBy` | boolean, `"author"` \| `"owner"` | xóa mềm: xóa `content`, `replyTo`, `reactions` |
| `createdAt` | Date | `timestamps: true` |

Index: `{ app, postId, _id: -1 }`; `{ app, postId, pinned: 1 }`.

**`publicChatMembers`**: quan hệ người – phòng (model `models/publicChatMember.model.ts`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `app`, `postId`, `userId` | | unique `{ app, postId, userId }` |
| `following` | boolean | hiện trong hộp tin; gửi tin thì tự bật; chủ bài tự bật khi phòng có tin đầu tiên |
| `muted` | boolean | không tính vào số trên thanh đầu trang |
| `blocked` | boolean | chủ bài chặn: không gửi tin, không thả cảm xúc được |
| `lastReadAt` | Date | để đếm tin chưa đọc |

Index: `{ app, userId, following: 1 }`.

**`publicPosts`** thêm `allowQuestions: boolean` (mặc định `true`; bài cũ không có trường này coi như `true`). `POST /posts`, `PATCH /posts/:id` nhận trường này; chi tiết bài trả ra.

**`userKey`** = 16 ký tự đầu của HMAC-SHA256(`app + ":" + userId`), khóa bí mật lấy giống `utils/publicToken.util.ts`. Không suy ngược ra id được, cùng người cùng app thì luôn ra cùng mã.

### 3.2 Quyền

| Việc | Ai được |
|---|---|
| Đọc tin | Ai xem được bài (luật `findVisible` của `post.service.ts`), kể cả khách |
| Gửi tin, trả lời | Đã đăng nhập + xem được bài + `allowQuestions` bật + không bị chặn. Chủ bài gửi được cả khi đã tắt hỏi đáp |
| Thả / bỏ cảm xúc | Đã đăng nhập + xem được bài + không bị chặn |
| Xóa tin | Tác giả; hoặc chủ bài |
| Ghim / bỏ ghim | Chủ bài (tối đa 3 tin ghim, quá thì 409) |
| Chặn / bỏ chặn người | Chủ bài, chọn theo một tin của người đó (không lộ id). Không chặn được chính mình |
| Theo dõi, tắt thông báo, đánh dấu đã đọc | Đã đăng nhập + xem được bài |
| Token realtime | Đã đăng nhập + xem được bài |

Xóa bài đăng → xóa phòng, tin, thành viên của bài đó (lỗi chỉ log, không làm hỏng việc xóa bài).

### 3.3 API

Gốc `/v1/public/chat`, header `X-App-Name` bắt buộc. "có" = cần `Authorization: Bearer <token>`; "tùy" = không bắt buộc.

| Method | Đường dẫn | Đăng nhập | Chức năng |
|---|---|---|---|
| GET | `/posts/:postId/messages` | tùy | Query `before=<id>` (tin cũ hơn), `after=<id>` (tin mới hơn, dùng lấy bù / hỏi lại), `limit` (1–50, mặc định 30). Tin sắp cũ → mới. Trả `{ items, hasMore, pinned, room, me }` |
| POST | `/posts/:postId/messages` | có | Body `{ content, replyToId? }` → tin vừa tạo (201) |
| DELETE | `/messages/:id` | có | Xóa mềm |
| PUT | `/messages/:id/reactions` | có | Body `{ emoji, on }` → `{ reactions }` |
| PUT | `/messages/:id/pin` | có | Body `{ pinned }` (chỉ chủ bài) |
| PUT | `/messages/:id/block-author` | có | Body `{ blocked }` (chỉ chủ bài) |
| PUT | `/posts/:postId/membership` | có | Body `{ following?, muted? }` |
| POST | `/posts/:postId/read` | có | Đánh dấu đã đọc tới bây giờ |
| GET | `/inbox` | có | Query `filter` = `all` \| `unread` \| `mine` (bài của tôi), `page`, `limit` (mặc định 20). Trả `{ items, pagination, summary: { unreadRooms } }` |
| GET | `/unread` | có | `{ unreadRooms }` cho số trên thanh đầu trang (không tính phòng đã tắt thông báo) |
| POST | `/realtime-token` | có | Body `{ postId }` → `{ enabled: true, tokenRequest, channel, userKey }`; chưa cấu hình Ably → `{ enabled: false }` |

Dạng dữ liệu:

- **Tin**: `{ id, content, author: { name, picture, userKey, isPostOwner }, replyTo, reactions: [{ emoji, count, userKeys }], pinned, deleted, deletedBy, createdAt }`. Tin đã xóa vẫn trả (để giữ chỗ trong hội thoại) nhưng `content` rỗng.
- **room**: `{ allowQuestions, messageCount, isOwner, canSend, reason }`. `reason` khi không gửi được: `login` \| `closed` \| `blocked`.
- **me**: `{ userKey, following, muted }` hoặc `null` khi là khách.
- **Mục hộp tin**: `{ post: { id, kind, title, subject, subjectLabel, thumbnailUrl, owner: { name, picture } }, lastMessage, lastMessageAt, unread (tối đa 99), muted, isOwner }`, sắp theo `lastMessageAt` mới nhất. Bài đã xóa / không còn xem được thì bỏ.

Giới hạn số lần gọi **theo tài khoản** (dùng `keyBy` có sẵn trong `rateLimit.middleware.ts`): gửi tin 10 lần/phút, cảm xúc 30 lần/phút, token realtime 20 lần/phút, còn lại 60 lần/phút. `GET messages` của khách đếm theo IP, 60 lần/phút.

Lỗi: 400 dữ liệu sai · 401 chưa đăng nhập · 403 không có quyền (`room.reason`) · 404 bài / tin không có hoặc không xem được · 409 quá 3 tin ghim · 429 · 503 DB chưa sẵn sàng.

### 3.4 Realtime (Ably)

- Server dùng gói `ably` (REST). Biến môi trường **`ABLY_API_KEY`** (không đặt tiền tố `PUBLIC_`, để trên Vercel chọn được kiểu Sensitive). Thêm `PUBLIC_REALTIME` = `ably` \| `none` (mặc định: có `ABLY_API_KEY` thì `ably`, không thì `none`). `none`: không đẩy, `realtime-token` trả `{ enabled: false }`.
- Kênh: `qa:<app>:<postId>`.
- Server đẩy sau khi đã ghi MongoDB (lỗi khi đẩy chỉ log, request vẫn thành công): `message.created` (tin), `message.deleted` `{ id, deletedBy }`, `message.reactions` `{ id, reactions }`, `message.pinned` `{ id, pinned }`, `room.updated` `{ allowQuestions }`.
- Token: `createTokenRequest` với `clientId = userKey`, `capability = { "qa:<app>:<postId>": ["subscribe", "presence"] }`, sống 60 phút. Trình duyệt **không có quyền publish**: tin chỉ đi qua backend, không giả mạo được.
- Presence: trình duyệt vào presence với data `{ name, picture, typing }`. "Đang soạn tin": cập nhật `typing: true` tối đa 1 lần / 3 giây, tự về `false` sau 5 giây không gõ hoặc khi gửi.
- Khách không kết nối Ably (tiết kiệm số kết nối của gói miễn phí): đọc tin qua API, hỏi lại mỗi 30 giây khi khối hỏi đáp đang hiện.

### 3.5 Trình duyệt

- **SDK Ably**: lưu bản rút gọn vào `assets/js/vendor/ably.min.js` (kèm dòng giấy phép), không tải từ CDN.
- **`assets/js/realtime.js`** (`KTL.realtime`): bọc Ably, chỉ có `join(postId, handlers)` → `{ leave(), setTyping(bool), onPresence(cb) }`; tự xin token bằng `authCallback` gọi `POST /chat/realtime-token`; mất kết nối rồi có lại thì gọi `handlers.onReconnect()` để lấy bù. Có **chế độ giả** khi `localStorage["ktl.realtime"] = "fake"`: dùng `BroadcastChannel` giữa các tab cùng máy, để thử trên máy không tới được Ably.
- **`KTL.chat`** trong `api.js`: hàm gọi các API ở mục 3.3; `KTL.chat.refreshBadge()` cập nhật số trên biểu tượng "Tin nhắn" (khi mở trang, mỗi 2 phút lúc tab đang hiện, và sau khi đọc một phòng). Khách: ẩn số.
- **`assets/js/hoi-dap.js`** (`KTL.qa.mount(container, { postId, postOwnerName, compact })`): khối hỏi đáp dùng chung cho `xem-bai-giang.html`, `chi-tiet-tai-lieu.html`, `tin-nhan.html`. Chỉ kết nối realtime khi khối đang hiện trên màn hình và tab đang mở; tab ẩn quá 2 phút thì ngắt, mở lại thì lấy bù.
- Nội dung tin đưa vào trang bằng `textContent`; link `http(s)://` tự thành thẻ `<a rel="noopener nofollow" target="_blank">` dựng bằng DOM, không dùng `innerHTML`.

### 3.6 Quy ước code và file

Giống mục 3.6 của [PLAN-dang-tai-file-video.md](PLAN-dang-tai-file-video.md). Kiểm tra kiểu bằng `npx tsc --noEmit -p tsconfig.json`; không sửa tay `dist/`.

- Backend mới: `models/publicChatRoom.model.ts`, `models/publicChatMessage.model.ts`, `models/publicChatMember.model.ts`, `interfaces/publicChat.interface.ts`, `enums/publicChat.enum.ts`, `validates/public/chat.validate.ts`, `services/public/chat.service.ts`, `services/public/realtime.service.ts`, `controllers/public/chat.controller.ts`, `routes/public/chat.route.ts` (đăng ký `/v1/public/chat`).
- Backend sửa: `services/public/post.service.ts` + `validates/public/post.validate.ts` (`allowQuestions`, xóa bài thì xóa phòng), `controllers/public/info.controller.ts`, `docs/public-api.md`, `.env.example`. Thư viện thêm: `ably`.
- Frontend mới: `assets/js/vendor/ably.min.js`, `assets/js/realtime.js`, `assets/js/hoi-dap.js`, `assets/js/tin-nhan.js`.
- Frontend sửa: `assets/js/api.js`, `xem-bai-giang.html/.js`, `chi-tiet-tai-lieu.html/.js`, `dang-tai.html/.js`, `sua-bai.js`, `tin-nhan.html`, CSS trang nếu thiếu, `README.md`.

---

## 4. HD-0 · Chuẩn bị (bạn tự làm)

1. **Tạo app Ably** (làm trên máy Windows, máy Mac bị chặn): đăng ký ably.com (gói Free, không cần thẻ) → **Create app** tên `kho-tai-lieu` → tab **API Keys** → dùng key gốc (có đủ quyền publish, subscribe, presence) hoặc tạo key mới có 3 quyền đó.
2. **Biến môi trường**: thêm `ABLY_API_KEY=<key>` vào `social-media/.env` trên máy Windows, và vào Vercel (Project `social-media` → Settings → Environment Variables, chọn **Sensitive**). Máy Mac không cần khai (backend chạy chế độ `none`).
3. **Nhánh**:

```bash
cd social-media && git checkout main && git pull \
  && git checkout -b feature/qa-chat \
  && git add docs/PLAN-hoi-dap-theo-bai.md && git commit -m "docs: plan hỏi đáp theo bài đăng" \
  && git push -u origin feature/qa-chat
cd ../kho-tai-lieu-static && git checkout main && git pull \
  && git checkout -b feature/qa-chat && git push -u origin feature/qa-chat
```

4. **Tài khoản thử**: cần token của 2 người. `TOKEN_A` = người đăng một bài công khai (đăng nhập ở trang web, Console gõ `localStorage.getItem("ktl.token")`); `TOKEN_B` = người khác (tạo bằng lệnh ở mục 0.5 của plan cũ, đổi `id` thành `test-user-2`). Chạy MongoDB local trong Docker thì AI tự nạp bài mẫu cho người A như TD-1.

---

## 5. Backend (repo `social-media`)

### HD-1 · Phòng hỏi đáp, gửi / đọc / xóa tin

```text
Đọc social-media/docs/PLAN-hoi-dap-theo-bai.md (mục 1, 2, 3) rồi làm bước HD-1 trong repo social-media, nhánh feature/qa-chat. Xem code public hiện có (post.*, progress.*, rateLimit.middleware.ts có keyBy, publicError.helper.ts) để viết cùng kiểu.

1. Model, interface, enum cho publicChatRooms, publicChatMessages, publicChatMembers theo mục 3.1 (đủ index). Hàm userKey theo mục 3.1.
2. publicPosts thêm allowQuestions (mặc định true, bài cũ thiếu trường coi như true): nhận ở POST /posts và PATCH /posts/:id (validate boolean), trả ra ở chi tiết bài.
3. GET /v1/public/chat/posts/:postId/messages (optionalUser): luật đọc ở mục 3.2, before / after / limit, trả { items, hasMore, pinned, room, me } đúng mục 3.3. Phân trang theo _id.
4. POST /v1/public/chat/posts/:postId/messages (requireUser, 10 lần/phút theo tài khoản): luật gửi ở mục 3.2; replyToId phải là tin chưa xóa cùng phòng; tạo phòng nếu chưa có (ownerId = chủ bài), cập nhật messageCount / lastMessage / lastMessageAt; người gửi tự following = true và lastReadAt = giờ gửi; tin đầu tiên của phòng thì chủ bài cũng được following = true. Trả 201.
5. DELETE /v1/public/chat/messages/:id (requireUser): tác giả hoặc chủ bài; xóa mềm như mục 3.1, giảm messageCount, cập nhật lastMessage nếu tin bị xóa là tin cuối.
Logic trong services/public/chat.service.ts; chưa đẩy realtime (HD-3), nhưng chừa sẵn chỗ gọi realtime.service sau khi ghi DB.

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Chạy phần "Tự kiểm tra" của HD-1 (máy không tới được Atlas thì dùng MongoDB 7 trong Docker như TD-1 của plan tiến độ xem, không sửa .env). Ghi kết quả vào dòng HD-1 ở mục Tiến độ, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra** (Git Bash; `$API`, `$APP`, `$TOKEN_A`, `$TOKEN_B` như HD-0; `$POST` = id một bài công khai của A):

```bash
chat() {  # chat <token|-> <METHOD> <path> [json]
  local auth=(); [ "$1" != "-" ] && auth=(-H "Authorization: Bearer $1")
  curl -s -X "$2" "$API/chat$3" -H "X-App-Name: $APP" "${auth[@]}" \
    ${4:+-H "Content-Type: application/json" -d "$4"} | jq -c .
}
chat "$TOKEN_B" POST "/posts/$POST/messages" '{"content":"Chu ki co phu thuoc bien do khong?"}'   # 201, author.isPostOwner false
Q=$(chat "$TOKEN_B" GET "/posts/$POST/messages" | jq -r '.data.items[-1].id')
chat "$TOKEN_A" POST "/posts/$POST/messages" "{\"content\":\"Khong em nhe\",\"replyToId\":\"$Q\"}"     # replyTo có excerpt, isPostOwner true
chat - GET "/posts/$POST/messages"                     # khách đọc được; me null; room.canSend false, reason "login"
chat - POST "/posts/$POST/messages" '{"content":"x"}' # 401
chat "$TOKEN_A" DELETE "/messages/$Q"                  # chủ bài xóa tin của B: ok
chat "$TOKEN_B" GET "/posts/$POST/messages" | jq -c '[.data.items[] | {deleted, deletedBy, content}]'
```

- Gửi quá 2.000 ký tự → 400. Gửi lần thứ 11 trong 1 phút → 429. Bài "Chỉ mình tôi" của A: B đọc → 404.
- A tắt hỏi đáp (`PATCH /posts/$POST` với `{"allowQuestions":false}`): B gửi → 403, `room.reason` = `closed`; A vẫn gửi được.

### HD-2 · Trả lời, cảm xúc, ghim, chặn, theo dõi, hộp tin

```text
Đọc social-media/docs/PLAN-hoi-dap-theo-bai.md (mục 1, 2, 3) rồi làm bước HD-2 trong repo social-media, nhánh feature/qa-chat. HD-1 đã xong.

1. PUT /v1/public/chat/messages/:id/reactions (30 lần/phút theo tài khoản): { emoji, on }; emoji trong 6 loại; cập nhật nguyên tử ($addToSet / $pull trên userKeys), bỏ mục emoji khi không còn ai; tin đã xóa → 404. Trả { reactions }.
2. PUT /v1/public/chat/messages/:id/pin: chỉ chủ bài; tối đa 3 tin ghim mỗi phòng (quá → 409); tin đã xóa không ghim được, xóa tin đang ghim thì tự bỏ ghim.
3. PUT /v1/public/chat/messages/:id/block-author: chỉ chủ bài, { blocked }; đặt publicChatMembers.blocked của tác giả tin đó trong phòng này; không tự chặn mình (400). Người bị chặn: room.canSend false, reason "blocked"; không thả cảm xúc được.
4. PUT /v1/public/chat/posts/:postId/membership { following?, muted? } và POST /v1/public/chat/posts/:postId/read (lastReadAt = bây giờ). Có trong GET messages: me.following, me.muted.
5. GET /v1/public/chat/inbox và GET /v1/public/chat/unread đúng mục 3.3: unread = số tin chưa xóa của người khác có createdAt > lastReadAt (tối đa 99); bỏ phòng có bài đã xóa / không còn xem được; filter all | unread | mine. Viết bằng aggregate, không truy vấn từng phòng một trong vòng lặp nếu tránh được.
6. Xóa bài đăng (DELETE /posts/:id) thì xóa phòng, tin, thành viên của bài đó trong app (lỗi chỉ log).

Chạy npx tsc --noEmit -p tsconfig.json tới khi hết lỗi. Chạy phần "Tự kiểm tra" của HD-2 (Docker MongoDB nếu không tới được Atlas). Ghi kết quả vào dòng HD-2, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra** (dùng lại hàm `chat` ở HD-1):

```bash
M=$(chat "$TOKEN_B" POST "/posts/$POST/messages" '{"content":"Cau 32 dap an B dung khong?"}' | jq -r .data.id)
chat "$TOKEN_A" PUT "/messages/$M/reactions" '{"emoji":"👍","on":true}'      # count 1
chat "$TOKEN_B" PUT "/messages/$M/reactions" '{"emoji":"👍","on":true}'      # count 2
chat "$TOKEN_B" PUT "/messages/$M/pin" '{"pinned":true}'                     # 403
chat "$TOKEN_A" PUT "/messages/$M/pin" '{"pinned":true}'                     # ok, GET messages có trong pinned
chat "$TOKEN_A" GET "/unread"                                                # unreadRooms ≥ 1 (tin của B)
chat "$TOKEN_A" GET "/inbox?filter=mine" | jq -c '.data.items[] | {title: .post.title, unread}'
chat "$TOKEN_A" POST "/posts/$POST/read"; chat "$TOKEN_A" GET "/unread"      # giảm đi 1
chat "$TOKEN_A" PUT "/messages/$M/block-author" '{"blocked":true}'
chat "$TOKEN_B" POST "/posts/$POST/messages" '{"content":"thu"}'            # 403, reason blocked
chat "$TOKEN_A" PUT "/messages/$M/block-author" '{"blocked":false}'
```

- B bấm tắt thông báo (`membership` `{"muted":true}`) → `/unread` của B không tính phòng đó, `/inbox` vẫn có.
- Xóa một bài thử có hỏi đáp → `/inbox` không còn bài đó.

### HD-3 · Ably, tài liệu API, rà soát

```text
Đọc social-media/docs/PLAN-hoi-dap-theo-bai.md (mục 1, 2, 3) rồi làm bước HD-3 trong repo social-media, nhánh feature/qa-chat. HD-1, HD-2 đã xong.

1. Cài gói ably. services/public/realtime.service.ts theo mục 3.4: chế độ ably / none, publish(channel, name, data) không ném lỗi ra ngoài (chỉ log), createTokenRequest cho một bài. Đọc biến môi trường lúc gọi hàm.
2. Gọi publish sau khi ghi DB ở mọi chỗ trong chat.service.ts và khi PATCH bài đổi allowQuestions (room.updated). Dữ liệu tin đẩy đi giống dạng tin trong API (không có userId, email).
3. POST /v1/public/chat/realtime-token (requireUser, 20 lần/phút theo tài khoản): kiểm tra xem được bài, trả { enabled, tokenRequest, channel, userKey }.
4. .env.example thêm ABLY_API_KEY, PUBLIC_REALTIME kèm comment. docs/public-api.md thêm mục "Hỏi đáp theo bài đăng" (luồng mục 2, bảng API, dạng dữ liệu, quyền, sự kiện realtime, cách dùng Ably trong trình duyệt, giới hạn, lỗi). controllers/public/info.controller.ts thêm các endpoint /chat.
5. Rà soát HD-1 → HD-3 và sửa nếu thấy: lộ userId / email; đọc hoặc gửi được vào bài riêng tư của người khác, app khác; khách hoặc người bị chặn vẫn gửi / thả cảm xúc được; token cấp quyền publish hoặc kênh khác; nội dung chưa giới hạn; route tĩnh bị /:id chặn; thiếu index cho hộp tin.
6. Nếu máy tới được Ably: chạy phần "Tự kiểm tra" của HD-3 với Ably thật. Không thì ghi rõ "chưa thử Ably thật" và chạy phần còn lại với PUBLIC_REALTIME=none.

Chạy npx tsc --noEmit -p tsconfig.json. Ghi kết quả vào dòng HD-3, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra** (máy Windows, có `ABLY_API_KEY` trong `.env`):

```bash
chat "$TOKEN_B" POST /realtime-token "{\"postId\":\"$POST\"}" | jq -c '.data | {enabled, channel, cap: .tokenRequest.capability}'
# capability chỉ có kênh qa:<app>:<POST>, quyền ["presence","subscribe"]
```

- Ably dashboard → app → **Dev console** → nhập kênh `qa:kho-tai-lieu-static:<POST>` → Attach. Gửi một tin bằng `chat "$TOKEN_B" POST ...` → console hiện sự kiện `message.created`. Thả cảm xúc, ghim, xóa → hiện đủ các sự kiện còn lại.
- `curl -s "$API" | jq -c '[.data.endpoints[].url | select(test("/chat"))]'` có các endpoint mới.

---

## 6. Frontend (repo `kho-tai-lieu-static`)

### HD-4 · Realtime trong trình duyệt, `KTL.chat`, số tin chưa đọc

```text
Đọc social-media/docs/PLAN-hoi-dap-theo-bai.md (mục 1, 2, 3) rồi làm bước HD-4 trong repo kho-tai-lieu-static, nhánh feature/qa-chat. Backend HD-1 → HD-3 đã xong; API ở mục 3.3 và social-media/docs/public-api.md.

1. Tải bản rút gọn của Ably JS SDK v2 vào assets/js/vendor/ably.min.js (kèm dòng giấy phép ở đầu file). Máy không tải được thì ghi rõ trong báo cáo và để realtime.js tự chuyển sang hỏi lại server khi thiếu Ably.
2. assets/js/realtime.js (KTL.realtime) theo mục 3.5: join(postId, handlers) với authCallback gọi POST /chat/realtime-token; enabled false → trả về null để trang tự hỏi lại server; presence (name, picture, typing), setTyping theo luật mục 3.4; báo onReconnect; chế độ giả bằng BroadcastChannel khi localStorage["ktl.realtime"] = "fake" (server ở chế độ none vẫn thử được nhiều tab).
3. api.js: KTL.chat gồm các hàm cho mọi API ở mục 3.3 và refreshBadge() cho số trên biểu tượng "Tin nhắn" ở thanh đầu trang (thay số giả "3"): mở trang, mỗi 2 phút khi tab đang hiện, ẩn với khách hoặc khi bằng 0, 99+ khi lớn hơn 99.
4. Trang nào cần realtime thì tự nạp vendor/ably.min.js và realtime.js (HD-5, HD-6 dùng); trang khác không nạp.

Chạy thử bằng Chrome thật với backend local (Docker MongoDB, PUBLIC_REALTIME=none) + chế độ realtime giả; máy tới được Ably thì thử thêm với Ably thật. Kiểm tra các mục ở phần "Tự kiểm tra" của HD-4, ghi kết quả vào dòng HD-4, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra**:

- Đã đăng nhập, có tin chưa đọc → biểu tượng "Tin nhắn" hiện đúng số; khách → không hiện số.
- Console: `KTL.chat.messages("<id bài>").then(console.log)` ra danh sách tin.
- Hai tab cùng máy, chế độ giả: `KTL.realtime.join(...)` ở cả hai, tab 1 `setTyping(true)` → tab 2 nhận presence có `typing: true`.

### HD-5 · Khối hỏi đáp ở trang xem bài giảng và chi tiết tài liệu

```text
Đọc social-media/docs/PLAN-hoi-dap-theo-bai.md (mục 1, 2, 3) rồi làm bước HD-5 trong repo kho-tai-lieu-static, nhánh feature/qa-chat. HD-4 đã xong. Đọc kỹ HTML / CSS hiện có: xem-bai-giang.html có tab "Hỏi đáp" đang ẩn với markup .qa-item / .qa-reply; chi-tiet-tai-lieu.html chưa có khối hỏi đáp; tin-nhan.html có markup khung chat mẫu (bong bóng tin, ô soạn tin) để lấy kiểu.

1. assets/js/hoi-dap.js: KTL.qa.mount(container, options) theo mục 3.5, gồm:
   - 30 tin gần nhất, cuộn lên đầu thì tải tin cũ hơn (before), giữ nguyên vị trí cuộn; tin mới tới mà người dùng đang ở cuối thì tự cuộn, không thì hiện nút "Có tin mới ↓".
   - Mỗi tin: avatar (KTL.fillAvatar), tên, nhãn "Người đăng" nếu isPostOwner, giờ (KTL.timeAgo, rê chuột thấy giờ đầy đủ), nội dung (link tự thành thẻ a bằng DOM), khung trích tin được trả lời (bấm vào thì cuộn tới tin đó), hàng cảm xúc (bấm để bật / tắt của mình, cảm xúc của mình tô đậm), menu: Trả lời, Xóa (tác giả / chủ bài), Ghim / Bỏ ghim và Chặn người này (chủ bài). Tin đã xóa: "Tin nhắn đã bị xóa" in nghiêng.
   - Dải tin ghim ở đầu khối (bấm để cuộn tới tin).
   - Ô soạn tin: Enter gửi, Shift+Enter xuống dòng, đếm ký tự khi gần 2.000, khung "Đang trả lời <tên>" có nút X; gửi thì hiện tin ngay ở trạng thái "đang gửi", lỗi thì "Gửi lại". Khách: thay ô soạn bằng nút "Đăng nhập để hỏi" (KTL.requireLogin quay lại đúng bài). room.reason closed / blocked: câu giải thích thay ô soạn.
   - Dòng "N người đang xem · X đang soạn tin…" từ presence. Nút "Theo dõi / Bỏ theo dõi" và "Tắt thông báo". Mở khối thì gọi read và KTL.chat.refreshBadge().
   - Realtime: nhận sự kiện mục 3.4 và cập nhật đúng tin; không có realtime thì hỏi lại after mỗi 10 giây (khách 30 giây) khi khối đang hiện; kết nối lại thì lấy bù after. Không trùng tin khi vừa gửi xong mà sự kiện realtime cũng tới.
2. xem-bai-giang.html: hiện lại tab "Hỏi đáp" (số = messageCount), mount KTL.qa vào đó, xóa .qa-item mẫu. Các tab "Chương", "Ghi chú" vẫn ẩn.
3. chi-tiet-tai-lieu.html: thêm card "Hỏi đáp" dưới khối xem trước, dùng class sẵn có, mount KTL.qa.
4. allowQuestions: hiện lại ô "Cho phép hỏi đáp" ở dang-tai.html (gửi kèm khi đăng; đổi chữ thành "Cho phép hỏi đáp dưới bài đăng"); thêm ô này vào hộp Sửa bài trong sua-bai.js (PATCH chỉ gửi khi đổi).
5. Chạy được trên điện thoại (ô soạn không bị bàn phím che, menu tin bấm được bằng ngón tay).

Chạy thử bằng Chrome thật (backend local + realtime giả nhiều tab; máy tới được Ably thì thêm Ably thật), máy tính và cỡ điện thoại 390 px. Chạy lại bộ kiểm tra FE-5, FE-6, TD-4 đã có để chắc không hỏng. Kiểm tra các mục ở "Tự kiểm tra" của HD-5, ghi kết quả vào dòng HD-5, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra** (hai trình duyệt: A là người đăng bài, B là người khác):

- B hỏi dưới video của A → A thấy câu hỏi hiện ngay, không cần tải lại; A thấy "B đang soạn tin…" khi B gõ.
- A trả lời câu của B, thả 👍, ghim câu trả lời → B thấy cả ba ngay. B xóa tin của mình; A chặn B → ô soạn của B đổi thành câu "bị chặn".
- Khách mở cùng bài: đọc được hỏi đáp, thấy nút "Đăng nhập để hỏi".
- A tắt hỏi đáp trong hộp Sửa bài → B thấy câu "Người đăng đã tắt hỏi đáp".
- Rút mạng của B 30 giây rồi cắm lại, A gửi 2 tin trong lúc đó → B thấy đủ 2 tin, không trùng.

### HD-6 · Trang `tin-nhan.html` thành hộp hỏi đáp

```text
Đọc social-media/docs/PLAN-hoi-dap-theo-bai.md (mục 1, 2, 3) rồi làm bước HD-6 trong repo kho-tai-lieu-static, nhánh feature/qa-chat. HD-5 đã xong (KTL.qa). Đọc kỹ tin-nhan.html và CSS của trang, dùng lại markup ba cột có sẵn.

1. Tạo assets/js/tin-nhan.js. Chưa đăng nhập → KTL.requireLogin().
2. Cột trái: GET /chat/inbox. Đổi các tab mẫu "Tất cả / Nhóm lớp / Thầy cô" thành "Tất cả / Chưa đọc / Bài của tôi" (filter all / unread / mine). Mỗi dòng: ảnh bìa hoặc nền màu sub-<môn> (chữ viết tắt môn), tên bài, "<tên>: <excerpt>", giờ, số chưa đọc, biểu tượng chuông gạch nếu đã tắt thông báo. "Xem thêm" khi còn trang. Rỗng: "Chưa có hỏi đáp nào" + gợi ý vào bai-giang.html / tai-lieu.html.
3. Cột giữa: chọn một phòng thì KTL.qa.mount với bài đó (đổi phòng thì leave phòng cũ trước). Ghi ?post=<id> lên URL để F5 / chia sẻ link mở đúng phòng; vào trang không có ?post thì mở phòng đầu danh sách (máy tính) hoặc chỉ hiện danh sách (điện thoại, có nút quay lại danh sách).
4. Cột phải: tên bài + link "Mở bài" (xem-bai-giang.html hoặc chi-tiet-tai-lieu.html), người đăng, số tin, người đang xem (presence), nút "Tắt / Bật thông báo" và "Bỏ theo dõi" (bỏ thì phòng biến khỏi danh sách).
5. Đọc phòng thì số chưa đọc của dòng đó về 0 và gọi KTL.chat.refreshBadge(). Có tin mới ở phòng đang mở: dòng đó lên đầu danh sách. Danh sách tự làm mới mỗi 60 giây khi tab đang hiện.
6. Ẩn các khối dữ liệu giả còn lại (tài liệu đã gửi, nhóm do ai tạo...).

Chạy thử bằng Chrome thật (backend local, realtime giả; có Ably thì thêm Ably thật), máy tính và cỡ điện thoại. Kiểm tra các mục ở "Tự kiểm tra" của HD-6, ghi kết quả vào dòng HD-6, commit và push. Báo lại file đã đổi.
```

**Tự kiểm tra**:

- A có 2 bài được hỏi → `tin-nhan.html` có 2 phòng ở tab "Bài của tôi", đúng số chưa đọc; biểu tượng "Tin nhắn" trên thanh đầu trang khớp.
- Mở một phòng → số chưa đọc về 0, số trên thanh đầu trang giảm; trả lời ngay trong `tin-nhan.html` → B thấy ở trang xem bài giảng.
- F5 với `?post=<id>` mở đúng phòng. Điện thoại: danh sách ↔ phòng chuyển qua lại được.

### HD-7 · Hoàn thiện, merge, kiểm tra bản thật

```text
Đọc social-media/docs/PLAN-hoi-dap-theo-bai.md (mục 1, 2, 3) rồi làm bước HD-7 ở cả hai repo, nhánh feature/qa-chat. HD-1 → HD-6 đã xong.

1. kho-tai-lieu-static/README.md: thêm hỏi đáp theo bài đăng (trang nào, realtime bằng Ably, khách đọc được, cần đăng nhập để hỏi, người đăng quản lý); cập nhật bảng API và danh sách phần vẫn còn giả (bỏ "tin nhắn", "hỏi đáp / bình luận").
2. social-media/docs/PLAN-dang-tai-file-video.md: ghi MR-5 (bình luận, hỏi đáp) đã được thay bằng PLAN-hoi-dap-theo-bai.md, không làm nữa.
3. Rà soát toàn bộ: quyền ở mục 3.2 (thử bằng 3 tài khoản: chủ bài, người khác, người bị chặn, và khách); lộ id / email; XSS trong nội dung tin, tên người dùng, excerpt; số kết nối Ably (khách không kết nối; tab ẩn quá 2 phút thì ngắt); hỏi lại server khi không có realtime chỉ chạy lúc khối đang hiện.
4. Merge feature/qa-chat vào main ở social-media trước, đợi Vercel deploy xong, rồi tới kho-tai-lieu-static. Push.
5. Chạy phần "Tự kiểm tra" của HD-7 trên bản thật (chỉ máy tới được Vercel / Atlas / Ably; không thì ghi rõ chưa làm). Ghi kết quả vào dòng HD-7, commit và push.
```

**Tự kiểm tra** trên `https://kho-tai-lieu-static.vercel.app` (máy Windows + điện thoại):

- Lặp lại các mục của HD-5 và HD-6 với Ably thật: máy tính là A, điện thoại là B.
- Ably dashboard → **Stats**: số kết nối và tin nhắn tăng đúng khi thử; khách mở bài không làm tăng số kết nối.

---

## 7. Mở rộng (tùy chọn, chưa viết prompt)

- **MR-A · Gắn phút video vào câu hỏi:** ở trang xem bài giảng có nút "Gắn phút hiện tại" chèn `[12:34]`; trong tin, `[mm:ss]` thành nút bấm để tua video tới đó.
- **MR-B · Hỏi Trợ lý AI trong phòng:** gõ `@AI <câu hỏi>`, backend gọi Gemini (dùng lại `ai.service.ts`, kèm tiêu đề, mô tả bài) và đăng câu trả lời với tác giả "Trợ lý AI".
- **MR-C · Gửi ảnh, tệp:** dùng lại luồng ký URL tải lên B2 (`purpose` mới `chat`), có hạn mức riêng.
- **MR-D · Báo cáo tin vi phạm:** nút "Báo cáo" gửi cho người đăng bài; nhiều báo cáo thì tự ẩn tin.

## 8. Lưu ý và rủi ro

- **Gói miễn phí Ably** (theo các trang tổng hợp, chưa đọc được trang chính thức): khoảng 200 kết nối cùng lúc, 6 triệu tin mỗi tháng, có nơi ghi thêm giới hạn 500 người dùng hoạt động mỗi tháng. Vượt mức thì tài khoản bị hạn chế tới khi dùng ít lại, không tự tính tiền. Mỗi tin gửi vào phòng có 20 người đang xem tính khoảng 21 tin; cập nhật "đang soạn tin" cũng tính. Theo dõi ở **Stats** của Ably.
- **Ably lỗi hoặc hết hạn mức:** hỏi đáp vẫn dùng được nhờ hỏi lại server mỗi 10 giây, chỉ chậm hơn và tốn lượt gọi Vercel hơn.
- **Không duyệt nội dung trước:** ai đăng nhập cũng hỏi được; người đăng bài tự xóa tin và chặn người. Cần chặt hơn thì làm MR-D hoặc tắt hỏi đáp của bài.
- **Tên hiển thị** lấy từ tài khoản Google lúc gửi; đổi tên Google thì tin cũ vẫn giữ tên cũ.
- **Giới hạn số lần gọi** đếm trong bộ nhớ từng instance Vercel như các API public khác, chỉ chặn được spam đơn giản.
- **Máy Mac công ty** không thử được Ably thật; kết quả thử trên Mac (realtime giả) cần thử lại trên máy Windows trước khi coi là xong.

Nguồn số liệu Ably / Pusher: [Ably Free package](https://ably.com/docs/platform/pricing/free), [Ably vs Pusher pricing](https://ably.com/compare/ably-vs-pusher/pricing), [Pusher Channels pricing](https://pusher.com/channels/pricing).
