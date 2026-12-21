import mongoose from "mongoose";

import {
  EPublicChatDeletedBy,
  EPublicChatSendBlockReason,
} from "../../enums/publicChat.enum";
import { EPublicPostVisibility } from "../../enums/publicPost.enum";
import { PublicHttpError } from "../../helpers/publicError.helper";
import {
  IPublicChatMember,
  IPublicChatMessage,
  IPublicChatReplyTo,
  IPublicChatRoom,
} from "../../interfaces/publicChat.interface";
import PublicChatMemberModel from "../../models/publicChatMember.model";
import PublicChatMessageModel from "../../models/publicChatMessage.model";
import PublicChatRoomModel from "../../models/publicChatRoom.model";
import PublicPostModel from "../../models/publicPost.model";
import publicUploadConfig from "../../configs/publicUpload.config";
import publicTokenUtil, { PublicUser } from "../../utils/publicToken.util";
import chatValidate, {
  PublicChatInboxQuery,
  PublicChatMembershipInput,
  PublicChatMessagesQuery,
  PublicChatSendInput,
} from "../../validates/public/chat.validate";
import realtimeService from "./realtime.service";
import storageService from "./storage.service";

// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.1 - 3.3).
// Khong import post.service: post.service goi chat.service khi xoa bai -> vong lap.
const EXCERPT_LENGTH = 80;
const MAX_PINNED = 3;
// So tin chua doc dem toi da (hien "99+")
const MAX_UNREAD = 99;

const POST_NOT_FOUND = "Post not found";
const MESSAGE_NOT_FOUND = "Message not found";
const SEND_BLOCKED_MESSAGES: Record<EPublicChatSendBlockReason, string> = {
  [EPublicChatSendBlockReason.login]: "Please sign in to ask questions",
  [EPublicChatSendBlockReason.closed]: "The owner has turned off questions for this post",
  [EPublicChatSendBlockReason.blocked]: "You have been blocked from this discussion",
};

// Thong tin bai can cho hoi dap
interface ChatPost {
  _id: unknown;
  app: string;
  title: string;
  visibility: EPublicPostVisibility;
  allowQuestions?: boolean;
  owner: { id: string; name: string };
}

const toObjectId = (id: string) => new mongoose.Types.ObjectId(id);

// Bai nguoi xem doc duoc hoi dap (muc 3.2): cung app, chua xoa, public hoac la chu bai.
// Giong findVisible cua post.service; sai dinh dang id cung 404.
const findReadablePost = async (
  app: string,
  postId: unknown,
  viewer?: PublicUser | null,
): Promise<ChatPost> => {
  if (!chatValidate.isObjectId(postId)) {
    throw new PublicHttpError(404, POST_NOT_FOUND);
  }

  const post = (await PublicPostModel.findOne({ _id: postId, app, deleted: false })
    .select("app title visibility allowQuestions owner.id owner.name")
    .lean()) as ChatPost | null;
  const isOwner = Boolean(post && viewer && post.owner.id === viewer.id);
  if (!post || (post.visibility !== EPublicPostVisibility.public && !isOwner)) {
    throw new PublicHttpError(404, POST_NOT_FOUND);
  }
  return post;
};

// Doan trich ngan de hien hop tin / khung tra loi: gop khoang trang, toi da 80 ky tu
const excerptOf = (text: string): string => {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > EXCERPT_LENGTH ? `${clean.slice(0, EXCERPT_LENGTH - 1)}…` : clean;
};

// Cam xuc tra ra ngoai: bo muc khong con ai
const reactionsView = (reactions: IPublicChatMessage["reactions"] = []) =>
  reactions
    .filter((reaction) => reaction.userKeys.length > 0)
    .map((reaction) => ({
      emoji: reaction.emoji,
      count: reaction.userKeys.length,
      userKeys: reaction.userKeys,
    }));

