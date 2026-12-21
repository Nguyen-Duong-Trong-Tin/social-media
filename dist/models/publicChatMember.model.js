"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
// Quan he nguoi - phong hoi dap (docs/PLAN-hoi-dap-theo-bai.md muc 3.1):
// theo doi (hien trong hop tin), tat thong bao, bi chu bai chan, lan doc cuoi.
const PublicChatMemberSchema = new mongoose_1.default.Schema({
    app: {
        type: String,
        required: true,
    },
    postId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        required: true,
    },
    // id Google trong token public
    userId: {
        type: String,
        required: true,
    },
    // Hien trong hop tin; gui tin thi tu bat; chu bai tu bat khi phong co tin dau tien
    following: {
        type: Boolean,
        default: false,
    },
    // Khong tinh vao so tren thanh dau trang
    muted: {
        type: Boolean,
        default: false,
    },
    // Chu bai chan: khong gui tin, khong tha cam xuc
    blocked: {
        type: Boolean,
        default: false,
    },
    // Dem tin chua doc: tin cua nguoi khac co createdAt > lastReadAt
    lastReadAt: {
        type: Date,
        default: () => new Date(0),
    },
}, {
    timestamps: true,
});
PublicChatMemberSchema.index({ app: 1, postId: 1, userId: 1 }, { unique: true });
// Hop tin cua 1 nguoi
PublicChatMemberSchema.index({ app: 1, userId: 1, following: 1 });
const PublicChatMemberModel = mongoose_1.default.model("PublicChatMemberModel", PublicChatMemberSchema, "publicChatMembers");
exports.default = PublicChatMemberModel;
