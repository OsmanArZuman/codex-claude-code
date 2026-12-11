import { blocked, fail, notify, publicProfile } from './core.mjs'

export const socialSchema = `
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  kind TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  image TEXT,
  solution_id INTEGER REFERENCES comments(id) ON DELETE SET NULL,
  hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS posts_author_id ON posts(author_id, id DESC);
CREATE INDEX IF NOT EXISTS posts_author_recent ON posts(author_id, created_at);
CREATE INDEX IF NOT EXISTS posts_category_id ON posts(category, id DESC);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES comments(id) ON DELETE SET NULL,
  depth INTEGER NOT NULL DEFAULT 0 CHECK(depth BETWEEN 0 AND 5),
  body TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS comments_post_id ON comments(post_id, id);
CREATE INDEX IF NOT EXISTS comments_author_recent ON comments(author_id, created_at);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS post_saves (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX IF NOT EXISTS post_saves_user ON post_saves(user_id, post_id DESC);
`

const categories = new Set(['general', 'codex', 'claude', 'github', 'terminal', 'prompt', 'debugging', 'projects'])
const kinds = new Set(['post', 'question', 'code', 'prompt', 'project', 'experience', 'resource', 'solution'])
const scopes = new Set(['all', 'following', 'saved'])

function visibleUser(alias) {
  return `${alias}.disabled = 0 AND NOT EXISTS (
    SELECT 1 FROM blocks privacy
    WHERE (privacy.blocker_id = $viewer AND privacy.blocked_id = ${alias}.id)
       OR (privacy.blocker_id = ${alias}.id AND privacy.blocked_id = $viewer)
  )`
}

function visibleContent(alias) {
  return `${alias}.hidden = 0 AND ${alias}.deleted_at IS NULL`
}

function foldTurkish(column) {
  const folded = [['İ', 'i'], ['I', 'ı'], ['Ç', 'ç'], ['Ğ', 'ğ'], ['Ö', 'ö'], ['Ş', 'ş'], ['Ü', 'ü']]
    .reduce((expression, [upper, lower]) => `replace(${expression}, '${upper}', '${lower}')`, column)
  return `lower(${folded})`
}

const postSelect = `
  SELECT u.*, p.id AS post_id, p.author_id, p.title, p.body, p.category, p.kind, p.tags, p.image,
         p.created_at AS post_created_at, p.updated_at AS post_updated_at,
         (SELECT s.id FROM comments s JOIN users sa ON sa.id = s.author_id
          WHERE s.id = p.solution_id AND s.post_id = p.id
            AND ${visibleContent('s')} AND ${visibleUser('sa')}) AS solution_id,
         (SELECT COUNT(*) FROM post_likes l JOIN users lu ON lu.id = l.user_id
          WHERE l.post_id = p.id AND ${visibleUser('lu')}) AS like_count,
         (SELECT COUNT(*) FROM comments c JOIN users cu ON cu.id = c.author_id
          WHERE c.post_id = p.id AND ${visibleContent('c')} AND ${visibleUser('cu')}) AS comment_count,
         EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $viewer) AS liked,
         EXISTS (SELECT 1 FROM post_saves s WHERE s.post_id = p.id AND s.user_id = $viewer) AS saved
    FROM posts p JOIN users u ON u.id = p.author_id
   WHERE ${visibleContent('p')} AND ${visibleUser('u')}
`

const commentSelect = `
  SELECT ca.*, c.id AS comment_id, c.post_id, c.author_id, c.body, c.depth,
         c.created_at AS comment_created_at, c.updated_at AS comment_updated_at,
         (SELECT parent.id FROM comments parent JOIN users pa ON pa.id = parent.author_id
          WHERE parent.id = c.parent_id AND parent.post_id = c.post_id
            AND ${visibleContent('parent')} AND ${visibleUser('pa')}) AS visible_parent
    FROM comments c JOIN users ca ON ca.id = c.author_id
         JOIN posts p ON p.id = c.post_id JOIN users u ON u.id = p.author_id
   WHERE ${visibleContent('c')} AND ${visibleUser('ca')}
     AND ${visibleContent('p')} AND ${visibleUser('u')}
`