// Tin tra ra ngoai (muc 3.3). Khong tra userId; tin da xoa van tra de giu cho trong hoi thoai.
const toMessage = (doc: IPublicChatMessage, ownerId: string) => ({
  id: String(doc._id),
  content: doc.deleted ? "" : doc.content,
  author: {
    name: doc.author?.name || "",
    picture: doc.author?.picture || "",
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

export type PublicChatMessageView = ReturnType<typeof toMessage>;

// Quyen gui tin cua nguoi xem (muc 3.2): khach -> login; bi chan -> blocked; tat hoi dap -> closed.
// Chu bai luon gui duoc (ke ca khi da tat hoi dap), khong the bi chan.
const sendBlockReason = (
  post: ChatPost,
  viewer: PublicUser | null | undefined,
  member: Pick<IPublicChatMember, "blocked"> | null,
): EPublicChatSendBlockReason | null => {
  if (!viewer) return EPublicChatSendBlockReason.login;
  if (post.owner.id === viewer.id) return null;
  if (member?.blocked) return EPublicChatSendBlockReason.blocked;
  if (post.allowQuestions === false) return EPublicChatSendBlockReason.closed;
  return null;
};

// room + me cua GET messages (muc 3.3)
const roomState = async (app: string, post: ChatPost, viewer: PublicUser | null | undefined) => {
  const [room, member] = await Promise.all([
    PublicChatRoomModel.findOne({ app, postId: post._id }).select("messageCount").lean(),
    viewer
      ? (PublicChatMemberModel.findOne({ app, postId: post._id, userId: viewer.id })
          .select("following muted blocked")
          .lean() as Promise<IPublicChatMember | null>)
      : Promise.resolve(null),
  ]);

  const reason = sendBlockReason(post, viewer, member);
  return {
    room: {
      allowQuestions: post.allowQuestions !== false,
      messageCount: room?.messageCount || 0,
      isOwner: Boolean(viewer && viewer.id === post.owner.id),
      canSend: !reason,
      reason,
    },
    me: viewer
      ? {
          userKey: publicTokenUtil.userKey(app, viewer.id),
          following: Boolean(member?.following),
          muted: Boolean(member?.muted),
        }
      : null,
  };
};

// Upsert co unique index: 2 request cung tao moi thi 1 ben trung khoa -> chay lai 1 lan (ban ghi da co)
const retryOnDuplicate = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return run();
    }
    throw error;
  }
};

// Day su kien realtime (muc 3.4) sau khi da ghi DB. Loi khi day chi ghi log, request van thanh cong.
const notify = async (app: string, postId: unknown, name: string, data: unknown) => {
  await realtimeService.publish(app, postId, name, data);
};

