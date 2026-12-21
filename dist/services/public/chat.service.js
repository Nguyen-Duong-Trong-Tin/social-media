"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const publicChat_enum_1 = require("../../enums/publicChat.enum");
const publicPost_enum_1 = require("../../enums/publicPost.enum");
const publicError_helper_1 = require("../../helpers/publicError.helper");
const publicChatMember_model_1 = __importDefault(require("../../models/publicChatMember.model"));
const publicChatMessage_model_1 = __importDefault(require("../../models/publicChatMessage.model"));
const publicChatRoom_model_1 = __importDefault(require("../../models/publicChatRoom.model"));
const publicPost_model_1 = __importDefault(require("../../models/publicPost.model"));
const publicUpload_config_1 = __importDefault(require("../../configs/publicUpload.config"));
const publicToken_util_1 = __importDefault(require("../../utils/publicToken.util"));
const chat_validate_1 = __importDefault(require("../../validates/public/chat.validate"));
const realtime_service_1 = __importDefault(require("./realtime.service"));
const storage_service_1 = __importDefault(require("./storage.service"));
// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.1 - 3.3).
// Khong import post.service: post.service goi chat.service khi xoa bai -> vong lap.
const EXCERPT_LENGTH = 80;
const MAX_PINNED = 3;
// So tin chua doc dem toi da (hien "99+")
const MAX_UNREAD = 99;
const POST_NOT_FOUND = "Post not found";
const MESSAGE_NOT_FOUND = "Message not found";
const SEND_BLOCKED_MESSAGES = {
    [publicChat_enum_1.EPublicChatSendBlockReason.login]: "Please sign in to ask questions",
    [publicChat_enum_1.EPublicChatSendBlockReason.closed]: "The owner has turned off questions for this post",
    [publicChat_enum_1.EPublicChatSendBlockReason.blocked]: "You have been blocked from this discussion",
};
const toObjectId = (id) => new mongoose_1.default.Types.ObjectId(id);
// Bai nguoi xem doc duoc hoi dap (muc 3.2): cung app, chua xoa, public hoac la chu bai.
// Giong findVisible cua post.service; sai dinh dang id cung 404.
const findReadablePost = (app, postId, viewer) => __awaiter(void 0, void 0, void 0, function* () {
    if (!chat_validate_1.default.isObjectId(postId)) {
        throw new publicError_helper_1.PublicHttpError(404, POST_NOT_FOUND);
    }
    const post = (yield publicPost_model_1.default.findOne({ _id: postId, app, deleted: false })
        .select("app title visibility allowQuestions owner.id owner.name")
        .lean());
    const isOwner = Boolean(post && viewer && post.owner.id === viewer.id);
    if (!post || (post.visibility !== publicPost_enum_1.EPublicPostVisibility.public && !isOwner)) {
        throw new publicError_helper_1.PublicHttpError(404, POST_NOT_FOUND);
    }
    return post;
});
// Doan trich ngan de hien hop tin / khung tra loi: gop khoang trang, toi da 80 ky tu
const excerptOf = (text) => {
    const clean = text.replace(/\s+/g, " ").trim();
    return clean.length > EXCERPT_LENGTH ? `${clean.slice(0, EXCERPT_LENGTH - 1)}…` : clean;
};
// Cam xuc tra ra ngoai: bo muc khong con ai
const reactionsView = (reactions = []) => reactions
    .filter((reaction) => reaction.userKeys.length > 0)
    .map((reaction) => ({
    emoji: reaction.emoji,
    count: reaction.userKeys.length,
    userKeys: reaction.userKeys,
}));
// Tin tra ra ngoai (muc 3.3). Khong tra userId; tin da xoa van tra de giu cho trong hoi thoai.
const toMessage = (doc, ownerId) => {
    var _a, _b;
    return ({
        id: String(doc._id),
        content: doc.deleted ? "" : doc.content,
        author: {
            name: ((_a = doc.author) === null || _a === void 0 ? void 0 : _a.name) || "",
            picture: ((_b = doc.author) === null || _b === void 0 ? void 0 : _b.picture) || "",
            userKey: doc.userKey,
            isPostOwner: doc.userId === ownerId,
        },
        replyTo: doc.deleted || !doc.replyTo
            ? null
            : {
                id: doc.replyTo.id,
                authorName: doc.replyTo.authorName,
                excerpt: doc.replyTo.deleted ? "" : doc.replyTo.excerpt,
                deleted: Boolean(doc.replyTo.deleted),
            },
        reactions: doc.deleted ? [] : reactionsView(doc.reactions),
        pinned: Boolean(doc.pinned) && !doc.deleted,
        deleted: Boolean(doc.deleted),
        deletedBy: doc.deleted ? doc.deletedBy : null,
        createdAt: doc.createdAt,
    });
};
// Quyen gui tin cua nguoi xem (muc 3.2): khach -> login; bi chan -> blocked; tat hoi dap -> closed.
// Chu bai luon gui duoc (ke ca khi da tat hoi dap), khong the bi chan.
const sendBlockReason = (post, viewer, member) => {
    if (!viewer)
        return publicChat_enum_1.EPublicChatSendBlockReason.login;
    if (post.owner.id === viewer.id)
        return null;
    if (member === null || member === void 0 ? void 0 : member.blocked)
        return publicChat_enum_1.EPublicChatSendBlockReason.blocked;
    if (post.allowQuestions === false)
        return publicChat_enum_1.EPublicChatSendBlockReason.closed;
    return null;
};
// room + me cua GET messages (muc 3.3)
const roomState = (app, post, viewer) => __awaiter(void 0, void 0, void 0, function* () {
    const [room, member] = yield Promise.all([
        publicChatRoom_model_1.default.findOne({ app, postId: post._id }).select("messageCount").lean(),
        viewer
            ? publicChatMember_model_1.default.findOne({ app, postId: post._id, userId: viewer.id })
                .select("following muted blocked")
                .lean()
            : Promise.resolve(null),
    ]);
    const reason = sendBlockReason(post, viewer, member);
    return {
        room: {
            allowQuestions: post.allowQuestions !== false,
            messageCount: (room === null || room === void 0 ? void 0 : room.messageCount) || 0,
            isOwner: Boolean(viewer && viewer.id === post.owner.id),
            canSend: !reason,
            reason,
        },
        me: viewer
            ? {
                userKey: publicToken_util_1.default.userKey(app, viewer.id),
                following: Boolean(member === null || member === void 0 ? void 0 : member.following),
                muted: Boolean(member === null || member === void 0 ? void 0 : member.muted),
            }
            : null,
    };
});
// Upsert co unique index: 2 request cung tao moi thi 1 ben trung khoa -> chay lai 1 lan (ban ghi da co)
const retryOnDuplicate = (run) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        return yield run();
    }
    catch (error) {
        if (error.code === 11000) {
            return run();
        }
        throw error;
    }
});
// Day su kien realtime (muc 3.4) sau khi da ghi DB. Loi khi day chi ghi log, request van thanh cong.
const notify = (app, postId, name, data) => __awaiter(void 0, void 0, void 0, function* () {
    yield realtime_service_1.default.publish(app, postId, name, data);
});
// GET /chat/posts/:postId/messages
const messages = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, postId, viewer, query, }) {
    const post = yield findReadablePost(app, postId, viewer);
    const base = { app, postId: post._id };
    const { limit } = query;
    // after: tin moi hon (lay bu / hoi lai), sap cu -> moi
    // before / mac dinh: tin cu hon / moi nhat, lay nguoc roi dao lai de tra cu -> moi
    const pageQuery = query.after
        ? publicChatMessage_model_1.default.find(Object.assign(Object.assign({}, base), { _id: { $gt: toObjectId(query.after) } }))
            .sort({ _id: 1 })
            .limit(limit + 1)
        : publicChatMessage_model_1.default.find(query.before ? Object.assign(Object.assign({}, base), { _id: { $lt: toObjectId(query.before) } }) : base)
            .sort({ _id: -1 })
            .limit(limit + 1);
    const [docs, pinnedDocs, state] = yield Promise.all([
        pageQuery.lean(),
        publicChatMessage_model_1.default.find(Object.assign(Object.assign({}, base), { pinned: true, deleted: false }))
            .sort({ pinnedAt: -1 })
            .limit(MAX_PINNED)
            .lean(),
        roomState(app, post, viewer),
    ]);
    const hasMore = docs.length > limit;
    const page = docs.slice(0, limit);
    if (!query.after) {
        page.reverse();
    }
    return {
        items: page.map((doc) => toMessage(doc, post.owner.id)),
        hasMore,
        pinned: pinnedDocs.map((doc) => toMessage(doc, post.owner.id)),
        room: state.room,
        me: state.me,
    };
});
// POST /chat/posts/:postId/messages
const send = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, postId, user, input, }) {
    var _b, _c;
    const post = yield findReadablePost(app, postId, user);
    const member = (yield publicChatMember_model_1.default.findOne({ app, postId: post._id, userId: user.id })
        .select("blocked")
        .lean());
    const reason = sendBlockReason(post, user, member);
    if (reason) {
        throw new publicError_helper_1.PublicHttpError(403, SEND_BLOCKED_MESSAGES[reason]);
    }
    let replyTo = null;
    if (input.replyToId) {
        const target = (yield publicChatMessage_model_1.default.findOne({
            _id: input.replyToId,
            app,
            postId: post._id,
            deleted: false,
        })
            .select("author content")
            .lean());
        if (!target) {
            throw new publicError_helper_1.PublicHttpError(400, "The message you reply to does not exist");
        }
        replyTo = {
            id: String(target._id),
            authorName: ((_b = target.author) === null || _b === void 0 ? void 0 : _b.name) || "",
            excerpt: excerptOf(target.content),
            deleted: false,
        };
    }
    const userKey = publicToken_util_1.default.userKey(app, user.id);
    const created = yield publicChatMessage_model_1.default.create({
        app,
        postId: post._id,
        userId: user.id,
        userKey,
        author: { name: user.name, picture: user.picture || "" },
        content: input.content,
        replyTo,
        reactions: [],
        pinned: false,
        pinnedAt: null,
        deleted: false,
        deletedBy: null,
    });
    const message = created.toObject();
    const sentAt = message.createdAt;
    // Phong: tao neu chua co (chu phong = chu bai), cap nhat so tin va tin cuoi
    const roomResult = yield retryOnDuplicate(() => publicChatRoom_model_1.default.findOneAndUpdate({ app, postId: post._id }, {
        $setOnInsert: { ownerId: post.owner.id },
        $inc: { messageCount: 1 },
        $set: {
            lastMessageAt: sentAt,
            lastMessage: {
                messageId: String(message._id),
                authorName: user.name,
                excerpt: excerptOf(input.content),
                userKey,
            },
        },
    }, { upsert: true, new: true, includeResultMetadata: true }));
    const roomCreated = ((_c = roomResult.lastErrorObject) === null || _c === void 0 ? void 0 : _c.updatedExisting) === false;
    // Tin dau tien cua phong: chu bai tu theo doi (chua doc tin nay)
    if (roomCreated && post.owner.id !== user.id) {
        yield retryOnDuplicate(() => publicChatMember_model_1.default.updateOne({ app, postId: post._id, userId: post.owner.id }, { $set: { following: true } }, { upsert: true }));
    }
    // Nguoi gui tu theo doi, coi nhu da doc toi tin minh vua gui
    yield retryOnDuplicate(() => publicChatMember_model_1.default.updateOne({ app, postId: post._id, userId: user.id }, { $set: { following: true, lastReadAt: sentAt } }, { upsert: true }));
    const view = toMessage(message, post.owner.id);
    yield notify(app, post._id, "message.created", view);
    return view;
});
// Xoa tin: cap nhat so tin; tin bi xoa la tin cuoi thi lay lai tin cuoi tu tin chua xoa moi nhat
const refreshRoomAfterDelete = (app, postId, messageId) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    const room = (yield publicChatRoom_model_1.default.findOneAndUpdate({ app, postId }, { $inc: { messageCount: -1 } }, { new: true }).lean());
    if (!room || ((_a = room.lastMessage) === null || _a === void 0 ? void 0 : _a.messageId) !== messageId) {
        return;
    }
    const latest = (yield publicChatMessage_model_1.default.findOne({ app, postId, deleted: false })
        .sort({ _id: -1 })
        .lean());
    yield publicChatRoom_model_1.default.updateOne({ app, postId }, {
        $set: latest
            ? {
                lastMessageAt: latest.createdAt,
                lastMessage: {
                    messageId: String(latest._id),
                    authorName: ((_b = latest.author) === null || _b === void 0 ? void 0 : _b.name) || "",
                    excerpt: excerptOf(latest.content),
                    userKey: latest.userKey,
                },
            }
            : { lastMessage: null },
    });
});
// DELETE /chat/messages/:id: tac gia hoac chu bai; xoa mem (bo noi dung, tra loi, cam xuc, ghim)
const remove = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, messageId, user, }) {
    if (!chat_validate_1.default.isObjectId(messageId)) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    const message = (yield publicChatMessage_model_1.default.findOne({ _id: messageId, app }).lean());
    if (!message) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    const post = yield findReadablePost(app, String(message.postId), user);
    const isAuthor = message.userId === user.id;
    const isOwner = post.owner.id === user.id;
    if (!isAuthor && !isOwner) {
        throw new publicError_helper_1.PublicHttpError(403, "You can only delete your own messages");
    }
    if (message.deleted) {
        return toMessage(message, post.owner.id);
    }
    const updated = (yield publicChatMessage_model_1.default.findOneAndUpdate({ _id: message._id, deleted: false }, {
        $set: {
            deleted: true,
            deletedBy: isAuthor ? publicChat_enum_1.EPublicChatDeletedBy.author : publicChat_enum_1.EPublicChatDeletedBy.owner,
            content: "",
            replyTo: null,
            reactions: [],
            pinned: false,
            pinnedAt: null,
        },
    }, { new: true }).lean());
    if (!updated) {
        // Request khac vua xoa truoc
        const current = (yield publicChatMessage_model_1.default.findById(message._id).lean());
        return toMessage(current, post.owner.id);
    }
    const id = String(message._id);
    // Tin tra loi tin nay: bo doan trich (noi dung da xoa khong con nam o dau)
    yield publicChatMessage_model_1.default.updateMany({ app, postId: message.postId, "replyTo.id": id }, { $set: { "replyTo.excerpt": "", "replyTo.deleted": true } });
    yield refreshRoomAfterDelete(app, message.postId, id);
    const view = toMessage(updated, post.owner.id);
    yield notify(app, message.postId, "message.deleted", { id, deletedBy: view.deletedBy });
    return view;
});
// Tin + bai cua tin, kiem tra nguoi dung xem duoc bai. Tin khong co / khong xem duoc -> 404.
const findMessageContext = (app, messageId, user) => __awaiter(void 0, void 0, void 0, function* () {
    if (!chat_validate_1.default.isObjectId(messageId)) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    const message = (yield publicChatMessage_model_1.default.findOne({ _id: messageId, app }).lean());
    if (!message) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    const post = yield findReadablePost(app, String(message.postId), user);
    return { message, post, isOwner: post.owner.id === user.id };
});
// Chi chu bai duoc ghim, chan nguoi
const requireOwner = (isOwner) => {
    if (!isOwner) {
        throw new publicError_helper_1.PublicHttpError(403, "Only the owner of this post can do this");
    }
};
// PUT /chat/messages/:id/reactions: bat / tat 1 cam xuc cua minh. Cap nhat nguyen tu tren mang reactions.
const react = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, messageId, user, emoji, on, }) {
    const { message, post, isOwner } = yield findMessageContext(app, messageId, user);
    if (message.deleted) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    if (!isOwner) {
        const member = yield publicChatMember_model_1.default.findOne({ app, postId: post._id, userId: user.id })
            .select("blocked")
            .lean();
        if (member === null || member === void 0 ? void 0 : member.blocked) {
            throw new publicError_helper_1.PublicHttpError(403, SEND_BLOCKED_MESSAGES[publicChat_enum_1.EPublicChatSendBlockReason.blocked]);
        }
    }
    const userKey = publicToken_util_1.default.userKey(app, user.id);
    const id = message._id;
    if (on) {
        // Da co cam xuc nay: them minh vao; chua co: tao muc moi. 2 nguoi cung tao -> lan 2 them vao muc vua tao.
        for (let attempt = 0; attempt < 2; attempt++) {
            const added = yield publicChatMessage_model_1.default.updateOne({ _id: id, deleted: false, "reactions.emoji": emoji }, { $addToSet: { "reactions.$.userKeys": userKey } }, { timestamps: false });
            if (added.matchedCount)
                break;
            const pushed = yield publicChatMessage_model_1.default.updateOne({ _id: id, deleted: false, "reactions.emoji": { $ne: emoji } }, { $push: { reactions: { emoji, userKeys: [userKey] } } }, { timestamps: false });
            if (pushed.matchedCount)
                break;
        }
    }
    else {
        yield publicChatMessage_model_1.default.updateOne({ _id: id, "reactions.emoji": emoji }, { $pull: { "reactions.$.userKeys": userKey } }, { timestamps: false });
        // Bo muc cam xuc khong con ai
        yield publicChatMessage_model_1.default.updateOne({ _id: id }, { $pull: { reactions: { userKeys: { $size: 0 } } } }, { timestamps: false });
    }
    const updated = (yield publicChatMessage_model_1.default.findById(id).select("reactions deleted").lean());
    if (!updated || updated.deleted) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    const reactions = reactionsView(updated.reactions);
    yield notify(app, post._id, "message.reactions", { id: String(id), reactions });
    return { id: String(id), reactions };
});
// PUT /chat/messages/:id/pin: chi chu bai; toi da 3 tin ghim moi phong
const pin = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, messageId, user, pinned, }) {
    const { message, post, isOwner } = yield findMessageContext(app, messageId, user);
    requireOwner(isOwner);
    if (message.deleted) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    if (pinned && !message.pinned) {
        const count = yield publicChatMessage_model_1.default.countDocuments({
            app,
            postId: post._id,
            pinned: true,
            deleted: false,
        });
        if (count >= MAX_PINNED) {
            throw new publicError_helper_1.PublicHttpError(409, `At most ${MAX_PINNED} messages can be pinned, unpin one first`);
        }
    }
    const updated = (yield publicChatMessage_model_1.default.findOneAndUpdate({ _id: message._id, deleted: false }, { $set: { pinned, pinnedAt: pinned ? message.pinnedAt || new Date() : null } }, { new: true, timestamps: false }).lean());
    if (!updated) {
        throw new publicError_helper_1.PublicHttpError(404, MESSAGE_NOT_FOUND);
    }
    const view = toMessage(updated, post.owner.id);
    yield notify(app, post._id, "message.pinned", { id: view.id, pinned: view.pinned });
    return view;
});
// PUT /chat/messages/:id/block-author: chu bai chan / bo chan tac gia cua 1 tin (khong lo id nguoi do)
const blockAuthor = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, messageId, user, blocked, }) {
    var _b;
    const { message, post, isOwner } = yield findMessageContext(app, messageId, user);
    requireOwner(isOwner);
    if (message.userId === user.id) {
        throw new publicError_helper_1.PublicHttpError(400, "You cannot block yourself");
    }
    yield retryOnDuplicate(() => publicChatMember_model_1.default.updateOne({ app, postId: post._id, userId: message.userId }, { $set: { blocked } }, { upsert: true }));
    return { userKey: message.userKey, authorName: ((_b = message.author) === null || _b === void 0 ? void 0 : _b.name) || "", blocked };
});
// PUT /chat/posts/:postId/membership: theo doi / tat thong bao
const updateMembership = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, postId, user, input, }) {
    const post = yield findReadablePost(app, postId, user);
    const member = (yield retryOnDuplicate(() => publicChatMember_model_1.default.findOneAndUpdate({ app, postId: post._id, userId: user.id }, { $set: input }, { upsert: true, new: true }).lean()));
    return { following: Boolean(member.following), muted: Boolean(member.muted) };
});
// POST /chat/posts/:postId/read: da doc toi bay gio (khong doi following)
const markRead = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, postId, user }) {
    const post = yield findReadablePost(app, postId, user);
    const lastReadAt = new Date();
    yield retryOnDuplicate(() => publicChatMember_model_1.default.updateOne({ app, postId: post._id, userId: user.id }, { $set: { lastReadAt } }, { upsert: true }));
    return { lastReadAt };
});
// Cac buoc aggregate chung cho hop tin va so chua doc: phong toi theo doi, kem phong va bai con xem duoc.
// hasUnread: tin cuoi cua phong la cua nguoi khac va moi hon lan doc cuoi (gui tin thi lastReadAt = gio gui).
const followedRoomsPipeline = (app, user, extraMatch) => {
    const userKey = publicToken_util_1.default.userKey(app, user.id);
    return [
        { $match: Object.assign({ app, userId: user.id, following: true }, extraMatch) },
        {
            $lookup: {
                from: publicChatRoom_model_1.default.collection.name,
                let: { postId: "$postId" },
                pipeline: [
                    { $match: { $expr: { $and: [{ $eq: ["$postId", "$$postId"] }, { $eq: ["$app", app] }] } } },
                    { $project: { messageCount: 1, lastMessageAt: 1, lastMessage: 1 } },
                ],
                as: "room",
            },
        },
        { $set: { room: { $first: "$room" } } },
        {
            $lookup: {
                from: publicPost_model_1.default.collection.name,
                let: { postId: "$postId" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$_id", "$$postId"] } } },
                    {
                        $match: {
                            app,
                            deleted: false,
                            $or: [{ visibility: publicPost_enum_1.EPublicPostVisibility.public }, { "owner.id": user.id }],
                        },
                    },
                    {
                        $project: {
                            kind: 1,
                            title: 1,
                            subject: 1,
                            thumbnail: 1,
                            "owner.id": 1,
                            "owner.name": 1,
                            "owner.picture": 1,
                        },
                    },
                ],
                as: "post",
            },
        },
        { $unwind: "$post" },
        {
            $set: {
                hasUnread: {
                    $and: [
                        { $ne: [{ $ifNull: ["$room.lastMessageAt", null] }, null] },
                        { $gt: ["$room.lastMessageAt", "$lastReadAt"] },
                        { $ne: ["$room.lastMessage.userKey", userKey] },
                    ],
                },
                sortAt: { $ifNull: ["$room.lastMessageAt", "$updatedAt"] },
            },
        },
    ];
};
// So tin chua doc cua 1 phong: tin chua xoa cua nguoi khac moi hon lan doc cuoi (toi da 99)
const countUnread = (app, doc, userId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!doc.hasUnread)
        return 0;
    const docs = yield publicChatMessage_model_1.default.find({
        app,
        postId: doc.postId,
        deleted: false,
        userId: { $ne: userId },
        createdAt: { $gt: doc.lastReadAt },
    })
        .select("_id")
        .limit(MAX_UNREAD)
        .lean();
    return docs.length;
});
// Ky URL anh bia giong danh sach bai dang (phep tinh cuc bo)
const thumbnailUrl = (key) => __awaiter(void 0, void 0, void 0, function* () {
    return key && storage_service_1.default.isConfigured()
        ? storage_service_1.default.createViewUrl({ key, expiresIn: publicUpload_config_1.default.URL_EXPIRES_IN.view })
        : null;
});
// GET /chat/inbox: phong toi theo doi, moi nhat truoc; filter all | unread | mine
const inbox = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user, query, }) {
    var _b, _c;
    const { page, limit, filter } = query;
    const itemMatch = filter === "unread" ? { hasUnread: true } : filter === "mine" ? { "post.owner.id": user.id } : {};
    const [result] = (yield publicChatMember_model_1.default.aggregate([
        ...followedRoomsPipeline(app, user, {}),
        {
            $facet: {
                // Cung cach dem voi GET /unread: khong tinh phong da tat thong bao
                unread: [{ $match: { hasUnread: true, muted: { $ne: true } } }, { $count: "rooms" }],
                count: [{ $match: itemMatch }, { $count: "total" }],
                items: [
                    { $match: itemMatch },
                    { $sort: { sortAt: -1, _id: -1 } },
                    { $skip: (page - 1) * limit },
                    { $limit: limit },
                ],
            },
        },
    ]));
    const docs = (result === null || result === void 0 ? void 0 : result.items) || [];
    const total = ((_b = result === null || result === void 0 ? void 0 : result.count[0]) === null || _b === void 0 ? void 0 : _b.total) || 0;
    const items = yield Promise.all(docs.map((doc) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c, _d;
        return ({
            post: {
                id: String(doc.post._id),
                kind: doc.post.kind,
                title: doc.post.title,
                subject: doc.post.subject,
                subjectLabel: publicUpload_config_1.default.getSubjectLabel(doc.post.subject),
                thumbnailUrl: yield thumbnailUrl((_a = doc.post.thumbnail) === null || _a === void 0 ? void 0 : _a.key),
                owner: { name: doc.post.owner.name || "", picture: doc.post.owner.picture || "" },
            },
            lastMessage: ((_b = doc.room) === null || _b === void 0 ? void 0 : _b.lastMessage)
                ? {
                    authorName: doc.room.lastMessage.authorName,
                    excerpt: doc.room.lastMessage.excerpt,
                    userKey: doc.room.lastMessage.userKey,
                }
                : null,
            lastMessageAt: ((_c = doc.room) === null || _c === void 0 ? void 0 : _c.lastMessageAt) || null,
            messageCount: ((_d = doc.room) === null || _d === void 0 ? void 0 : _d.messageCount) || 0,
            unread: yield countUnread(app, doc, user.id),
            muted: Boolean(doc.muted),
            isOwner: doc.post.owner.id === user.id,
        });
    })));
    return {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        summary: { unreadRooms: ((_c = result === null || result === void 0 ? void 0 : result.unread[0]) === null || _c === void 0 ? void 0 : _c.rooms) || 0 },
    };
});
// GET /chat/unread: so phong co tin chua doc, khong tinh phong da tat thong bao
const unread = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user }) {
    const [result] = (yield publicChatMember_model_1.default.aggregate([
        ...followedRoomsPipeline(app, user, { muted: { $ne: true } }),
        { $match: { hasUnread: true } },
        { $count: "rooms" },
    ]));
    return { unreadRooms: (result === null || result === void 0 ? void 0 : result.rooms) || 0 };
});
// Xoa bai dang (post.service.remove): xoa phong, tin, thanh vien cua bai trong app
const removeForPost = (app, postId) => __awaiter(void 0, void 0, void 0, function* () {
    const [rooms, messages, members] = yield Promise.all([
        publicChatRoom_model_1.default.deleteMany({ app, postId }),
        publicChatMessage_model_1.default.deleteMany({ app, postId }),
        publicChatMember_model_1.default.deleteMany({ app, postId }),
    ]);
    return {
        rooms: rooms.deletedCount,
        messages: messages.deletedCount,
        members: members.deletedCount,
    };
});
// POST /chat/realtime-token: token Ably chi cho kenh cua 1 bai (subscribe + presence).
// Chua cau hinh Ably -> { enabled: false }, trinh duyet tu hoi lai server.
const realtimeToken = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, postId, user }) {
    const post = yield findReadablePost(app, postId, user);
    if (!realtime_service_1.default.isEnabled()) {
        return { enabled: false };
    }
    const userKey = publicToken_util_1.default.userKey(app, user.id);
    const { channel, tokenRequest } = yield realtime_service_1.default.createTokenRequest(app, post._id, userKey);
    return { enabled: true, tokenRequest, channel, userKey };
});
const chatService = {
    messages,
    send,
    remove,
    react,
    pin,
    blockAuthor,
    updateMembership,
    markRead,
    inbox,
    unread,
    removeForPost,
    realtimeToken,
};
exports.default = chatService;