const peopleSelect = `
  SELECT u.*,
         (SELECT COUNT(*) FROM follows f JOIN users follower ON follower.id = f.follower_id
          WHERE f.followed_id = u.id AND ${visibleUser('follower')}) AS follower_count,
         (SELECT COUNT(*) FROM follows f JOIN users followed ON followed.id = f.followed_id
          WHERE f.follower_id = u.id AND ${visibleUser('followed')}) AS following_count,
         EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $viewer AND f.followed_id = u.id) AS is_following
    FROM users u
`

function postView(row, viewer) {
  return {
    id: row.post_id,
    author: publicProfile(row),
    title: row.title,
    body: row.body,
    category: row.category,
    kind: row.kind,
    tags: JSON.parse(row.tags),
    image: row.image,
    createdAt: row.post_created_at,
    updatedAt: row.post_updated_at,
    solutionId: row.solution_id,
    likeCount: row.like_count,
    commentCount: row.comment_count,
    liked: Boolean(row.liked),
    saved: Boolean(row.saved),
    isOwner: row.author_id === viewer,
  }
}

function commentView(row, viewer) {
  return {
    id: row.comment_id,
    postId: row.post_id,
    parentId: row.visible_parent,
    author: publicProfile(row),
    body: row.body,
    createdAt: row.comment_created_at,
    updatedAt: row.comment_updated_at,
    isOwner: row.author_id === viewer,
  }
}

function personView(row, viewer, isBlocked = false) {
  return {
    ...publicProfile(row),
    followerCount: row.follower_count,
    followingCount: row.following_count,
    isSelf: row.id === viewer,
    isFollowing: Boolean(row.is_following),
    isBlocked,
  }
}

function idValue(value) {
  const id = Number(value)
  if ((typeof value !== 'number' && typeof value !== 'string') ||
      !/^\d+$/.test(String(value)) || !Number.isSafeInteger(id) || id < 1) {
    fail(400, 'Kayıt numarası geçersiz.')
  }
  return id
}

function text(value, name, max, optional = false) {
  if (typeof value !== 'string') fail(400, name + ' metin olmalı.')
  const cleaned = value.trim()
  if ((!optional && cleaned.length === 0) || cleaned.length > max || cleaned.includes('\u0000')) {
    fail(400, name + ' en fazla ' + max + ' karakter olmalı.')
  }
  return cleaned
}

function tagsValue(value) {
  if (!Array.isArray(value) || value.length > 8) fail(400, 'En fazla sekiz etiket ekleyebilirsin.')
  return [...new Set(value.map(tag => {
    const normalized = text(tag, 'Etiket', 32).replace(/^#/, '').replace(/\s+/g, ' ').toLocaleLowerCase('tr')
    if (!/^[\p{L}\p{N}][\p{L}\p{N} _.\-]{0,31}$/u.test(normalized)) fail(400, 'Etiket geçersiz.')
    return normalized
  }))]
}

function imageValue(value) {
  if (value === null || value === '') return null
  const link = text(value, 'Görsel bağlantısı', 1000)
  let parsed
  try {
    parsed = new URL(link)
  } catch {
    fail(400, 'Görsel bağlantısı geçerli bir HTTPS adresi olmalı.')
  }
  // The application never fetches third-party media. Only a deliberate user click opens this link.
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '')
  if (!link.startsWith('https://') || /\s/.test(link) || parsed.protocol !== 'https:' ||
      parsed.username || parsed.password || parsed.port || parsed.hash ||
      !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(hostname) ||
      /\.(?:internal|localhost|test|invalid|example|lan|local|onion|home|corp)$/.test(hostname)) {
    fail(400, 'Görsel bağlantısı genel erişime açık bir HTTPS adresi olmalı.')
  }
  return parsed.href
}