// GET /chat/posts/:postId/messages
const messages = async ({
  app,
  postId,
  viewer,
  query,
}: {
  app: string;
  postId: unknown;
  viewer: PublicUser | null;
  query: PublicChatMessagesQuery;
}) => {
  const post = await findReadablePost(app, postId, viewer);
  const base = { app, postId: post._id };
  const { limit } = query;

  // after: tin moi hon (lay bu / hoi lai), sap cu -> moi
  // before / mac dinh: tin cu hon / moi nhat, lay nguoc roi dao lai de tra cu -> moi
  const pageQuery = query.after
    ? PublicChatMessageModel.find({ ...base, _id: { $gt: toObjectId(query.after) } })
        .sort({ _id: 1 })
        .limit(limit + 1)
    : PublicChatMessageModel.find(
        query.before ? { ...base, _id: { $lt: toObjectId(query.before) } } : base,
      )
        .sort({ _id: -1 })
        .limit(limit + 1);

  const [docs, pinnedDocs, state] = await Promise.all([
    pageQuery.lean() as Promise<IPublicChatMessage[]>,
    PublicChatMessageModel.find({ ...base, pinned: true, deleted: false })
      .sort({ pinnedAt: -1 })
      .limit(MAX_PINNED)
      .lean() as Promise<IPublicChatMessage[]>,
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
};

// POST /chat/posts/:postId/messages
const send = async ({
  app,
  postId,
  user,
  input,
}: {
  app: string;
  postId: unknown;
  user: PublicUser;
  input: PublicChatSendInput;
}) => {
  const post = await findReadablePost(app, postId, user);
  const member = (await PublicChatMemberModel.findOne({ app, postId: post._id, userId: user.id })
    .select("blocked")
    .lean()) as Pick<IPublicChatMember, "blocked"> | null;
  const reason = sendBlockReason(post, user, member);
  if (reason) {
    throw new PublicHttpError(403, SEND_BLOCKED_MESSAGES[reason]);
  }

  let replyTo: IPublicChatReplyTo | null = null;
  if (input.replyToId) {
    const target = (await PublicChatMessageModel.findOne({
      _id: input.replyToId,
      app,
      postId: post._id,
      deleted: false,
    })
      .select("author content")
      .lean()) as Pick<IPublicChatMessage, "_id" | "author" | "content"> | null;
    if (!target) {
      throw new PublicHttpError(400, "The message you reply to does not exist");
    }
    replyTo = {
      id: String(target._id),
      authorName: target.author?.name || "",
      excerpt: excerptOf(target.content),
      deleted: false,
    };
  }

  const userKey = publicTokenUtil.userKey(app, user.id);
  const created = await PublicChatMessageModel.create({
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
  const message = created.toObject() as IPublicChatMessage;
  const sentAt = message.createdAt as Date;

  // Phong: tao neu chua co (chu phong = chu bai), cap nhat so tin va tin cuoi
  const roomResult = await retryOnDuplicate(() =>
    PublicChatRoomModel.findOneAndUpdate(
      { app, postId: post._id },
      {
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
      },
      { upsert: true, new: true, includeResultMetadata: true },
    ),
  );
  const roomCreated = roomResult.lastErrorObject?.updatedExisting === false;

  // Tin dau tien cua phong: chu bai tu theo doi (chua doc tin nay)
  if (roomCreated && post.owner.id !== user.id) {
    await retryOnDuplicate(() =>
      PublicChatMemberModel.updateOne(
        { app, postId: post._id, userId: post.owner.id },
        { $set: { following: true } },
        { upsert: true },
      ),
    );
  }

  // Nguoi gui tu theo doi, coi nhu da doc toi tin minh vua gui
  await retryOnDuplicate(() =>
    PublicChatMemberModel.updateOne(
      { app, postId: post._id, userId: user.id },
      { $set: { following: true, lastReadAt: sentAt } },
      { upsert: true },
    ),
  );

  const view = toMessage(message, post.owner.id);
  await notify(app, post._id, "message.created", view);
  return view;
};

// Xoa tin: cap nhat so tin; tin bi xoa la tin cuoi thi lay lai tin cuoi tu tin chua xoa moi nhat
const refreshRoomAfterDelete = async (app: string, postId: unknown, messageId: string) => {
  const room = (await PublicChatRoomModel.findOneAndUpdate(
    { app, postId },
    { $inc: { messageCount: -1 } },
    { new: true },
  ).lean()) as IPublicChatRoom | null;
  if (!room || room.lastMessage?.messageId !== messageId) {
    return;
  }

  const latest = (await PublicChatMessageModel.findOne({ app, postId, deleted: false })
    .sort({ _id: -1 })
    .lean()) as IPublicChatMessage | null;
  await PublicChatRoomModel.updateOne(
    { app, postId },
    {
      $set: latest
        ? {
            lastMessageAt: latest.createdAt,
            lastMessage: {
              messageId: String(latest._id),
              authorName: latest.author?.name || "",
              excerpt: excerptOf(latest.content),
              userKey: latest.userKey,
            },
          }
        : { lastMessage: null },
    },
  );
};

// DELETE /chat/messages/:id: tac gia hoac chu bai; xoa mem (bo noi dung, tra loi, cam xuc, ghim)
const remove = async ({
  app,
  messageId,
  user,
}: {
  app: string;
  messageId: unknown;
  user: PublicUser;
}) => {
  if (!chatValidate.isObjectId(messageId)) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }
  const message = (await PublicChatMessageModel.findOne({ _id: messageId, app }).lean()) as
    | IPublicChatMessage
    | null;
  if (!message) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }

  const post = await findReadablePost(app, String(message.postId), user);
  const isAuthor = message.userId === user.id;
  const isOwner = post.owner.id === user.id;
  if (!isAuthor && !isOwner) {
    throw new PublicHttpError(403, "You can only delete your own messages");
  }
  if (message.deleted) {
    return toMessage(message, post.owner.id);
  }

  const updated = (await PublicChatMessageModel.findOneAndUpdate(
    { _id: message._id, deleted: false },
    {
      $set: {
        deleted: true,
        deletedBy: isAuthor ? EPublicChatDeletedBy.author : EPublicChatDeletedBy.owner,
        content: "",
        replyTo: null,
        reactions: [],
        pinned: false,
        pinnedAt: null,
      },
    },
    { new: true },
  ).lean()) as IPublicChatMessage | null;
  if (!updated) {
    // Request khac vua xoa truoc
    const current = (await PublicChatMessageModel.findById(message._id).lean()) as IPublicChatMessage;
    return toMessage(current, post.owner.id);
  }

  const id = String(message._id);
  // Tin tra loi tin nay: bo doan trich (noi dung da xoa khong con nam o dau)
  await PublicChatMessageModel.updateMany(
    { app, postId: message.postId, "replyTo.id": id },
    { $set: { "replyTo.excerpt": "", "replyTo.deleted": true } },
  );
  await refreshRoomAfterDelete(app, message.postId, id);

  const view = toMessage(updated, post.owner.id);
  await notify(app, message.postId, "message.deleted", { id, deletedBy: view.deletedBy });
  return view;
};

// Tin + bai cua tin, kiem tra nguoi dung xem duoc bai. Tin khong co / khong xem duoc -> 404.
const findMessageContext = async (app: string, messageId: unknown, user: PublicUser) => {
  if (!chatValidate.isObjectId(messageId)) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }
  const message = (await PublicChatMessageModel.findOne({ _id: messageId, app }).lean()) as
    | IPublicChatMessage
    | null;
  if (!message) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }
  const post = await findReadablePost(app, String(message.postId), user);
  return { message, post, isOwner: post.owner.id === user.id };
};

