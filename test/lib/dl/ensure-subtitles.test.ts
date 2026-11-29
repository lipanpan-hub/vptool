import {expect} from 'chai'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

import {findMissingSubtitleLangs, SubtitleRetryDownloader} from '../../../src/lib/dl/ensure-subtitles.js'

const noopSleep = async (): Promise<void> => {}

// 模拟磁盘上已有的字幕语言: 每次补下载按预设结果加入成功的语言
function buildFakeSubtitleStore(initialLangs: string[], langsSucceedingPerAttempt: string[][]) {
  const savedLangs = new Set(initialLangs)
  const requestedLangsPerAttempt: string[][] = []
  return {
    async downloadSubtitles(langs: string[]): Promise<void> {
      requestedLangsPerAttempt.push(langs)
      const succeededLangs = langsSucceedingPerAttempt[requestedLangsPerAttempt.length - 1] ?? []
      for (const lang of succeededLangs) savedLangs.add(lang)
    },
    listMissingLangs: (langs: string[]): string[] => langs.filter((lang) => !savedLangs.has(lang)),
    requestedLangsPerAttempt,
  }
}

describe('ensure-subtitles', () => {
  describe('findMissingSubtitleLangs', () => {
    let videoDir: string

    beforeEach(() => {
      videoDir = mkdtempSync(join(tmpdir(), 'vptool-sub-test-'))
    })

    afterEach(() => {
      rmSync(videoDir, {force: true, recursive: true})
    })

    it('按 "<视频名>.<语言>.<扩展名>" 判断, en 不会被 en-orig 误判为已存在', () => {
      writeFileSync(join(videoDir, 'Me at the zoo.webm'), '')
      writeFileSync(join(videoDir, 'Me at the zoo.en-orig.vtt'), '')
      const videoPath = join(videoDir, 'Me at the zoo.webm')
      expect(findMissingSubtitleLangs(videoPath, ['en-orig', 'en', 'zh-Hans'])).to.deep.equal(['en', 'zh-Hans'])
    })

    it('srt 字幕也算已存在', () => {
      writeFileSync(join(videoDir, 'a.ai-zh.srt'), '')
      expect(findMissingSubtitleLangs(join(videoDir, 'a.mp4'), ['ai-zh'])).to.deep.equal([])
    })
  })

  describe('SubtitleRetryDownloader', () => {
    it('字幕都已下载时不补下', async () => {
      const store = buildFakeSubtitleStore(['en', 'zh-Hans'], [])
      const retryDownloader = new SubtitleRetryDownloader({...store, maxRetries: 3, retryDelayMs: 0, sleep: noopSleep})
      await retryDownloader.ensure(['en', 'zh-Hans'])
      expect(store.requestedLangsPerAttempt).to.deep.equal([])
    })

    it('复现: 字幕遇 429 缺失时只补下缺失的语言, 补齐后返回', async () => {
      const store = buildFakeSubtitleStore(['en'], [[], ['zh-Hans']])
      const retryDownloader = new SubtitleRetryDownloader({...store, maxRetries: 3, retryDelayMs: 0, sleep: noopSleep})
      await retryDownloader.ensure(['en', 'zh-Hans'])
      expect(store.requestedLangsPerAttempt).to.deep.equal([['zh-Hans'], ['zh-Hans']])
    })

    it('重试用尽仍缺失时报错并列出缺失语言', async () => {
      const store = buildFakeSubtitleStore([], [['en']])
      const retryDownloader = new SubtitleRetryDownloader({...store, maxRetries: 2, retryDelayMs: 0, sleep: noopSleep})
      let caughtError: Error | undefined
      try {
        await retryDownloader.ensure(['en', 'zh-Hans'])
      } catch (error) {
        caughtError = error as Error
      }

      expect(caughtError?.message).to.include('zh-Hans')
      expect(caughtError?.message).to.not.include('en,')
      // 首次下载 + 2 次重试
      expect(store.requestedLangsPerAttempt).to.deep.equal([['en', 'zh-Hans'], ['zh-Hans'], ['zh-Hans']])
    })

    it('复现: 首次下载立即执行不等待, 成功后不再重试', async () => {
      const store = buildFakeSubtitleStore([], [['en', 'zh-Hans']])
      const sleepDelays: number[] = []
      const retryDownloader = new SubtitleRetryDownloader({
        ...store,
        maxRetries: 3,
        retryDelayMs: 20_000,
        async sleep(delayMs) {
          sleepDelays.push(delayMs)
        },
      })
      await retryDownloader.ensure(['en', 'zh-Hans'])
      expect(store.requestedLangsPerAttempt).to.deep.equal([['en', 'zh-Hans']])
      expect(sleepDelays).to.deep.equal([])
    })
  })
})
