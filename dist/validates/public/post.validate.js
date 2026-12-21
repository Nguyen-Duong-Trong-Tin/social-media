"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const publicUpload_config_1 = __importDefault(require("../../configs/publicUpload.config"));
const publicPost_enum_1 = require("../../enums/publicPost.enum");
const publicText_helper_1 = __importDefault(require("../../helpers/publicText.helper"));
const MAX_KEY_LENGTH = 1024;
const MAX_FILE_NAME_LENGTH = 255;
const KINDS = Object.values(publicPost_enum_1.EPublicPostKind);
const VISIBILITIES = Object.values(publicPost_enum_1.EPublicPostVisibility);
const SUBJECTS = publicUpload_config_1.default.SUBJECTS.map((subject) => subject.value);
const DOC_TYPES = publicUpload_config_1.default.DOC_TYPES.map((docType) => docType.value);
const GRADES = publicUpload_config_1.default.GRADES.map((grade) => grade.value);
// Danh sach bai (GET /posts)
const SORTS = ["newest", "views", "downloads"];
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const MAX_PAGE = 10000;
const MAX_SEARCH_LENGTH = 100;
const MAX_SEARCH_WORDS = 5;
const OBJECT_ID = /^[a-f\d]{24}$/i;
// Duoi tep chinh loc duoc: moi duoi cua tai lieu va video
const FILE_EXTS = (() => {
    const formats = publicUpload_config_1.default.getFormats();
    return [...new Set([...formats.document, ...formats.video])];
})();
class InvalidInputError extends Error {
}
const fail = (message) => {
    throw new InvalidInputError(message);
};
const isEmpty = (value) => value === undefined || value === null || value === "";
const parseTitle = (value) => {
    const max = publicUpload_config_1.default.MAX_TITLE_LENGTH;
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
        fail(`title must be 1-${max} characters`);
    }
    return value.trim();
};
const parseDescription = (value) => {
    const max = publicUpload_config_1.default.MAX_DESCRIPTION_LENGTH;
    if (isEmpty(value)) {
        return "";
    }
    if (typeof value !== "string" || value.length > max) {
        fail(`description must be at most ${max} characters`);
    }
    return value.trim();
};
const parseSubject = (value) => {
    if (typeof value !== "string" || !SUBJECTS.includes(value)) {
        fail(`subject must be one of: ${SUBJECTS.join(", ")}`);
    }
    return value;
};
const parseGrade = (value) => {
    if (isEmpty(value)) {
        return null;
    }
    const grade = Number(value);
    if (!GRADES.includes(grade)) {
        fail(`grade must be one of: ${GRADES.join(", ")} or null`);
    }
    return grade;
};
const parseDocType = (value) => {
    if (isEmpty(value)) {
        return null;
    }
    if (typeof value !== "string" || !DOC_TYPES.includes(value)) {
        fail(`docType must be one of: ${DOC_TYPES.join(", ")} or null`);
    }
    return value;
};
const parseBoolean = (value, name, fallback) => {
    if (value === undefined) {
        return fallback;
    }
    if (typeof value !== "boolean") {
        fail(`${name} must be true or false`);
    }
    return value;
};
// Trim, viet thuong, gop khoang trang, bo the rong va the trung
const parseTags = (value) => {
    const maxTags = publicUpload_config_1.default.MAX_TAGS;
    const maxLength = publicUpload_config_1.default.MAX_TAG_LENGTH;
    if (isEmpty(value)) {
        return [];
    }
    if (!Array.isArray(value)) {
        return fail("tags must be an array of strings");
    }
    const tags = [];
    for (const tag of value) {
        if (typeof tag !== "string") {
            fail("tags must be an array of strings");
        }
        const clean = tag.trim().toLowerCase().replace(/\s+/g, " ");
        if (!clean) {
            continue;
        }
        if (clean.length > maxLength) {
            fail(`each tag must be at most ${maxLength} characters`);
        }
        if (!tags.includes(clean)) {
            tags.push(clean);
        }
    }
    if (tags.length > maxTags) {
        fail(`tags must have at most ${maxTags} items`);
    }
    return tags;
};
const parseVisibility = (value) => {
    if (value === undefined) {
        return publicPost_enum_1.EPublicPostVisibility.public;
    }
    if (typeof value !== "string" || !VISIBILITIES.includes(value)) {
        fail(`visibility must be one of: ${VISIBILITIES.join(", ")}`);
    }
    return value;
};
const parseDuration = (value) => {
    if (isEmpty(value)) {
        return null;
    }
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        fail("durationSec must be a number >= 0 or null");
    }
    return Math.round(value);
};
const parseKey = (value, label) => {
    const key = value === null || value === void 0 ? void 0 : value.key;
    if (typeof key !== "string" || !key.trim() || key.length > MAX_KEY_LENGTH) {
        fail(`${label}.key is required`);
    }
    return key.trim();
};
const parseFileRef = (value, label) => {
    const key = parseKey(value, label);
    const name = value.name;
    if (typeof name !== "string" || !name.trim() || name.length > MAX_FILE_NAME_LENGTH) {
        fail(`${label}.name must be 1-${MAX_FILE_NAME_LENGTH} characters`);
    }
    return { key, name: name.trim() };
};
// Doc cac truong thong tin bai dang. partial = true (sua bai): chi doc truong co gui len.
// docType, hasAnswer chi cho tai lieu; video thi luon null / false.
const parsePostInfo = (body, kind, partial) => {
    const info = {};
    const has = (field) => !partial || body[field] !== undefined;
    if (has("title"))
        info.title = parseTitle(body.title);
    if (has("description"))
        info.description = parseDescription(body.description);
    if (has("subject"))
        info.subject = parseSubject(body.subject);
    if (has("grade"))
        info.grade = parseGrade(body.grade);
    if (kind === publicPost_enum_1.EPublicPostKind.document) {
        if (has("docType"))
            info.docType = parseDocType(body.docType);
        if (has("hasAnswer"))
            info.hasAnswer = parseBoolean(body.hasAnswer, "hasAnswer", false);
    }
    else if (!partial) {
        info.docType = null;
        info.hasAnswer = false;
    }
    if (has("tags"))
        info.tags = parseTags(body.tags);
    if (has("visibility"))
        info.visibility = parseVisibility(body.visibility);
    if (has("allowDownload")) {
        info.allowDownload = parseBoolean(body.allowDownload, "allowDownload", true);
    }
    if (has("allowQuestions")) {
        info.allowQuestions = parseBoolean(body.allowQuestions, "allowQuestions", true);
    }
    return info;
};
const badRequest = (res, message) => res.status(400).json({ status: false, message });
// Chay ham doc du lieu; loi du lieu -> 400
const runParser = (res, next, parse) => {
    try {
        parse();
    }
    catch (error) {
        if (error instanceof InvalidInputError) {
            return badRequest(res, error.message);
        }
        throw error;
    }
    return next();
};
// POST /v1/public/posts. Ket qua da chuan hoa dat vao res.locals.postInput.
const create = (req, res, next) => runParser(res, next, () => {
    const body = (req.body || {});
    if (typeof body.kind !== "string" || !KINDS.includes(body.kind)) {
        fail(`kind must be one of: ${KINDS.join(", ")}`);
    }
    const kind = body.kind;
    const isVideo = kind === publicPost_enum_1.EPublicPostKind.video;
    const info = parsePostInfo(body, kind, false);
    const file = parseFileRef(body.file, "file");
    let attachments = [];
    let thumbnail = null;
    const hasAttachments = Array.isArray(body.attachments) && body.attachments.length > 0;
    if (isVideo) {
        if (!isEmpty(body.attachments)) {
            const max = publicUpload_config_1.default.MAX_ATTACHMENTS;
            if (!Array.isArray(body.attachments) || body.attachments.length > max) {
                fail(`attachments must be an array of at most ${max} files`);
            }
            attachments = body.attachments.map((attachment, index) => parseFileRef(attachment, `attachments[${index}]`));
        }
        if (!isEmpty(body.thumbnail)) {
            thumbnail = { key: parseKey(body.thumbnail, "thumbnail") };
        }
    }
    else if (hasAttachments || !isEmpty(body.thumbnail)) {
        fail("attachments and thumbnail are only allowed for video");
    }
    const keys = [file.key, ...attachments.map((attachment) => attachment.key)];
    if (thumbnail) {
        keys.push(thumbnail.key);
    }
    if (new Set(keys).size !== keys.length) {
        fail("Each file can only be used once");
    }
    const input = Object.assign(Object.assign({}, info), { kind, durationSec: isVideo ? parseDuration(body.durationSec) : null, file,
        attachments,
        thumbnail });
    res.locals.postInput = input;
});
// PATCH /v1/public/posts/:id. Truong nao cung tuy chon; khong sua tep, kind, durationSec.
// Chua biet bai la tai lieu hay video nen kiem tra theo luat tai lieu (du nhat);
// service bo docType, hasAnswer neu bai la video. Ket qua dat vao res.locals.postPatch.
const update = (req, res, next) => runParser(res, next, () => {
    const body = (req.body || {});
    const patch = parsePostInfo(body, publicPost_enum_1.EPublicPostKind.document, true);
    if (!Object.keys(patch).length) {
        fail("Nothing to update");
    }
    res.locals.postPatch = patch;
});
// Gia tri dau tien cua 1 tham so query (gui lap ?a=1&a=2 thi Express tra mang); khong phai chuoi thi "".
const firstQuery = (value) => {
    const first = Array.isArray(value) ? value[0] : value;
    return typeof first === "string" ? first.trim() : "";
};
// Tham so nhieu gia tri: "ly,hoa" hoac ?subject=ly&subject=hoa. Chi giu gia tri hop le, bo trung.
const queryList = (value, allowed, convert) => {
    const raw = (Array.isArray(value) ? value : [value]).filter((item) => typeof item === "string");
    const values = raw
        .flatMap((item) => item.split(","))
        .map((item) => convert(item.trim().toLowerCase()))
        .filter((item) => allowed.includes(item));
    return [...new Set(values)];
};
// So nguyen trong khoang [min, max]; sai thi dung mac dinh, lon qua thi lay max.
const queryInt = (value, fallback, min, max) => {
    const raw = firstQuery(value);
    const number = Number(raw);
    if (!raw || !Number.isInteger(number) || number < min) {
        return fallback;
    }
    return Math.min(number, max);
};
const isOn = (value) => ["1", "true"].includes(firstQuery(value).toLowerCase());
// Tu khoa tim kiem: bo dau, viet thuong, toi da 5 tu
const parseWords = (value) => {
    const text = publicText_helper_1.default.normalize(firstQuery(value).slice(0, MAX_SEARCH_LENGTH));
    const words = text.split(" ").filter(Boolean);
    return [...new Set(words)].slice(0, MAX_SEARCH_WORDS);
};
// GET /v1/public/posts. Gia tri khong hop le thi bo qua, khong bao loi.
// mine=1 bat buoc dang nhap (chay sau optionalUser). Ket qua dat vao res.locals.postQuery.
const list = (req, res, next) => {
    const query = req.query || {};
    const mine = isOn(query.mine);
    if (mine && !res.locals.publicUser) {
        return res.status(401).json({ status: false, message: "Unauthorized" });
    }
    const kind = firstQuery(query.kind).toLowerCase();
    const sort = firstQuery(query.sort).toLowerCase();
    const excludeId = firstQuery(query.exclude);
    const postQuery = {
        mine,
        kind: KINDS.includes(kind) ? kind : null,
        subjects: queryList(query.subject, SUBJECTS, String),
        grades: queryList(query.grade, GRADES, Number),
        docTypes: queryList(query.docType, DOC_TYPES, String),
        exts: queryList(query.ext, FILE_EXTS, String),
        hasAnswer: isOn(query.hasAnswer),
        words: parseWords(query.q),
        excludeId: OBJECT_ID.test(excludeId) ? excludeId : null,
        sort: SORTS.includes(sort) ? sort : "newest",
        page: queryInt(query.page, 1, 1, MAX_PAGE),
        limit: queryInt(query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT),
    };
    res.locals.postQuery = postQuery;
    return next();
};
// id bai dang hop le (ObjectId 24 ky tu hex)
const isPostId = (id) => typeof id === "string" && OBJECT_ID.test(id);
const postValidate = {
    parsePostInfo,
    create,
    update,
    list,
    isPostId,
};
exports.default = postValidate;