// Chi chu bai duoc ghim, chan nguoi
const requireOwner = (isOwner: boolean) => {
  if (!isOwner) {
    throw new PublicHttpError(403, "Only the owner of this post can do this");
  }
};

// PUT /chat/messages/:id/reactions: bat / tat 1 cam xuc cua minh. Cap nhat nguyen tu tren mang reactions.
const react = async ({
  app,
  messageId,
  user,
  emoji,
  on,
}: {
  app: string;
  messageId: unknown;
  user: PublicUser;
  emoji: string;
  on: boolean;
}) => {
  const { message, post, isOwner } = await findMessageContext(app, messageId, user);
  if (message.deleted) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }
  if (!isOwner) {
    const member = await PublicChatMemberModel.findOne({ app, postId: post._id, userId: user.id })
      .select("blocked")
      .lean();
    if (member?.blocked) {
      throw new PublicHttpError(403, SEND_BLOCKED_MESSAGES[EPublicChatSendBlockReason.blocked]);
    }
  }

  const userKey = publicTokenUtil.userKey(app, user.id);
  const id = message._id;
  if (on) {
    // Da co cam xuc nay: them minh vao; chua co: tao muc moi. 2 nguoi cung tao -> lan 2 them vao muc vua tao.
    for (let attempt = 0; attempt < 2; attempt++) {
      const added = await PublicChatMessageModel.updateOne(
        { _id: id, deleted: false, "reactions.emoji": emoji },
        { $addToSet: { "reactions.$.userKeys": userKey } },
        { timestamps: false },
      );
      if (added.matchedCount) break;
      const pushed = await PublicChatMessageModel.updateOne(
        { _id: id, deleted: false, "reactions.emoji": { $ne: emoji } },
        { $push: { reactions: { emoji, userKeys: [userKey] } } },
        { timestamps: false },
      );
      if (pushed.matchedCount) break;
    }
  } else {
    await PublicChatMessageModel.updateOne(
      { _id: id, "reactions.emoji": emoji },
      { $pull: { "reactions.$.userKeys": userKey } },
      { timestamps: false },
    );
    // Bo muc cam xuc khong con ai
    await PublicChatMessageModel.updateOne(
      { _id: id },
      { $pull: { reactions: { userKeys: { $size: 0 } } } },
      { timestamps: false },
    );
  }

  const updated = (await PublicChatMessageModel.findById(id).select("reactions deleted").lean()) as
    | Pick<IPublicChatMessage, "reactions" | "deleted">
    | null;
  if (!updated || updated.deleted) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }
  const reactions = reactionsView(updated.reactions);
  await notify(app, post._id, "message.reactions", { id: String(id), reactions });
  return { id: String(id), reactions };
};