function postInput(body, previous) {
  const category = Object.hasOwn(body, 'category') ? body.category : previous?.category ?? 'general'
  const kind = Object.hasOwn(body, 'kind') ? body.kind : previous?.kind ?? 'post'
  if (!categories.has(category)) fail(400, 'Kategori geçersiz.')
  if (!kinds.has(kind)) fail(400, 'Paylaşım türü geçersiz.')
  return {
    title: text(Object.hasOwn(body, 'title') ? body.title : previous?.title, 'Başlık', 140),
    body: text(Object.hasOwn(body, 'body') ? body.body : previous?.body, 'Gönderi', 12000),
    category,
    kind,
    tags: Object.hasOwn(body, 'tags') ? tagsValue(body.tags) : previous ? JSON.parse(previous.tags) : [],
    image: Object.hasOwn(body, 'image') ? imageValue(body.image) : previous?.image ?? null,
  }
}

function readPost(db, viewer, id) {
  const row = db.prepare(postSelect + ' AND p.id = $id').get({ viewer, id })
  if (!row) fail(404, 'Gönderi bulunamadı.')
  return row
}

function readComment(db, viewer, id) {
  const row = db.prepare(commentSelect + ' AND c.id = $id').get({ viewer, id })
  if (!row) fail(404, 'Yorum bulunamadı.')
  return row
}

function requireOwner(row, viewer) {
  if (row.author_id !== viewer) fail(403, 'Bu işlem yalnızca içeriğin sahibine açık.')
}

function atomic(db, work) {
  db.exec('SAVEPOINT social_action')
  try {
    const result = work()
    db.exec('RELEASE social_action')
    return result
  } catch (error) {
    db.exec('ROLLBACK TO social_action')
    db.exec('RELEASE social_action')
    throw error
  }
}

