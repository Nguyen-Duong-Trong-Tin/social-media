import mongoose from "mongoose";

import { EPublicChatDeletedBy } from "../enums/publicChat.enum";

// Tin hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.1).
// userId khong tra ra ngoai; ben ngoai dung userKey (ma an danh).
const PublicChatMessageSchema = new mongoose.Schema(
  {
    app: {
      type: String,
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    userId: {
      type: String,
      required: true,
    },
    userKey: {
      type: String,
      required: true,
    },
    // Chup tu token luc gui
    author: {
      name: {
        type: String,
        default: "",
      },
      picture: {
        type: String,
        default: "",
      },
    },
    // Chu thuan, 1-2000 ky tu; xoa tin thi de rong
    content: {
      type: String,
      default: "",
    },
    replyTo: {
      type: new mongoose.Schema(
        {
          id: { type: String, required: true },
          authorName: { type: String, default: "" },
          excerpt: { type: String, default: "" },
          // Tin duoc tra loi da bi xoa: excerpt de rong
          deleted: { type: Boolean, default: false },
        },
        { _id: false },
      ),
      default: null,
    },
    reactions: {
      type: [
        new mongoose.Schema(
          {
            emoji: { type: String, required: true },
            userKeys: { type: [String], default: [] },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    pinnedAt: {
      type: Date,
      default: null,
    },
    deleted: {
      type: Boolean,
      default: false,
    },
    deletedBy: {
      type: String,
      enum: [...Object.values(EPublicChatDeletedBy), null],
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Doc tin theo trang (_id tang dan theo thoi gian)
PublicChatMessageSchema.index({ app: 1, postId: 1, _id: -1 });
// Tin ghim cua phong
PublicChatMessageSchema.index({ app: 1, postId: 1, pinned: 1 });

const PublicChatMessageModel = mongoose.model(
  "PublicChatMessageModel",
  PublicChatMessageSchema,
  "publicChatMessages",
);
export default PublicChatMessageModel;