// PUT /chat/messages/:id/pin: chi chu bai; toi da 3 tin ghim moi phong
const pin = async ({
  app,
  messageId,
  user,
  pinned,
}: {
  app: string;
  messageId: unknown;
  user: PublicUser;
  pinned: boolean;
}) => {
  const { message, post, isOwner } = await findMessageContext(app, messageId, user);
  requireOwner(isOwner);
  if (message.deleted) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }

  if (pinned && !message.pinned) {
    const count = await PublicChatMessageModel.countDocuments({
      app,
      postId: post._id,
      pinned: true,
      deleted: false,
    });
    if (count >= MAX_PINNED) {
      throw new PublicHttpError(409, `At most ${MAX_PINNED} messages can be pinned, unpin one first`);
    }
  }

  const updated = (await PublicChatMessageModel.findOneAndUpdate(
    { _id: message._id, deleted: false },
    { $set: { pinned, pinnedAt: pinned ? message.pinnedAt || new Date() : null } },
    { new: true, timestamps: false },
  ).lean()) as IPublicChatMessage | null;
  if (!updated) {
    throw new PublicHttpError(404, MESSAGE_NOT_FOUND);
  }

  const view = toMessage(updated, post.owner.id);
  await notify(app, post._id, "message.pinned", { id: view.id, pinned: view.pinned });
  return view;
};

// PUT /chat/messages/:id/block-author: chu bai chan / bo chan tac gia cua 1 tin (khong lo id nguoi do)
const blockAuthor = async ({
  app,
  messageId,
  user,
  blocked,
}: {
  app: string;
  messageId: unknown;
  user: PublicUser;
  blocked: boolean;
}) => {
  const { message, post, isOwner } = await findMessageContext(app, messageId, user);
  requireOwner(isOwner);
  if (message.userId === user.id) {
    throw new PublicHttpError(400, "You cannot block yourself");
  }

  await retryOnDuplicate(() =>
    PublicChatMemberModel.updateOne(
      { app, postId: post._id, userId: message.userId },
      { $set: { blocked } },
      { upsert: true },
    ),
  );
  return { userKey: message.userKey, authorName: message.author?.name || "", blocked };
};

// PUT /chat/posts/:postId/membership: theo doi / tat thong bao
const updateMembership = async ({
  app,
  postId,
  user,
  input,
}: {
  app: string;
  postId: unknown;
  user: PublicUser;
  input: PublicChatMembershipInput;
}) => {
  const post = await findReadablePost(app, postId, user);
  const member = (await retryOnDuplicate(() =>
    PublicChatMemberModel.findOneAndUpdate(
      { app, postId: post._id, userId: user.id },
      { $set: input },
      { upsert: true, new: true },
    ).lean(),
  )) as IPublicChatMember;
  return { following: Boolean(member.following), muted: Boolean(member.muted) };
};

// POST /chat/posts/:postId/read: da doc toi bay gio (khong doi following)
const markRead = async ({ app, postId, user }: { app: string; postId: unknown; user: PublicUser }) => {
  const post = await findReadablePost(app, postId, user);
  const lastReadAt = new Date();
  await retryOnDuplicate(() =>
    PublicChatMemberModel.updateOne(
      { app, postId: post._id, userId: user.id },
      { $set: { lastReadAt } },
      { upsert: true },
    ),
  );
  return { lastReadAt };
};

