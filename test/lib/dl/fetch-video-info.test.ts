import {expect} from 'chai'
import type {VideoInfo} from 'ytdlp-nodejs'

import {ChannelInfoRetryFetcher, hasChannelName} from '../../../src/lib/dl/fetch-video-info.js'

// 用最小结构模拟 VideoInfo, 只保留频道相关字段
function buildVideoInfo(fields: {channel?: null | string; extractor_key: string; uploader?: null | string}): VideoInfo {
  return fields as unknown as VideoInfo
}

// 按顺序依次返回预设的元信息, 并记录调用次数
function buildSequenceFetcher(infoSequence: VideoInfo[]): {fetchCount: () => number; fetcher: () => Promise<VideoInfo>} {
  let callCount = 0
  return {
    fetchCount: () => callCount,
    async fetcher() {
      const videoInfo = infoSequence[Math.min(callCount, infoSequence.length - 1)]
      callCount++
      return videoInfo
    },
  }
}

const noopSleep = async (): Promise<void> => {}

// 复现: YouTube 被限流(429)时 yt-dlp 返回的元信息没有 channel, uploader 为 null
const RATE_LIMITED_INFO = buildVideoInfo({channel: null, extractor_key: 'Youtube', uploader: null})
const NORMAL_INFO = buildVideoInfo({channel: 'The Quantified Scientist', extractor_key: 'Youtube', uploader: 'The Quantified Scientist'})

describe('fetch-video-info', () => {
  describe('hasChannelName', () => {
    it('channel 与 uploader 都缺失时返回 false', () => {
      expect(hasChannelName(RATE_LIMITED_INFO)).to.equal(false)
    })

    it('仅有 uploader 时返回 true(如 B 站)', () => {
      expect(hasChannelName(buildVideoInfo({extractor_key: 'BiliBili', uploader: 'UP主'}))).to.equal(true)
    })
  })

  describe('ChannelInfoRetryFetcher', () => {
    it('首次即有频道名时不重试', async () => {
      const {fetchCount, fetcher} = buildSequenceFetcher([NORMAL_INFO])
      const retryFetcher = new ChannelInfoRetryFetcher({fetcher, maxRetries: 3, retryDelayMs: 0, sleep: noopSleep})
      const videoInfo = await retryFetcher.fetch('url', false)
      expect(videoInfo.channel).to.equal('The Quantified Scientist')
      expect(fetchCount()).to.equal(1)
    })

    it('YouTube 缺频道名时重试, 拿到频道名后返回', async () => {
      const {fetchCount, fetcher} = buildSequenceFetcher([RATE_LIMITED_INFO, RATE_LIMITED_INFO, NORMAL_INFO])
      const retryFetcher = new ChannelInfoRetryFetcher({fetcher, maxRetries: 3, retryDelayMs: 0, sleep: noopSleep})
      const videoInfo = await retryFetcher.fetch('url', false)
      expect(videoInfo.channel).to.equal('The Quantified Scientist')
      expect(fetchCount()).to.equal(3)
    })

    it('重试用尽仍缺频道名时报错', async () => {
      const {fetchCount, fetcher} = buildSequenceFetcher([RATE_LIMITED_INFO])
      const retryFetcher = new ChannelInfoRetryFetcher({fetcher, maxRetries: 2, retryDelayMs: 0, sleep: noopSleep})
      let caughtError: Error | undefined
      try {
        await retryFetcher.fetch('url', false)
      } catch (error) {
        caughtError = error as Error
      }

      expect(caughtError?.message).to.include('频道名')
      // 首次获取 + 2 次重试
      expect(fetchCount()).to.equal(3)
    })

    it('非 YouTube 站点缺频道名时不重试', async () => {
      const {fetchCount, fetcher} = buildSequenceFetcher([buildVideoInfo({extractor_key: 'Generic'})])
      const retryFetcher = new ChannelInfoRetryFetcher({fetcher, maxRetries: 3, retryDelayMs: 0, sleep: noopSleep})
      await retryFetcher.fetch('url', false)
      expect(fetchCount()).to.equal(1)
    })
  })
})
