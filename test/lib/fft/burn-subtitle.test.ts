import {expect} from 'chai'

import {buildBurnedPath, buildForceStyle} from '../../../src/lib/fft/burn-subtitle.js'

describe('burn-subtitle', () => {
describe('buildForceStyle', () => {
  it('wrapStyle 映射为 force_style 的 WrapStyle 字段', () => {
    expect(buildForceStyle({wrapStyle: 2})).to.equal('WrapStyle=2')
  })

  it('wrapStyle 与其他样式字段共存时按逗号拼接', () => {
    const forceStyle = buildForceStyle({fontSize: 8, marginV: 5, wrapStyle: 2})
    expect(forceStyle).to.equal('FontSize=8,MarginV=5,WrapStyle=2')
  })

  it('未提供 wrapStyle 时不输出 WrapStyle 字段', () => {
    expect(buildForceStyle({fontSize: 8})).to.equal('FontSize=8')
  })
})

describe('buildBurnedPath', () => {
  it('非 webm 源保持原扩展名', () => {
    expect(buildBurnedPath('D:/v/input.mp4')).to.equal('D:/v/input.burned.mp4')
  })

  it('webm 源改存 mkv(大小写不敏感)', () => {
    expect(buildBurnedPath('D:/v/input.webm')).to.equal('D:/v/input.burned.mkv')
    expect(buildBurnedPath('D:/v/input.WEBM')).to.equal('D:/v/input.burned.mkv')
  })

  it('文件名含多个点时只替换最后的扩展名', () => {
    expect(buildBurnedPath('D:/v/a.b.webm')).to.equal('D:/v/a.b.burned.mkv')
  })
})
})