// Cac buoc aggregate chung cho hop tin va so chua doc: phong toi theo doi, kem phong va bai con xem duoc.
// hasUnread: tin cuoi cua phong la cua nguoi khac va moi hon lan doc cuoi (gui tin thi lastReadAt = gio gui).
const followedRoomsPipeline = (app: string, user: PublicUser, extraMatch: Record<string, unknown>) => {
  const userKey = publicTokenUtil.userKey(app, user.id);
  return [
    { $match: { app, userId: user.id, following: true, ...extraMatch } },
    {
      $lookup: {
        from: PublicChatRoomModel.collection.name,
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
        from: PublicPostModel.collection.name,
        let: { postId: "$postId" },
        pipeline: [
          { $match: { $expr: { $eq: ["$_id", "$$postId"] } } },
          {
            $match: {
              app,
              deleted: false,
              $or: [{ visibility: EPublicPostVisibility.public }, { "owner.id": user.id }],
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

interface InboxDoc {
  postId: unknown;
  lastReadAt: Date;
  muted?: boolean;
  room?: Pick<IPublicChatRoom, "messageCount" | "lastMessageAt" | "lastMessage">;
  post: {
    _id: unknown;
    kind: string;
    title: string;
    subject: string;
    thumbnail?: { key: string } | null;
    owner: { id: string; name?: string; picture?: string };
  };
  hasUnread: boolean;
}

// So tin chua doc cua 1 phong: tin chua xoa cua nguoi khac moi hon lan doc cuoi (toi da 99)
const countUnread = async (app: string, doc: InboxDoc, userId: string) => {
  if (!doc.hasUnread) return 0;
  const docs = await PublicChatMessageModel.find({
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
};

// Ky URL anh bia giong danh sach bai dang (phep tinh cuc bo)
const thumbnailUrl = async (key?: string | null) =>
  key && storageService.isConfigured()
    ? storageService.createViewUrl({ key, expiresIn: publicUploadConfig.URL_EXPIRES_IN.view })
    : null;

// GET /chat/inbox: phong toi theo doi, moi nhat truoc; filter all | unread | mine
const inbox = async ({
  app,
  user,
  query,
}: {
  app: string;
  user: PublicUser;
  query: PublicChatInboxQuery;
}) => {
  const { page, limit, filter } = query;
  const itemMatch: Record<string, unknown> =
    filter === "unread" ? { hasUnread: true } : filter === "mine" ? { "post.owner.id": user.id } : {};

  const [result] = (await PublicChatMemberModel.aggregate([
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
  ])) as { unread: { rooms: number }[]; count: { total: number }[]; items: InboxDoc[] }[];

  const docs = result?.items || [];
  const total = result?.count[0]?.total || 0;
  const items = await Promise.all(
    docs.map(async (doc) => ({
      post: {
        id: String(doc.post._id),
        kind: doc.post.kind,
        title: doc.post.title,
        subject: doc.post.subject,
        subjectLabel: publicUploadConfig.getSubjectLabel(doc.post.subject),
        thumbnailUrl: await thumbnailUrl(doc.post.thumbnail?.key),
        owner: { name: doc.post.owner.name || "", picture: doc.post.owner.picture || "" },
      },
      lastMessage: doc.room?.lastMessage
        ? {
            authorName: doc.room.lastMessage.authorName,
            excerpt: doc.room.lastMessage.excerpt,
            userKey: doc.room.lastMessage.userKey,
          }
        : null,
      lastMessageAt: doc.room?.lastMessageAt || null,
      messageCount: doc.room?.messageCount || 0,
      unread: await countUnread(app, doc, user.id),
      muted: Boolean(doc.muted),
      isOwner: doc.post.owner.id === user.id,
    })),
  );

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    summary: { unreadRooms: result?.unread[0]?.rooms || 0 },
  };
};

// GET /chat/unread: so phong co tin chua doc, khong tinh phong da tat thong bao
const unread = async ({ app, user }: { app: string; user: PublicUser }) => {
  const [result] = (await PublicChatMemberModel.aggregate([
    ...followedRoomsPipeline(app, user, { muted: { $ne: true } }),
    { $match: { hasUnread: true } },
    { $count: "rooms" },
  ])) as { rooms: number }[];
  return { unreadRooms: result?.rooms || 0 };
};

// Xoa bai dang (post.service.remove): xoa phong, tin, thanh vien cua bai trong app
const removeForPost = async (app: string, postId: unknown) => {
  const [rooms, messages, members] = await Promise.all([
    PublicChatRoomModel.deleteMany({ app, postId }),
    PublicChatMessageModel.deleteMany({ app, postId }),
    PublicChatMemberModel.deleteMany({ app, postId }),
  ]);
  return {
    rooms: rooms.deletedCount,
    messages: messages.deletedCount,
    members: members.deletedCount,
  };
};

// POST /chat/realtime-token: token Ably chi cho kenh cua 1 bai (subscribe + presence).
// Chua cau hinh Ably -> { enabled: false }, trinh duyet tu hoi lai server.
const realtimeToken = async ({ app, postId, user }: { app: string; postId: unknown; user: PublicUser }) => {
  const post = await findReadablePost(app, postId, user);
  if (!realtimeService.isEnabled()) {
    return { enabled: false };
  }
  const userKey = publicTokenUtil.userKey(app, user.id);
  const { channel, tokenRequest } = await realtimeService.createTokenRequest(app, post._id, userKey);
  return { enabled: true, tokenRequest, channel, userKey };
};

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
export default chatService;
