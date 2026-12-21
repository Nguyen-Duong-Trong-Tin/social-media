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
import publicTokenUtil, { PublicUser } from "../../utils/publicToken.util";
import chatValidate, {
  PublicChatMessagesQuery,
  PublicChatSendInput,
} from "../../validates/public/chat.validate";

// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.1 - 3.3).
// Khong import post.service: post.service goi chat.service khi xoa bai -> vong lap.
const EXCERPT_LENGTH = 80;
const MAX_PINNED = 3;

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
  reactions: doc.deleted
    ? []
    : (doc.reactions || [])
        .filter((reaction) => reaction.userKeys.length > 0)
        .map((reaction) => ({
          emoji: reaction.emoji,
          count: reaction.userKeys.length,
          userKeys: reaction.userKeys,
        })),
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

// Day su kien realtime sau khi da ghi DB. HD-3 noi sang realtime.service (Ably); loi khi day khong lam hong request.
const notify = async (_app: string, _postId: unknown, _name: string, _data: unknown) => {
  // Chua co realtime o HD-1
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

const chatService = {
  messages,
  send,
  remove,
};
export default chatService;
