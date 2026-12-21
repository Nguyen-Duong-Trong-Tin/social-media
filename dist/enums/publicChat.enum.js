"use strict";
// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md)
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUBLIC_CHAT_EMOJIS = exports.EPublicChatSendBlockReason = exports.EPublicChatDeletedBy = void 0;
// Ai xoa tin (publicChatMessages.deletedBy)
var EPublicChatDeletedBy;
(function (EPublicChatDeletedBy) {
    EPublicChatDeletedBy["author"] = "author";
    EPublicChatDeletedBy["owner"] = "owner";
})(EPublicChatDeletedBy || (exports.EPublicChatDeletedBy = EPublicChatDeletedBy = {}));
;
// Ly do khong gui duoc tin (room.reason)
var EPublicChatSendBlockReason;
(function (EPublicChatSendBlockReason) {
    EPublicChatSendBlockReason["login"] = "login";
    EPublicChatSendBlockReason["closed"] = "closed";
    EPublicChatSendBlockReason["blocked"] = "blocked";
})(EPublicChatSendBlockReason || (exports.EPublicChatSendBlockReason = EPublicChatSendBlockReason = {}));
;
// Cam xuc tha duoc vao tin
const PUBLIC_CHAT_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
exports.PUBLIC_CHAT_EMOJIS = PUBLIC_CHAT_EMOJIS;
