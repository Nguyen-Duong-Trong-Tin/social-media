import { EPublicChatDeletedBy } from "../enums/publicChat.enum";

// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.1).
// userId (id Google) khong bao gio tra ra ngoai; ben ngoai chi thay userKey.

// Tin cuoi cua phong, de hien hop tin
export interface IPublicChatLastMessage {
  messageId: string;
  authorName: string;
  excerpt: string;
  userKey: string;
}

// Moi bai dang 1 phong (collection publicChatRooms), tao khi co tin dau tien
export interface IPublicChatRoom {
  _id?: unknown;
  app: string;
  postId: unknown;
  ownerId: string;
  messageCount: number;
  lastMessageAt: Date | null;
  lastMessage: IPublicChatLastMessage | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IPublicChatReplyTo {
  id: string;
  authorName: string;
  excerpt: string;
  // Tin duoc tra loi da bi xoa: excerpt de rong
  deleted: boolean;
}

export interface IPublicChatReaction {
  emoji: string;
  userKeys: string[];
}

// Tin hoi dap (collection publicChatMessages)
export interface IPublicChatMessage {
  _id?: unknown;
  app: string;
  postId: unknown;
  userId: string;
  userKey: string;
  author: {
    name: string;
    picture: string;
  };
  content: string;
  replyTo: IPublicChatReplyTo | null;
  reactions: IPublicChatReaction[];
  pinned: boolean;
  pinnedAt: Date | null;
  deleted: boolean;
  deletedBy: EPublicChatDeletedBy | null;
  createdAt?: Date;
  updatedAt?: Date;
}

// Quan he nguoi - phong (collection publicChatMembers)
export interface IPublicChatMember {
  _id?: unknown;
  app: string;
  postId: unknown;
  userId: string;
  following: boolean;
  muted: boolean;
  blocked: boolean;
  lastReadAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
