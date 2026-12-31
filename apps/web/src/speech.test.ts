import { expect, test } from 'vitest'
import { chunks, pickVoice } from './speech'

const v = (...l: string[]) => l.map((lang) => ({ lang }))
test('Stimme: Festland zuerst, Kantonesisch nie', () => {
  expect(pickVoice(v('de-DE', 'zh-HK', 'zh-TW', 'zh-CN'))?.lang).toBe('zh-CN')
  expect(pickVoice(v('zh-HK', 'zh_TW'))?.lang).toBe('zh_TW')
  expect(pickVoice(v('cmn-Hans-CN'))?.lang).toBe('cmn-Hans-CN')
  expect(pickVoice(v('de-DE', 'zh-HK', 'yue-HK'))).toBeUndefined()
})
test('lange Texte werden satzweise vorgelesen', () => {
  expect(chunks('你好。“你好吗？”\n我很好')).toEqual(['你好。', '“你好吗？”', '我很好'])
})
