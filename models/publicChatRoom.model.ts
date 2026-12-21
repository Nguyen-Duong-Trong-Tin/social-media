import mongoose from "mongoose";

// Phong hoi dap cua 1 bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.1).
// Tao khi co tin dau tien; giu so tin va tin cuoi de hien hop tin.
const PublicChatRoomSchema = new mongoose.Schema(
  {
    app: {
      type: String,
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    // id Google cua nguoi dang bai (truong phong)
    ownerId: {
      type: String,
      required: true,
    },
    // So tin chua xoa
    messageCount: {
      type: Number,
      default: 0,
    },
    lastMessageAt: {
      type: Date,
      default: null,
    },
    lastMessage: {
      type: new mongoose.Schema(
        {
          messageId: { type: String, required: true },
          authorName: { type: String, default: "" },
          // Toi da 80 ky tu
          excerpt: { type: String, default: "" },
          userKey: { type: String, default: "" },
        },
        { _id: false },
      ),
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

PublicChatRoomSchema.index({ app: 1, postId: 1 }, { unique: true });

const PublicChatRoomModel = mongoose.model(
  "PublicChatRoomModel",
  PublicChatRoomSchema,
  "publicChatRooms",
);
export default PublicChatRoomModel;