function checkPostingRate(db, table, author, cap) {
  const since = new Date(Date.now() - 5 * 60 * 1000).toISOString()
  const { count } = db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE author_id = ? AND created_at >= ?`).get(author, since)
  if (count >= cap) fail(429, 'Çok hızlı paylaşım yaptın. Birkaç dakika sonra yeniden dene.')
}

function listPosts({ db, user, query }) {
  const viewer = user.id
  const scope = query.get('scope') || 'all'
  const category = query.get('category') || 'all'
  const kind = query.get('kind') || 'all'
  // Post text often mixes Turkish and English tool names, such as Git and GIT.
  const search = text(query.get('q') ?? '', 'Arama', 80, true).toLocaleLowerCase('tr').replaceAll('ı', 'i')
  if (!scopes.has(scope) || (category !== 'all' && !categories.has(category)) || (kind !== 'all' && !kinds.has(kind))) {
    fail(400, 'Akış filtresi geçersiz.')
  }
  const before = query.has('before') ? idValue(query.get('before')) : null
  const limit = query.has('limit') ? idValue(query.get('limit')) : 25
  if (limit > 50) fail(400, 'Bir sayfada en fazla 50 gönderi gösterilebilir.')
  const rows = db.prepare(postSelect + `
      AND ($before IS NULL OR p.id < $before)
      AND ($category = 'all' OR p.category = $category)
      AND ($kind = 'all' OR p.kind = $kind)
      AND ($search = '' OR instr(replace(${foldTurkish('p.title')}, 'ı', 'i'), $search) > 0
        OR instr(replace(${foldTurkish('p.body')}, 'ı', 'i'), $search) > 0)
      AND ($scope != 'following' OR EXISTS (
        SELECT 1 FROM follows f WHERE f.follower_id = $viewer AND f.followed_id = p.author_id
      ))
      AND ($scope != 'saved' OR EXISTS (
        SELECT 1 FROM post_saves s WHERE s.post_id = p.id AND s.user_id = $viewer
      ))
      ORDER BY p.id DESC LIMIT $count
  `).all({ viewer, before, category, kind, scope, search, count: limit + 1 })
  const posts = rows.slice(0, limit).map(row => postView(row, viewer))
  return { posts, nextCursor: rows.length > limit ? posts.at(-1).id : null }
}

function getPostDetail(db, viewer, id, query) {
  const post = postView(readPost(db, viewer, id), viewer)
  const after = query.has('commentsAfter') ? idValue(query.get('commentsAfter')) : 0
  const rows = db.prepare(commentSelect + ' AND c.post_id = $id AND c.id > $after ORDER BY c.id LIMIT 151').all({ viewer, id, after })
  const comments = rows.slice(0, 150).map(row => commentView(row, viewer))
  return { post, comments, nextCommentCursor: rows.length > 150 ? comments.at(-1).id : null }
}

function createPost(db, viewer, body) {
  const input = postInput(body)
  checkPostingRate(db, 'posts', viewer, 8)
  const at = new Date().toISOString()
  const result = db.prepare(`
    INSERT INTO posts (author_id, title, body, category, kind, tags, image, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(viewer, input.title, input.body, input.category, input.kind, JSON.stringify(input.tags), input.image, at, at)
  return { post: postView(readPost(db, viewer, Number(result.lastInsertRowid)), viewer) }
}

function editPost(db, viewer, id, post, body) {
  requireOwner(post, viewer)
  const input = postInput(body, post)
  db.prepare(`
    UPDATE posts SET title = ?, body = ?, category = ?, kind = ?, tags = ?, image = ?, updated_at = ?,
                     solution_id = CASE WHEN ? = 'question' THEN solution_id END WHERE id = ?
  `).run(input.title, input.body, input.category, input.kind, JSON.stringify(input.tags), input.image,
    new Date().toISOString(), input.kind, id)
  return { post: postView(readPost(db, viewer, id), viewer) }
}

function setLike(db, viewer, post, enabled) {
  return atomic(db, () => {
    const id = post.post_id
    if (enabled) {
      const { changes } = db.prepare('INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)').run(id, viewer)
      if (changes && post.author_id !== viewer) notify(db, post.author_id, viewer, 'like', id)
    } else {
      db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(id, viewer)
    }
    return { liked: enabled, likeCount: readPost(db, viewer, id).like_count }
  })
}

function setSaved(db, viewer, id, enabled) {
  if (enabled) db.prepare('INSERT OR IGNORE INTO post_saves (post_id, user_id) VALUES (?, ?)').run(id, viewer)
  else db.prepare('DELETE FROM post_saves WHERE post_id = ? AND user_id = ?').run(id, viewer)
  return { saved: enabled }
}

function createComment(db, viewer, post, body) {
  const content = text(body.body, 'Yorum', 4000)
  const parent = body.parentId === undefined || body.parentId === null ? null : readComment(db, viewer, idValue(body.parentId))
  if (parent && parent.post_id !== post.post_id) fail(400, 'Yorum bu gönderiye ait değil.')
  const depth = parent ? parent.depth + 1 : 0
  if (depth > 5) fail(400, 'Bu yanıta daha fazla alt yorum eklenemez.')
  checkPostingRate(db, 'comments', viewer, 25)
  return atomic(db, () => {
    const at = new Date().toISOString()
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO comments (post_id, author_id, parent_id, depth, body, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(post.post_id, viewer, parent?.comment_id ?? null, depth, content, at, at)
    const recipients = new Set([post.author_id, parent?.author_id])
    for (const recipient of recipients) {
      if (recipient !== undefined && recipient !== viewer) notify(db, recipient, viewer, 'comment', post.post_id)
    }
    return { comment: commentView(readComment(db, viewer, Number(lastInsertRowid)), viewer) }
  })
}

function setSolution(db, viewer, post, body, enabled) {
  requireOwner(post, viewer)
  if (post.kind !== 'question') fail(400, 'Yalnızca teknik sorulara çözüm işaretlenebilir.')
  const comment = enabled ? readComment(db, viewer, idValue(body.commentId)) : null
  if (comment && comment.post_id !== post.post_id) fail(400, 'Çözüm bu soruya ait olmalı.')
  return atomic(db, () => {
    db.prepare('UPDATE posts SET solution_id = ? WHERE id = ?').run(comment?.comment_id ?? null, post.post_id)
    if (comment && comment.comment_id !== post.solution_id && comment.author_id !== viewer) {
      notify(db, comment.author_id, viewer, 'solution', post.post_id)
    }
    return { post: postView(readPost(db, viewer, post.post_id), viewer) }
  })
}

function listPeople({ db, user, query }) {
  const viewer = user.id
  const scope = query.get('scope') || 'all'
  if (!['all', 'blocked', 'suggested'].includes(scope)) fail(400, 'Kullanıcı filtresi geçersiz.')
  const search = text(query.get('q') ?? '', 'Arama', 80, true)
  const searchPattern = term => '%' + term.replace(/[\\%_]/g, '\\$&') + '%'
  const audience = scope === 'blocked'
    ? 'u.disabled = 0 AND EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = $viewer AND b.blocked_id = u.id)'
    : visibleUser('u')
  const rows = db.prepare(peopleSelect + `
    WHERE ${audience}
      AND ($scope != 'suggested' OR (u.id != $viewer AND is_following = 0))
      AND ($search = '' OR lower(u.username) LIKE $usernamePattern ESCAPE '\\'
        OR ${foldTurkish('u.display_name')} LIKE $displayPattern ESCAPE '\\')
    ORDER BY u.username LIMIT 50
  `).all({ viewer, scope, search, usernamePattern: searchPattern(search.toLowerCase()), displayPattern: searchPattern(search.toLocaleLowerCase('tr')) })
  return { people: rows.map(row => personView(row, viewer, scope === 'blocked')) }
}

function findPerson(db, username) {
  if (!/^[a-z0-9_-]{3,32}$/i.test(username)) fail(404, 'Kullanıcı bulunamadı.')
  return db.prepare('SELECT id, disabled FROM users WHERE username = ? COLLATE NOCASE').get(username)
}

function requirePerson(db, viewer, username) {
  const result = findPerson(db, username)
  if (!result || result.disabled || blocked(db, viewer, result.id)) fail(404, 'Kullanıcı bulunamadı.')
  return result.id
}

export function visibleClanMemberships(db, viewer, id) {
  return db.prepare(`
    SELECT c.id, c.name, c.slug, c.join_mode AS joinMode
      FROM clan_members m JOIN clans c ON c.id = m.clan_id JOIN users co ON co.id = c.owner_id
     WHERE m.user_id = $id AND m.status = 'active' AND c.hidden_at IS NULL AND ${visibleUser('co')}
       AND ($id = $viewer OR c.join_mode = 'open')
     ORDER BY c.name LIMIT 20
  `).all({ viewer, id })
}

export function hasVisibleAcceptedAnswer(db, viewer, id) {
  return Boolean(db.prepare(commentSelect + ` AND c.author_id = $id AND p.author_id <> c.author_id
    AND p.kind = 'question' AND p.solution_id = c.id LIMIT 1`).get({ viewer, id }))
}

function getProfile(db, viewer, id) {
  const person = db.prepare(peopleSelect + ' WHERE u.id = $id').get({ viewer, id })
  const projects = db.prepare(postSelect + " AND p.author_id = $id AND p.kind = 'project' ORDER BY p.id DESC LIMIT 15")
    .all({ viewer, id }).map(row => postView(row, viewer))
  const clans = visibleClanMemberships(db, viewer, id)
  return { profile: personView(person, viewer), projects, clans }
}

function followList(db, viewer, id, direction) {
  const list = direction === 'followers'
    ? 'f.follower_id = u.id AND f.followed_id = $id'
    : 'f.followed_id = u.id AND f.follower_id = $id'
  const rows = db.prepare(peopleSelect + `
    WHERE ${visibleUser('u')} AND EXISTS (SELECT 1 FROM follows f WHERE ${list})
    ORDER BY u.username LIMIT 50
  `).all({ viewer, id })
  return { people: rows.map(row => personView(row, viewer)) }
}

function setFollow(db, viewer, id, enabled) {
  if (id === viewer) fail(400, 'Kendi hesabını takip edemezsin.')
  return atomic(db, () => {
    if (enabled) {
      const { changes } = db.prepare('INSERT OR IGNORE INTO follows (follower_id, followed_id) VALUES (?, ?)').run(viewer, id)
      if (changes) notify(db, id, viewer, 'follow', viewer)
    } else {
      db.prepare('DELETE FROM follows WHERE follower_id = ? AND followed_id = ?').run(viewer, id)
    }
    return { following: enabled }
  })
}

function setBlock(db, viewer, username, enabled) {
  const person = findPerson(db, username)
  if (!person || (enabled && person.disabled)) fail(404, 'Kullanıcı bulunamadı.')
  if (person.id === viewer) fail(400, 'Kendi hesabını engelleyemezsin.')
  return atomic(db, () => {
    if (enabled) {
      db.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id) VALUES (?, ?)').run(viewer, person.id)
      db.prepare(`
        DELETE FROM follows
        WHERE (follower_id = ? AND followed_id = ?) OR (follower_id = ? AND followed_id = ?)
      `).run(viewer, person.id, person.id, viewer)
    } else {
      db.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').run(viewer, person.id)
    }
    return { blocked: enabled }
  })
}

function handlePostRoute({ db, user, method, parts, query, body }) {
  const [, rawId, action] = parts
  const viewer = user.id
  if (parts.length === 1) {
    if (method === 'GET') return listPosts({ db, user, query })
    if (method === 'POST') return createPost(db, viewer, body)
    return
  }
  if (parts.length === 2 && ['GET', 'PATCH', 'DELETE'].includes(method)) {
    const id = idValue(rawId)
    if (method === 'GET') return getPostDetail(db, viewer, id, query)
    const post = readPost(db, viewer, id)
    if (method === 'PATCH') return editPost(db, viewer, id, post, body)
    requireOwner(post, viewer)
    db.prepare('UPDATE posts SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id)
    return { deleted: true }
  }
  if (parts.length !== 3 || !['like', 'save', 'comments', 'solution'].includes(action) ||
      !['POST', 'DELETE'].includes(method) || (action === 'comments' && method !== 'POST')) return
  const id = idValue(rawId)
  const post = readPost(db, viewer, id)
  const enabled = method === 'POST'
  if (action === 'like') return setLike(db, viewer, post, enabled)
  if (action === 'save') return setSaved(db, viewer, id, enabled)
  if (action === 'comments') return createComment(db, viewer, post, body)
  return setSolution(db, viewer, post, body, enabled)
}

function handleCommentRoute({ db, user, method, parts, body }) {
  if (parts.length !== 2 || !['PATCH', 'DELETE'].includes(method)) return
  const id = idValue(parts[1])
  requireOwner(readComment(db, user.id, id), user.id)
  const at = new Date().toISOString()
  if (method === 'DELETE') {
    db.prepare('UPDATE comments SET deleted_at = ? WHERE id = ?').run(at, id)
    return { deleted: true }
  }
  db.prepare('UPDATE comments SET body = ?, updated_at = ? WHERE id = ?').run(text(body.body, 'Yorum', 4000), at, id)
  return { comment: commentView(readComment(db, user.id, id), user.id) }
}

function handlePeopleRoute({ db, user, method, parts, query }) {
  if (parts.length === 1 && method === 'GET') return listPeople({ db, user, query })
  const [, username, action] = parts
  if (parts.length === 2 && method === 'GET') return getProfile(db, user.id, requirePerson(db, user.id, username))
  if (parts.length !== 3) return
  if (method === 'GET' && ['followers', 'following'].includes(action)) {
    return followList(db, user.id, requirePerson(db, user.id, username), action)
  }
  if (!['POST', 'DELETE'].includes(method)) return
  if (action === 'follow') return setFollow(db, user.id, requirePerson(db, user.id, username), method === 'POST')
  if (action === 'block') return setBlock(db, user.id, username, method === 'POST')
}

export function handleSocial(ctx) {
  if (ctx.parts[0] === 'posts') return handlePostRoute(ctx)
  if (ctx.parts[0] === 'comments') return handleCommentRoute(ctx)
  if (ctx.parts[0] === 'people') return handlePeopleRoute(ctx)
}

export function reportableSocial({ db, user }, type, id) {
  if (!Number.isSafeInteger(id) || id < 1) return null
  const viewer = user.id
  if (type === 'post') {
    const post = db.prepare(postSelect + ' AND p.id = $id').get({ viewer, id })
    if (post) return { ownerId: post.author_id, excerpt: (post.title + ' · ' + post.body).slice(0, 240) }
  }
  if (type === 'comment') {
    const comment = db.prepare(commentSelect + ' AND c.id = $id').get({ viewer, id })
    if (comment) return { ownerId: comment.author_id, excerpt: comment.body.slice(0, 240) }
  }
  return null
}
