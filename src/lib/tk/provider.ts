// 解析后的视频输入: aweme_id 是所有评论接口的公共参数
export interface ResolvedInput {
  awemeId: string
  shareUrl: string
}

// 一页评论; 各接口响应结构不同, 由 provider 归一化为统一形状
export interface CommentPage {
  comments: unknown[]
  // 下一页游标, 空字符串表示没有更多
  cursor: string
  // 是否还有下一页
  hasMore: boolean
}

// TikTok 评论接口(策略). 每个 TikHub 评论接口封装为一个 provider,
// 下载器仅依赖此抽象, 从而实现依赖注入与接口可插拔
export interface CommentsProvider {
  fetchPage(input: ResolvedInput, cursor: string, token: string): Promise<CommentPage>
  id: string
  title: string
}
