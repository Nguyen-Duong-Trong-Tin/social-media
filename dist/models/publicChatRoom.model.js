"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
// Phong hoi dap cua 1 bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.1).
// Tao khi co tin dau tien; giu so tin va tin cuoi de hien hop tin.
const PublicChatRoomSchema = new mongoose_1.default.Schema({
    app: {
        type: String,
        required: true,
    },
    postId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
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
        type: new mongoose_1.default.Schema({
            messageId: { type: String, required: true },
            authorName: { type: String, default: "" },
            // Toi da 80 ky tu
            excerpt: { type: String, default: "" },
            userKey: { type: String, default: "" },
        }, { _id: false }),
        default: null,
    },
}, {
    timestamps: true,
});
PublicChatRoomSchema.index({ app: 1, postId: 1 }, { unique: true });
const PublicChatRoomModel = mongoose_1.default.model("PublicChatRoomModel", PublicChatRoomSchema, "publicChatRooms");
exports.default = PublicChatRoomModel;
