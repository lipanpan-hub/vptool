import type {CommentPage, CommentsProvider, ResolvedInput} from './provider.js'

// 接口规格: url 为完整请求地址(便于接入不同网站的 API)
interface ProviderSpec {
  id: string
  title: string
  url: string
}

const SPECS: ProviderSpec[] = [
  {id: 'app-v3', title: 'TikTok App V3 /fetch_video_comments (aweme_id)', url: 'https://api.tikhub.io/api/v1/tiktok/app/v3/fetch_video_comments'},
  {id: 'web', title: 'TikTok Web /fetch_post_comment (aweme_id)', url: 'https://api.tikhub.io/api/v1/tiktok/web/fetch_post_comment'},
]

async function requestJson(url: string, input: ResolvedInput, cursor: string, token: string): Promise<any> {
  // count 保持接口默认值: 官方提示自定义 count 可能触发 BUG, 故只传 aweme_id 与 cursor
  const query = new URLSearchParams()
  query.set('aweme_id', input.awemeId)
  query.set('cursor', cursor)
  const res = await fetch(`${url}?${query}`, {headers: {Accept: 'application/json', Authorization: `Bearer ${token}`}})
  const json = (await res.json()) as any
  if (!res.ok || json?.code !== 200) {
    const msg = json?.detail?.message || json?.message || `HTTP ${res.status}`
    throw new Error(`接口请求失败: ${msg}`)
  }

  return json
}

function parseCommentPage(json: any): CommentPage {
  const data = json?.data ?? {}
  // 不同接口的评论列表可能位于 data.comments 或 data.data.comments
  const container = Array.isArray(data.comments) ? data : (data.data ?? {})
  const comments: unknown[] = Array.isArray(container.comments) ? container.comments : []
  return {
    comments,
    cursor: String(container.cursor ?? ''),
    hasMore: Boolean(container.has_more ?? container.hasMore ?? false),
  }
}

// 由规格生成 provider 策略实例
export const providers: CommentsProvider[] = SPECS.map((spec) => ({
  async fetchPage(input: ResolvedInput, cursor: string, token: string): Promise<CommentPage> {
    return parseCommentPage(await requestJson(spec.url, input, cursor, token))
  },
  id: spec.id,
  title: spec.title,
}))

export function findProvider(id: string): CommentsProvider | undefined {
  return providers.find((p) => p.id === id)
}
