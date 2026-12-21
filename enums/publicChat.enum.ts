// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md)

// Ai xoa tin (publicChatMessages.deletedBy)
enum EPublicChatDeletedBy {
  author = "author",
  owner = "owner"
};

// Ly do khong gui duoc tin (room.reason)
enum EPublicChatSendBlockReason {
  login = "login",
  closed = "closed",
  blocked = "blocked"
};

// Cam xuc tha duoc vao tin
const PUBLIC_CHAT_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

export {
  EPublicChatDeletedBy,
  EPublicChatSendBlockReason,
  PUBLIC_CHAT_EMOJIS
};
