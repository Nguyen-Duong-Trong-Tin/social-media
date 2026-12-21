"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
// Tien do xem video theo tai khoan (docs/PLAN-luu-tien-do-xem.md muc 3.1).
// Moi app + nguoi xem + video co dung 1 ban ghi.
const PublicWatchProgressSchema = new mongoose_1.default.Schema({
    app: {
        type: String,
        required: true,
    },
    // id Google trong token public
    userId: {
        type: String,
        required: true,
    },
    // Bai dang loai video
    postId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        required: true,
    },
    // Giay
    position: {
        type: Number,
        required: true,
    },
    // Giay
    duration: {
        type: Number,
        required: true,
    },
    // position / duration
    ratio: {
        type: Number,
        required: true,
    },
    // Da tung xem qua 95%; chi bat len, khong tat
    done: {
        type: Boolean,
        default: false,
    },
    // Thoi diem xem toi position; ban moi hon thang khi 2 may cung gui
    watchedAt: {
        type: Date,
        required: true,
    },
}, {
    timestamps: true,
});
PublicWatchProgressSchema.index({ app: 1, userId: 1, postId: 1 }, { unique: true });
// Lich su xem / tiep tuc xem: moi nhat truoc
PublicWatchProgressSchema.index({ app: 1, userId: 1, watchedAt: -1 });
// Xoa bai dang thi xoa tien do cua moi nguoi voi bai do
PublicWatchProgressSchema.index({ app: 1, postId: 1 });
const PublicWatchProgressModel = mongoose_1.default.model("PublicWatchProgressModel", PublicWatchProgressSchema, "publicWatchProgress");
exports.default = PublicWatchProgressModel;
